import { useState } from "react";
import {
  closetCategories,
  groupsOf,
  isActive,
  isArchived,
  labels,
  singular,
  wearGroups,
  wearLabels,
  type Category,
  type Item,
} from "./domain";
import { Icon } from "./Icon";
import { ChipRow, Tile } from "./ui";

export function Closet({
  items,
  onOpen,
  onAdd,
  onFavourite,
}: {
  items: Item[];
  onOpen: (item: Item) => void;
  onAdd: (category?: Category) => void;
  onFavourite?: (item: Item) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const clothes = items.filter((i) => i.category !== "fragrance");
  const active = clothes.filter(isActive);
  const archived = clothes.filter(isArchived);
  const count = (c: Category) => active.filter((i) => i.category === c).length;
  const looks =
    count("top") * count("bottom") * Math.max(1, count("shoes")) + count("one_piece") * Math.max(1, count("shoes"));

  const options = [
    { value: "all", label: "All", count: active.length },
    ...(onFavourite ? [{ value: "favourites", label: "Favourites", icon: "heart" }] : []),
    ...wearGroups
      .map((g) => ({ value: `for:${g}`, label: wearLabels[g], count: active.filter((i) => groupsOf(i).includes(g)).length }))
      .filter((o) => o.count > 0),
    ...closetCategories.filter((c) => count(c) > 0).map((c) => ({ value: c, label: labels[c], count: count(c) })),
    ...(archived.length ? [{ value: "archived", label: "Archived", count: archived.length }] : []),
  ];
  const q = query.trim().toLowerCase();
  const shown = (filter === "archived" ? archived : active)
    .filter((i) =>
      filter === "all" || filter === "archived"
        ? true
        : filter === "favourites"
          ? i.favourite
          : filter.startsWith("for:")
            ? groupsOf(i).includes(filter.slice(4))
            : i.category === filter,
    )
    .filter((i) => !q || `${i.display_name} ${i.subcategory} ${i.primary_colour} ${i.brand || ""}`.toLowerCase().includes(q));
  const grouped = filter === "all" && !q;

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>Closet</h1>
          <p className="muted">
            {active.length} {active.length === 1 ? "piece" : "pieces"}
            {looks > 0 && ` · ${looks.toLocaleString()} looks you could make`}
          </p>
        </div>
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            placeholder="Search your closet"
            aria-label="Search your closet"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </header>
      {active.length + archived.length > 0 && (
        <ChipRow label="Filter closet" options={options} value={filter} onChange={setFilter} />
      )}
      {active.length + archived.length === 0 ? (
        <div className="empty">
          <Icon name="hanger" />
          <h2>Start with a few key pieces</h2>
          <p className="muted">
            Snap a photo and the details are filled in for you. Only the details are kept, never the photo.
          </p>
          <button className="primary" onClick={() => onAdd()}>
            <Icon name="plus" /> Add your first piece
          </button>
        </div>
      ) : shown.length === 0 ? (
        <div className="empty small">
          <p className="muted">
            {filter === "favourites" ? "Tap the heart on a piece to keep it here." : "Nothing matches."}
          </p>
        </div>
      ) : grouped ? (
        closetCategories
          .filter((c) => count(c) > 0)
          .map((c) => (
            <section key={c} className="group">
              <div className="group-head">
                <h2>{labels[c]}</h2>
                <button className="link" onClick={() => onAdd(c)}>
                  <Icon name="plus" /> Add {singular[c].toLowerCase()}
                </button>
              </div>
              <div className="grid">
                {shown
                  .filter((i) => i.category === c)
                  .map((i) => (
                    <Tile key={i.item_id} item={i} onOpen={onOpen} onFavourite={onFavourite} />
                  ))}
              </div>
            </section>
          ))
      ) : (
        <div className="grid">
          {shown.map((i) => (
            <Tile key={i.item_id} item={i} onOpen={onOpen} onFavourite={onFavourite} />
          ))}
        </div>
      )}
    </section>
  );
}
