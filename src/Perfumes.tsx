import { useState } from "react";
import { isActive, isArchived, type Item } from "./domain";
import { Garment } from "./Garment";
import { Icon } from "./Icon";
import { groupByWhen } from "./pairing";
import { timesOf, wearSections, wearTimeLabels } from "./scent";
import { FavouriteButton, Segmented, Stars, tint } from "./ui";
import { FragranceWheel } from "./Wheel";

export function perfumeLineage(p: Item) {
  if (!p.inspired_by) return "";
  return p.is_clone ? `Clone of ${p.inspired_by}` : `Inspired by ${p.inspired_by}`;
}

/** "list" groups the shelf by when each perfume is worn. */
type View = "list" | "wheel";

export function Perfumes({
  items,
  notesEnabled,
  onOpen,
  onAdd,
  onFavourite,
  shelfEnabled = false,
}: {
  items: Item[];
  notesEnabled: boolean;
  onOpen: (item: Item) => void;
  onAdd: () => void;
  onFavourite?: (item: Item) => void;
  /** Wear time, scent, bottle and wear log columns exist. */
  shelfEnabled?: boolean;
  now?: Date;
}) {
  const [view, setView] = useState<View>("list");
  const bottles = items.filter((i) => i.category === "fragrance");
  const all = bottles.filter(isActive);
  const finished = bottles.filter(isArchived);
  const byRating = (a: Item, b: Item) => (b.rating || 0) - (a.rating || 0) || a.display_name.localeCompare(b.display_name);
  const shown = [...all].sort(byRating);
  const finishedGroup = finished.length
    ? [{ key: "finished", title: "Finished", items: [...finished].sort(byRating) }]
    : [];

  const card = (p: Item) => (
    <PerfumeCard
      key={p.item_id}
      perfume={p}
      notesEnabled={notesEnabled}
      shelfEnabled={shelfEnabled}
      onOpen={onOpen}
      onFavourite={onFavourite}
    />
  );

  type Sub = { key: string; title: string; label: string; items: Item[] };
  type Group = { key: string; title: string; items: Item[]; subs?: Sub[] };
  const byWhen = shelfEnabled ? groupByWhen(shown) : [];
  const inTime = (t: string) => byWhen.find((g) => g.key === t)?.items || [];
  const groups: Group[] =
    view === "list"
      ? [
          ...(shelfEnabled
            ? [
                ...wearSections.map((sec) => {
                  const subs = sec.times
                    .map(({ time, label }) => ({ key: time, title: label, label: wearTimeLabels[time], items: inTime(time) }))
                    .filter((sub) => sub.items.length > 0);
                  // A section with one time (Gym) lists its bottles directly.
                  return sec.times.length === 1
                    ? { key: sec.key, title: sec.title, items: subs[0]?.items || [] }
                    : { key: sec.key, title: sec.title, items: [...new Set(subs.flatMap((sub) => sub.items))], subs };
                }),
                { key: "unset", title: "No wear time set", items: inTime("unset") },
              ].filter((g) => g.items.length > 0)
            : shown.length
              ? [{ key: "all", title: "On your shelf", items: shown }]
              : []),
          ...finishedGroup,
        ]
      : [];

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>Perfumes</h1>
          <p className="muted">
            {all.length} {all.length === 1 ? "bottle" : "bottles"}
          </p>
        </div>
        <button className="primary" onClick={onAdd}>
          <Icon name="plus" /> Add perfume
        </button>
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
            { value: "wheel", label: "Wheel" },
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
      ) : view === "wheel" ? (
        <FragranceWheel items={items} onOpen={onOpen} />
      ) : groups.length === 0 ? (
        <div className="empty small">
          <p className="muted">Nothing here yet.</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="group" aria-label={g.title}>
            <div className="group-head">
              <h2>
                {g.title} <small className="muted">{g.items.length}</small>
              </h2>
            </div>
            {g.subs ? (
              g.subs.map((sub) => (
                <section key={sub.key} className="subgroup" aria-label={sub.label}>
                  <h3>
                    {sub.title} <small className="muted">{sub.items.length}</small>
                  </h3>
                  <div className="perfume-list">{sub.items.map(card)}</div>
                </section>
              ))
            ) : (
              <div className="perfume-list">{g.items.map(card)}</div>
            )}
          </section>
        ))
      )}
    </section>
  );
}

/** A compact card: what it is, what it's based on, rating, size and when to wear it. Details live in the sheet. */
function PerfumeCard({
  perfume: p,
  notesEnabled,
  shelfEnabled,
  onOpen,
  onFavourite,
}: {
  perfume: Item;
  notesEnabled: boolean;
  shelfEnabled: boolean;
  onOpen: (item: Item) => void;
  onFavourite?: (item: Item) => void;
}) {
  const low = p.fill_level === "low" || p.fill_level === "empty";
  const size = shelfEnabled && p.bottle_ml ? `${Number(p.bottle_ml)} ml` : "";
  return (
    <article className={isActive(p) ? "perfume" : "perfume finished"} style={tint(p)}>
      <button className="perfume-hit" onClick={() => onOpen(p)} aria-label={`Open ${p.display_name}`}>
        <span className="perfume-art">
          <Garment item={p} />
        </span>
        <span className="perfume-text">
          {p.brand && <span className="tile-sub">{p.brand}</span>}
          <span className="perfume-name">{p.display_name}</span>
          {perfumeLineage(p) && <span className="lineage">{perfumeLineage(p)}</span>}
          <span className="perfume-meta">
            {notesEnabled && p.rating ? <Stars value={p.rating} /> : null}
            {size && <span>{size}</span>}
            {shelfEnabled && low && <span className="low">{p.fill_level === "empty" ? "Empty" : "Running low"}</span>}
            {isArchived(p) && <span>Finished</span>}
          </span>
          {shelfEnabled && timesOf(p).length > 0 && (
            <span className="scent-tags">
              {timesOf(p).map((t) => (
                <span key={t} className="when">
                  {wearTimeLabels[t]}
                </span>
              ))}
            </span>
          )}
        </span>
      </button>
      <FavouriteButton item={p} onToggle={onFavourite} />
    </article>
  );
}
