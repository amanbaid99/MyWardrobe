export const categories = [
  "top",
  "bottom",
  "one_piece",
  "outerwear",
  "shoes",
  "accessory",
  "fragrance",
] as const;
export type Category = (typeof categories)[number];

export type Item = {
  item_id: string;
  owner_user_id?: string;
  display_name: string;
  category: Category;
  subcategory: string;
  primary_colour: string;
  pattern: string;
  fit: string;
  formality: string;
  notes: string;
  lifecycle_status: "active" | "archived" | "wanted";
  created_at: string;
  season?: string;
  quantity?: number;
  usage_group?: string;
  /** Exact colour from the colour picker; primary_colour keeps the nearest named match. */
  colour_hex?: string | null;
  sleeve_length?: string;
  condition?: string;
  material?: string;
  garment_length?: string;
  style_tags?: string;
  // Added by the saved-outfits-and-perfume-notes migration.
  favourite?: boolean;
  brand?: string;
  inspired_by?: string;
  is_clone?: boolean;
  rating?: number | null;
  impression?: string;
  // Added by the perfume-layering migration. Names are stored so the note
  // survives when the other perfume is finished or deleted.
  layer_with?: LayerRef[];
  // Added by the buy-list migration; used while lifecycle_status is "wanted".
  want_price?: number | null;
  want_link?: string;
  want_priority?: string;
  // Added by the perfume-shelf migration.
  wear_time?: string;
  scent_tags?: string;
  bottle_ml?: number | null;
  fill_level?: string;
  /** Written only by wardrobe_log_wear; YYYY-MM-DD in the owner's local day. */
  last_worn_on?: string | null;
  wear_count?: number;
};
export type PairVerdict = "keep" | "testing" | "skip";
/**
 * A layering pairing, stored on the base perfume (sprayed first). Verdict,
 * when and note were added later; entries without a verdict count as "keep".
 */
export type LayerRef = { item_id: string; name: string; verdict?: PairVerdict; when?: string; note?: string };

export type Outfit = {
  outfit_id: string;
  name: string;
  item_ids: string[];
  created_at: string;
};

export const labels: Record<Category, string> = {
  top: "Tops",
  bottom: "Bottoms",
  one_piece: "Dresses & one-pieces",
  outerwear: "Layers",
  shoes: "Shoes",
  accessory: "Accessories",
  fragrance: "Perfumes",
};
export const singular: Record<Category, string> = {
  top: "Top",
  bottom: "Bottom",
  one_piece: "One-piece",
  outerwear: "Layer",
  shoes: "Shoes",
  accessory: "Accessory",
  fragrance: "Perfume",
};
/** Clothing categories shown in the Closet. Perfumes have their own tab. */
export const closetCategories = categories.filter((c) => c !== "fragrance");

export const subtypes: Record<Category, string[]> = {
  top: ["t-shirt", "shirt", "polo", "sweater", "hoodie", "kurta", "blouse", "vest"],
  bottom: ["trousers", "jeans", "shorts", "skirt"],
  one_piece: ["dress", "jumpsuit"],
  outerwear: ["jacket", "hoodie", "blazer", "coat", "cardigan"],
  shoes: ["sneakers", "loafers", "formal-shoes", "boots", "sandals", "heels", "flats", "slippers"],
  accessory: ["watch", "belt", "bag", "eyewear", "hat", "scarf", "socks"],
  fragrance: ["eau-de-parfum", "eau-de-toilette", "parfum", "extrait", "cologne", "body-mist", "attar", "deodorant"],
};

export const colours: Record<string, string> = {
  white: "#faf9f4",
  cream: "#e6dcc9",
  beige: "#d3bd98",
  light_grey: "#b6bab8",
  grey: "#979b9a",
  charcoal: "#555a59",
  black: "#303332",
  navy: "#343f56",
  blue: "#6386a3",
  light_blue: "#9bbbd4",
  green: "#7b8867",
  olive: "#80815b",
  sage: "#9ba88d",
  brown: "#927258",
  rust: "#a66245",
  maroon: "#753e4c",
  red: "#ab534c",
  pink: "#d5a4a4",
  lilac: "#b8a2ca",
  purple: "#9683aa",
  yellow: "#d4b967",
  pale_yellow: "#eadc9a",
  gold: "#c5a344",
  silver: "#b8bfc5",
  multicolour: "#a59a8c",
  unknown: "#c5c2bc",
};
export const patterns = ["solid", "striped", "checked", "other"];

/** The handful shown first; the rest sit behind "More colours". */
export const commonColours: Record<"clothes" | "fragrance", string[]> = {
  clothes: ["black", "white", "grey", "charcoal", "navy", "blue", "light_blue", "beige", "cream", "brown", "olive", "maroon"],
  fragrance: ["gold", "silver", "black", "white", "blue", "navy", "brown", "red", "pink", "green"],
};
export const validHex = (v?: string | null): v is string => !!v && /^#[0-9a-f]{6}$/i.test(v);
const rgb = (hex: string) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
/** sRGB hex to CIE Lab, where straight-line distance roughly matches how different colours look. */
function lab(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92;
  });
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** Closest named colour to a picked shade, so outfit clash checks keep working. */
export function nearestColour(hex: string): string {
  if (!validHex(hex)) return "unknown";
  const [l, a, b] = lab(hex);
  let best = "unknown";
  let bestD = Infinity;
  for (const [key, value] of Object.entries(colours)) {
    if (key === "unknown" || key === "multicolour") continue;
    const [l2, a2, b2] = lab(value);
    const d = (l - l2) ** 2 + (a - a2) ** 2 + (b - b2) ** 2;
    if (d < bestD) {
      bestD = d;
      best = key;
    }
  }
  return best;
}
/** The colour an item is drawn in: the picked shade if any, else its named colour. */
export function fillOf(item: Pick<Item, "primary_colour" | "colour_hex">): string {
  return validHex(item.colour_hex) ? item.colour_hex.toLowerCase() : colours[item.primary_colour] || colours.unknown;
}
export const occasions = ["casual", "smart", "formal"];

/** What a piece is worn for. Stored comma-separated in usage_group, so one piece can serve several. */
export const wearGroups = ["out", "work", "daily"];
export const wearLabels: Record<string, string> = { out: "Going out", work: "Work", daily: "Everyday" };
export function groupsOf(item: Pick<Item, "usage_group">): string[] {
  const set = new Set((item.usage_group || "").split(",").map((g) => g.trim()));
  return wearGroups.filter((g) => set.has(g));
}
export function toggleGroup(usage: string | undefined, group: string): string {
  const now = groupsOf({ usage_group: usage });
  const next = now.includes(group) ? now.filter((g) => g !== group) : [...now, group];
  return wearGroups.filter((g) => next.includes(g)).join(",") || "unknown";
}
/** Pieces for one purpose. Perfumes are never tagged, so they always stay available. */
export function forGroup(items: Item[], group: string): Item[] {
  if (!group || group === "any") return items;
  return items.filter((i) => i.category === "fragrance" || groupsOf(i).includes(group));
}
export const seasons = ["all", "summer", "winter", "spring", "autumn"];

export const blankItem: Item = {
  item_id: "",
  display_name: "",
  category: "top",
  subcategory: "t-shirt",
  primary_colour: "unknown",
  pattern: "unknown",
  fit: "unknown",
  formality: "unknown",
  notes: "",
  lifecycle_status: "active",
  created_at: "",
  season: "unknown",
  quantity: 1,
  favourite: false,
  brand: "",
  inspired_by: "",
  is_clone: false,
  rating: null,
  impression: "",
  layer_with: [],
  want_price: null,
  want_link: "",
  want_priority: "medium",
  wear_time: "",
  scent_tags: "",
  bottle_ml: null,
  fill_level: "unknown",
};

export function blankFor(category: Category): Item {
  return {
    ...blankItem,
    category,
    subcategory: subtypes[category][0],
    primary_colour: category === "fragrance" ? "gold" : "unknown",
  };
}

/** Human-friendly label for stored option values ("formal-shoes" -> "Formal shoes"). */
export function nice(value?: string) {
  if (!value) return "";
  if (value === "t-shirt") return "T-shirt";
  if (value === "unknown") return "Not sure";
  const text = value.replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Default name such as "Navy striped shirt" when the user does not type one. */
export function suggestedName(item: Pick<Item, "primary_colour" | "pattern" | "subcategory" | "category" | "brand">) {
  if (item.category === "fragrance")
    return [item.brand, nice(item.subcategory)].filter(Boolean).join(" ") || "Perfume";
  const colour = item.primary_colour !== "unknown" ? nice(item.primary_colour) : "";
  const pattern = ["striped", "checked"].includes(item.pattern) ? item.pattern : "";
  const words = [colour, pattern, nice(item.subcategory).toLowerCase()].filter(Boolean);
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ---------- AI suggestions ---------- */

const oneOf = (value: unknown, allowed: string[], fallback: string) =>
  typeof value === "string" && allowed.includes(value.toLowerCase()) ? value.toLowerCase() : fallback;
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

const sleeves = ["full", "half", "sleeveless"];
const visibleMaterials = ["denim", "knit", "leather", "suede", "linen", "cotton", "canvas", "wool"];
/**
 * The details that make the drawing look like the real piece: exact colour,
 * sleeve, visible material, and the other colours and print kept in notes
 * ("Also white, navy. Pinstripe."), which the drawing reads for stripes and checks.
 */
export function lookDetails(raw: Record<string, unknown>, category: Category): Partial<Item> {
  const out: Partial<Item> = {};
  const hex = text(raw.colour_hex, 7).toLowerCase();
  if (validHex(hex)) out.colour_hex = hex;
  if (category === "top" || category === "outerwear" || category === "one_piece")
    out.sleeve_length = oneOf(raw.sleeve_length, sleeves, "unknown");
  if (category !== "fragrance") out.material = oneOf(raw.material, visibleMaterials, "unknown");
  const others = (Array.isArray(raw.other_colours) ? raw.other_colours : [])
    .map((c) => oneOf(c, Object.keys(colours), ""))
    .filter((c) => c && c !== "unknown" && c !== "multicolour" && c !== raw.primary_colour)
    .slice(0, 3)
    .map((c) => c.replace("_", " "));
  const detail = text(raw.pattern_detail, 40).replace(/[^a-zA-Z -]/g, "");
  const notes = [others.length ? `Also ${others.join(", ")}.` : "", detail ? `${detail[0].toUpperCase()}${detail.slice(1)}.` : ""]
    .filter(Boolean)
    .join(" ");
  if (notes) out.notes = notes;
  return out;
}

/** Turns untrusted model output into a draft the user reviews before saving. */
export function draftFromSuggestion(raw: Record<string, unknown>): Item {
  const category = oneOf(raw.category, [...categories], "top") as Category;
  const base = blankFor(category);
  const subtype = text(raw.subcategory, 60).toLowerCase();
  return {
    ...base,
    display_name: text(raw.display_name, 100),
    subcategory: subtypes[category].includes(subtype) ? subtype : subtype || base.subcategory,
    primary_colour: oneOf(raw.primary_colour, Object.keys(colours), base.primary_colour),
    pattern: category === "fragrance" ? "unknown" : oneOf(raw.pattern, patterns, "unknown"),
    formality: oneOf(raw.formality, occasions, "unknown"),
    brand: text(raw.brand, 60),
    ...lookDetails(raw, category),
    inspired_by: category === "fragrance" ? text(raw.inspired_by, 120) : "",
    is_clone: category === "fragrance" && raw.is_clone === true,
  };
}

/** Fields a fresh photo or description may change on a piece that already exists. */
const lookFields = ["category", "subcategory", "primary_colour", "colour_hex", "pattern", "sleeve_length", "material"] as const;
export const lookFieldLabels: Record<(typeof lookFields)[number] | "notes", string> = {
  category: "kind",
  subcategory: "type",
  primary_colour: "colour",
  colour_hex: "shade",
  pattern: "pattern",
  sleeve_length: "sleeve",
  material: "material",
  notes: "colour notes",
};

/**
 * Refreshes only how a piece looks from a new AI reading. Name, brand,
 * favourite, occasion, wear groups, wear history and the owner's own notes
 * are kept. Unknown readings never overwrite a known value. The new colour
 * and print notes replace an earlier "Also ..." line instead of piling up.
 */
export function refreshLook(current: Item, reading: Item): { item: Item; changed: string[] } {
  if ((current.category === "fragrance") !== (reading.category === "fragrance"))
    throw new Error(
      current.category === "fragrance"
        ? "That looks like clothing, not a perfume bottle. Try another photo."
        : "That looks like a perfume, not this piece. Try another photo.",
    );
  const next: Item = { ...current };
  const changed: string[] = [];
  for (const key of lookFields) {
    const value = reading[key];
    if (value === undefined || value === null || value === "" || value === "unknown") continue;
    if (next[key] !== value) {
      (next as Record<string, unknown>)[key] = value;
      changed.push(key);
    }
  }
  // A new colour without an exact shade drops the old shade, which belonged to the old colour.
  if (changed.includes("primary_colour") && !validHex(reading.colour_hex) && validHex(current.colour_hex)) {
    next.colour_hex = null;
    changed.push("colour_hex");
  }
  const added = (reading.notes || "").split(/(?<=\.)\s+/).filter(Boolean);
  const print = added.filter((x) => !/^Also /.test(x)).map((x) => x.toLowerCase());
  const newAlso = added.some((x) => /^Also /.test(x));
  const own = (current.notes || "")
    .replace(newAlso ? /(^|\s)Also [a-z ,]+\.\s*/gi : /$^/, "$1")
    .split(/(?<=\.)\s+/)
    .filter((x) => x && !print.includes(x.toLowerCase()))
    .join(" ")
    .trim();
  const notes = [own, ...added].filter(Boolean).join(" ").slice(0, 1000);
  if (notes !== (current.notes || "")) {
    next.notes = notes;
    changed.push("notes");
  }
  return { item: next, changed: [...new Set(changed)].map((k) => lookFieldLabels[k as keyof typeof lookFieldLabels]) };
}

export const isActive = (i: Item) => i.lifecycle_status === "active";
export const isArchived = (i: Item) => i.lifecycle_status === "archived";
export const isWanted = (i: Item) => i.lifecycle_status === "wanted";
export const priorities = ["high", "medium", "low"];
const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };

/** Buy list order: priority first, then cheapest, then name. */
export function sortWants(items: Item[]) {
  return [...items].sort(
    (a, b) =>
      (priorityRank[a.want_priority || "medium"] ?? 1) - (priorityRank[b.want_priority || "medium"] ?? 1) ||
      (a.want_price ?? Infinity) - (b.want_price ?? Infinity) ||
      a.display_name.localeCompare(b.display_name),
  );
}

/** Only plain web links are shown as clickable; anything else is treated as a shop name. */
export function safeLink(value?: string) {
  const v = (value || "").trim();
  return /^https?:\/\/[^\s]+$/i.test(v) ? v : "";
}

export const formatPrice = (n?: number | null) =>
  n == null ? "" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/** Turns a buy-list entry into an owned piece, keeping every detail. */
export function markBought(item: Item): Item {
  return { ...item, lifecycle_status: "active" };
}

/**
 * Resolves layering notes against the current collection. A perfume that was
 * finished (archived) or deleted keeps its saved name and is flagged.
 */
export function layeringPartners(perfume: Item, items: Item[]) {
  return (perfume.layer_with || []).map((ref) => {
    const match = items.find((i) => i.item_id === ref.item_id);
    return {
      ...ref,
      name: match?.display_name || ref.name,
      item: match,
      status: !match || match.lifecycle_status === "wanted" ? "gone" : isActive(match) ? "on shelf" : "finished",
    } as const;
  });
}

/* ---------- Outfits ---------- */

export const slots = ["outerwear", "top", "one_piece", "bottom", "shoes", "accessory", "fragrance"] as const;
export type Slot = (typeof slots)[number];
export type Picks = Partial<Record<Slot, string>>;
export const slotLabels: Record<Slot, string> = {
  outerwear: "Layer",
  top: "Top",
  one_piece: "One-piece",
  bottom: "Bottom",
  shoes: "Shoes",
  accessory: "Accessory",
  fragrance: "Scent",
};

const neutrals = new Set([
  "white", "cream", "beige", "light_grey", "grey", "charcoal", "black", "navy", "brown", "unknown",
]);

/** Simple, explainable checks: at most one bold colour and one pattern among clothes. */
export function clashes(items: Item[]) {
  const clothes = items.filter((i) => ["top", "bottom", "one_piece", "outerwear"].includes(i.category));
  const bold = new Set(clothes.filter((i) => !neutrals.has(i.primary_colour)).map((i) => i.primary_colour));
  const patterned = clothes.filter((i) => ["striped", "checked", "other"].includes(i.pattern));
  const notes: string[] = [];
  if (bold.size > 1) notes.push("More than one bold colour");
  if (patterned.length > 1) notes.push("More than one pattern");
  return notes;
}

const fitsOccasion = (i: Item, occasion: string) =>
  occasion === "any" ||
  i.formality === occasion ||
  i.formality === "unknown" ||
  i.category === "fragrance" ||
  i.category === "accessory";

/**
 * Fills the unlocked slots with a random combination from the closet that suits
 * the occasion and avoids clashes where possible. Locked picks are kept.
 */
export function shuffleOutfit(
  items: Item[],
  occasion: string,
  locked: Picks = {},
  random: () => number = Math.random,
): Picks {
  const pool = items.filter((i) => isActive(i) && fitsOccasion(i, occasion));
  const of = (c: Slot) => pool.filter((i) => i.category === c);
  const pick = (list: Item[]) => list[Math.floor(random() * list.length)];
  const byId = new Map(items.map((i) => [i.item_id, i]));
  let best: Picks = { ...locked };
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 40; attempt++) {
    const next: Picks = { ...locked };
    const useOnePiece = locked.one_piece
      ? true
      : locked.top || locked.bottom
        ? false
        : of("one_piece").length > 0 && (of("top").length === 0 || random() < 0.25);
    if (useOnePiece) {
      next.one_piece ??= pick(of("one_piece"))?.item_id;
      delete next.top;
      delete next.bottom;
    } else {
      next.top ??= pick(of("top"))?.item_id;
      next.bottom ??= pick(of("bottom"))?.item_id;
      delete next.one_piece;
    }
    next.shoes ??= pick(of("shoes"))?.item_id;
    if (!("outerwear" in locked) && random() < 0.4) next.outerwear = pick(of("outerwear"))?.item_id;
    if (!("accessory" in locked) && random() < 0.5) next.accessory = pick(of("accessory"))?.item_id;
    if (!("fragrance" in locked)) next.fragrance = pick(of("fragrance"))?.item_id;
    for (const k of slots) if (!next[k]) delete next[k];
    const chosen = Object.values(next).map((id) => byId.get(id!)).filter(Boolean) as Item[];
    const score = clashes(chosen).length;
    if (score < bestScore) {
      best = next;
      bestScore = score;
      if (score === 0) break;
    }
  }
  return best;
}

export function picksFromIds(items: Item[], ids: string[]): Picks {
  const picks: Picks = {};
  for (const id of ids) {
    const item = items.find((i) => i.item_id === id);
    if (item && !picks[item.category as Slot]) picks[item.category as Slot] = id;
  }
  return picks;
}

export function outfitItems(items: Item[], ids: string[]) {
  return slots
    .map((s) => items.find((i) => ids.includes(i.item_id) && i.category === s))
    .filter(Boolean) as Item[];
}

/* ---------- Sample wardrobe (clearly labelled, memory only) ---------- */

type SampleRow = [string, Category, string, string, string, string, Partial<Item>?];
const sampleRows: SampleRow[] = [
  ["Oxford shirt", "top", "shirt", "light_blue", "solid", "smart", { favourite: true }],
  ["White tee", "top", "t-shirt", "white", "solid", "casual"],
  ["Breton stripe tee", "top", "t-shirt", "navy", "striped", "casual"],
  ["Cream knit sweater", "top", "sweater", "cream", "solid", "smart"],
  ["Dark denim jeans", "bottom", "jeans", "navy", "solid", "casual", { favourite: true }],
  ["Charcoal trousers", "bottom", "trousers", "charcoal", "solid", "formal"],
  ["Beige chinos", "bottom", "trousers", "beige", "solid", "smart"],
  ["Navy blazer", "outerwear", "blazer", "navy", "solid", "formal"],
  ["Olive field jacket", "outerwear", "jacket", "olive", "solid", "casual"],
  ["White sneakers", "shoes", "sneakers", "white", "solid", "casual"],
  ["Brown loafers", "shoes", "loafers", "brown", "solid", "smart"],
  ["Black oxfords", "shoes", "formal-shoes", "black", "solid", "formal"],
  ["Steel watch", "accessory", "watch", "silver", "solid", "smart"],
  ["Leather belt", "accessory", "belt", "brown", "solid", "smart"],
  [
    "Club de Nuit Intense Man",
    "fragrance",
    "eau-de-toilette",
    "black",
    "solid",
    "smart",
    {
      brand: "Armaf",
      inspired_by: "Creed Aventus",
      is_clone: true,
      rating: 4,
      impression: "Smoky pineapple opening, very loud for the first hour. Great value for evenings.",
      favourite: true,
      wear_time: "evening",
      scent_tags: "fruity,smoky,woody",
      bottle_ml: 105,
      fill_level: "low",
      layer_with: [
        { item_id: "sample-15", name: "Bleu de Chanel" },
        { item_id: "sample-gone", name: "Dior Sauvage" },
      ],
    },
  ],
  [
    "Bleu de Chanel",
    "fragrance",
    "eau-de-parfum",
    "navy",
    "solid",
    "formal",
    {
      brand: "Chanel",
      rating: 5,
      impression: "Clean, woody, works everywhere. My safe office pick.",
      wear_time: "day,evening",
      scent_tags: "fresh,citrus,woody",
      style_tags: "family:woods",
      bottle_ml: 100,
      fill_level: "half",
    },
  ],
  ["White linen shirt", "top", "shirt", "white", "solid", "smart", { lifecycle_status: "wanted", want_price: 2499, want_priority: "high", want_link: "https://example.com/linen-shirt", notes: "For summer office days" }],
  ["Suede chelsea boots", "shoes", "boots", "brown", "solid", "smart", { lifecycle_status: "wanted", want_price: 6999, want_priority: "medium", want_link: "Mall store, size 9" }],
  ["Khamrah", "fragrance", "eau-de-parfum", "brown", "solid", "casual", { lifecycle_status: "wanted", brand: "Lattafa", inspired_by: "Kilian Angels' Share", want_price: 2800, want_priority: "low" }],
];
export const demoWardrobe: Item[] = sampleRows.map(([name, category, sub, colour, pattern, formality, extra], n) => ({
  ...blankItem,
  item_id: `sample-${n}`,
  display_name: name,
  category,
  subcategory: sub,
  primary_colour: colour,
  pattern,
  formality,
  season: "all",
  created_at: new Date(2026, 11, 1, 12, n).toISOString(),
  ...extra,
}));
export const demoOutfits: Outfit[] = [
  {
    outfit_id: "sample-outfit-0",
    name: "Weekend easy",
    item_ids: ["sample-2", "sample-4", "sample-9", "sample-8"],
    created_at: new Date(2026, 11, 2).toISOString(),
  },
  {
    outfit_id: "sample-outfit-1",
    name: "Big meeting",
    item_ids: ["sample-0", "sample-5", "sample-7", "sample-11", "sample-15"],
    created_at: new Date(2026, 11, 3).toISOString(),
  },
];

/* ---------- Bulk edit ---------- */

/** Changes applied to every selected piece. Anything left undefined is kept as it is. */
export type BulkChange = {
  addGroups?: string[];
  removeGroups?: string[];
  formality?: string;
  season?: string;
  favourite?: boolean;
  lifecycle_status?: "active" | "archived";
};

export function bulkChangeIsEmpty(change: BulkChange) {
  return (
    !change.addGroups?.length &&
    !change.removeGroups?.length &&
    change.formality === undefined &&
    change.season === undefined &&
    change.favourite === undefined &&
    change.lifecycle_status === undefined
  );
}

/** Applies one bulk change to a piece. Returns the same object when nothing would change. */
export function applyBulk(item: Item, change: BulkChange): Item {
  const next: Item = { ...item };
  if (change.addGroups?.length || change.removeGroups?.length) {
    const now = new Set(groupsOf(item));
    for (const g of change.addGroups || []) if (wearGroups.includes(g)) now.add(g);
    for (const g of change.removeGroups || []) now.delete(g);
    next.usage_group = wearGroups.filter((g) => now.has(g)).join(",") || "unknown";
  }
  if (change.formality !== undefined && [...occasions, "unknown"].includes(change.formality))
    next.formality = change.formality;
  if (change.season !== undefined && [...seasons, "unknown"].includes(change.season)) next.season = change.season;
  if (change.favourite !== undefined) next.favourite = change.favourite;
  if (change.lifecycle_status !== undefined && item.lifecycle_status !== "wanted")
    next.lifecycle_status = change.lifecycle_status;
  const same =
    (next.usage_group || "") === (item.usage_group || "") &&
    next.formality === item.formality &&
    next.season === item.season &&
    !!next.favourite === !!item.favourite &&
    next.lifecycle_status === item.lifecycle_status;
  return same ? item : next;
}

/* ---------- Occasion presets ---------- */

export type OutfitPreset = {
  id: string;
  label: string;
  /** Wear-for group used when the closet has pieces tagged for it. */
  purpose: string;
  /** Formality chip shown while the preset is on. */
  occasion: string;
  /** Formalities that fit, best first. Pieces marked "Not sure" always fit. */
  formality: string[];
  /** Scent moment for the perfume ranking (see scent.ts ScentPurpose). */
  scent: string;
  /** Preferred subtypes per slot; other pieces are still used when none fit. */
  prefer: Partial<Record<Slot, string[]>>;
  /** Chance of adding a layer, 0 to 1. */
  layer: number;
  /** Plain pieces only, no stripes or checks. */
  solid?: boolean;
  hint: string;
};

export const outfitPresets: OutfitPreset[] = [
  {
    id: "everyday",
    label: "Everyday",
    purpose: "daily",
    occasion: "casual",
    formality: ["casual", "smart"],
    scent: "now",
    prefer: { top: ["t-shirt", "polo", "shirt"], bottom: ["jeans", "trousers", "shorts"], shoes: ["sneakers", "loafers"], outerwear: ["jacket", "hoodie"], accessory: ["watch"] },
    layer: 0.2,
    hint: "Easy, comfortable pieces for a normal day.",
  },
  {
    id: "office",
    label: "Office",
    purpose: "work",
    occasion: "smart",
    formality: ["smart", "casual"],
    scent: "work",
    prefer: { top: ["shirt", "polo"], bottom: ["trousers", "jeans"], shoes: ["sneakers", "loafers", "formal-shoes"], accessory: ["watch", "belt"] },
    layer: 0.15,
    hint: "Smart casual: a shirt or polo with trousers or dark jeans.",
  },
  {
    id: "date",
    label: "Date night",
    purpose: "out",
    occasion: "smart",
    formality: ["smart", "casual"],
    scent: "out",
    prefer: { top: ["shirt", "polo", "t-shirt"], bottom: ["jeans", "trousers"], shoes: ["sneakers", "loafers", "boots"], outerwear: ["jacket", "blazer"], accessory: ["watch"] },
    layer: 0.3,
    hint: "Your going-out pieces, a little dressed up.",
  },
  {
    id: "festive",
    label: "Festive",
    purpose: "out",
    occasion: "formal",
    formality: ["formal", "smart"],
    scent: "festive",
    prefer: { top: ["kurta", "shirt"], bottom: ["trousers"], shoes: ["formal-shoes", "loafers"], outerwear: ["blazer"], accessory: ["watch"] },
    layer: 0.4,
    hint: "For weddings and festivals: a kurta, or a shirt with a blazer, and your best shoes.",
  },
  {
    id: "interview",
    label: "Interview",
    purpose: "any",
    occasion: "formal",
    formality: ["formal", "smart"],
    scent: "work",
    prefer: { top: ["shirt"], bottom: ["trousers"], shoes: ["formal-shoes", "loafers"], outerwear: ["blazer"], accessory: ["watch", "belt"] },
    layer: 0.6,
    solid: true,
    hint: "Plain shirt, trousers and formal shoes. Quiet colours, no patterns.",
  },
  {
    id: "travel",
    label: "Travel",
    purpose: "any",
    occasion: "casual",
    formality: ["casual", "smart"],
    scent: "now",
    prefer: { top: ["t-shirt", "polo"], bottom: ["jeans", "trousers"], shoes: ["sneakers"], outerwear: ["jacket", "hoodie"], accessory: ["watch"] },
    layer: 0.5,
    hint: "Comfortable pieces and sneakers, with a light layer for the flight.",
  },
];

/**
 * Picks an outfit for a preset: prefers the preset's piece types and formality,
 * avoids clashes (and patterns when asked), and falls back to anything you own
 * for a slot rather than leaving it empty. Locked picks are kept.
 */
export function presetOutfit(
  items: Item[],
  preset: OutfitPreset,
  locked: Picks = {},
  random: () => number = Math.random,
): Picks {
  const active = items.filter(isActive);
  const fits = (i: Item) =>
    i.formality === "unknown" || preset.formality.includes(i.formality) || i.category === "fragrance";
  const plain = (i: Item) => !preset.solid || !["striped", "checked", "other"].includes(i.pattern);
  const preferred = (i: Item, s: Slot) => !preset.prefer[s] || preset.prefer[s]!.includes(i.subcategory);
  const of = (s: Slot) => {
    const all = active.filter((i) => i.category === s);
    const good = all.filter((i) => fits(i) && plain(i));
    return good.length ? good : all;
  };
  const pick = (s: Slot) => {
    const list = of(s);
    const best = list.filter((i) => preferred(i, s));
    const from = best.length && random() < 0.85 ? best : list;
    return from[Math.floor(random() * from.length)]?.item_id;
  };
  const byId = new Map(items.map((i) => [i.item_id, i]));
  const penalty = (p: Picks) => {
    const chosen = Object.values(p).map((id) => byId.get(id!)).filter(Boolean) as Item[];
    let score = clashes(chosen).length * 10;
    for (const s of slots) {
      const item = p[s] ? byId.get(p[s]!) : undefined;
      if (!item || locked[s]) continue;
      if (!preferred(item, s)) score += 1;
      if (item.formality !== "unknown" && item.formality !== preset.formality[0]) score += 0.5;
      if (!plain(item)) score += 2;
    }
    return score;
  };
  let best: Picks = { ...locked };
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 60; attempt++) {
    const next: Picks = { ...locked };
    // Presets dress in separates; a locked one-piece is kept.
    if (locked.one_piece || ((!of("top").length || !of("bottom").length) && of("one_piece").length)) {
      next.one_piece ??= pick("one_piece");
      delete next.top;
      delete next.bottom;
    } else {
      next.top ??= pick("top");
      next.bottom ??= pick("bottom");
      delete next.one_piece;
    }
    next.shoes ??= pick("shoes");
    if (!("outerwear" in locked) && random() < preset.layer) next.outerwear = pick("outerwear");
    if (!("accessory" in locked) && random() < 0.6) next.accessory = pick("accessory");
    for (const k of slots) if (!next[k]) delete next[k];
    const score = penalty(next);
    if (score < bestScore) {
      best = next;
      bestScore = score;
      if (score === 0) break;
    }
  }
  return best;
}
