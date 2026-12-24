# Adding pieces from photos

One set of rules turns a photo into a saved piece that draws realistically, whether the photo comes in through the app or is sent to an AI agent in chat. The photo itself is never stored. Only the details below are saved, and the drawing (`src/Garment.tsx`, rules in `src/look.ts`) is built from them.

## What makes the drawing look like the real piece

| Detail | Column | Used for |
| --- | --- | --- |
| Category and type | `category`, `subcategory` | Shape (shirt, polo, jeans, loafers and so on) |
| Main colour | `primary_colour`, and `colour_hex` when the exact shade is known | Fill. A `multicolour` piece is drawn in the first colour named in its name or notes |
| Other colours | `notes`, written as `Also white, navy.` | Stripe and check lines, in the order named |
| Print | `pattern` (solid, striped, checked, other) plus `notes` such as `Pinstripe.` | Pinstripe vs bold stripe, two-colour checks, small prints |
| Sleeve | `sleeve_length` (full, half, sleeveless) | Sleeve shape for tops, layers and one-pieces |
| Material | `material` (denim, knit, leather, suede, linen, cotton, canvas, wool) | Surface: denim twill, knit rib, leather sheen, suede nap, cotton grain. When unknown it follows the type (jeans are denim, sweaters are knit, loafers are leather) |
| Brand | `brand` | Sneaker side marks for Nike, Adidas, Puma and New Balance |

Only record a material when it is obvious from the photo. Leave anything uncertain as `unknown`.

## In the app

Add a piece offers three ways in: **Upload a photo**, **Describe it** (a few words) and **Add manually**. Photo and description both go to `/api/capture`, which returns the fields above (including `colour_hex`, `other_colours`, `pattern_detail`, `sleeve_length`, `material`). `lookDetails` in `src/domain.ts` cleans them (allowed values only, at most three other colours) and writes the other colours and print into notes. The owner checks the draft before it is saved.

## Updating a piece already in the closet

In the edit sheet (signed in), **Update from photo** and **Describe again** sit under the drawing. They use the same reader, then `refreshLook` in `src/domain.ts` merges the result: only kind, type, colour, exact shade, pattern, sleeve and material can change, and an `unknown` reading never overwrites a known value. Name, brand, favourite, occasion, wear-for groups, wear history and the owner's own notes stay. A new `Also ...` colour line replaces the old one, and print words are not repeated. A new colour without an exact shade clears the old shade. A clothing photo is refused for a perfume and the other way round. The sheet lists what changed, and nothing is saved until Save changes.

## Outside the app (photos sent to an agent in chat)

1. View the photo in chat only. Never save it to the repository, Supabase or anywhere else.
2. For each piece, fill the table above the same way the app would: allowed values only, `unknown` when unsure, other colours and print in notes as `Also <colours>. <Print>.`, then any extra the owner mentions (size, label, "New, stitched.").
3. Insert with a guarded block on the production Wardrobe schema only: exactly one membership, one owner across items, no name clash with an existing active piece. Do not touch tracker tables, Auth or memberships.
4. No code change is needed: the drawing picks the new details up automatically.
5. Record the additions in `docs/HANDOFF.md` without the photo.
