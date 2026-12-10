import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { db } from "./db";
import {
  applyBulk,
  blankFor,
  demoOutfits,
  demoWardrobe,
  isActive,
  markBought,
  type BulkChange,
  type Category,
  type Item,
  type Outfit,
} from "./domain";
import { refillFor, sameBottle } from "./scent";
import { Icon } from "./Icon";
import { Landing } from "./Landing";
import { Closet } from "./Closet";
import { Perfumes } from "./Perfumes";
import { Outfits } from "./Outfits";
import { BuyList } from "./BuyList";
import { ItemSheet } from "./ItemSheet";
import { Sheet } from "./ui";
import { applyTheme, loadTheme, type Theme } from "./theme";
import type { AuthMode } from "./AuthDialog";
import "@fontsource-variable/geist/wght.css";
import "./style.css";

const AuthDialog = lazy(() =>
  import("./AuthDialog").then((m) => ({ default: m.AuthDialog })),
);

type Page = "closet" | "outfits" | "perfumes" | "buylist";
const pages: [Page, string, string][] = [
  ["closet", "Closet", "hanger"],
  ["outfits", "Outfits", "outfits"],
  ["perfumes", "Perfumes", "perfume"],
  ["buylist", "Buy list", "bag"],
];
const pageFromHash = (): Page => {
  const h = location.hash.slice(1);
  return h === "outfits" || h === "perfumes" || h === "buylist" ? h : "closet";
};
/** True when the saved-outfits-and-perfume-notes migration has not been applied yet. */
const missingFunction = (e: { code?: string; message?: string } | null) =>
  !!e &&
  (e.code === "PGRST202" ||
    /could not find the function/i.test(e.message || ""));

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function hasStoredSession() {
  try {
    return !!window.localStorage.getItem("wardrobe-auth-v1");
  } catch {
    return false;
  }
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  // Known synchronously, so a returning user never sees the signed-out page flash.
  const [resuming] = useState(hasStoredSession);
  const [demo, setDemo] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [upgraded, setUpgraded] = useState(false);
  const [access, setAccess] = useState(false);
  const [loadState, setLoadState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [loadError, setLoadError] = useState("");
  const [reloadKey, reload] = useState(0);
  const [page, setPage] = useState<Page>(pageFromHash);
  const [editing, setEditing] = useState<Item | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const epoch = useRef(0);
  const live = !!session && !demo;

  useEffect(() => {
    const onHash = () => {
      setPage(pageFromHash());
      window.scrollTo?.({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    let unsubscribe = () => {};
    let cancelled = false;
    db()
      .then(async (supabase) => {
        if (cancelled) return;
        const { data } = supabase.auth.onAuthStateChange((event, s) => {
          setSession(s);
          if (event === "PASSWORD_RECOVERY") {
            setAuthMode("update");
            setAuthOpen(true);
          }
        });
        unsubscribe = () => data.subscription.unsubscribe();
        const { data: restored, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (error) setError(error.message);
        setSession(restored.session);
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setError(
          "Could not restore your sign-in. Check your connection and reload.",
        );
        setReady(true);
      });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const n = ++epoch.current;
    setItems([]);
    setOutfits([]);
    setEditing(null);
    setLoadError("");
    if (demo) {
      setItems(demoWardrobe.map((i) => ({ ...i })));
      setOutfits(demoOutfits.map((o) => ({ ...o })));
      setUpgraded(true);
      setAccess(true);
      setLoadState("ready");
      return;
    }
    if (!session) {
      setAccess(false);
      setLoadState("idle");
      return;
    }
    setLoadState("loading");
    (async () => {
      const supabase = await db();
      const [boot, list] = await Promise.all([
        supabase.rpc("wardrobe_bootstrap"),
        supabase.rpc("wardrobe_list_outfits"),
      ]);
      if (n !== epoch.current) return;
      if (boot.error) throw boot.error;
      if (list.error && !missingFunction(list.error)) throw list.error;
      setAccess(boot.data.access);
      setItems(boot.data.items || []);
      setUpgraded(!list.error);
      setOutfits(list.error ? [] : list.data || []);
      setLoadState("ready");
    })().catch((e) => {
      if (n !== epoch.current) return;
      setLoadError(e.message || "Could not load your wardrobe.");
      setLoadState("error");
    });
  }, [session?.user.id, demo, reloadKey]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const go = (p: Page) => {
    location.hash = p;
  };
  const signIn = () => {
    setAuthMode("login");
    setAuthOpen(true);
  };

  async function persist(item: Item): Promise<Item> {
    if (demo)
      return {
        ...item,
        item_id: item.item_id || crypto.randomUUID(),
        created_at: item.created_at || new Date().toISOString(),
      };
    if (!session || !access) throw new Error("Sign in again to save.");
    const { data, error } = await (
      await db()
    ).rpc("wardrobe_save_item", { payload: item });
    if (error) throw error;
    return data as Item;
  }
  const upsert = (saved: Item) =>
    setItems((p) => [saved, ...p.filter((i) => i.item_id !== saved.item_id)]);

  async function removeItem(item: Item) {
    if (live) {
      const { error } = await (
        await db()
      ).rpc("wardrobe_delete_item", { target_id: item.item_id });
      if (error) throw error;
    }
    setItems((p) => p.filter((i) => i.item_id !== item.item_id));
  }
  /**
   * Buying a perfume you already own tops up that bottle instead of adding a
   * duplicate. Returns false when there is no match or the owner prefers a second bottle.
   */
  async function topUp(wanted: Item) {
    const existing = shelf ? sameBottle(wanted, items) : undefined;
    if (
      !existing ||
      !confirm(
        `You already have ${existing.display_name} on your shelf. Update that bottle instead of adding a second one?`,
      )
    )
      return false;
    const saved = await persist({
      ...existing,
      fill_level: "full",
      bottle_ml: wanted.bottle_ml ?? existing.bottle_ml ?? null,
    });
    upsert(saved);
    if (wanted.item_id) await removeItem(wanted);
    setEditing(null);
    setToast(`${saved.display_name} topped up and taken off your buy list.`);
    return true;
  }
  async function saveItem(item: Item, options?: { refill?: boolean }) {
    const wasNew = !item.item_id;
    const buying =
      !!item.item_id &&
      editing?.lifecycle_status === "wanted" &&
      item.lifecycle_status === "active";
    if (buying && (await topUp(item))) return;
    const saved = await persist(item);
    upsert(saved);
    setEditing(null);
    let extra = "";
    if (options?.refill) {
      try {
        upsert(await persist(refillFor(saved)));
        extra = " Refill added to your buy list.";
      } catch {
        extra = " Couldn't add the refill to your buy list.";
      }
    }
    const bought = buying && saved.lifecycle_status === "active";
    setToast(
      (bought
        ? `${saved.display_name} moved to your ${saved.category === "fragrance" ? "perfumes" : "closet"}.`
        : saved.lifecycle_status === "archived"
          ? `${saved.display_name} ${saved.category === "fragrance" ? "marked as finished" : "archived"}.`
          : saved.lifecycle_status === "wanted"
            ? `${saved.display_name} ${wasNew ? "added to your buy list" : "saved"}.`
            : wasNew
              ? `${saved.display_name} added.`
              : `${saved.display_name} saved.`) + extra,
    );
  }
  async function buy(item: Item) {
    try {
      if (await topUp(item)) return;
      const saved = await persist(markBought(item));
      upsert(saved);
      setToast(
        `${saved.display_name} moved to your ${saved.category === "fragrance" ? "perfumes" : "closet"}.`,
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function deleteItem(item: Item) {
    await removeItem(item);
    setEditing(null);
    setToast(`${item.display_name} deleted.`);
  }
  async function toggleFavourite(item: Item) {
    const next = { ...item, favourite: !item.favourite };
    upsert(next);
    try {
      upsert(await persist(next));
    } catch (e) {
      upsert(item);
      setError((e as Error).message);
    }
  }
  /**
   * Saves one change to several pieces, one at a time, keeping their place in
   * the list. Stops at the first failure and says how many were saved.
   */
  async function bulkEdit(targets: Item[], change: BulkChange) {
    const changed = targets.map((i) => applyBulk(i, change)).filter((next, n) => next !== targets[n]);
    const count = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;
    if (!changed.length) {
      setToast("Nothing to change.");
      return;
    }
    let done = 0;
    try {
      for (const next of changed) {
        const saved = await persist(next);
        setItems((p) => p.map((i) => (i.item_id === saved.item_id ? saved : i)));
        done++;
      }
    } catch (e) {
      const message = `Saved ${done} of ${changed.length}. ${(e as Error).message || "Try again."}`;
      setError(message);
      throw new Error(message);
    }
    setToast(
      change.lifecycle_status === "archived"
        ? `${count(done)} archived.`
        : change.lifecycle_status === "active"
          ? `${count(done)} restored.`
          : `${count(done)} updated.`,
    );
  }
  /** Saves perfumes whose pairings changed (one or two bottles), then confirms. */
  async function savePerfumes(changed: Item[], message: string) {
    for (const item of changed) upsert(await persist(item));
    setToast(message);
  }
  async function saveOutfit(name: string, ids: string[]) {
    let saved: Outfit;
    if (demo)
      saved = {
        outfit_id: crypto.randomUUID(),
        name,
        item_ids: ids,
        created_at: new Date().toISOString(),
      };
    else {
      const { data, error } = await (
        await db()
      ).rpc("wardrobe_save_outfit", { outfit_name: name, owned_ids: ids });
      if (error) throw error;
      saved = data;
    }
    setOutfits((p) => [saved, ...p]);
  }
  async function deleteOutfit(outfit: Outfit) {
    try {
      if (live) {
        const { error } = await (
          await db()
        ).rpc("wardrobe_delete_outfit", { target_id: outfit.outfit_id });
        if (error) throw error;
      }
      setOutfits((p) => p.filter((o) => o.outfit_id !== outfit.outfit_id));
      setToast(`${outfit.name} deleted.`);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function signOut() {
    setAccountOpen(false);
    setDemo(false);
    if (session) {
      const { error } = await (await db()).auth.signOut({ scope: "local" });
      if (error) setError(error.message);
    }
  }
  const add = (category?: Category) => {
    const blank = blankFor(
      category || (page === "perfumes" ? "fragrance" : "top"),
    );
    setEditing(
      page === "buylist" ? { ...blank, lifecycle_status: "wanted" } : blank,
    );
  };
  const favourite = upgraded ? toggleFavourite : undefined;
  // Layering needs the layer_with column; items from an older database lack it.
  // Newer columns are detected from loaded items, so an older database degrades gracefully.
  const hasColumn = (key: keyof Item) =>
    upgraded && (demo || items.length === 0 || items.some((i) => key in i));
  const layering = hasColumn("layer_with");
  const buyList = hasColumn("want_priority");
  const shelf = hasColumn("fill_level");
  const email = session?.user.email || "";
  const initial = demo ? "S" : (email[0] || "Y").toUpperCase();
  const workspace = demo || !!session;

  let body;
  if (!workspace && !ready && resuming)
    body = (
      <div className="splash" role="status" aria-label="Opening your wardrobe">
        <span className="splash-mark" />
      </div>
    );
  else if (!workspace)
    body = (
      <>
        {error && (
          <p className="alert banner" role="alert">
            {error}
          </p>
        )}
        <Landing
          ready={ready}
          onSignIn={signIn}
          onSample={() => setDemo(true)}
        />
      </>
    );
  else
    body = (
      <div className="app">
        <aside className="sidebar">
          <span className="brand">Wardrobe</span>
          <button
            className="primary add-side"
            onClick={() => add()}
            disabled={!access}
          >
            <Icon name="plus" /> Add
          </button>
          <nav aria-label="Main">
            {pages.map(([id, label, icon]) => (
              <button
                key={id}
                className={page === id ? "nav-item on" : "nav-item"}
                aria-current={page === id ? "page" : undefined}
                onClick={() => go(id)}
              >
                <Icon name={icon} /> {label}
              </button>
            ))}
          </nav>
          <button className="side-user" onClick={() => setAccountOpen(true)}>
            <span className="avatar">{initial}</span>
            <span>
              <b>{demo ? "Sample wardrobe" : email}</b>
              <small>{demo ? "Not saved" : "Account"}</small>
            </span>
          </button>
        </aside>
        <div className="shell">
          <header className="appbar">
            <span className="brand">Wardrobe</span>
            <button
              className="avatar-button"
              aria-label="Account"
              onClick={() => setAccountOpen(true)}
            >
              <span className="avatar">{initial}</span>
            </button>
          </header>
          <main>
            {demo && (
              <p className="notice demo">
                <span>
                  <b>Sample wardrobe.</b> Changes last until you leave.
                </span>
                <button className="link" onClick={signIn}>
                  Use my account
                </button>
              </p>
            )}
            {error && (
              <p className="alert banner" role="alert">
                <span>{error}</span>
                <button
                  className="icon-button"
                  aria-label="Dismiss"
                  onClick={() => setError("")}
                >
                  <Icon name="close" />
                </button>
              </p>
            )}
            {loadState === "loading" ? (
              <section
                className="page"
                role="status"
                aria-label="Opening your wardrobe"
              >
                <div className="skeleton title" />
                <div className="grid">
                  {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="skeleton tile" />
                  ))}
                </div>
              </section>
            ) : loadState === "error" ? (
              <section className="empty">
                <h2>We couldn't load your wardrobe.</h2>
                <p className="muted" role="alert">
                  {loadError}
                </p>
                <button
                  className="primary"
                  onClick={() => reload((v) => v + 1)}
                >
                  Try again
                </button>
              </section>
            ) : !access ? (
              <section className="empty">
                <h2>Your account is ready.</h2>
                <p className="muted">
                  Wardrobe access hasn't been enabled for this account yet. Ask
                  the owner to add you.
                </p>
                <button className="secondary" onClick={signOut}>
                  Sign out
                </button>
              </section>
            ) : page === "outfits" ? (
              <Outfits
                items={items}
                outfits={outfits}
                savingEnabled={upgraded}
                onSave={saveOutfit}
                onDelete={deleteOutfit}
                onAdd={() => add("top")}
              />
            ) : page === "buylist" ? (
              <BuyList
                items={items}
                enabled={buyList}
                onOpen={setEditing}
                onAdd={add}
                onBought={buy}
              />
            ) : page === "perfumes" ? (
              <Perfumes
                items={items}
                notesEnabled={upgraded}
                onOpen={setEditing}
                onAdd={() => add("fragrance")}
                onFavourite={favourite}
                shelfEnabled={shelf}
                pairingEnabled={layering}
                onSavePerfumes={savePerfumes}
              />
            ) : (
              <Closet
                items={items}
                onOpen={setEditing}
                onAdd={add}
                onFavourite={favourite}
                onBulk={demo || live ? bulkEdit : undefined}
              />
            )}
          </main>
        </div>
        <nav className="tabbar" aria-label="Mobile navigation">
          <div className="tabs">
            {pages.map(([id, label, icon]) => (
              <button
                key={id}
                aria-current={page === id ? "page" : undefined}
                onClick={() => go(id)}
              >
                <Icon name={icon} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            className="fab"
            aria-label="Add a piece"
            onClick={() => add()}
            disabled={!access}
          >
            <Icon name="plus" />
          </button>
        </nav>
      </div>
    );

  return (
    <>
      {body}
      {toast && (
        <div className="toast" role="status">
          <Icon name="check" /> {toast}
        </div>
      )}
      {editing && (
        <ItemSheet
          key={editing.item_id || "new"}
          initial={editing}
          canAnalyse={live}
          collection={items}
          layeringEnabled={layering}
          notesEnabled={upgraded}
          shelfEnabled={shelf}
          onSave={saveItem}
          onDelete={deleteItem}
          onClose={() => setEditing(null)}
        />
      )}
      {accountOpen && (
        <Sheet title="Account" onClose={() => setAccountOpen(false)}>
          <div className="account">
            <p>
              <b>{demo ? "Sample wardrobe" : email}</b>
              <br />
              <span className="muted small">
                {demo
                  ? "Nothing here is saved."
                  : `${items.filter(isActive).length} pieces · ${outfits.length} saved looks. Only you can see them.`}
              </span>
            </p>
            <fieldset>
              <legend>Appearance</legend>
              <div className="chip-row" role="group" aria-label="Appearance">
                {(["system", "light", "dark"] as Theme[]).map((t) => (
                  <button
                    key={t}
                    className={theme === t ? "chip on" : "chip"}
                    aria-pressed={theme === t}
                    onClick={() => {
                      applyTheme(t);
                      setTheme(t);
                    }}
                  >
                    {t === "system"
                      ? "Match device"
                      : t === "light"
                        ? "Light"
                        : "Dark"}
                  </button>
                ))}
              </div>
            </fieldset>
            {!demo && (
              <button
                className="secondary"
                onClick={() =>
                  download("my-wardrobe.json", {
                    exported_at: new Date().toISOString(),
                    items,
                    outfits,
                  })
                }
              >
                <Icon name="download" /> Export my data
              </button>
            )}
            <p className="muted small">
              Photos are never stored. When you use photo capture, the image
              goes to an AI model only to read its details, then it is
              discarded.
            </p>
            {demo ? (
              <button
                className="primary"
                onClick={() => {
                  setAccountOpen(false);
                  signIn();
                }}
              >
                Sign in
              </button>
            ) : (
              <button className="ghost danger" onClick={signOut}>
                <Icon name="logout" /> Sign out
              </button>
            )}
          </div>
        </Sheet>
      )}
      <Suspense fallback={null}>
        {authOpen && (
          <AuthDialog
            open={authOpen}
            mode={authMode}
            onMode={setAuthMode}
            onClose={() => setAuthOpen(false)}
            onSignedIn={() => {
              setError("");
              setDemo(false);
              setAuthOpen(false);
            }}
            onNotice={setToast}
          />
        )}
      </Suspense>
    </>
  );
}
