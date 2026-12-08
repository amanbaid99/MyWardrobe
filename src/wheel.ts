import { isActive, type Item } from "./domain.ts";
import { tagsOf } from "./scent.ts";

/*
 * Fragrance wheel: the 14 families of the classic perfumers' wheel, in their
 * order around the circle. Neighbours share character; families across the
 * circle contrast. A perfume's family is the owner's choice, stored as a
 * `family:<key>` token in the item's free-text `style_tags` column (unused
 * for perfumes otherwise), so no database change is needed. Without a choice,
 * the family is estimated from the scent tags and marked as an estimate.
 */

export const familyGroups = ["fresh", "floral", "amber", "woody"] as const;
export type FamilyGroup = (typeof familyGroups)[number];
export const groupLabels: Record<FamilyGroup, string> = {
  fresh: "Fresh",
  floral: "Floral",
  amber: "Amber",
  woody: "Woody",
};

export const families = [
  { key: "floral", label: "Floral", group: "floral", blurb: "Fresh-cut flowers, rose, jasmine" },
  { key: "soft_floral", label: "Soft Floral", group: "floral", blurb: "Powdery, iris, soft musks" },
  { key: "floral_amber", label: "Floral Amber", group: "floral", blurb: "Flowers over warm spice" },
  { key: "soft_amber", label: "Soft Amber", group: "amber", blurb: "Vanilla, tonka, soft incense" },
  { key: "amber", label: "Amber", group: "amber", blurb: "Warm spices, resins, toffee" },
  { key: "woody_amber", label: "Woody Amber", group: "amber", blurb: "Oud, dark woods, resin" },
  { key: "woods", label: "Woods", group: "woody", blurb: "Sandalwood, cedar, vetiver" },
  { key: "mossy_woods", label: "Mossy Woods", group: "woody", blurb: "Oakmoss, chypre, earthy" },
  { key: "dry_woods", label: "Dry Woods", group: "woody", blurb: "Leather, smoke, tobacco" },
  { key: "aromatic", label: "Aromatic", group: "fresh", blurb: "Lavender, herbs, fougère" },
  { key: "citrus", label: "Citrus", group: "fresh", blurb: "Bergamot, lemon, zest" },
  { key: "water", label: "Water", group: "fresh", blurb: "Aquatic, marine, airy" },
  { key: "green", label: "Green", group: "fresh", blurb: "Cut grass, leaves, galbanum" },
  { key: "fruity", label: "Fruity", group: "fresh", blurb: "Apple, berries, pineapple" },
] as const satisfies readonly { key: string; label: string; group: FamilyGroup; blurb: string }[];
export type FamilyKey = (typeof families)[number]["key"];
const familyKeys = families.map((f) => f.key) as readonly string[];
export const familyByKey = Object.fromEntries(families.map((f) => [f.key, f])) as Record<
  FamilyKey,
  (typeof families)[number]
>;

/** Perfumes and attars that belong on the wheel: active, not deodorants. */
export const onWheel = (i: Item) => i.category === "fragrance" && isActive(i) && i.subcategory !== "deodorant";

const TOKEN = /(^|,)\s*family:([a-z_]+)\s*(?=,|$)/;
export function chosenFamily(item: Pick<Item, "style_tags">): FamilyKey | "" {
  const key = item.style_tags?.match(TOKEN)?.[2] || "";
  return familyKeys.includes(key) ? (key as FamilyKey) : "";
}
/** Sets or clears the family, keeping any other tokens in style_tags. */
export function withFamily<T extends Pick<Item, "style_tags">>(item: T, key: FamilyKey | ""): T {
  const rest = (item.style_tags || "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t && !t.startsWith("family:"));
  return { ...item, style_tags: [...rest, ...(key ? [`family:${key}`] : [])].join(",") };
}

/** Which family each scent tag points to; more specific notes come first. */
const tagVotes: [string, FamilyKey][] = [
  ["oud", "woody_amber"],
  ["leather", "dry_woods"],
  ["smoky", "dry_woods"],
  ["vanilla", "soft_amber"],
  ["powdery", "soft_floral"],
  ["aquatic", "water"],
  ["green", "green"],
  ["citrus", "citrus"],
  ["fruity", "fruity"],
  ["floral", "floral"],
  ["spicy", "amber"],
  ["sweet", "soft_amber"],
  ["woody", "woods"],
  ["fresh", "aromatic"],
];
export function estimateFamily(item: Item): FamilyKey | "" {
  const tags = tagsOf(item) as string[];
  if (!tags.length) return "";
  if (tags.includes("spicy") && tags.includes("sweet") && !tags.includes("oud")) return "amber";
  return tagVotes.find(([t]) => tags.includes(t))?.[1] || "";
}

export function familyOf(item: Item): { key: FamilyKey; estimated: boolean } | null {
  const chosen = chosenFamily(item);
  if (chosen) return { key: chosen, estimated: false };
  const guess = estimateFamily(item);
  return guess ? { key: guess, estimated: true } : null;
}

const indexOf = (key: FamilyKey) => familyKeys.indexOf(key);
/** Steps apart around the wheel (0 to 7). */
export function wheelDistance(a: FamilyKey, b: FamilyKey) {
  const d = Math.abs(indexOf(a) - indexOf(b)) % families.length;
  return Math.min(d, families.length - d);
}
const warm = (k: FamilyKey) => ["amber", "woody"].includes(familyByKey[k].group);
const fresh = (k: FamilyKey) => familyByKey[k].group === "fresh";

export type Idea = { base: Item; top: Item; kind: "contrast" | "blend"; why: string };
/**
 * Pairings worth testing, from where bottles sit on the wheel: a fresh scent
 * over a warm base for contrast, or close neighbours that blend. Pairs already
 * recorded and two clones of the same scent are left out.
 */
export function pairingIdeas(items: Item[], pairedKeys: Set<string>, limit = 4): Idea[] {
  const placed = items
    .filter(onWheel)
    .map((item) => ({ item, family: familyOf(item) }))
    .filter((p): p is { item: Item; family: NonNullable<ReturnType<typeof familyOf>> } => !!p.family);
  const ideas: (Idea & { score: number })[] = [];
  for (let i = 0; i < placed.length; i++)
    for (let j = i + 1; j < placed.length; j++) {
      const [a, b] = [placed[i], placed[j]];
      if (pairedKeys.has([a.item.item_id, b.item.item_id].sort().join("|"))) continue;
      const same = (x?: string, y?: string) => !!x && !!y && x.trim().toLowerCase() === y.trim().toLowerCase();
      if (same(a.item.inspired_by, b.item.inspired_by) || a.family.key === b.family.key) continue;
      const rating = (a.item.rating || 3) + (b.item.rating || 3);
      const fa = a.family.key;
      const fb = b.family.key;
      if ((warm(fa) && fresh(fb)) || (warm(fb) && fresh(fa))) {
        const [base, top] = warm(fa) ? [a, b] : [b, a];
        ideas.push({
          base: base.item,
          top: top.item,
          kind: "contrast",
          why: `${familyByKey[top.family.key].label} over ${familyByKey[base.family.key].label}: a fresh lift on a warm base.`,
          score: 10 + rating,
        });
      } else if (wheelDistance(fa, fb) <= 2) {
        // Heavier family goes underneath.
        const heavier = (k: FamilyKey) => (warm(k) ? 2 : familyByKey[k].group === "floral" ? 1 : 0);
        const [base, top] = heavier(fa) >= heavier(fb) ? [a, b] : [b, a];
        ideas.push({
          base: base.item,
          top: top.item,
          kind: "blend",
          why: `${familyByKey[base.family.key].label} and ${familyByKey[top.family.key].label} sit side by side on the wheel, so they blend.`,
          score: 5 + rating,
        });
      }
    }
  return ideas
    .sort((x, y) => y.score - x.score || x.base.display_name.localeCompare(y.base.display_name))
    .slice(0, limit)
    .map(({ score: _score, ...idea }) => idea);
}
