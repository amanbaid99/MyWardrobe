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

test("grouping by when puts a perfume in each of its wear times", () => {
  const groups = groupByWhen([bottle("a", { wear_time: "day,gym" }), bottle("b")]);
  assert.deepEqual(groups.map((g) => [g.key, g.items.map((i) => i.item_id)]), [["day", ["a"]], ["gym", ["a"]], ["unset", ["b"]]]);
});

test("list sections run Daily day, Daily night, Special day, Special night, Gym", () => {
  const groups = groupByWhen([
    bottle("a", { wear_time: "special_night" }),
    bottle("b", { wear_time: "evening" }),
    bottle("c", { wear_time: "gym" }),
    bottle("d", { wear_time: "day" }),
    bottle("e", { wear_time: "special_day" }),
  ]);
  assert.deepEqual(groups.map((g) => g.key), ["day", "evening", "special_day", "special_night", "gym"]);
});

test("older festive wear times and pairings read as special night", () => {
  const groups = groupByWhen([bottle("a", { wear_time: "evening,festive" })]);
  assert.deepEqual(groups.map((g) => g.key), ["evening", "special_night"]);
  const items = [bottle("a", { layer_with: [{ item_id: "b", name: "B", when: "festive" }] }), bottle("b")];
  assert.equal(pairingsOf(items)[0].when, "special_night");
});
