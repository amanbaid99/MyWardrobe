import { useState } from "react";
import {
  formatPrice,
  isActive,
  isWanted,
  nice,
  safeLink,
  sortWants,
  type Category,
  type Item,
} from "./domain";
import { Garment } from "./Garment";
import { Icon } from "./Icon";
import { ChipRow, tint } from "./ui";

/** Items you want to buy. "Bought it" moves an entry into the closet with its details. */
export function BuyList({
  items,
  enabled,
  onOpen,
  onAdd,
  onBought,
}: {
  items: Item[];
  enabled: boolean;
  onOpen: (item: Item) => void;
  onAdd: (category?: Category) => void;
  onBought: (item: Item) => void;
}) {
  const [filter, setFilter] = useState("all");
  const wants = items.filter(isWanted);
  const clothes = wants.filter((i) => i.category !== "fragrance");
  const perfumes = wants.filter((i) => i.category === "fragrance");
  const shown = sortWants(
    filter === "clothes"
      ? clothes
      : filter === "perfumes"
        ? perfumes
        : filter === "high"
          ? wants.filter((i) => i.want_priority === "high")
          : wants,
  );
  const total = shown.reduce((sum, i) => sum + (i.want_price || 0), 0);
  const unpriced = shown.filter((i) => i.want_price == null).length;
  const owned = items.filter(isActive);
  const similar = (w: Item) =>
    owned.filter(
      (o) =>
        o.category === w.category &&
        o.subcategory === w.subcategory &&
        o.primary_colour === w.primary_colour,
    );

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>Buy list</h1>
          <p className="muted">
            {wants.length} {wants.length === 1 ? "thing" : "things"} you want
            {total > 0 &&
              ` · ${formatPrice(total)}${unpriced ? ` + ${unpriced} unpriced` : ""}${filter !== "all" ? " in this view" : ""}`}
          </p>
        </div>
        <button className="primary" onClick={() => onAdd()} disabled={!enabled}>
          <Icon name="plus" /> Add to buy list
        </button>
      </header>
      {!enabled ? (
        <p className="notice">
          The buy list turns on after a one-time database update.
        </p>
      ) : wants.length === 0 ? (
        <div className="empty">
          <Icon name="bag" />
          <h2>Nothing on your list yet</h2>
          <p className="muted">
            Note pieces or perfumes you want, with the price and where to get
            them. When you buy one, it moves straight into your closet.
          </p>
          <button className="primary" onClick={() => onAdd()}>
            <Icon name="plus" /> Add something you want
          </button>
        </div>
      ) : (
        <>
          <ChipRow
            label="Filter buy list"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: wants.length },
              {
                value: "high",
                label: "Must have",
                count: wants.filter((i) => i.want_priority === "high").length,
              },
              ...(clothes.length
                ? [
                    {
                      value: "clothes",
                      label: "Clothes",
                      count: clothes.length,
                    },
                  ]
                : []),
              ...(perfumes.length
                ? [
                    {
                      value: "perfumes",
                      label: "Perfumes",
                      count: perfumes.length,
                    },
                  ]
                : []),
            ]}
          />
          {shown.length === 0 ? (
            <div className="empty small">
              <p className="muted">Nothing here.</p>
            </div>
          ) : (
            <div className="want-list">
              {shown.map((w) => {
                const link = safeLink(w.want_link);
                const twins = similar(w);
                return (
                  <article key={w.item_id} className="want" style={tint(w)}>
                    <button
                      className="want-hit"
                      onClick={() => onOpen(w)}
                      aria-label={`Open ${w.display_name}`}
                    >
                      <span className="want-art">
                        <Garment item={w} />
                      </span>
                      <span className="want-text">
                        <span className="tile-sub">
                          {[w.brand, nice(w.subcategory)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <span className="tile-name">{w.display_name}</span>
                        <span className="want-meta">
                          {w.want_price != null && (
                            <b>{formatPrice(w.want_price)}</b>
                          )}
                          <span
                            className={`priority p-${w.want_priority || "medium"}`}
                          >
                            {w.want_priority === "high"
                              ? "Must have"
                              : w.want_priority === "low"
                                ? "Someday"
                                : "Want"}
                          </span>
                        </span>
                        {w.inspired_by && (
                          <span className={w.is_clone ? "badge clone" : "badge"}>
                            {w.is_clone ? "Clone of" : "Inspired by"} {w.inspired_by}
                          </span>
                        )}
                        {w.want_link && !link && (
                          <span className="muted small">{w.want_link}</span>
                        )}
                        {w.notes && (
                          <span className="muted small">{w.notes}</span>
                        )}
                        {twins.length > 0 && (
                          <span className="hint">
                            <Icon name="info" /> You already own{" "}
                            {twins.map((t) => t.display_name).join(", ")}
                          </span>
                        )}
                      </span>
                    </button>
                    <div className="want-actions">
                      {link && (
                        <a
                          className="ghost"
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Icon name="arrow" /> Shop
                        </a>
                      )}
                      <button className="secondary" onClick={() => onBought(w)}>
                        <Icon name="check" /> Bought it
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
