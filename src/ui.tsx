import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Garment, garmentFill } from "./Garment";
import { Icon } from "./Icon";
import { nice, slots, type Item } from "./domain";

export const tint = (item: Pick<Item, "primary_colour">) =>
  ({ "--tint": garmentFill(item.primary_colour) }) as CSSProperties;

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

/** Flat-lay of an outfit's pieces, arranged like clothes laid out on a bed. */
export function FlatLay({ items, small = false }: { items: Item[]; small?: boolean }) {
  const ordered = slots.flatMap((s) => items.filter((i) => i.category === s));
  const hasLayer = ordered.some((i) => i.category === "outerwear");
  return (
    <div className={`flatlay${hasLayer ? " layered" : ""}${small ? " small" : ""}`}>
      {ordered.map((i) => (
        <span key={i.item_id} className={`lay lay-${i.category}`} title={i.display_name}>
          <Garment item={i} />
        </span>
      ))}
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
