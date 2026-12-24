import { test } from "node:test";
import assert from "node:assert/strict";
import { accentColours, baseFill, fabricOf, stripeWeight } from "./look.ts";
import { colours, draftFromSuggestion } from "./domain.ts";

const shirt = { category: "top" as const, subcategory: "shirt", primary_colour: "beige" };

test("accent colours come from the name and notes, in order, longest name first", () => {
  assert.deepEqual(accentColours({ ...shirt, notes: "beige/white/thin navy" }), [colours.white, colours.navy]);
  assert.deepEqual(accentColours({ ...shirt, display_name: "Light blue striped shirt" }), [colours.light_blue]);
  assert.deepEqual(accentColours({ ...shirt, notes: "gray lines" }), [colours.grey]);
});

test("multicolour pieces are drawn in their first named colour", () => {
  assert.equal(baseFill({ ...shirt, primary_colour: "multicolour", display_name: "Maroon and navy check shirt" }), colours.maroon);
  assert.equal(baseFill({ ...shirt, colour_hex: "#123456" }), "#123456");
});

test("fabric follows material first, then the kind of piece", () => {
  assert.equal(fabricOf({ category: "bottom", subcategory: "jeans", primary_colour: "blue" }), "denim");
  assert.equal(fabricOf({ category: "top", subcategory: "sweater", primary_colour: "grey" }), "knit");
  assert.equal(fabricOf({ category: "shoes", subcategory: "loafers", primary_colour: "brown" }), "leather");
  assert.equal(fabricOf({ category: "shoes", subcategory: "boots", primary_colour: "brown", display_name: "Suede chelsea boots" }), "suede");
  assert.equal(fabricOf({ category: "fragrance", subcategory: "parfum", primary_colour: "gold" }), "none");
  assert.equal(fabricOf(shirt), "weave");
  assert.equal(stripeWeight({ ...shirt, notes: "pink/white pinstripe" }), "pin");
});

test("AI look details are cleaned before they reach the form", () => {
  const d = draftFromSuggestion({
    category: "top", subcategory: "shirt", primary_colour: "pink", colour_hex: "#E0A0B0",
    other_colours: ["white", "navy", "bogus", "pink"], pattern_detail: "pin<stripe>", sleeve_length: "long", material: "silk",
  });
  assert.equal(d.colour_hex, "#e0a0b0");
  assert.equal(d.notes, "Also white, navy. Pinstripe.");
  assert.equal(d.sleeve_length, "unknown");
  assert.equal(d.material, "unknown");
  const perfume = draftFromSuggestion({ category: "fragrance", subcategory: "parfum", colour_hex: "nope" });
  assert.equal(perfume.colour_hex ?? null, null);
  assert.equal(perfume.material, undefined);
});

test("a new photo refreshes how a piece looks and keeps what the owner set", async () => {
  const { refreshLook, blankFor } = await import("./domain.ts");
  const current = {
    ...blankFor("top"),
    item_id: "a",
    display_name: "Maroon and navy check shirt",
    subcategory: "shirt",
    primary_colour: "multicolour",
    pattern: "checked",
    brand: "Abercrombie & Fitch",
    favourite: true,
    formality: "casual",
    usage_group: "out",
    notes: "Size M. Also grey.",
    colour_hex: "#a59a8c",
    wear_count: 4,
  };
  const reading = draftFromSuggestion({
    category: "top", subcategory: "shirt", primary_colour: "maroon", pattern: "checked", pattern_detail: "tartan",
    other_colours: ["navy"], sleeve_length: "full", material: "unknown", formality: "formal", display_name: "Plaid shirt", brand: "",
  });
  const { item, changed } = refreshLook(current, reading);
  assert.equal(item.primary_colour, "maroon");
  assert.equal(item.colour_hex, null);
  assert.equal(item.sleeve_length, "full");
  assert.equal(item.notes, "Size M. Also navy. Tartan.");
  assert.equal(item.display_name, "Maroon and navy check shirt");
  assert.equal(item.brand, "Abercrombie & Fitch");
  assert.equal(item.formality, "casual");
  assert.equal(item.favourite, true);
  assert.equal(item.wear_count, 4);
  assert.equal(item.material, current.material);
  assert.deepEqual(changed, ["colour", "sleeve", "shade", "colour notes"]);
  assert.equal(refreshLook(item, reading).changed.length, 0);
  assert.throws(() => refreshLook(current, draftFromSuggestion({ category: "fragrance", subcategory: "parfum" })), /perfume/);
});

test("a reading with no other colours keeps the earlier colour note", async () => {
  const { refreshLook, blankFor } = await import("./domain.ts");
  const current = { ...blankFor("top"), notes: "Size M. Also grey." };
  const { item } = refreshLook(current, draftFromSuggestion({ category: "top", subcategory: "shirt", primary_colour: "white" }));
  assert.equal(item.notes, "Size M. Also grey.");
});
