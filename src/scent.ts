import { isActive, layeringPartners, type Item } from "./domain.ts";

/*
 * Perfume of the day: a transparent, rule-based pick. Every point a perfume
 * gets comes with a plain-language reason, so the suggestion can always say why.
 * It uses only what the owner logged (wear time, scent, rating, favourites,
 * wears, how much is left) plus the time of day and the weather or month.
 */

/**
 * When a perfume is worn: day, night ("evening"), or both, shown as Versatile.
 * Older values still read sensibly: special day and gym as day, special night
 * and festive as night.
 */
export const wearTimes = ["day", "evening"] as const;
export type WearTime = (typeof wearTimes)[number];
export const wearTimeLabels: Record<WearTime, string> = { day: "Day", evening: "Night" };
export type When = "day" | "night" | "versatile";
export const whenOptions: { value: When; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "night", label: "Night" },
  { value: "versatile", label: "Versatile" },
];
export const whenLabels: Record<When, string> = { day: "Day", night: "Night", versatile: "Versatile" };
const legacy: Record<string, WearTime> = { festive: "evening", special_night: "evening", special_day: "day", gym: "day" };
/** Maps older wear-time values onto day or night. */
export const legacyWearTime = (t: string) => legacy[t] || t;
/** Day, night, versatile (both), or "" when not set. */
export function whenOf(p: { wear_time?: string }): When | "" {
  const times = listOf(normalWearTime(p.wear_time), wearTimes);
  return times.length === 2 ? "versatile" : times[0] === "day" ? "day" : times[0] === "evening" ? "night" : "";
}
/** The stored wear_time for a choice; choosing the current one again clears it. */
export function wearTimeFor(choice: When | "") {
  return choice === "versatile" ? "day,evening" : choice === "night" ? "evening" : choice === "day" ? "day" : "";
}

export const scentTags = [
  "fresh",
  "citrus",
  "aquatic",
  "green",
  "floral",
  "fruity",
  "sweet",
  "vanilla",
  "spicy",
  "woody",
  "oud",
  "leather",
  "smoky",
  "powdery",
] as const;
export const fillLevels = ["full", "half", "low", "empty", "unknown"] as const;
export const fillLabels: Record<string, string> = {
  full: "Full",
  half: "Half left",
  low: "Running low",
  empty: "Empty",
  unknown: "Not sure",
};

const light = new Set(["fresh", "citrus", "aquatic", "green"]);
const heavy = new Set(["oud", "sweet", "vanilla", "leather", "smoky", "spicy"]);

/** Parses a comma list column, keeping only known values in a stable order. */
export function listOf<T extends string>(value: string | undefined, allowed: readonly T[]): T[] {
  const parts = (value || "").split(",").map((p) => p.trim());
  return allowed.filter((a) => parts.includes(a));
}
/** Adds or removes one value from a comma list column. */
export function toggleIn<T extends string>(value: string | undefined, entry: T, allowed: readonly T[]): string {
  const now = listOf(value, allowed);
  const next = now.includes(entry) ? now.filter((v) => v !== entry) : [...now, entry];
  return allowed.filter((a) => next.includes(a)).join(",");
}

export const timesOf = (p: { wear_time?: string }) => listOf(normalWearTime(p.wear_time), wearTimes);
/** A wear_time value with older values mapped to day or night, without duplicates. */
export function normalWearTime(value: string | undefined) {
  return [...new Set((value || "").split(",").map((t) => legacyWearTime(t.trim())).filter(Boolean))].join(",");
}
export const tagsOf = (p: Item) => listOf(p.scent_tags, scentTags);

/** Local calendar day as YYYY-MM-DD (not UTC, so late evenings count as today). */
export function localDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function daysSince(day: string | null | undefined, now: Date) {
  if (!day) return null;
  const [y, m, d] = day.split("-").map(Number);
  const then = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today.getTime() - then.getTime()) / 86400000);
}

export type Climate = "hot" | "warm" | "cool";
/**
 * Weather when we have it; otherwise a month-based guess tuned for India
 * (hot March to June, humid monsoon July to September, cooler December to February).
 */
export function climateOf(now: Date, tempC?: number | null): { climate: Climate; why: string } {
  if (tempC != null && Number.isFinite(tempC)) {
    const t = Math.round(tempC);
    if (t >= 29) return { climate: "hot", why: `hot out (${t}°C)` };
    if (t >= 21) return { climate: "warm", why: `mild out (${t}°C)` };
    return { climate: "cool", why: `cool out (${t}°C)` };
  }
  const m = now.getMonth();
  if (m >= 2 && m <= 5) return { climate: "hot", why: "summer" };
  if (m === 11 || m <= 1) return { climate: "cool", why: "winter" };
  return { climate: "warm", why: m <= 8 ? "monsoon" : "this season" };
}

export type ScentPurpose = "now" | "work" | "out" | "gym" | "festive";
export const purposeLabels: Record<ScentPurpose, string> = {
  now: "Right now",
  work: "Work",
  out: "Going out",
  gym: "Gym",
  festive: "Festive",
};
export type ScentContext = { now: Date; tempC?: number | null; purpose?: ScentPurpose };

/** Which wear time the moment calls for. */
export function momentOf(ctx: ScentContext): WearTime {
  const p = ctx.purpose || "now";
  if (p === "work") return "day";
  if (p === "out") return "evening";
  if (p === "gym") return "day";
  const night = ctx.now.getHours() >= 17 || ctx.now.getHours() < 4;
  return night ? "evening" : "day";
}

export type Pick = { item: Item; score: number; reasons: string[]; partner?: string };

// Daily rotation: with no wear log to lean on, good bottles take turns from day
// to day (up to about one star's worth), while the pick stays the same all day.
function jitter(id: string, day: string) {
  let h = 2166136261;
  for (const c of id + day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

export const canSuggest = (p: Item) =>
  p.category === "fragrance" && isActive(p) && p.subcategory !== "deodorant" && p.fill_level !== "empty";

export function scorePerfume(p: Item, ctx: ScentContext, all: Item[] = []): Pick {
  const reasons: string[] = [];
  let score = 0;
  const moment = momentOf(ctx);
  const times = timesOf(p);
  const tags = tagsOf(p);
  const isLight = tags.some((t) => light.has(t));
  const isHeavy = tags.some((t) => heavy.has(t));
  const { climate, why } = climateOf(ctx.now, ctx.tempC);

  // 1. Right time to wear it.
  const festive = ctx.purpose === "festive";
  const gym = ctx.purpose === "gym";
  if (times.includes(moment)) {
    score += times.length === 2 ? 2.5 : 3;
    reasons.push(times.length === 2 ? "Versatile, works any time" : moment === "day" ? "A day scent" : "Made for evenings");
  } else if (times.length) {
    score -= festive || gym ? 1 : 2;
  } else if (moment === "evening" && isHeavy) {
    score += 1;
    reasons.push("Rich enough for the evening");
  } else if (moment === "day" && isLight) {
    score += 1;
    reasons.push("Light enough for the day");
  }
  if (festive && (isHeavy || p.subcategory === "attar")) {
    score += 1.5;
    reasons.push(p.subcategory === "attar" ? "An attar suits the occasion" : "Rich and celebratory");
  }
  if (ctx.purpose === "work" && tags.some((t) => t === "oud" || t === "smoky" || t === "sweet")) score -= 1.5;
  if (gym && isHeavy) score -= 2;

  // 2. Weather.
  if (climate === "hot") {
    if (isLight) {
      score += 2;
      reasons.push(`Fresh for ${why}`);
    }
    if (isHeavy) score -= 1.5;
  } else if (climate === "cool") {
    if (isHeavy) {
      score += 2;
      reasons.push(`Warm and rich for ${why}`);
    }
    if (isLight && !isHeavy) score -= 0.5;
  }
  const season = climate === "hot" ? "summer" : climate === "cool" ? "winter" : "";
  if (season && p.season === season) {
    score += 1;
    if (!reasons.some((r) => r.includes(why))) reasons.push(`Your ${season} pick`);
  }

  // 3. What you think of it.
  const rating = p.rating ?? 3;
  score += (rating - 3) * 1.2;
  if (rating >= 4) reasons.push(rating === 5 ? "You love it (5 stars)" : "Rated 4 stars");
  if (p.favourite) {
    score += 1;
    if (rating < 5) reasons.push("A favourite");
  }

  // 4. Variety: rest what you wore recently, bring back what's been sitting.
  const since = daysSince(p.last_worn_on, ctx.now);
  if (since === 0) {
    score -= 6;
    reasons.unshift("Already worn today");
  } else if (since === 1) score -= 3;
  else if (since !== null && since <= 3) score -= 1;
  else if (since !== null && since >= 14) {
    score += 1.5;
    reasons.push(`Not worn in ${since >= 28 ? `${Math.floor(since / 7)} weeks` : `${since} days`}`);
  } else if (since === null && all.some((o) => (o.wear_count || 0) > 0)) {
    score += 1;
    reasons.push("Not worn yet");
  }

  // 5. Bottle: go easy on one that's nearly gone.
  if (p.fill_level === "low") score -= 0.75;

  const partner = layeringPartners(p, all).find((l) => l.verdict !== "skip" && l.verdict !== "testing" && l.status === "on shelf" && l.item && canSuggest(l.item));
  return { item: p, score, reasons: reasons.slice(0, 3), partner: partner?.name };
}

/** Ranks the shelf for this moment, best first. */
export function rankPerfumes(items: Item[], ctx: ScentContext): Pick[] {
  const day = localDay(ctx.now);
  return items
    .filter(canSuggest)
    .map((p) => {
      const pick = scorePerfume(p, ctx, items);
      return { ...pick, score: pick.score + jitter(p.item_id, day) };
    })
    .sort((a, b) => b.score - a.score || a.item.display_name.localeCompare(b.item.display_name));
}

/** Maps an outfit's purpose ("out", "work", "daily") to a scent moment. */
export function purposeForOutfit(group: string): ScentPurpose {
  return group === "out" ? "out" : group === "work" ? "work" : "now";
}

/** Short bottle summary, e.g. "100 ml · Half left". */
export function bottleSummary(p: Item) {
  return [p.bottle_ml ? `${Number(p.bottle_ml)} ml` : "", p.fill_level && p.fill_level !== "unknown" ? fillLabels[p.fill_level] : ""]
    .filter(Boolean)
    .join(" · ");
}

export function lastWornText(p: Item, now: Date) {
  const since = daysSince(p.last_worn_on, now);
  if (since === null) return "";
  if (since <= 0) return "Worn today";
  if (since === 1) return "Worn yesterday";
  return `Worn ${since} days ago`;
}

// Sizes in names ("Illusion 50 ml", "Tres Nuit 100ml") don't make it a different perfume.
const norm = (s?: string) =>
  (s || "")
    .toLowerCase()
    .replace(/\b\d+(\.\d+)?\s*ml\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
/** The bottle already on the shelf that a buy-list perfume would top up. */
export function sameBottle(wanted: Item, items: Item[]) {
  if (wanted.category !== "fragrance") return undefined;
  return items.find(
    (i) =>
      i.item_id !== wanted.item_id &&
      i.category === "fragrance" &&
      isActive(i) &&
      norm(i.display_name) === norm(wanted.display_name) &&
      (!i.brand || !wanted.brand || norm(i.brand) === norm(wanted.brand)),
  );
}
/** A refill is already on the buy list for this bottle. */
export function refillListed(p: Item, items: Item[]) {
  return items.some(
    (i) => i.lifecycle_status === "wanted" && i.category === "fragrance" && norm(i.display_name) === norm(p.display_name),
  );
}
/** The buy-list entry created when a bottle runs low. */
export function refillFor(p: Item): Item {
  return {
    ...p,
    item_id: "",
    created_at: "",
    lifecycle_status: "wanted",
    want_priority: p.fill_level === "empty" ? "high" : "medium",
    want_price: null,
    want_link: "",
    notes: "Refill",
    favourite: false,
    fill_level: "unknown",
    layer_with: [],
    last_worn_on: null,
    wear_count: 0,
  };
}
