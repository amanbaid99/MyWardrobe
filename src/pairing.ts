import { isActive, type Item, type LayerRef, type PairVerdict } from "./domain.ts";
import { timesOf, wearTimes, type WearTime } from "./scent.ts";

/*
 * Perfume pairings. A pairing is stored as a `layer_with` entry on the base
 * perfume (the one sprayed first), carrying the owner's verdict, when it suits
 * and a note. No extra table is needed, and the partner's name is kept so the
 * pairing survives when the top perfume is finished or deleted.
 */

export const verdicts: PairVerdict[] = ["keep", "testing", "skip"];
export const verdictLabels: Record<PairVerdict, string> = {
  keep: "Works",
  testing: "Testing",
  skip: "Didn't work",
};
export const NOTE_MAX = 300;
/** Mirrors the database check on wardrobe.items.layer_with. */
const LAYER_MAX_CHARS = 4000;
const LAYER_MAX_ENTRIES = 20;

export type PartnerStatus = "on shelf" | "finished" | "gone";
export type Pairing = {
  /** Order-free key for the two perfumes. */
  key: string;
  base: Item;
  top: { item_id: string; name: string; item?: Item; status: PartnerStatus };
  verdict: PairVerdict;
  when: WearTime | "";
  note: string;
};
export type PairingDraft = {
  baseId: string;
  topId: string;
  verdict: PairVerdict;
  when: WearTime | "";
  note: string;
};

const pairKey = (a: string, b: string) => [a, b].sort().join("|");
const isPerfume = (i: Item) => i.category === "fragrance" && i.lifecycle_status !== "wanted";
const verdictOf = (ref: LayerRef): PairVerdict =>
  verdicts.includes(ref.verdict as PairVerdict) ? (ref.verdict as PairVerdict) : "keep";
const whenOf = (ref: LayerRef): WearTime | "" =>
  wearTimes.includes(ref.when as WearTime) ? (ref.when as WearTime) : "";

function statusOf(match?: Item): PartnerStatus {
  if (!match || match.lifecycle_status === "wanted") return "gone";
  return isActive(match) ? "on shelf" : "finished";
}

/**
 * Every pairing on the shelf, once each. Older notes saved on both perfumes
 * collapse into one; the entry with a note or verdict wins.
 */
export function pairingsOf(items: Item[]): Pairing[] {
  const found = new Map<string, Pairing>();
  for (const base of items.filter(isPerfume)) {
    for (const ref of base.layer_with || []) {
      if (!ref?.item_id || ref.item_id === base.item_id) continue;
      const match = items.find((i) => i.item_id === ref.item_id);
      const pairing: Pairing = {
        key: pairKey(base.item_id, ref.item_id),
        base,
        top: { item_id: ref.item_id, name: match?.display_name || ref.name, item: match, status: statusOf(match) },
        verdict: verdictOf(ref),
        when: whenOf(ref),
        note: ref.note || "",
      };
      const seen = found.get(pairing.key);
      const richer = (p: Pairing) => (p.note ? 2 : 0) + (p.verdict !== "keep" || p.when ? 1 : 0);
      if (!seen || richer(pairing) > richer(seen)) found.set(pairing.key, pairing);
    }
  }
  const order = { keep: 0, testing: 1, skip: 2 };
  return [...found.values()].sort(
    (a, b) =>
      order[a.verdict] - order[b.verdict] ||
      a.base.display_name.localeCompare(b.base.display_name) ||
      a.top.name.localeCompare(b.top.name),
  );
}

/** Pairings that involve this perfume, from either side. */
export function pairingsFor(perfume: Item, pairings: Pairing[]) {
  return pairings
    .filter((p) => p.base.item_id === perfume.item_id || p.top.item_id === perfume.item_id)
    .map((p) => {
      const isBase = p.base.item_id === perfume.item_id;
      return {
        ...p,
        partnerName: isBase ? p.top.name : p.base.display_name,
        partnerStatus: isBase ? p.top.status : statusOf(p.base),
      };
    });
}

export type Role = "pairs" | "testing" | "alone";
export const roleLabels: Record<Role, string> = {
  pairs: "Layers well",
  testing: "Being tested",
  alone: "Wear alone",
};
/** A perfume with a working pairing layers well; one with only tests is being tested; the rest are worn alone. */
export function roleOf(perfume: Item, pairings: Pairing[]): Role {
  const mine = pairingsFor(perfume, pairings);
  if (mine.some((p) => p.verdict === "keep")) return "pairs";
  if (mine.some((p) => p.verdict === "testing")) return "testing";
  return "alone";
}

/** Shelf grouped by when each perfume is worn; a perfume can sit in several groups. */
export function groupByWhen(perfumes: Item[]) {
  const groups = wearTimes.map((t) => ({ key: t as string, items: perfumes.filter((p) => timesOf(p).includes(t)) }));
  groups.push({ key: "unset", items: perfumes.filter((p) => timesOf(p).length === 0) });
  return groups.filter((g) => g.items.length > 0);
}

const without = (item: Item, otherId: string): LayerRef[] =>
  (item.layer_with || []).filter((r) => r.item_id !== otherId);

/**
 * Items whose `layer_with` changes when a pairing is saved. Any older link
 * between the same two perfumes (in either direction) is replaced, and so is
 * the pairing being edited, so a pair is only ever stored once.
 */
export function savePairing(items: Item[], draft: PairingDraft, editing?: Pairing | null): Item[] {
  const base = items.find((i) => i.item_id === draft.baseId);
  const top = items.find((i) => i.item_id === draft.topId);
  // A pairing whose top bottle was deleted can still be edited by its saved name.
  const topName = top?.display_name || (editing?.top.item_id === draft.topId ? editing.top.name : "");
  if (!base || !topName) throw new Error("Choose two perfumes.");
  if (base.item_id === draft.topId) throw new Error("Choose two different perfumes.");
  const note = draft.note.trim();
  if (note.length > NOTE_MAX) throw new Error(`Keep the note under ${NOTE_MAX} characters.`);
  const key = pairKey(base.item_id, draft.topId);
  if (editing?.key !== key && pairingsOf(items).some((p) => p.key === key))
    throw new Error(`You already have ${base.display_name} + ${topName}. Edit that pairing instead.`);

  const changed = new Map<string, Item>();
  const current = (id: string) => changed.get(id) || items.find((i) => i.item_id === id);
  const unlink = (aId: string, bId: string) => {
    for (const [from, to] of [
      [aId, bId],
      [bId, aId],
    ]) {
      const item = current(from);
      if (item && (item.layer_with || []).some((r) => r.item_id === to))
        changed.set(from, { ...item, layer_with: without(item, to) });
    }
  };
  if (editing) unlink(editing.base.item_id, editing.top.item_id);
  unlink(base.item_id, draft.topId);

  const ref: LayerRef = { item_id: draft.topId, name: topName, verdict: draft.verdict };
  if (draft.when) ref.when = draft.when;
  if (note) ref.note = note;
  const latest = current(base.item_id)!;
  const layer_with = [...(latest.layer_with || []), ref];
  if (layer_with.length > LAYER_MAX_ENTRIES || JSON.stringify(layer_with).length > LAYER_MAX_CHARS)
    throw new Error(`${base.display_name} has too many pairings or long notes. Shorten a note or remove a pairing.`);
  changed.set(base.item_id, { ...latest, layer_with });
  return [...changed.values()];
}

/** Items whose `layer_with` changes when a pairing is deleted (both directions). */
export function deletePairing(items: Item[], pairing: Pairing): Item[] {
  const a = pairing.base.item_id;
  const b = pairing.top.item_id;
  return items
    .filter((i) => (i.item_id === a && (i.layer_with || []).some((r) => r.item_id === b)) || (i.item_id === b && (i.layer_with || []).some((r) => r.item_id === a)))
    .map((i) => ({ ...i, layer_with: without(i, i.item_id === a ? b : a) }));
}
