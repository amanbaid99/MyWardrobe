import { colours, fillOf, validHex, type Item } from "./domain.ts";

/**
 * How a piece should look when drawn. Everything here is worked out from the
 * saved details only (category, type, material, name and notes), so the same
 * rules apply to pieces added by hand, by photo in the app, or by an agent
 * from a photo sent in chat. No photo is ever needed or stored.
 */
export type Fabric = "weave" | "denim" | "knit" | "leather" | "suede" | "canvas" | "none";

export type LookItem = Pick<Item, "category" | "subcategory" | "primary_colour"> &
  Partial<Pick<Item, "colour_hex" | "material" | "display_name" | "notes" | "pattern">>;

const words = (item: LookItem) => `${item.material || ""} ${item.display_name || ""} ${item.notes || ""}`.toLowerCase();

/** The surface to draw: fabric grain, denim twill, knit rib, leather sheen or nothing (glass, metal). */
export function fabricOf(item: LookItem): Fabric {
  const sub = item.subcategory.toLowerCase();
  const text = words(item);
  if (item.category === "fragrance") return "none";
  if (item.category === "accessory" && ["watch", "eyewear"].includes(sub)) return "none";
  if (/\bsuede\b|nubuck/.test(text)) return "suede";
  if (/\bleather\b/.test(text)) return "leather";
  if (/\bdenim\b/.test(text) || sub === "jeans") return "denim";
  if (/\bknit|wool|cashmere|merino|fleece|ribbed\b/.test(text)) return "knit";
  if (["sweater", "cardigan", "socks"].includes(sub)) return "knit";
  if (item.category === "shoes") {
    if (["formal-shoes", "loafers", "boots", "heels", "flats"].includes(sub)) return "leather";
    return "canvas";
  }
  if (item.category === "accessory" && ["bag", "belt"].includes(sub)) return "leather";
  return "weave";
}

/**
 * Other colours named in the name or notes, in the order they appear, e.g.
 * "Beige check shirt, beige/white/thin navy" gives white then navy. Longer
 * names win ("light blue" is not also read as "blue").
 */
export function accentColours(item: LookItem, limit = 2): string[] {
  let text = ` ${(item.display_name || "")} ${(item.notes || "")} `.toLowerCase().replace(/[/,&+()-]/g, " ");
  const found: { key: string; at: number }[] = [];
  const keys = Object.keys(colours)
    .filter((k) => k !== "unknown" && k !== "multicolour")
    .sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const name = key.replace("_", " ");
    const alias = name === "grey" ? "(?:grey|gray)" : name;
    const re = new RegExp(`\\b${alias}\\b`, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      found.push({ key, at: m.index });
      text = text.slice(0, m.index) + " ".repeat(m[0].length) + text.slice(m.index + m[0].length);
    }
  }
  const order = found.sort((a, b) => a.at - b.at).map((f) => f.key);
  const unique = [...new Set(order)].filter((k) => k !== item.primary_colour);
  return unique.slice(0, limit).map((k) => colours[k]);
}

/**
 * Main fill. A piece saved as "multicolour" with named colours (say "Maroon
 * and navy check shirt") is drawn in its first named colour, with the rest as
 * the print, instead of a flat grey-brown.
 */
export function baseFill(item: LookItem): string {
  if (validHex(item.colour_hex)) return item.colour_hex!.toLowerCase();
  if (item.primary_colour === "multicolour") {
    const [first] = accentColours(item, 1);
    if (first) return first;
  }
  return fillOf(item);
}

/** Thin pinstripes when the notes say so, otherwise a bolder stripe. */
export function stripeWeight(item: LookItem): "pin" | "bold" {
  return /pin ?stripe|thin stripe|fine stripe/.test(words(item)) ? "pin" : "bold";
}

