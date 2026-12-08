import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Garment, garmentFill } from "./Garment";
import { Icon } from "./Icon";
import { nice, slots, type Item } from "./domain";

export const tint = (item: Pick<Item, "primary_colour">) =>
  ({ "--tint": garmentFill(item) }) as CSSProperties;

/** Modal panel: a bottom sheet on phones, a centred dialog on desktop. */
export function Sheet({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "sheet wide" : "sheet"}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <header className="sheet-head">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <div className="sheet-body">{children}</div>
      {footer && <footer className="sheet-foot">{footer}</footer>}
    </dialog>
  );
}

export function FavouriteButton({
  item,
  onToggle,
}: {
  item: Item;
  onToggle?: (item: Item) => void;
}) {
  if (!onToggle) return null;
  return (
    <button
      type="button"
      className={item.favourite ? "fav on" : "fav"}
      aria-label={item.favourite ? `Remove ${item.display_name} from favourites` : `Add ${item.display_name} to favourites`}
      aria-pressed={!!item.favourite}
      onClick={(e) => {
        e.stopPropagation();
        onToggle(item);
      }}
    >
      <Icon name="heart" filled={!!item.favourite} />
    </button>
  );
}

export function Tile({
  item,
  onOpen,
  onFavourite,
  sub,
}: {
  item: Item;
  onOpen: (item: Item) => void;
  onFavourite?: (item: Item) => void;
  sub?: string;
}) {
  return (
    <article className="tile" style={tint(item)}>
      <button className="tile-hit" onClick={() => onOpen(item)} aria-label={`Open ${item.display_name}`}>
        <span className="tile-art">
          <Garment item={item} />
        </span>
        <span className="tile-name">{item.display_name}</span>
        <span className="tile-sub">{sub ?? nice(item.subcategory)}</span>
      </button>
      <FavouriteButton item={item} onToggle={onFavourite} />
    </article>
  );
}

/** A saved outfit drawn as worn: layer over top, then bottom and shoes; perfume and accessories at the side. */
export function FlatLay({ items, small = false }: { items: Item[]; small?: boolean }) {
  const of = (c: string) => items.find((i) => i.category === c);
  const top = of("top");
  const layer = of("outerwear");
  const onePiece = of("one_piece");
  const bottom = of("bottom");
  const shoes = of("shoes");
  const extras = items.filter((i) => i.category === "accessory" || i.category === "fragrance");
  const art = (i: Item, cls = "lay-art") => (
    <span className={cls}>
      <Garment item={i} />
    </span>
  );
  return (
    <div className={`flatlay${small ? " small" : ""}`}>
      <div className="flatlay-body">
        {!onePiece && (top || layer) && (
          <span className={`lay lay-top${top && layer ? " worn" : ""}`}>
            {top && art(top)}
            {layer && art(layer, top ? "lay-art layer-over" : "lay-art")}
          </span>
        )}
        {onePiece ? (
          <span className="lay lay-one_piece">{art(onePiece)}</span>
        ) : (
          bottom && <span className="lay lay-bottom">{art(bottom)}</span>
        )}
        {shoes && <span className="lay lay-shoes">{art(shoes)}</span>}
      </div>
      {extras.length > 0 && (
        <div className="flatlay-side">
          {extras.map((i) => (
            <span key={i.item_id} className="lay-extra" title={i.display_name}>
              <Garment item={i} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function Stars({
  value,
  onChange,
}: {
  value: number | null | undefined;
  onChange?: (v: number | null) => void;
}) {
  const v = value || 0;
  if (!onChange)
    return (
      <span className="stars" aria-label={v ? `${v} out of 5` : "Not rated"}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= v ? "on" : ""}>
            <Icon name="star" filled={n <= v} />
          </span>
        ))}
      </span>
    );
  return (
    <div className="stars input" role="group" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          className={n <= v ? "on" : ""}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          aria-pressed={n === v}
          onClick={() => onChange(n === v ? null : n)}
        >
          <Icon name="star" filled={n <= v} />
        </button>
      ))}
    </div>
  );
}

export function ChipRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string; count?: number; icon?: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="chip-row" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          className={value === o.value ? "chip on" : "chip"}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <Icon name={o.icon} filled={o.icon === "heart"} />}
          {o.label}
          {o.count !== undefined && <small>{o.count}</small>}
        </button>
      ))}
    </div>
  );
}

/** A switch between views of the same page, visually distinct from filter chips. */
export function Segmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string; count?: number }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label} style={{ "--segments": options.length } as CSSProperties}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={value === o.value ? "on" : ""}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {!!o.count && <small>{o.count}</small>}
        </button>
      ))}
    </div>
  );
}

type FilterGroup = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; count?: number; icon?: string }[];
  /** Tapping the chosen chip again clears the group. */
  toggle?: boolean;
};
/** Filters in labelled groups; a choice in each group, combined. */
export function FilterBar({ label, groups, onClear }: { label: string; groups: FilterGroup[]; onClear?: () => void }) {
  return (
    <div className="filter-bar" role="group" aria-label={label}>
      {onClear && (
        <button className="filter-clear" onClick={onClear}>
          <Icon name="close" /> Clear
        </button>
      )}
      {groups
        .filter((g) => g.options.length > 0)
        .map((g) => (
          <div key={g.label} className="filter-group" role="group" aria-label={g.label}>
            <span className="filter-label" aria-hidden="true">
              {g.label}
            </span>
            {g.options.map((o) => {
              const on = g.value === o.value;
              return (
                <button
                  key={o.value}
                  className={on ? "chip on" : "chip"}
                  aria-pressed={on}
                  disabled={!on && o.count === 0}
                  onClick={() => g.onChange(on && g.toggle ? "" : o.value)}
                >
                  {o.icon && <Icon name={o.icon} filled={o.icon === "heart"} />}
                  {o.label}
                  {o.count !== undefined && <small>{o.count}</small>}
                </button>
              );
            })}
          </div>
        ))}
    </div>
  );
}
