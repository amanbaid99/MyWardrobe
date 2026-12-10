import { useState } from "react";
import { BulkEdit } from "./BulkEdit";
import {
  closetCategories,
  groupsOf,
  isActive,
  isArchived,
  labels,
  singular,
  wearGroups,
  wearLabels,
  type BulkChange,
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
  onBulk,
}: {
  items: Item[];
  onOpen: (item: Item) => void;
  onAdd: (category?: Category) => void;
  onFavourite?: (item: Item) => void;
  /** Saves one change to several pieces. Select mode is hidden without it. */
  onBulk?: (targets: Item[], change: BulkChange) => Promise<void>;
}) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editingMany, setEditingMany] = useState(false);
  const [busy, setBusy] = useState(false);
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
  const picked = clothes.filter((i) => selected.has(i.item_id) && i.lifecycle_status !== "wanted");
  const allShown = shown.length > 0 && shown.every((i) => selected.has(i.item_id));
  const toggle = (item: Item) =>
    setSelected((p) => {
      const next = new Set(p);
      if (next.has(item.item_id)) next.delete(item.item_id);
      else next.add(item.item_id);
      return next;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
    setEditingMany(false);
  };
  async function bulk(change: BulkChange) {
    if (!onBulk) return;
    await onBulk(picked, change);
    stopSelecting();
  }
  // Archiving many at once is one tap; it can be undone with Restore.
  async function bulkStatus(status: "active" | "archived") {
    setBusy(true);
    try {
      await bulk({ lifecycle_status: status });
    } catch {
      // The app shows the error; keep the selection so it can be retried.
    } finally {
      setBusy(false);
    }
  }
  const tile = (i: Item) => (
    <Tile
      key={i.item_id}
      item={i}
      onOpen={onOpen}
      onFavourite={onFavourite}
      selected={selected.has(i.item_id)}
      onSelect={selecting ? toggle : undefined}
    />
  );
  const viewingArchived = filter === "archived";
  const anyArchived = picked.some((i) => i.lifecycle_status === "archived");
  const anyActive = picked.some((i) => i.lifecycle_status === "active");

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
        {onBulk && active.length + archived.length > 0 && (
          <button
            className={selecting ? "chip on" : "chip"}
            aria-pressed={selecting}
            onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
          >
            <Icon name="select" /> {selecting ? "Done" : "Select"}
          </button>
        )}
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
                  .map(tile)}
              </div>
            </section>
          ))
      ) : (
        <div className="grid">
          {shown.map(tile)}
        </div>
      )}
      {selecting && (
        <div className="bulk-bar" role="toolbar" aria-label="Selected pieces">
          <span className="bulk-count" role="status">
            {picked.length ? `${picked.length} selected` : "Tap pieces to select"}
          </span>
          <button
            className="ghost"
            disabled={!shown.length}
            onClick={() =>
              setSelected((p) => {
                const next = new Set(p);
                for (const i of shown) if (allShown) next.delete(i.item_id);
                else next.add(i.item_id);
                return next;
              })
            }
          >
            {allShown ? "Unselect all" : "Select all"}
          </button>
          <button className="secondary" disabled={!picked.length || busy} onClick={() => setEditingMany(true)}>
            <Icon name="edit" /> Edit
          </button>
          {(viewingArchived ? anyArchived : !anyActive && anyArchived) ? (
            <button className="secondary" disabled={busy} onClick={() => bulkStatus("active")}>
              Restore
            </button>
          ) : (
            <button className="secondary" disabled={!anyActive || busy} onClick={() => bulkStatus("archived")}>
              <Icon name="archive" /> Archive
            </button>
          )}
        </div>
      )}
      {editingMany && (
        <BulkEdit items={picked} favourites={!!onFavourite} onApply={bulk} onClose={() => setEditingMany(false)} />
      )}
    </section>
  );
}
