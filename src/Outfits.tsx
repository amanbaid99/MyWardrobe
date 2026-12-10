import { useMemo, useState } from "react";
import {
  clashes,
  forGroup,
  groupsOf,
  isActive,
  outfitItems,
  outfitPresets,
  picksFromIds,
  presetOutfit,
  shuffleOutfit,
  slotLabels,
  slots,
  type Item,
  type Outfit,
  type OutfitPreset,
  type Picks,
  type Slot,
  wearGroups,
  wearLabels,
} from "./domain";
import { Garment } from "./Garment";
import { Icon } from "./Icon";
import { purposeForOutfit, rankPerfumes, type ScentPurpose } from "./scent";
import { ChipRow, FlatLay, tint } from "./ui";

const occasionOptions = [
  { value: "any", label: "Any" },
  { value: "casual", label: "Casual" },
  { value: "smart", label: "Smart" },
  { value: "formal", label: "Formal" },
];

export function Outfits({
  items,
  outfits,
  savingEnabled,
  onSave,
  onDelete,
  onAdd,
}: {
  items: Item[];
  outfits: Outfit[];
  savingEnabled: boolean;
  onSave: (name: string, ids: string[]) => Promise<void>;
  onDelete: (outfit: Outfit) => Promise<void>;
  onAdd: () => void;
}) {
  const active = useMemo(() => items.filter(isActive), [items]);
  const [occasion, setOccasion] = useState("any");
  const [purpose, setPurpose] = useState("any");
  const purposes = wearGroups.filter((g) => active.some((i) => groupsOf(i).includes(g)));
  const pool = useMemo(() => forGroup(active, purpose), [active, purpose]);
  const [presetId, setPresetId] = useState("");
  const preset = outfitPresets.find((p) => p.id === presetId);
  const [picks, setPicks] = useState<Picks>({});
  const [locked, setLocked] = useState<Partial<Record<Slot, boolean>>>({});
  const [choosing, setChoosing] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const byId = new Map(items.map((i) => [i.item_id, i]));
  const chosen = Object.values(picks)
    .map((id) => byId.get(id!))
    .filter(Boolean) as Item[];
  const has = (c: Slot) => pool.some((i) => i.category === c);
  const owns = (c: Slot) => active.some((i) => i.category === c);
  const onePiece = !!picks.one_piece;
  // Optional slots stay hidden until you own something for them.
  const optional = (s: Slot) => (owns(s) ? [s] : []);
  // The canvas stacks what you wear top to bottom; extras sit on a side rail.
  const bodySlots: Slot[] = [...(onePiece ? (["one_piece"] as Slot[]) : (["top", "bottom"] as Slot[])), "shoes"];
  const railSlots: Slot[] = [...optional("outerwear"), ...optional("accessory"), ...optional("fragrance")];
  const layer = picks.outerwear ? byId.get(picks.outerwear) : undefined;
  const warnings = clashes(chosen);
  const enough = active.filter((i) => i.category !== "fragrance").length >= 2;

  function shuffle(withPreset: OutfitPreset | undefined = preset, from: Item[] = pool) {
    const keep: Picks = {};
    for (const s of Object.keys(locked) as Slot[]) if (locked[s] && picks[s]) keep[s] = picks[s];
    const next = withPreset ? presetOutfit(from, withPreset, keep) : shuffleOutfit(from, occasion, keep);
    // The scent comes from the perfume ranking for this outfit's purpose,
    // picking among the top three so shuffling still gives variety.
    if (!keep.fragrance) {
      const top = scentRanking(from, withPreset).slice(0, 3);
      if (top.length) next.fragrance = top[Math.floor(Math.random() * top.length)].item.item_id;
    }
    setPicks(next);
    setMessage("");
  }
  function scentRanking(from: Item[] = pool, withPreset: OutfitPreset | undefined = preset) {
    const moment = withPreset ? (withPreset.scent as ScentPurpose) : purposeForOutfit(purpose);
    return rankPerfumes(from, { now: new Date(), purpose: moment });
  }
  /** Applies a preset: sets the purpose and occasion chips, then builds a look right away. */
  function choosePreset(id: string) {
    const next = id === presetId ? undefined : outfitPresets.find((p) => p.id === id);
    setPresetId(next?.id || "");
    if (!next) return;
    // Use the preset's purpose only if pieces are tagged for it; otherwise dress from everything.
    const tagged = forGroup(active, next.purpose);
    const complete =
      tagged.some((i) => i.category === "shoes") &&
      (tagged.some((i) => i.category === "one_piece") ||
        (tagged.some((i) => i.category === "top") && tagged.some((i) => i.category === "bottom")));
    const nextPurpose = next.purpose !== "any" && purposes.includes(next.purpose) && complete ? next.purpose : "any";
    setPurpose(nextPurpose);
    setOccasion(next.occasion);
    shuffle(next, forGroup(active, nextPurpose));
  }
  function choose(slot: Slot, id: string | null) {
    setPicks((p) => {
      const next = { ...p };
      if (id) next[slot] = id;
      else delete next[slot];
      if (slot === "one_piece" && id) {
        delete next.top;
        delete next.bottom;
      }
      if ((slot === "top" || slot === "bottom") && id) delete next.one_piece;
      return next;
    });
    setLocked((l) => ({ ...l, [slot]: !!id }));
    setChoosing(null);
  }
  async function save() {
    if (!chosen.length) return;
    setBusy(true);
    setMessage("");
    try {
      await onSave(name.trim() || "Untitled look", chosen.map((i) => i.item_id));
      setName("");
      setMessage("Outfit saved.");
    } catch (e) {
      setMessage((e as Error).message || "Could not save this outfit.");
    } finally {
      setBusy(false);
    }
  }

  function renderSlot(slot: Slot, where: "body" | "rail") {
    const item = picks[slot] ? byId.get(picks[slot]!) : undefined;
    const available = has(slot);
    // A chosen layer is drawn over the top and opened down the middle, like a jacket worn open.
    const worn = where === "body" && slot === "top" && layer;
    return (
      <div
        key={slot}
        className={`slot slot-${slot} ${where}${item ? " filled" : ""}${worn ? " worn" : ""}`}
        style={where === "rail" && item ? tint(item) : undefined}
      >
        <button
          className="slot-hit"
          disabled={!available}
          onClick={() => setChoosing(choosing === slot ? null : slot)}
          aria-expanded={choosing === slot}
          aria-label={item ? `${slotLabels[slot]}: ${item.display_name}. Change` : `Choose ${slotLabels[slot].toLowerCase()}`}
        >
          {worn && (
            <span className="slot-art layer-over" aria-hidden="true">
              <Garment item={layer} />
            </span>
          )}
          {item ? (
            <span className="slot-art">
              <Garment item={item} />
            </span>
          ) : (
            <span className="slot-empty">
              <Icon name="plus" />
              {available
                ? slotLabels[slot]
                : owns(slot)
                  ? `No ${slotLabels[slot].toLowerCase()} for ${wearLabels[purpose].toLowerCase()}`
                  : `No ${slotLabels[slot].toLowerCase()} yet`}
            </span>
          )}
          {where === "rail" && item && <span className="slot-name">{item.display_name}</span>}
        </button>
        {item && (
          <button
            className={locked[slot] ? "lock on" : "lock"}
            aria-pressed={!!locked[slot]}
            aria-label={locked[slot] ? `Unlock ${slotLabels[slot].toLowerCase()}` : `Keep ${slotLabels[slot].toLowerCase()} when shuffling`}
            onClick={() => setLocked((l) => ({ ...l, [slot]: !l[slot] }))}
          >
            <Icon name={locked[slot] ? "lock" : "unlock"} />
          </button>
        )}
      </div>
    );
  }

  const candidates = !choosing
    ? []
    : choosing === "fragrance"
      ? (() => {
          // Best match for this outfit first; deodorants and empty bottles stay at the end.
          const ranked = scentRanking().map((r) => r.item);
          return [...ranked, ...pool.filter((i) => i.category === "fragrance" && !ranked.includes(i))];
        })()
      : pool.filter((i) => i.category === choosing);

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>Outfits</h1>
          <p className="muted">
            {outfits.length} saved {outfits.length === 1 ? "look" : "looks"}
          </p>
        </div>
      </header>
      {!enough ? (
        <div className="empty">
          <Icon name="outfits" />
          <h2>Add a few pieces first</h2>
          <p className="muted">A top, a bottom and some shoes are enough to start putting looks together.</p>
          <button className="primary" onClick={onAdd}>
            <Icon name="plus" /> Add a piece
          </button>
        </div>
      ) : (
        <div className="outfits-layout">
          <section className="builder" aria-label="Outfit builder">
            <ChipRow
              label="Dress for"
              options={outfitPresets.map((p) => ({ value: p.id, label: p.label }))}
              value={presetId}
              onChange={choosePreset}
            />
            {preset && (
              <p className="preset-hint" role="status">
                {preset.hint} Tap {preset.label} again to clear.
              </p>
            )}
            {purposes.length > 0 && (
              <ChipRow
                label="Outfit for"
                options={[
                  { value: "any", label: "Anything" },
                  ...purposes.map((g) => ({ value: g, label: wearLabels[g] })),
                ]}
                value={purpose}
                onChange={(v) => {
                  setPurpose(v);
                  setPresetId("");
                }}
              />
            )}
            <div className="builder-top">
              <ChipRow
                label="Occasion"
                options={occasionOptions}
                value={occasion}
                onChange={(v) => {
                  setOccasion(v);
                  setPresetId("");
                }}
              />
              {has("one_piece") && (
                <button
                  className="chip"
                  aria-pressed={onePiece}
                  onClick={() => (onePiece ? choose("one_piece", null) : setChoosing("one_piece"))}
                >
                  {onePiece ? "Use top + bottom" : "Use a one-piece"}
                </button>
              )}
            </div>
            <div className="canvas">
              <div className={`body-stack${onePiece ? " one-piece" : ""}`} aria-label="Outfit preview">
                {bodySlots.map((slot) => renderSlot(slot, "body"))}
              </div>
              {railSlots.length > 0 && (
                <div className="rail">{railSlots.map((slot) => renderSlot(slot, "rail"))}</div>
              )}
            </div>
            {chosen.length > 0 && (
              <p className="outfit-caption">
                {slots
                  .map((sl) => (picks[sl] ? byId.get(picks[sl]!) : undefined))
                  .filter(Boolean)
                  .map((i) => i!.display_name)
                  .join(" · ")}
              </p>
            )}
            {choosing && (
              <div className="picker" role="group" aria-label={`Choose ${slotLabels[choosing].toLowerCase()}`}>
                <button className="pick none" onClick={() => choose(choosing, null)}>
                  None
                </button>
                {candidates.map((i) => (
                  <button
                    key={i.item_id}
                    className={picks[choosing] === i.item_id ? "pick on" : "pick"}
                    style={tint(i)}
                    onClick={() => choose(choosing, i.item_id)}
                  >
                    <span className="pick-art">
                      <Garment item={i} />
                    </span>
                    <span>{i.display_name}</span>
                  </button>
                ))}
              </div>
            )}
            {warnings.length > 0 && (
              <p className="hint">
                <Icon name="info" /> {warnings.join(" · ")}. Fine if that's the look you want.
              </p>
            )}
            <div className="builder-actions">
              <button className="secondary" onClick={() => shuffle()}>
                <Icon name="shuffle" /> {chosen.length ? "Shuffle" : "Suggest an outfit"}
              </button>
              {chosen.length > 0 && (
                <button
                  className="ghost"
                  onClick={() => {
                    setPicks({});
                    setLocked({});
                    setMessage("");
                  }}
                >
                  Clear
                </button>
              )}
            </div>
            {chosen.length > 0 && (
              <div className="save-row">
                <input
                  aria-label="Outfit name"
                  placeholder="Name this look, e.g. Friday dinner"
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!savingEnabled}
                />
                <button className="primary" onClick={save} disabled={busy || !savingEnabled}>
                  {busy ? "Saving…" : "Save look"}
                </button>
              </div>
            )}
            {!savingEnabled && chosen.length > 0 && (
              <p className="hint">Saving looks turns on after a one-time database update.</p>
            )}
            {message && (
              <p className="hint" role="status">
                {message}
              </p>
            )}
          </section>
          <section className="saved" aria-label="Saved looks">
            <h2>Saved looks</h2>
            {outfits.length === 0 ? (
              <p className="muted">Looks you save show up here so you can reuse them later.</p>
            ) : (
              <div className="outfit-grid">
                {outfits.map((o) => {
                  const pieces = outfitItems(items, o.item_ids);
                  const missing = o.item_ids.length - pieces.length;
                  return (
                    <article key={o.outfit_id} className="outfit-card">
                      <button
                        className="outfit-hit"
                        aria-label={`Open ${o.name}`}
                        onClick={() => {
                          const p = picksFromIds(items, o.item_ids);
                          setPicks(p);
                          setLocked(Object.fromEntries(Object.keys(p).map((k) => [k, true])));
                          setName("");
                          setMessage(`Loaded “${o.name}”. Unlock pieces and shuffle to riff on it.`);
                          window.scrollTo?.({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <FlatLay items={pieces} small />
                        <span className="tile-name">{o.name}</span>
                        <span className="tile-sub">
                          {pieces.length} {pieces.length === 1 ? "piece" : "pieces"}
                          {missing > 0 && ` · ${missing} removed`}
                        </span>
                      </button>
                      <button
                        className="icon-button delete"
                        aria-label={`Delete ${o.name}`}
                        onClick={() => {
                          if (confirm(`Delete the look “${o.name}”? Your pieces stay in your closet.`)) void onDelete(o);
                        }}
                      >
                        <Icon name="trash" />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
