import { test } from "node:test";
import assert from "node:assert/strict";
import { blankFor, type Item } from "./domain.ts";
import {
  canSuggest,
  climateOf,
  daysSince,
  listOf,
  localDay,
  momentOf,
  normalWearTime,
  rankPerfumes,
  refillFor,
  refillListed,
  sameBottle,
  scorePerfume,
  timesOf,
  wearTimeFor,
  whenOf,
  toggleIn,
  wearTimes,
} from "./scent.ts";

const bottle = (name: string, extra: Partial<Item> = {}): Item => ({
  ...blankFor("fragrance"),
  item_id: name.toLowerCase().replace(/\s+/g, "-"),
  display_name: name,
  ...extra,
});
const evening = new Date(2026, 11, 5, 20, 0); // December evening: winter
const morning = new Date(2026, 4, 12, 9, 0); // May morning: summer

test("wear time is Day, Night or Versatile, and older values still read", () => {
  assert.deepEqual(listOf("evening, day,brunch", wearTimes), ["day", "evening"]);
  assert.deepEqual(timesOf(bottle("Old", { wear_time: "festive,day" })), ["day", "evening"]);
  assert.equal(normalWearTime("special_night,festive"), "evening");
  assert.equal(whenOf({ wear_time: "day" }), "day");
  assert.equal(whenOf({ wear_time: "evening" }), "night");
  assert.equal(whenOf({ wear_time: "day,evening" }), "versatile");
  assert.equal(whenOf({ wear_time: "special_day" }), "day");
  assert.equal(whenOf({ wear_time: "special_night" }), "night");
  assert.equal(whenOf({ wear_time: "gym" }), "day");
  assert.equal(whenOf({ wear_time: "" }), "");
  assert.equal(wearTimeFor("versatile"), "day,evening");
  assert.equal(wearTimeFor("night"), "evening");
  assert.equal(wearTimeFor(""), "");
  assert.equal(toggleIn("evening", "day", wearTimes), "day,evening");
});

test("moment and climate follow purpose, clock, weather and month", () => {
  assert.equal(momentOf({ now: morning }), "day");
  assert.equal(momentOf({ now: evening }), "evening");
  assert.equal(momentOf({ now: morning, purpose: "out" }), "evening");
  assert.equal(momentOf({ now: evening, purpose: "work" }), "day");
  assert.equal(momentOf({ now: evening, purpose: "festive" }), "evening");
  assert.equal(momentOf({ now: morning, purpose: "festive" }), "day");
  assert.equal(momentOf({ now: evening, purpose: "gym" }), "day");
  assert.equal(climateOf(morning).climate, "hot");
  assert.equal(climateOf(evening).climate, "cool");
  assert.equal(climateOf(evening, 33).climate, "hot", "real weather wins over the month");
  assert.match(climateOf(evening, 33).why, /33°C/);
});

test("dates are local days", () => {
  assert.equal(localDay(new Date(2026, 0, 3, 23, 30)), "2026-01-03");
  assert.equal(daysSince("2026-12-03", evening), 2);
  assert.equal(daysSince(null, evening), null);
});

test("evening and winter favour a rich evening scent, with reasons", () => {
  const oud = bottle("Black Oud", { wear_time: "evening", scent_tags: "oud,spicy", rating: 4 });
  const citrus = bottle("Citrus Day", { wear_time: "day", scent_tags: "citrus,fresh", rating: 4 });
  const [first, second] = rankPerfumes([citrus, oud], { now: evening });
  assert.equal(first.item.display_name, "Black Oud");
  assert.ok(first.reasons.includes("Made for evenings"));
  assert.ok(first.reasons.some((r) => /winter/.test(r)));
  assert.equal(second.item.display_name, "Citrus Day");
  const [hotDay] = rankPerfumes([oud, citrus], { now: morning });
  assert.equal(hotDay.item.display_name, "Citrus Day");
  assert.ok(hotDay.reasons.some((r) => /Fresh for summer/.test(r)));
});

test("going out flips a morning to evening scents; work avoids heavy ones", () => {
  const oud = bottle("Black Oud", { wear_time: "evening", scent_tags: "oud" });
  const day = bottle("Office Fresh", { wear_time: "day", scent_tags: "fresh" });
  assert.equal(rankPerfumes([day, oud], { now: morning, tempC: 24, purpose: "out" })[0].item.display_name, "Black Oud");
  assert.equal(rankPerfumes([day, oud], { now: evening, tempC: 24, purpose: "work" })[0].item.display_name, "Office Fresh");
});

test("ratings, favourites and variety change the pick", () => {
  const loved = bottle("Loved", { rating: 5, wear_time: "evening" });
  const fine = bottle("Fine", { rating: 3, wear_time: "evening" });
  assert.equal(rankPerfumes([fine, loved], { now: evening })[0].item.display_name, "Loved");
  const wornToday = { ...loved, last_worn_on: localDay(evening), wear_count: 1 };
  const ranked = rankPerfumes([fine, wornToday], { now: evening });
  assert.equal(ranked[0].item.display_name, "Fine", "worn today rests");
  assert.equal(ranked[1].reasons[0], "Already worn today");
  const sitting = { ...fine, last_worn_on: "2026-11-01", wear_count: 2 };
  assert.ok(scorePerfume(sitting, { now: evening }).reasons.some((r) => /Not worn in 4 weeks/.test(r)));
});

test("deodorants, empty and finished bottles are never suggested", () => {
  assert.equal(canSuggest(bottle("Deo", { subcategory: "deodorant" })), false);
  assert.equal(canSuggest(bottle("Done", { fill_level: "empty" })), false);
  assert.equal(canSuggest(bottle("Old", { lifecycle_status: "archived" })), false);
  assert.equal(canSuggest(bottle("Ok", { fill_level: "low" })), true);
});

test("the pick is stable all day and names a layering partner on the shelf", () => {
  const a = bottle("Alpha"), b = bottle("Beta");
  const c = bottle("Gamma", { layer_with: [{ item_id: "alpha", name: "Alpha" }] });
  const ids = (d: Date) => rankPerfumes([a, b, c], { now: d }).map((p) => p.item.item_id).join();
  assert.equal(ids(new Date(2026, 11, 5, 18)), ids(new Date(2026, 11, 5, 23)));
  assert.equal(scorePerfume(c, { now: evening }, [a, b, c]).partner, "Alpha");
});

test("refills: running low adds one entry, buying tops up the same bottle", () => {
  const owned = bottle("Illusion", { brand: "Ababel", bottle_ml: 10, fill_level: "low", rating: 4 });
  const refill = refillFor(owned);
  assert.equal(refill.lifecycle_status, "wanted");
  assert.equal(refill.item_id, "");
  assert.equal(refill.want_priority, "medium");
  assert.equal(refillFor({ ...owned, fill_level: "empty" }).want_priority, "high");
  const listed = { ...refill, item_id: "w1", bottle_ml: 50 };
  assert.equal(refillListed(owned, [owned, listed]), true);
  assert.equal(refillListed(owned, [owned]), false);
  assert.equal(sameBottle(listed, [owned, listed])?.item_id, owned.item_id);
  assert.equal(sameBottle({ ...listed, brand: "Other house" }, [owned, listed]), undefined);
  assert.equal(sameBottle({ ...listed, display_name: "West Coast" }, [owned, listed]), undefined);
  const sized = { ...listed, display_name: "Illusion 50 ml" };
  assert.equal(sameBottle(sized, [owned, sized])?.item_id, owned.item_id, "sizes in names are ignored");
  assert.equal(refillListed(owned, [owned, sized]), true);
  assert.equal(sameBottle({ ...sized, display_name: "Illusion 2" }, [owned]), undefined);
});
