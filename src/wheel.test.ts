import { test } from "node:test";
import assert from "node:assert/strict";
import { blankFor, type Item } from "./domain.ts";
import { chosenFamily, estimateFamily, familyOf, onWheel, pairingIdeas, wheelDistance, withFamily } from "./wheel.ts";

const bottle = (id: string, extra: Partial<Item> = {}): Item => ({
  ...blankFor("fragrance"),
  item_id: id,
  display_name: id,
  ...extra,
});

test("the chosen family is stored as a token and keeps other style tags", () => {
  const a = withFamily({ style_tags: "keep,family:citrus" }, "woody_amber");
  assert.equal(a.style_tags, "keep,family:woody_amber");
  assert.equal(chosenFamily(a), "woody_amber");
  assert.equal(withFamily(a, "").style_tags, "keep");
  assert.equal(chosenFamily({ style_tags: "family:nonsense" }), "");
});

test("families are estimated from scent tags when not chosen", () => {
  assert.equal(estimateFamily(bottle("a", { scent_tags: "sweet,spicy" })), "amber");
  assert.equal(estimateFamily(bottle("b", { scent_tags: "sweet,oud" })), "woody_amber");
  assert.equal(estimateFamily(bottle("c", { scent_tags: "fresh,green" })), "green");
  assert.equal(estimateFamily(bottle("d", { scent_tags: "fresh,citrus" })), "citrus");
  assert.equal(estimateFamily(bottle("e")), "");
  assert.deepEqual(familyOf(bottle("f", { scent_tags: "spicy", style_tags: "family:soft_amber" })), { key: "soft_amber", estimated: false });
  assert.deepEqual(familyOf(bottle("g", { scent_tags: "spicy" })), { key: "amber", estimated: true });
});

test("deodorants, finished and wanted bottles stay off the wheel; attars are on it", () => {
  assert.equal(onWheel(bottle("deo", { subcategory: "deodorant" })), false);
  assert.equal(onWheel(bottle("old", { lifecycle_status: "archived" })), false);
  assert.equal(onWheel(bottle("want", { lifecycle_status: "wanted" })), false);
  assert.equal(onWheel(bottle("attar", { subcategory: "attar" })), true);
});

test("the wheel wraps around", () => {
  assert.equal(wheelDistance("fruity", "floral"), 1);
  assert.equal(wheelDistance("floral", "dry_woods"), 6);
  assert.equal(wheelDistance("amber", "citrus"), 6);
});

test("pairing ideas put a fresh top over a warm base and skip tried pairs and same-scent clones", () => {
  const items = [
    bottle("oud", { style_tags: "family:woody_amber", rating: 3 }),
    bottle("citrus", { style_tags: "family:citrus", rating: 5 }),
    bottle("swy1", { style_tags: "family:soft_amber", inspired_by: "SWY Intensely" }),
    bottle("swy2", { style_tags: "family:amber", inspired_by: "swy intensely " }),
    bottle("deo", { subcategory: "deodorant", style_tags: "family:citrus" }),
  ];
  const ideas = pairingIdeas(items, new Set(), 10);
  const names = ideas.map((i) => `${i.base.item_id}>${i.top.item_id}:${i.kind}`);
  assert.ok(names.includes("oud>citrus:contrast"));
  assert.ok(!names.some((n) => n.startsWith("swy1>swy2") || n.startsWith("swy2>swy1")));
  assert.ok(!names.some((n) => n.includes("deo")));
  assert.equal(names[0], "oud>citrus:contrast");
  const tried = pairingIdeas(items, new Set(["citrus|oud"]), 10).map((i) => i.base.item_id + ">" + i.top.item_id);
  assert.ok(!tried.includes("oud>citrus"));
});
