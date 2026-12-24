# Wardrobe

Private, mobile-first digital wardrobe, built with React + TypeScript + Vite and the existing Supabase **tracker** project. Start here, then read [the handoff](docs/HANDOFF.md).

## Run

Node 24 recommended. `npm ci`, then `npm run dev`. `npm run build` checks TypeScript and builds `dist/`. `npm test` runs the authentication/domain/database checks; `npm run test:ui` runs the DOM interaction checks. These are not device screenshot or full signed-in browser tests. `.env.example` contains public Supabase browser settings; copy to `.env.local` only to override them. Never put OpenRouter or service-role secrets in any `VITE_` variable.

## Current delivery (December 2026 reset)

The app was deliberately rebuilt around a simpler idea: log a few **key pieces**, never store photos, and build outfits from them.

- **Closet:** colour-tinted illustrations (no photos), grouped by category, search, favourites, archived filter. **Select** lets you pick several pieces and change wear-for groups (add or remove), occasion, season and favourite in one go, or archive and restore them together.
- **Add a piece:** three ways in: upload a photo, describe it in a few words, or add manually. Photo and description go to a server-side AI call (`api/capture.mjs`) that suggests category, type, colour (and exact shade), other colours, print, sleeve, visible material, occasion and name for **one** item. You review and save. The photo is resized in the browser, sent once and discarded. The editor keeps type, colour and pattern up front and tucks occasion, wear-for and notes under More details. Existing pieces can be refreshed with **Update from photo** or **Describe again**, which only change how the piece looks.
- **Drawings:** each piece is drawn from its details with fabric grain, denim twill, knit rib or leather sheen, soft folds and real stripes and checks in its named colours (`src/look.ts`). See `docs/PHOTO_INTAKE.md` for the rules, including adding pieces from photos sent in chat.
- **Perfumes:** their own tab. Brand, type, bottle colour, original / inspired by / clone of (DNA), 1 to 5 stars, "how it feels on you", season, occasion, and **Layers well with** (picked from your shelf, saved by name so the note survives a finished or deleted bottle). Perfumes can be marked as finished and appear under a Finished filter.
- **Buy list:** clothes or perfumes you want, with price (₹), where to buy (shop name or link; only http/https links are clickable) and priority (Must have / Want / Someday). Sorted by priority then price, with a running total and a nudge if you already own something identical. **Bought it** moves the entry into the closet or perfume shelf with all its details. Stored as `lifecycle_status = 'wanted'` on items, so wanted items never appear in the closet, outfit builder or layering picker.
- **Outfits:** a flat-lay builder with Layer, Top + Bottom or One-piece, Shoes, Accessory and Scent slots. Pick pieces, lock them, and Shuffle the rest (occasion-aware, avoids two bold colours or two patterns). The page asks one question, **Dress for** (Anything, Everyday, Office, Date night, Festive, Interview, Travel). Each choice sets how dressy the look is and which piece types it prefers, then builds a look, falling back to whatever you own. There is no separate occasion or wear-for filter on this page. Saved looks are reusable.
- **Type:** Geist (variable, self-hosted via `@fontsource-variable/geist`), the same typeface as the owner's other app. Browsers download only the Latin file for English text.
- **Desktop:** sidebar layout with wider grids and a side-by-side outfit builder. **Phone:** floating tab bar with an add button.

Saved looks, favourites and perfume notes use migration `20261205134758_wardrobe_outfits_and_perfume_notes.sql`, applied to tracker on 5 December 2026 with the owner's approval. Never reapply it. If it were missing, the app detects that and switches those features off with an explanation.

Removed in the reset: bulk text import, multi-item photo capture, AI assignment review, duplicate merging, filter sheet, preferences, outfit ratings and the privacy page. The old database objects still exist and are untouched.

Production: https://my-wardrobe-wine.vercel.app

Source: https://github.com/amanbaid99/MyWardrobe/tree/wardrobe-foundation

Sample mode is clearly labelled and in memory only. Existing authorized tracker identities can sign in with an email code; no users are automatically enrolled.

## Database boundary

Project: `sbkpirchaaljlwzgntrf` (`tracker`). Tables live in `wardrobe`; scoped `public.wardrobe_*` SECURITY INVOKER RPC functions expose only Wardrobe operations and preserve RLS. Do not expose the entire schema or change existing tracker/Auth objects. Memberships are administered separately; clients cannot grant membership. Signup remains subject to tracker's existing invite trigger. Wardrobe deletion must never delete a shared Auth account or tracker records.

Applied migration: `supabase/migrations/20261111111732_wardrobe_foundation.sql`. `docs/schema.sql` is a human-readable copy and must stay identical. Do not apply both. Extension migration `20261111123317_wardrobe_usability_and_feedback.sql` is also applied; it adds optional garment attributes, validated recommendations, feedback, export and scoped clear functions. Never reapply either migration to tracker. Existing finance tables and Auth settings must be preserved.

## Project map

- `src/main.tsx`: app shell (sidebar / tab bar), Auth session, hash routing (`#closet`, `#outfits`, `#perfumes`), all Supabase RPC calls, account sheet.
- `src/Closet.tsx`, `src/Perfumes.tsx`, `src/Outfits.tsx`: the three pages.
- `src/ItemSheet.tsx`: add/edit sheet with photo capture and perfume fields.
- `src/ui.tsx`: shared Sheet, Tile, FlatLay, Stars, ChipRow, favourite button.
- `src/capture.ts`: browser photo resize and `/api/capture` call.
- `src/domain.ts` (+ `domain.test.ts`): types, options, sample data, AI suggestion sanitiser, outfit shuffle and clash rules.
- `src/Garment.tsx`: deterministic SVG illustrations per type, colour and pattern.
- `src/Choices.tsx`: chip and colour pickers. `src/AuthDialog.tsx`, `src/EmailSignIn.tsx`, `src/auth.ts`: sign-in.
- `src/db.ts` / `src/client.ts`: lazily loaded Supabase client.
- `src/style.css`: token-based design system with light and dark themes.
- `api/capture.mjs`: Vercel function, one photo to one item suggestion.
- `docs/HANDOFF.md`: decisions, status, limitations and next tasks. `docs/PRD.md`: original PRD, superseded by the December reset where they differ.

## Hosting

Production hosting setup is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), with reproducible Vercel configuration in `vercel.json`. Production is deployed at https://my-wardrobe-wine.vercel.app. Production uses the app’s Supabase login; Vercel login is required only for previews. Git pushes to `wardrobe-foundation` automatically deploy production. The separate private Sites preview remains available.

Private Sites deployment, identity in `.openai/hosting.json`. GitHub origin remains `amanbaid99/MyWardrobe`. Deployment uses the same source via a separate Sites remote. Source is portable: static `dist/` can also be hosted on Vercel. Configure the eventual production origin in Supabase's redirect allowlist before testing password recovery or invited signup; preserve tracker URLs and Site URL.

## Scope still to build

Verify signed-in flows and live photo capture on a real device, and consider wear tracking or "not worn lately".

## Signing in

Use the same email as the finance app, choose **Email me a sign-in code**, and enter the latest emailed code in Wardrobe. Email-code requests never create new accounts or grant membership. No shared Auth settings, templates, passwords or invite rules were changed.

## AI capture setup

`OPENROUTER_API_KEY` is a server-only Production environment variable in Vercel; never place it in a VITE\_ variable. `OPENROUTER_MODEL` is optional; otherwise the endpoint picks a listed free vision model. Routing denies provider data collection. Quota: existing `wardrobe_reserve_capture` limits (10/hour/user, 100/day/user, 900/day/project). Photos are resized to at most 1280px in the browser and capped at 2.5 MB server-side.
