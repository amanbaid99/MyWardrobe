import { useMemo, useState } from "react";
import { isActive, isArchived, nice, type Item, type PairVerdict } from "./domain";
import { Garment } from "./Garment";
import { Icon } from "./Icon";
import {
  NOTE_MAX,
  deletePairing,
  groupByWhen,
  pairingsFor,
  pairingsOf,
  roleLabels,
  roleOf,
  savePairing,
  verdictLabels,
  verdicts,
  type Pairing,
  type Role,
} from "./pairing";
import { bottleSummary, tagsOf, timesOf, wearTimeLabels, wearTimes, type WearTime } from "./scent";
import { FavouriteButton, FilterBar, Segmented, Sheet, Stars, tint } from "./ui";
import { FragranceWheel } from "./Wheel";

export function perfumeLineage(p: Item) {
  if (!p.inspired_by) return "";
  return p.is_clone ? `Clone of ${p.inspired_by}` : `Inspired by ${p.inspired_by}`;
}

type View = "list" | "when" | "role" | "wheel" | "pairings";
type Draft = { baseId: string; topId: string };
type Filters = { show: "all" | "favourites" | "low" | "finished"; time: string; origin: string };
const noFilters: Filters = { show: "all", time: "", origin: "" };

const roleHints: Record<Role, string> = {
  pairs: "Has at least one pairing that works.",
  testing: "Pairings you are still trying out.",
  alone: "No working pairing yet. Spray these on their own.",
};
const verdictHints: Record<PairVerdict, string> = {
  keep: "Pairings you liked. Spray the base first, then the top.",
  testing: "Still trying these out. Check them at 10 minutes, 1 hour and 4 hours.",
  skip: "Kept so you don't try them again.",
};

export function Perfumes({
  items,
  notesEnabled,
  onOpen,
  onAdd,
  onFavourite,
  shelfEnabled = false,
  pairingEnabled = false,
  onSavePerfumes,
}: {
  items: Item[];
  notesEnabled: boolean;
  onOpen: (item: Item) => void;
  onAdd: () => void;
  onFavourite?: (item: Item) => void;
  /** Wear time, scent, bottle and wear log columns exist. */
  shelfEnabled?: boolean;
  /** The layer_with column exists, so pairings can be saved. */
  pairingEnabled?: boolean;
  /** Saves perfumes whose pairings changed, then shows the message. */
  onSavePerfumes?: (changed: Item[], message: string) => Promise<void>;
  now?: Date;
}) {
  // Filters combine across groups (one choice per group): what to show, when it's worn, where it comes from.
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [view, setView] = useState<View>("list");
  const [editing, setEditing] = useState<Pairing | Draft | null>(null);
  const newPairing = () => setEditing({ baseId: "", topId: "" });
  const bottles = items.filter((i) => i.category === "fragrance");
  const all = bottles.filter(isActive);
  const finished = bottles.filter(isArchived);
  const originals = all.filter((p) => !p.inspired_by);
  const inspired = all.filter((p) => p.inspired_by);
  const low = all.filter((p) => p.fill_level === "low" || p.fill_level === "empty");
  const pairings = useMemo(() => (pairingEnabled ? pairingsOf(items) : []), [items, pairingEnabled]);
  const canPair = pairingEnabled && notesEnabled && !!onSavePerfumes;
  const apply = (f: Filters) =>
    (f.show === "finished" ? finished : all).filter(
      (p) =>
        (f.show !== "favourites" || p.favourite) &&
        (f.show !== "low" || p.fill_level === "low" || p.fill_level === "empty") &&
        (!f.time || timesOf(p).includes(f.time as WearTime)) &&
        (!f.origin || (f.origin === "inspired") === !!p.inspired_by),
    );
  /** How many bottles a choice would show, given the other groups' choices. */
  const countIf = (patch: Partial<Filters>) => apply({ ...filters, ...patch }).length;
  const shown = apply(filters).sort(
    (a, b) => (b.rating || 0) - (a.rating || 0) || a.display_name.localeCompare(b.display_name),
  );
  const filtered = filters.show !== "all" || !!filters.time || !!filters.origin;

  const card = (p: Item) => (
    <PerfumeCard
      key={p.item_id}
      perfume={p}
      pairings={pairings}
      notesEnabled={notesEnabled}
      shelfEnabled={shelfEnabled}
      onOpen={onOpen}
      onFavourite={onFavourite}
    />
  );

  const groups =
    view === "when"
      ? groupByWhen(shown).map((g) => ({
          key: g.key,
          title: g.key === "unset" ? "No wear time set" : wearTimeLabels[g.key as WearTime],
          hint: "",
          items: g.items,
        }))
      : view === "role"
        ? (["pairs", "testing", "alone"] as Role[])
            .map((r) => ({
              key: r,
              title: roleLabels[r],
              hint: roleHints[r],
              items: shown.filter((p) => roleOf(p, pairings) === r),
            }))
            .filter((g) => g.items.length > 0)
        : [];

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>Perfumes</h1>
          <p className="muted">
            {all.length} {all.length === 1 ? "bottle" : "bottles"}
            {notesEnabled && inspired.length > 0 && ` · ${inspired.length} inspired by or cloned from another scent`}
            {canPair && pairings.length > 0 && ` · ${pairings.length} ${pairings.length === 1 ? "pairing" : "pairings"}`}
          </p>
        </div>
        {view === "pairings" ? (
          <button className="primary" onClick={newPairing} disabled={all.length < 2}>
            <Icon name="plus" /> New pairing
          </button>
        ) : (
          <button className="primary" onClick={onAdd}>
            <Icon name="plus" /> Add perfume
          </button>
        )}
      </header>
      {!notesEnabled && (
        <p className="notice">
          Ratings, how a scent feels, and what it's inspired by turn on after a one-time database update.
        </p>
      )}
      {notesEnabled && all.length + finished.length > 0 && (
        <Segmented
          label="View perfumes"
          value={view}
          onChange={(v) => setView(v as View)}
          options={[
            { value: "list", label: "List" },
            ...(shelfEnabled ? [{ value: "when", label: "By when" }] : []),
            ...(canPair ? [{ value: "role", label: "By role" }] : []),
            { value: "wheel", label: "Wheel" },
            ...(canPair ? [{ value: "pairings", label: "Pairings", count: pairings.length }] : []),
          ]}
        />
      )}
      {view !== "pairings" && view !== "wheel" && all.length + finished.length > 0 && notesEnabled && (
        <FilterBar
          label="Filter perfumes"
          onClear={filtered ? () => setFilters(noFilters) : undefined}
          groups={[
            {
              label: "Show",
              value: filters.show,
              onChange: (v) => setFilters({ ...filters, show: (v || "all") as Filters["show"] }),
              options: [
                { value: "all", label: "All", count: countIf({ show: "all" }) },
                { value: "favourites", label: "Favourites", icon: "heart", count: countIf({ show: "favourites" }) },
                ...(low.length ? [{ value: "low", label: "Running low", count: countIf({ show: "low" }) }] : []),
                ...(finished.length ? [{ value: "finished", label: "Finished", count: countIf({ show: "finished" }) }] : []),
              ],
            },
            {
              label: "When",
              value: filters.time,
              toggle: true,
              onChange: (v) => setFilters({ ...filters, time: v }),
              options: wearTimes
                .filter((t) => all.some((p) => timesOf(p).includes(t)))
                .map((t) => ({ value: t, label: wearTimeLabels[t], count: countIf({ time: t }) })),
            },
            {
              label: "Origin",
              value: filters.origin,
              toggle: true,
              onChange: (v) => setFilters({ ...filters, origin: v }),
              options:
                originals.length && inspired.length
                  ? [
                      { value: "originals", label: "Originals", count: countIf({ origin: "originals" }) },
                      { value: "inspired", label: "Clones & inspired", count: countIf({ origin: "inspired" }) },
                    ]
                  : [],
            },
          ]}
        />
      )}
      {all.length + finished.length === 0 ? (
        <div className="empty">
          <Icon name="perfume" />
          <h2>Your scent shelf is empty</h2>
          <p className="muted">
            Log each perfume with how it feels on you, and whether it's an original or a clone of another scent's DNA.
          </p>
          <button className="primary" onClick={onAdd}>
            <Icon name="plus" /> Add a perfume
          </button>
        </div>
      ) : view === "pairings" ? (
        <PairingList
          pairings={pairings}
          canAdd={all.length >= 2}
          onNew={newPairing}
          onEdit={setEditing}
          onDelete={async (p) => {
            if (!onSavePerfumes || !confirm(`Delete the pairing ${p.base.display_name} + ${p.top.name}?`)) return;
            await onSavePerfumes(deletePairing(items, p), `${p.base.display_name} + ${p.top.name} deleted.`);
          }}
        />
      ) : view === "wheel" ? (
        <FragranceWheel
          items={items}
          pairedKeys={new Set(pairings.map((p) => p.key))}
          onOpen={onOpen}
          onTry={canPair ? (idea) => setEditing({ baseId: idea.base.item_id, topId: idea.top.item_id }) : undefined}
        />
      ) : shown.length === 0 ? (
        <div className="empty small">
          <p className="muted">{filtered ? "No perfumes match these filters." : "Nothing here yet."}</p>
          {filtered && (
            <button className="link" onClick={() => setFilters(noFilters)}>
              Clear filters
            </button>
          )}
        </div>
      ) : view === "list" ? (
        <div className="perfume-list">{shown.map(card)}</div>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="group" aria-label={g.title}>
            <div className="group-head">
              <h2>
                {g.title} <small className="muted">{g.items.length}</small>
              </h2>
            </div>
            {g.hint && <p className="muted small group-hint">{g.hint}</p>}
            <div className="perfume-list">{g.items.map(card)}</div>
          </section>
        ))
      )}
      {editing && onSavePerfumes && (
        <PairingSheet
          items={items}
          editing={"key" in editing ? editing : null}
          initial={"key" in editing ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={async (changed, message) => {
            await onSavePerfumes(changed, message);
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function PerfumeCard({
  perfume: p,
  pairings,
  notesEnabled,
  shelfEnabled,
  onOpen,
  onFavourite,
}: {
  perfume: Item;
  pairings: Pairing[];
  notesEnabled: boolean;
  shelfEnabled: boolean;
  onOpen: (item: Item) => void;
  onFavourite?: (item: Item) => void;
}) {
  const partners = pairingsFor(p, pairings).filter((x) => x.verdict !== "skip");
  return (
    <article className={isActive(p) ? "perfume" : "perfume finished"} style={tint(p)}>
      <button className="perfume-hit" onClick={() => onOpen(p)} aria-label={`Open ${p.display_name}`}>
        <span className="perfume-art">
          <Garment item={p} />
        </span>
        <span className="perfume-text">
          <span className="tile-sub">{[p.brand, nice(p.subcategory)].filter(Boolean).join(" · ")}</span>
          <span className="perfume-name">{p.display_name}</span>
          {notesEnabled && <Stars value={p.rating} />}
          {perfumeLineage(p) && <span className={p.is_clone ? "badge clone" : "badge"}>{perfumeLineage(p)}</span>}
          {p.impression && <span className="impression">{p.impression}</span>}
          {notesEnabled && partners.length > 0 && (
            <span className="layers">
              <b>Layers with</b>{" "}
              {partners.map((l, n) => (
                <span key={l.key} className={l.partnerStatus === "on shelf" ? "" : "gone"}>
                  {n > 0 && " + "}
                  {l.partnerName}
                  {l.partnerStatus !== "on shelf" && ` (${l.partnerStatus === "gone" ? "removed" : "finished"})`}
                  {l.verdict === "testing" && " (testing)"}
                </span>
              ))}
            </span>
          )}
          {isArchived(p) && <span className="badge">Finished</span>}
          {shelfEnabled && (timesOf(p).length > 0 || tagsOf(p).length > 0) && (
            <span className="scent-tags">
              {timesOf(p).map((t) => (
                <span key={t} className="when">
                  {wearTimeLabels[t]}
                </span>
              ))}
              {tagsOf(p).map((t) => (
                <span key={t}>{nice(t)}</span>
              ))}
            </span>
          )}
          <span className="tags">
            {shelfEnabled && bottleSummary(p) && (
              <span className={p.fill_level === "low" || p.fill_level === "empty" ? "low" : ""}>{bottleSummary(p)}</span>
            )}
            {p.formality !== "unknown" && <span>{nice(p.formality)}</span>}
            {p.season && !["unknown", "all"].includes(p.season) && <span>{nice(p.season)}</span>}
          </span>
        </span>
      </button>
      <FavouriteButton item={p} onToggle={onFavourite} />
    </article>
  );
}

function PairingList({
  pairings,
  canAdd,
  onNew,
  onEdit,
  onDelete,
}: {
  pairings: Pairing[];
  canAdd: boolean;
  onNew: () => void;
  onEdit: (p: Pairing) => void;
  onDelete: (p: Pairing) => Promise<void>;
}) {
  const [error, setError] = useState("");
  if (!pairings.length)
    return (
      <div className="empty">
        <Icon name="perfume" />
        <h2>No pairings yet</h2>
        <p className="muted">
          Pick two perfumes, spray the heavier one first and the lighter one on top, then note how it smells after 10
          minutes, 1 hour and 4 hours.
        </p>
        {canAdd ? (
          <button className="primary" onClick={onNew}>
            <Icon name="plus" /> New pairing
          </button>
        ) : (
          <p className="muted small">Add at least two perfumes to start pairing.</p>
        )}
      </div>
    );
  return (
    <>
      {error && <p className="notice">{error}</p>}
      {verdicts.map((v) => {
        const group = pairings.filter((p) => p.verdict === v);
        if (!group.length) return null;
        return (
          <section key={v} className="group" aria-label={verdictLabels[v]}>
            <div className="group-head">
              <h2>
                {verdictLabels[v]} <small className="muted">{group.length}</small>
              </h2>
            </div>
            <p className="muted small group-hint">{verdictHints[v]}</p>
            <div className="pairing-list">
              {group.map((p) => (
                <article key={p.key} className={`pairing ${p.verdict}`} aria-label={`${p.base.display_name} + ${p.top.name}`}>
                  <div className="pairing-art" aria-hidden="true">
                    <span style={tint(p.base)}>
                      <Garment item={p.base} />
                    </span>
                    <b>+</b>
                    <span style={p.top.item ? tint(p.top.item) : undefined}>
                      {p.top.item ? <Garment item={p.top.item} /> : <Icon name="perfume" />}
                    </span>
                  </div>
                  <div className="pairing-text">
                    <span className="perfume-name">
                      {p.base.display_name} + {p.top.name}
                    </span>
                    <span className="muted small">
                      Spray {p.base.display_name} first, then {p.top.name} on top.
                    </span>
                    <span className="scent-tags">
                      <span className={`verdict ${p.verdict}`}>{verdictLabels[p.verdict]}</span>
                      {p.when && <span className="when">{wearTimeLabels[p.when]}</span>}
                      {p.top.status !== "on shelf" && (
                        <span>{p.top.name} {p.top.status === "gone" ? "removed" : "finished"}</span>
                      )}
                    </span>
                    {p.note && <p className="pairing-note">{p.note}</p>}
                  </div>
                  <div className="pairing-actions">
                    <button className="ghost" onClick={() => onEdit(p)} aria-label={`Edit ${p.base.display_name} + ${p.top.name}`}>
                      <Icon name="edit" /> Edit
                    </button>
                    <button
                      className="ghost danger"
                      aria-label={`Delete ${p.base.display_name} + ${p.top.name}`}
                      onClick={() => {
                        setError("");
                        onDelete(p).catch((e) => setError((e as Error).message));
                      }}
                    >
                      <Icon name="trash" /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function PairingSheet({
  items,
  editing,
  initial,
  onClose,
  onSave,
}: {
  items: Item[];
  editing: Pairing | null;
  initial?: Draft;
  onClose: () => void;
  onSave: (changed: Item[], message: string) => Promise<void>;
}) {
  const [baseId, setBaseId] = useState(editing?.base.item_id || initial?.baseId || "");
  const [topId, setTopId] = useState(editing?.top.item_id || initial?.topId || "");
  const [verdict, setVerdict] = useState<PairVerdict>(editing?.verdict || "testing");
  const [when, setWhen] = useState<WearTime | "">(editing?.when || "");
  const [note, setNote] = useState(editing?.note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Shelf perfumes, plus the two in the pairing being edited even if finished or removed.
  const options = items
    .filter((i) => i.category === "fragrance" && isActive(i) && i.subcategory !== "deodorant")
    .map((i) => ({ id: i.item_id, name: i.display_name, note: "" }));
  if (editing) {
    for (const [id, name, status] of [
      [editing.base.item_id, editing.base.display_name, isActive(editing.base) ? "on shelf" : "finished"],
      [editing.top.item_id, editing.top.name, editing.top.status],
    ])
      if (!options.some((o) => o.id === id)) options.push({ id, name, note: status === "gone" ? "removed" : "finished" });
  }
  const name = (id: string) => options.find((o) => o.id === id)?.name || "";

  async function save() {
    setError("");
    setBusy(true);
    try {
      const changed = savePairing(items, { baseId, topId, verdict, when, note }, editing);
      await onSave(changed, `${name(baseId)} + ${name(topId)} ${editing ? "saved" : "added"}.`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const picker = (legend: string, value: string, other: string, set: (id: string) => void) => (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choice-chips">
        {options.map((o) => (
          <button
            type="button"
            key={o.id}
            aria-pressed={value === o.id}
            disabled={o.id === other || (!!o.note && !editing)}
            className={value === o.id ? "choice-chip chosen" : "choice-chip"}
            onClick={() => set(o.id)}
          >
            {o.name}
            {o.note && <small> {o.note}</small>}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <Sheet
      title={editing ? "Edit pairing" : "New pairing"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="primary" onClick={() => void save()} disabled={busy || !baseId || !topId}>
            <Icon name="check" /> {editing ? "Save pairing" : "Add pairing"}
          </button>
        </>
      }
    >
      <div className="fields">
        {picker("Spray first (base)", baseId, topId, setBaseId)}
        {picker("Then on top", topId, baseId, setTopId)}
        {baseId && topId && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setBaseId(topId);
              setTopId(baseId);
            }}
          >
            <Icon name="shuffle" /> Swap order
          </button>
        )}
        <fieldset>
          <legend>How did it go?</legend>
          <div className="choice-chips">
            {verdicts.map((v) => (
              <button
                type="button"
                key={v}
                aria-pressed={verdict === v}
                className={verdict === v ? "choice-chip chosen" : "choice-chip"}
                onClick={() => setVerdict(v)}
              >
                {verdictLabels[v]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Best for</legend>
          <div className="choice-chips">
            {(["", ...wearTimes] as const).map((t) => (
              <button
                type="button"
                key={t || "any"}
                aria-pressed={when === t}
                className={when === t ? "choice-chip chosen" : "choice-chip"}
                onClick={() => setWhen(t)}
              >
                {t ? wearTimeLabels[t] : "Any time"}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Your notes
          <textarea
            rows={4}
            maxLength={NOTE_MAX}
            value={note}
            placeholder="Sprays of each, how the opening and dry-down smelled, how long it lasted, compliments…"
            onChange={(e) => setNote(e.target.value)}
          />
          <small className="muted">
            {note.length}/{NOTE_MAX}
          </small>
        </label>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
