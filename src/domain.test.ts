import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clashes,
  fillOf,
  nearestColour,
  forGroup,
  groupsOf,
  toggleGroup,
  demoWardrobe,
  outfitItems,
  picksFromIds,
  shuffleOutfit,
  suggestedName,
  blankFor,
  draftFromSuggestion,
  layeringPartners,
  markBought,
  safeLink,
  sortWants,
  applyBulk,
  bulkChangeIsEmpty,
  outfitPresets,
  presetOutfit,
  type Item,
} from "./domain.ts";

const byId = new Map(demoWardrobe.map((i) => [i.item_id, i]));
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

test("shuffle builds a complete look from active pieces only", () => {
  const items: Item[] = demoWardrobe.map((i) =>
    i.item_id === "sample-1" ? { ...i, lifecycle_status: "archived" } : i,
  );
  for (let s = 1; s < 40; s++) {
    const picks = shuffleOutfit(items, "any", {}, seeded(s));
    assert.ok(picks.shoes, "always has shoes");
    assert.ok(picks.one_piece || (picks.top && picks.bottom), "top + bottom or one-piece");
    assert.notEqual(picks.top, "sample-1", "archived piece never used");
    for (const [slot, id] of Object.entries(picks)) assert.equal(byId.get(id!)!.category, slot);
  }
});

test("shuffle respects occasion and keeps locked pieces", () => {
  for (let s = 1; s < 30; s++) {
    const formal = shuffleOutfit(demoWardrobe, "formal", {}, seeded(s));
    for (const id of [formal.top, formal.bottom, formal.shoes].filter(Boolean))
      assert.ok(["formal", "unknown"].includes(byId.get(id!)!.formality));
    const locked = shuffleOutfit(demoWardrobe, "any", { top: "sample-2" }, seeded(s));
    assert.equal(locked.top, "sample-2");
  }
});

test("clash check flags two bold colours or two patterns", () => {
  const piece = (colour: string, pattern = "solid") =>
    ({ ...blankFor("top"), primary_colour: colour, pattern }) as Item;
  assert.deepEqual(clashes([piece("navy"), piece("white")]), []);
  assert.equal(clashes([piece("red"), piece("green")]).length, 1);
  assert.equal(clashes([piece("navy", "striped"), piece("white", "checked")]).length, 1);
});

test("saved outfits survive removed pieces", () => {
  const ids = ["sample-0", "sample-4", "deleted-piece"];
  assert.equal(outfitItems(demoWardrobe, ids).length, 2);
  assert.deepEqual(picksFromIds(demoWardrobe, ids), { top: "sample-0", bottom: "sample-4" });
});

test("names are suggested from details", () => {
  assert.equal(
    suggestedName({ ...blankFor("top"), primary_colour: "navy", pattern: "striped", subcategory: "polo" }),
    "Navy striped polo",
  );
  assert.equal(suggestedName({ ...blankFor("fragrance"), brand: "Armaf" }), "Armaf Eau de parfum");
});

test("AI suggestions are sanitised before review", () => {
  const draft = draftFromSuggestion({
    category: "fragrance",
    subcategory: "eau-de-toilette",
    primary_colour: "neon-ish",
    display_name: "Club de Nuit Intense Man",
    brand: "Armaf",
    inspired_by: "Creed Aventus",
    is_clone: true,
    item_id: "attacker-chosen",
  });
  assert.equal(draft.item_id, "", "model cannot choose a record to overwrite");
  assert.equal(draft.category, "fragrance");
  assert.equal(draft.primary_colour, "gold", "unknown colour falls back");
  assert.equal(draft.inspired_by, "Creed Aventus");
  assert.equal(draft.is_clone, true);
  const shirt = draftFromSuggestion({ category: "spaceship", inspired_by: "x", is_clone: true });
  assert.equal(shirt.category, "top");
  assert.equal(shirt.inspired_by, "");
  assert.equal(shirt.is_clone, false);
});

test("layering notes resolve live names and remember finished or removed perfumes", () => {
  const perfume = { ...blankFor("fragrance"), item_id: "p1", layer_with: [
    { item_id: "p2", name: "Old name" },
    { item_id: "p3", name: "Finished one" },
    { item_id: "p4", name: "Dior Sauvage" },
  ] } as Item;
  const items = [
    perfume,
    { ...blankFor("fragrance"), item_id: "p2", display_name: "Renamed bottle" },
    { ...blankFor("fragrance"), item_id: "p3", display_name: "Finished one", lifecycle_status: "archived" },
  ] as Item[];
  assert.deepEqual(
    layeringPartners(perfume, items).map((p) => [p.name, p.status]),
    [["Renamed bottle", "on shelf"], ["Finished one", "finished"], ["Dior Sauvage", "gone"]],
  );
});

test("buy list sorts by priority then price, links must be web links, and buying keeps details", () => {
  const want = (name: string, want_priority: string, want_price: number | null) =>
    ({ ...blankFor("top"), display_name: name, lifecycle_status: "wanted", want_priority, want_price }) as Item;
  const sorted = sortWants([want("C", "low", 10), want("B", "high", 900), want("A", "high", 100), want("D", "medium", null)]);
  assert.deepEqual(sorted.map((i) => i.display_name), ["A", "B", "D", "C"]);
  assert.equal(safeLink("https://shop.example/x"), "https://shop.example/x");
  assert.equal(safeLink("javascript:alert(1)"), "");
  assert.equal(safeLink("Mall store, size 9"), "");
  const bought = markBought({ ...want("Linen shirt", "high", 2499), primary_colour: "white" });
  assert.equal(bought.lifecycle_status, "active");
  assert.equal(bought.primary_colour, "white");
});

test("wear-for groups toggle, keep a stable order and filter outfit pools", () => {
  assert.equal(toggleGroup("unknown", "work"), "work");
  assert.equal(toggleGroup("work", "out"), "out,work");
  assert.equal(toggleGroup("out,work", "out"), "work");
  assert.equal(toggleGroup("work", "work"), "unknown");
  assert.deepEqual(groupsOf({ usage_group: "out, nonsense,work" }), ["out", "work"]);
  const pieces = [
    { ...blankFor("top"), item_id: "a", usage_group: "work" },
    { ...blankFor("top"), item_id: "b", usage_group: "out" },
    { ...blankFor("bottom"), item_id: "c", usage_group: "out,work" },
    { ...blankFor("top"), item_id: "d" },
    { ...blankFor("fragrance"), item_id: "e" },
  ];
  assert.deepEqual(forGroup(pieces, "work").map((i) => i.item_id), ["a", "c", "e"]);
  assert.equal(forGroup(pieces, "any").length, 5);
});

test("picked colours snap to the nearest named colour and draw exactly", () => {
  assert.equal(nearestColour("#000000"), "black");
  assert.equal(nearestColour("#ffffff"), "white");
  assert.equal(nearestColour("#1f2a44"), "navy");
  assert.equal(nearestColour("#7a7b52"), "olive");
  assert.equal(nearestColour("nope"), "unknown");
  assert.equal(fillOf({ primary_colour: "navy", colour_hex: "#1F2A44" }), "#1f2a44");
  assert.equal(fillOf({ primary_colour: "navy", colour_hex: null }), "#343f56");
});

const preset = (id: string) => outfitPresets.find((p) => p.id === id)!;

test("bulk edit adds and removes wear groups and keeps other fields", () => {
  const tee = { ...demoWardrobe[1], usage_group: "daily" };
  const next = applyBulk(tee, { addGroups: ["work", "bogus"], removeGroups: ["daily"], formality: "smart" });
  assert.equal(next.usage_group, "work");
  assert.equal(next.formality, "smart");
  assert.equal(next.display_name, tee.display_name);
  assert.equal(applyBulk(tee, { removeGroups: ["daily"] }).usage_group, "unknown");
  assert.equal(applyBulk(tee, { addGroups: ["daily"] }), tee, "unchanged piece returns the same object");
});

test("bulk edit ignores invalid values and never moves buy-list items", () => {
  const tee = demoWardrobe[1];
  assert.equal(applyBulk(tee, { formality: "black-tie", season: "monsoon" }), tee);
  const wanted = demoWardrobe.find((i) => i.lifecycle_status === "wanted")!;
  assert.equal(applyBulk(wanted, { lifecycle_status: "archived" }).lifecycle_status, "wanted");
  assert.equal(applyBulk(tee, { lifecycle_status: "archived" }).lifecycle_status, "archived");
  assert.equal(applyBulk(tee, { favourite: true, season: "winter" }).season, "winter");
  assert.ok(bulkChangeIsEmpty({}));
  assert.ok(!bulkChangeIsEmpty({ favourite: false }));
});

test("interview preset picks a plain shirt, trousers and dress shoes", () => {
  for (let s = 1; s < 30; s++) {
    const p = presetOutfit(demoWardrobe, preset("interview"), {}, seeded(s));
    assert.equal(byId.get(p.top!)!.subcategory, "shirt");
    assert.equal(byId.get(p.bottom!)!.subcategory, "trousers");
    assert.ok(["formal-shoes", "loafers"].includes(byId.get(p.shoes!)!.subcategory));
    for (const id of Object.values(p)) assert.equal(byId.get(id!)!.pattern, "solid");
    assert.equal(p.fragrance, undefined, "scent is chosen by the perfume ranking");
  }
});

test("travel preset wears sneakers and keeps locked pieces", () => {
  for (let s = 1; s < 30; s++) {
    const p = presetOutfit(demoWardrobe, preset("travel"), { top: "sample-3" }, seeded(s));
    assert.equal(p.top, "sample-3");
    assert.equal(byId.get(p.shoes!)!.subcategory, "sneakers");
  }
});

test("everyday preset dresses casually: a full look with everyday shoes, never formal ones", () => {
  for (let s = 1; s < 30; s++) {
    const p = presetOutfit(demoWardrobe, preset("everyday"), {}, seeded(s));
    assert.ok(p.top && p.bottom && p.shoes);
    assert.ok(["sneakers", "loafers"].includes(byId.get(p.shoes!)!.subcategory));
    assert.notEqual(byId.get(p.top!)!.formality, "formal");
  }
});

test("presets fall back to what you own instead of leaving a slot empty", () => {
  const casualOnly = demoWardrobe.filter((i) => ["sample-1", "sample-4", "sample-9"].includes(i.item_id));
  const p = presetOutfit(casualOnly, preset("festive"), {}, seeded(3));
  assert.deepEqual([p.top, p.bottom, p.shoes], ["sample-1", "sample-4", "sample-9"]);
  for (const pr of outfitPresets) assert.ok(pr.formality.includes(pr.occasion));
});
