import { test } from "node:test";
import assert from "node:assert/strict";
import { blankFor, type Item } from "./domain.ts";
import { deletePairing, groupByWhen, pairingsFor, pairingsOf, savePairing } from "./pairing.ts";

const bottle = (id: string, extra: Partial<Item> = {}): Item => ({
  ...blankFor("fragrance"),
  item_id: id,
  display_name: id[0].toUpperCase() + id.slice(1),
  ...extra,
});
const apply = (items: Item[], changed: Item[]) =>
  items.map((i) => changed.find((c) => c.item_id === i.item_id) || i);

test("older two-way layering notes collapse into one pairing that counts as working", () => {
  const items = [
    bottle("oud", { layer_with: [{ item_id: "green", name: "Green" }] }),
    bottle("green", { layer_with: [{ item_id: "oud", name: "Oud" }] }),
  ];
  const pairs = pairingsOf(items);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].verdict, "keep");
  assert.equal(pairingsFor(items[1], pairs)[0].partnerName, "Oud");
});

test("saving a pairing stores it once on the base with verdict, when and note", () => {
  let items = [
    bottle("oud", { layer_with: [{ item_id: "green", name: "Green" }] }),
    bottle("green", { layer_with: [{ item_id: "oud", name: "Oud" }] }),
    bottle("citrus"),
  ];
  const editing = pairingsOf(items)[0];
  items = apply(items, savePairing(items, { baseId: "green", topId: "oud", verdict: "testing", when: "evening", note: " 2 + 1 " }, editing));
  assert.deepEqual(items[0].layer_with, []);
  assert.deepEqual(items[1].layer_with, [{ item_id: "oud", name: "Oud", verdict: "testing", when: "evening", note: "2 + 1" }]);
  const [p] = pairingsOf(items);
  assert.equal(p.base.item_id, "green");
});

test("a duplicate or self pairing is refused, and delete removes both directions", () => {
  const items = [
    bottle("oud", { layer_with: [{ item_id: "green", name: "Green" }] }),
    bottle("green", { layer_with: [{ item_id: "oud", name: "Oud" }, { item_id: "citrus", name: "Citrus" }] }),
    bottle("citrus"),
  ];
  assert.throws(() => savePairing(items, { baseId: "green", topId: "oud", verdict: "keep", when: "", note: "" }), /already have/);
  assert.throws(() => savePairing(items, { baseId: "oud", topId: "oud", verdict: "keep", when: "", note: "" }), /different/);
  assert.throws(() => savePairing(items, { baseId: "oud", topId: "citrus", verdict: "keep", when: "", note: "x".repeat(301) }), /under 300/);
  const after = apply(items, deletePairing(items, pairingsOf(items).find((p) => p.key === "green|oud")!));
  assert.deepEqual(after[0].layer_with, []);
  assert.deepEqual(after[1].layer_with, [{ item_id: "citrus", name: "Citrus" }]);
});

test("a pairing survives when the top perfume is finished or deleted", () => {
  const items = [bottle("oud", { layer_with: [{ item_id: "gone", name: "Old bottle" }, { item_id: "done", name: "Done" }] }), bottle("done", { lifecycle_status: "archived" })];
  const pairs = pairingsOf(items);
  assert.deepEqual(pairs.map((p) => [p.top.name, p.top.status]).sort(), [["Done", "finished"], ["Old bottle", "gone"]]);
});

test("list sections run Day, Night, Versatile, then not set, one section per bottle", () => {
  const groups = groupByWhen([
    bottle("a", { wear_time: "special_night" }),
    bottle("b", { wear_time: "evening" }),
    bottle("c", { wear_time: "day,evening" }),
    bottle("d", { wear_time: "day" }),
    bottle("e", { wear_time: "special_day" }),
    bottle("f"),
  ]);
  assert.deepEqual(groups.map((g) => [g.key, g.items.map((i) => i.item_id)]), [
    ["day", ["d", "e"]],
    ["night", ["a", "b"]],
    ["versatile", ["c"]],
    ["unset", ["f"]],
  ]);
});

test("older festive pairings read as night", () => {
  const items = [bottle("a", { layer_with: [{ item_id: "b", name: "B", when: "festive" }] }), bottle("b")];
  assert.equal(pairingsOf(items)[0].when, "evening");
});
