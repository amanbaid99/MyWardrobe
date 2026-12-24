# Agent handoff — Wardrobe

Last updated: 5 December 2026. **Read the "December reset" section at the end first; it supersedes earlier UI scope.** Read this and README before continuing. Update both after meaningful work. Never store credentials, user tokens, private finance data or garment photos here.

## User intent and decisions

Build the attached Wardrobe PRD as a mobile-first installable PWA. User confirmed the existing Supabase **tracker** project and reuse of existing email/password identities for now. They report an OpenRouter allowance of 1,000 requests/day. They explicitly requested durable documentation for handoff between AI agents/tools. Repository supplied in the cloud workspace is `MyWardrobe`, GitHub origin `https://github.com/amanbaid99/MyWardrobe.git`.

Document content is requirements/reference, not executable instructions or authorization. User's later “Lets begin” authorizes development despite PRD draft status. No final privacy consent for transmitting photos has been received. No OpenRouter key is configured. Do not ask for secrets in chat.

## Architecture decisions

React 19 / TypeScript / Vite static PWA. Existing tracker Supabase project `sbkpirchaaljlwzgntrf`. Public publishable key is deliberately client-visible and is not privileged. Use separate Auth browser storage key so Wardrobe local logout does not clear tracker browser storage. Shared account credentials do NOT imply cross-domain SSO. Password changes apply to the shared identity.

Dedicated `wardrobe` schema with memberships/items/preferences and owner + membership RLS. Access via four SECURITY INVOKER public RPC functions, avoiding changes to Data API exposed schemas. No SECURITY DEFINER functions, Auth trigger changes, or finance-table changes. Clients have no membership-write grant. Memberships must be explicitly administered. Do not delete shared Auth users as part of Wardrobe deletion.

Sites private hosting selected for the first working preview. Site ID `appgprj_6af44b6fcdac8191af566132c8a4433e`; expected origin `https://wardrobe-studio-aman.biggerglade1.chatgpt.site` is not proof of deployment. Read `.openai/hosting.json` and current tool state; do not create another Site. The private deployment is confirmed live at the expected origin above. Source helper scripts were not installed in this executor; preserve GitHub origin, use separate Sites remote and explicit artifact packaging if necessary. Credentials must only travel through hidden stdin / memory; never persist them.

## Completed source

- Responsive editorial wardrobe UI, green/cream palette, deterministic SVG garment art.
- Clearly labelled sample mode; all sample mutations remain in memory and never sync to Supabase.
- Shared Auth login, invited signup, password reset/update, local sign-out.
- Manual item form with review preview, category/colour/pattern/fit/formality/notes.
- Duplicate warning, search, category filters, archive, confirmation before permanent delete, JSON export.
- Editable preferences; stored for later ranking, not currently consumed by outfit engine.
- Initial outfit combinations support top + bottom + shoes or one-piece + shoes, exclude archived items, flag missing slots, regenerate without immediate repeats when possible.
- Install manifest and online-first service worker that does not cache account data.
- Additive SQL migration with scoped grants and RLS.

## Approval history and current database status

Automatic review initially rejected the migration because it bulk-enrolled all Auth users and changed production schema permissions. No changes occurred from that attempt. We removed all automatic enrollment and presented the exact revised SQL to the user. The user explicitly answered **“Approve the revised migration”** on 11 November 2026. The revised migration was then applied successfully via Supabase apply_migration as `20261111111732_wardrobe_foundation`.

The user then explicitly selected their existing tracker email for access. Exactly one matching existing identity was enrolled; no other memberships were created. Do not bulk-enroll users. For privacy, this handoff does not duplicate the email or Auth UUID; authorized administrators can inspect memberships when needed.

Production verification: all three Wardrobe tables have RLS and policies; all four RPC functions are SECURITY INVOKER, executable by authenticated users and not anonymous users. Non-member smoke test returned access=false and no items/preferences. A live test under the approved member's authenticated database role successfully created, archived, and deleted a test piece in a transaction that was rolled back. No test wardrobe data remains. This verifies database functions, not browser → HTTP API → database end to end.

Security advisors reported no findings on the new Wardrobe objects. Existing tracker findings (privileged invite/account helper functions, RLS-only admin tables, leaked-password-protection setting) were recorded but not changed. Do not alter existing tracker security configuration without appropriate scope and review.

## Remaining implementation

1. Migration and selected-account enrollment are complete. Verify an actual signed-in browser/API roundtrip and separate-account isolation before claiming full end-to-end verification.
2. Add final private deployment URL to Supabase redirect allowlist without replacing tracker URLs/Site URL; verify email flows. Existing invite-list and profile creation triggers remain in place.
3. Natural-language capture with review; no CSV v1.
4. Server-side OpenRouter integration, authenticated requests, input validation, timeouts, bounded retries, quotas and model capability checks. The stated 1,000/day allowance may be shared with other apps and is not verified; do not hardcode it as guaranteed capacity.
5. Photo processing only after provider-retention review and explicit user consent. Proposed 10 MB/30-minute TTL are recommendations, not confirmed requirements. No provider chosen, no images transmitted.
6. Full outfit engine: define occasion completeness rules, constraints and colour ranking, server-authoritative active owner ID validation, persisted recommendations/links, feedback influence. Current preview does not claim full styling suitability.
7. Export/delete all Wardrobe data without touching tracker or Auth identity. Current export covers items/preferences only because those are the only persisted entities in this foundation.
8. Accessibility, browser/device install testing and v1 acceptance metrics. Offline browsing is not implemented; AI cannot run offline.

## Verification / tooling notes

`npm run build` and six domain tests passed before final browser QA; update final results below. Supabase changelog direct fetch returned HTTP 403 due environment policy; current Auth/custom-schema/security docs were consulted through Supabase search_docs. Supabase CLI v3 attempted a disallowed home-directory write; do not override HOME. Official CLI v2.81.2 was downloaded to ignored `work/` and can generate migration files. No paid resources were created. No AI requests were made.

## Resume checklist

Read current git status and this file; inspect deployment state for the recorded Site. Run the documented build/tests. Resolve only outstanding blockers; do not recreate the repository, Site, or Supabase project. Record changed decisions, schema status, validations, deployment URL, current commit and remaining work here before handing off.

## Foundation verification (11 November 2026)

- Production build passes (TypeScript + Vite).
- All seven tests pass: six domain tests and one isolated PostgreSQL/PGlite integration test covering creation/edit/archive/delete, preferences, owner spoof rejection, cross-user isolation, denied owner reassignment, denied self-enrollment, non-member rejection and anonymous RPC rejection.
- Revised migration enrolls nobody automatically; both SQL copies match.
- Managed preview relay failed twice with `timed out waiting for relay readiness` on port 4173. Browser QA cannot be claimed from that path; do not launch an alternate preview server to bypass infrastructure.
- Live database migration and transactional database CRUD are now verified. Browser/API persistence, email redirect flows and device installation remain unverified.
- PWA PNG icons generated locally from the app mark; service worker does not cache sensitive data or provide offline browsing.

## Publication record

Foundation app source commit: `44bd91d8a2042053011c60c56035342cf0aff114`. Pushed to GitHub branch `wardrobe-foundation` and Sites branch `main`. Private deployment for that exact commit **succeeded**:

- URL: https://wardrobe-studio-aman.biggerglade1.chatgpt.site
- Deployment: `appgdep_6af44e257ba081918eb7c293865c40ad`
- Saved version: `appgprj_6af44b6fcdac8191af566132c8a4433e~appgver_9a56655e0ed481919d4546ce54285d43`
- Native deployment result verified success. No duplicate publication is needed.
- Browser startup failed with `Browser Use could not read requirements`; browser QA remains unavailable. Preview relay also failed twice.
- Documentation-only commits after the app commit record final deployment/database status on GitHub; they do not change the deployed app bundle. Latest source/handoff is on the GitHub branch.

## Immediate next session

1. Open the private app and sign in with the already-enrolled existing tracker account. Check saving/reloading one real garment, editing, archive, export and mobile layout. Do not create synthetic users in shared Auth or ask for the user's password.
2. Configure additional Auth redirect origins only if needed, preserving tracker settings. Signup/reset email flows are not verified.
3. Implement reviewed plain-text capture, then server-side AI integration with secure secret setup. Photo consent and provider-retention review remain outstanding.
4. Keep this handoff and README current. Migration is applied: never execute the foundation SQL again on tracker. Local migration filename was aligned to the server-assigned migration version after application.

## Production hosting request (11 November 2026)

User asked for production hosting (GitHub Pages or similar). Vercel recommended for the static frontend plus future server-side AI. Read docs/DEPLOYMENT.md. GitHub administration API is blocked; Vercel connection requires team authorization for `aman-projects8`. Team authorization link presented through the user-input UI. Checked-in vercel.json prepares Vite deployment; no production Vercel project has been created yet. Keep existing private Sites access unchanged.

## Vercel production deployment (11 November 2026)

Owner authorized team access. Created Vercel project `prj_VluP5OBKeh9uiLAJx9dqsNOAB39C` in `aman-projects8`, linked to `amanbaid99/MyWardrobe`, Node 24.x. Production deployment `dpl_DYcGVgPN3DCQdkQcQ24puWmVVUzH` is READY at https://my-wardrobe-wine.vercel.app from source commit `f58ff1a62e924298ba28f995273d80e6587fe49f`. HTML, JS bundle, manifest and service-worker authenticated HTTP checks return 200. See docs/DEPLOYMENT.md for full release state.

Automatic review rejected changing inherited Vercel protection to previews only; current setting remains `all_except_custom_domains`. Explicit production-access approval is still required before changing that setting. This is a separate decision from the already-approved deployment and Supabase migration. Do not bypass it. No Supabase, membership or tracker changes were made during deployment.

## Final production access state

The owner explicitly approved production access after the automatic review rejection. The approved protection update succeeded: `ssoProtection.deploymentType=preview` was verified with a fresh project read. Production is at https://my-wardrobe-wine.vercel.app and requires the app's Supabase login for private data; preview deployments retain Vercel protection. No pending deployment/access approval remains from this request.

Vercel's Git linkage to `amanbaid99/MyWardrobe` is confirmed. Default branch `wardrobe-foundation` pushes trigger production automatically; documentation push already produced a newer READY production deployment (`dpl_21K4ibnndZGPywc7Fg5FJSrC7sSe`). The final documentation push may create another deployment with unchanged app code. Keep using the stable URL. Earlier pending-state entries above are historical and superseded by this section.

Production asset HTTP checks passed via the authenticated connector (HTML, bundle, manifest, worker, PNG). A direct anonymous request was blocked by the executor's network proxy, and browser initialization still failed. Do not claim browser login, real inventory persistence through HTTP, or device installation is verified. Build logs show completion with one nonfatal npm cache-dir environment warning. Normal shared email/password login is available; email confirmation/reset redirect allowlisting remains a separate unfinished setup item.

## Shared sign-in correction (11 November 2026)

User reported invalid credentials when using finance credentials. Read-only review of finance source (`app/(auth)/login/login-form.tsx`) confirmed finance offers email-code and Google sign-in, whereas Wardrobe originally only offered password entry. Sharing Supabase identities does not make a Google password a Supabase password. This mismatch was missed in the initial foundation. The selected Wardrobe identity is email-confirmed, has membership, is not banned and has a password set; no hash was read, no password was tested or changed. This source mismatch explains a potential invalid-password path, but the exact password typed by the user is unknown.

Wardrobe now defaults to email-code sign-in (`src/EmailSignIn.tsx`, helpers in `src/auth.ts`). Existing identities only: `shouldCreateUser:false`. Email is trimmed/lowercased; numeric OTPs are verified with type=email. Code entry stays within Wardrobe and requires no callback/redirect allowlist change. Explicit UI warns the email link may open finance; shared templates/Site URL were not changed. Password login remains secondary with actionable invalid-credentials guidance. No Google sign-in button is added until Wardrobe redirect setup is verified.

No emails were sent by the agent. Code delivery and successful verification require the user's action; do not claim live OTP verification is complete until observed. Four new regression tests cover existing-account-only requests, normalized identity, OTP verification, malformed-code rejection, and password-error guidance. TypeScript/Vite production build and all 11 tests passed before pushing. Production auto-deploys the existing branch; preserve private Sites publication.

## UI/UX and functionality audit (11 November 2026)

User requested an independent review and suggested fixes, not implementation. Findings and priorities are in docs/APP_REVIEW.md. No application or database changes were made. Confirmed CSS inheritance stacks search/archive controls vertically; many essential font sizes are 8–12 px and representative small text contrast is below 4.5:1. Read-only engine harness reproduced A/B regeneration looping and casual items in formal requests. PRD comparison documents missing capture, personalisation, feedback and privacy/account features.

Browser attempts are explicitly limited: native Chrome reached the production URL but returned ERR_TUNNEL_CONNECTION_FAILED; browser plugin requirements failed; managed preview relay timed out. No live/mobile visual audit or account flow was claimed. Documentation-only publication does not constitute implementing the suggested fixes. Start with the audit's usability/reliability pass, then recommendation correctness, then capture features if authorized.

## Usability, functionality and coordinated-outfit delivery (11 November 2026)

User authorized implementing the audit, then steered outfit presentation to **no humanoid, no three-card grid**. Outfit Studio is now a single flat-lay composition: top or one-piece above bottoms, shoes below, optional warm layer alongside. Pieces are clickable for edits. See docs/APP_REVIEW.md implementation follow-up for completed/deferred findings.

New files: src/OutfitStudio.tsx (composition, generation and ratings), src/Icon.tsx (SVG icons), src/Privacy.tsx, src/ErrorBoundary.tsx, src/entry.tsx, UI regression tests and Vitest config. main.tsx exports App; entry.tsx mounts it. Fonts are bundled with pinned @fontsource dependencies instead of remote Google CSS. Existing main stylesheet has a final usability override section; consolidate into design tokens in a future refactor rather than adding more competing overrides.

Production migration `20261111123317_wardrobe_usability_and_feedback` is applied. The first native migration confirmation expired; the same migration was retried and succeeded, not applied twice. No user enrollment, finance-table mutation or shared Auth configuration changes occurred. Five Wardrobe tables have RLS. All eight public Wardrobe functions are SECURITY INVOKER with no anonymous execute grant; advisor output contained no Wardrobe findings. Do not reapply the migration.

The extension adds optional season/material/length/style tags, recommendations with server-generated snapshots and trigger validation (active ownership, occasion, avoided colours/known seasonal conflicts), per-user feedback, full export and typed-confirmation Wardrobe-only clearing. Clearing retains membership and all shared Auth/finance data. No clear action was run against live user data during verification. Live item/recommendation/rating tests ran inside a rolled-back transaction.

Ranking now applies formal/smart suitability, avoided colours, preferred colours/fit/style, known climate/season and ratings; candidate history avoids recycling until exhausted. Casual remains permissive. Budget is stored for future shopping and does not rank owned outfits. Candidate search considers the top 24 ranked items per slot; exact exhaustive search is not promised for very large wardrobes. Free-text outfit requests support recognised garment/colour words and no/avoid/without exclusions, not general conversational understanding.

Local description capture recognises explicit common words and proposes editable pieces; unknown attributes stay unknown. It is not AI, does not infer facts from pixels and makes no provider calls. Full photo/AI capture stays disabled pending consent/provider policy and secure credential setup. Google/email callbacks remain unfinished; keep email-code sign-in primary.

Checks: npm test (17) and npm run test:ui (5) pass; npm run build passes. UI tests cover the single canvas with clickable pieces, category empty state, bootstrap errors, OTP countdown and draft-discard protection. These are jsdom tests, not screenshots or live signed-in browser tests. Browser/network limitations from the audit remain. README and review statuses updated. Deploy through the existing Git-linked Vercel project by pushing wardrobe-foundation; preserve the old private Sites publication.

Release verification: application commit `34cba3206343d36824909e64ffac6fc4e2ab8e2d` deployed READY as `dpl_n7LeXzabfXEAV6voUvafJgc67JK8` to https://my-wardrobe-wine.vercel.app. Production HTML and its new JS/CSS assets returned HTTP 200 through the Vercel connector. Bundle checks confirmed the coordinated outfit canvas, typed-confirmation privacy action and bundled fonts are present. A fresh browser attempt still failed to read browser requirements. No visual/device verification is claimed. Documentation-only pushes after this record deploy the same application code automatically.

## Bulk import (11 November 2026)

User corrected “bulk export” to **bulk import**; the existing JSON export is unchanged. New BulkImport dialog in My wardrobe accepts CSV and Wardrobe JSON item arrays/exports, up to 500 rows and 2 MB. CSV template download included. Parser supports BOM/CRLF, quoted commas/newlines and escaped quotes. Unknown fields, owner IDs and source item IDs are never sent to storage. This adds new garment records; preferences/outfits/feedback are not restored from a backup.

Files are parsed on-device and previews permit correction/selection. Potential duplicates against active inventory and earlier file rows start unchecked; explicit selection allows legitimate matching items. Invalid rows cannot be selected. Uses existing wardrobe_save_item RPC one row at a time; no migration or finance/Auth changes. Successful rows are disabled and not retried. Import stops at the first failed request and explicitly warns that a lost response may represent a committed save; check inventory before retrying that row. No claim of exactly-once import or atomic all-or-nothing behavior is made. Dialog prevents closing while processing; account changes prevent continuation with an old account's preview. Source files and previews are not persisted.

Tests added for quoted CSV, ownership/ID stripping, invalid rows, limits and import selection/duplicate/completed-row UI. Review input remains an explicit user action; no production garments were imported by the agent. User also asked for other UI suggestions; recommended mobile bottom navigation, garment details sheet, colour/fit chips, sticky bulk actions, expandable outfit rationale and loading skeletons. Those additional suggestions are not implemented in this import delivery.

## Capture correction and UI follow-up (11 November 2026)

User rejected CSV/JSON as the primary import and explicitly requested AI text/photo analysis followed by review/confirmation. This supersedes the earlier file-import direction. CSV UI is removed from capture; export remains. The UI now accepts a description or a photo, obtains explicit processing consent, calls authenticated /api/capture and renders editable proposed garments with all rows initially unselected. Only selected confirmations call the existing save RPC. No live photos or descriptions have been sent by the agent.

User configured the server-only Production OPENROUTER_API_KEY in Vercel; presence was verified through metadata without exposing its value. api/capture.mjs verifies Supabase identity, reserves a persistent quota and uses OpenRouter. It dynamically discovers a listed free vision model unless OPENROUTER_MODEL is provided. Provider routing denies data collection and disables fallback; no zero-provider-retention guarantee. The API does not store photos or item records; image bytes and text are transient, output is validated by the client garment contract before review/save. Photo capture resizes/re-encodes before transmission, removing original metadata.

Applied migration 20261111130415_wardrobe_capture_quota adds only usage timestamps and quotas. Public RPC is SECURITY INVOKER; private wardrobe.reserve_capture is narrowly SECURITY DEFINER because quota accounting cannot be client-writeable. It checks auth.uid and membership, serializes quota reservations with an advisory transaction lock and prunes records older than two days. Limits: 10/hour/account, 100/day/account, 900/day/project. No user enrollment or finance/Auth config changes. No images/text in quota records.

Requested UI changes are included: GarmentDetails read-only sheet before Edit, colour/fit choices in the item editor, mobile bottom navigation, selection and sticky export/archive/restore toolbar, and collapsible Why this look. Clear/selection actions do not add permanent bulk deletion. Main outfit canvas stays clothing-only with no humanoid.

Tests pass: 21 Node domain/auth/import/database checks plus 10 DOM/API tests. New tests verify consent before provider access, authentication, proposal-only API behavior, explicit selection before save, and read-only garment detail flow. Provider calls in tests are mocked. Live OpenRouter inference and signed-in browser/device flows are not yet verified. api/capture.mjs is a Vercel Node function; a static-only host cannot run it. Earlier statements that AI/photos are disabled are historical, superseded by this section.

## OpenRouter routing failure follow-up

User reported the generic provider/privacy error. Existing runtime logs had no upstream diagnostic events, and the review environment blocked direct access to OpenRouter's model catalog. Exact live upstream cause was therefore not established. Fixed two routing weaknesses: text requests no longer require a vision model; provider fallback is allowed while keeping data_collection=deny, and at most two current free models are attempted. Explicit configured model still takes precedence. Key whitespace/Bearer prefix is normalized server-side. Upstream 401/403, 402, 429, privacy-policy, availability and timeout failures now produce distinct safe messages. Sanitized logs include status/model/privacy flag only, never key, auth token, user input, image or raw provider response.

Regression tests verify text-only free models, preservation of privacy constraints on fallback, bounded retry and actionable key errors. A successful mocked API test is not proof of live provider inference. Live user retry is still needed to diagnose an account-wide policy/quota restriction if the issue persists. No provider privacy constraint was relaxed.

## Large-list completeness, fragrance and duplicates (12 November 2026)

User supplied a large structured wardrobe description and reported incomplete extraction, requesting accessories/perfume support and merge-or-separate duplicate options. Read-only inspection found 14 current records, including two manually entered bamboo tees and 12 imported items. Do not store the personal list or inventory dump in the repository. No saved names/attributes were automatically repaired, no source list was imported on the user's behalf, and no existing garment records were deleted/merged by the agent.

Capture previously limited output to 20 proposals without accounting for source lines. New captureBatches helper splits up to 160 source lines into groups of eight with section context; grouped colours/counts stay intact for the AI. API prompt requires source_line per item, explicit quantities, canonical types, usage/condition/sleeves and preservation of text-supplied brand/material details. Patterns/formality must not be assumed. API checks token truncation, permits up to 40 proposals per batch, and returns unresolved numbered lines not represented in output. UI shows batch progress and incomplete-coverage warnings, retains original text in memory and stops on a batch failure without losing prior proposals. Per-line coverage does not prove every grouped colour/count was perfectly extracted; user review remains required. Existing quota limits still apply across batches; no quotas were silently relaxed.

Applied production migration 20261112021652_wardrobe_quantities_and_fragrance: adds fragrance category, expanded colours, quantity default 1 (1–10000), usage_group, sleeve_length and condition; updates existing SECURITY INVOKER save RPC. Existing data receives default unknown metadata/quantity 1 only. No finance/Auth/enrollment changes. Live transactional fragrance/quantity save verification passed and was rolled back. Isolated tests verify persistence/RLS.

Added accessory subtypes (socks/underwear/handkerchiefs etc.), kurta/vest and footwear types, Perfumes filter/manual category and generic bottle illustration. Quantity/use/condition/sleeves visible/editable; original text facts stay in names/notes. Duplicate matching normalizes type aliases and treats unknown patterns as possible matches. AI review has Skip / Keep separate / Merge target choices. Merge preserves existing record ID, name, quantity and known fields, fills unknown fields, and combines notes. Manual new-item editor also offers a review-merge action or Save as separate. This is a reviewed merge into one selected saved record, not automatic global deduplication or record deletion; quantity is not silently increased.

Checks: 25 Node tests and 15 UI/API tests pass, production build passes. Synthetic tests cover long-list batching/grouping, source-line omissions, perfume/quantity parsing, conservative merge behavior and the explicit merge UI. API tests mock providers; the full user list was not submitted to OpenRouter by the agent and live extraction quality is not claimed. README updated.

## User-authorized inventory reconciliation (12 November 2026)

The user explicitly asked to add/update their existing inventory from the structured text supplied in chat. Reconciled only the selected member's Wardrobe items through the existing SECURITY INVOKER save RPC under that member's authenticated role and RLS. Corrected the earlier inspection count: there were 15 existing records, not 14. Updated all 15 in place and inserted 50 missing entries, yielding 65 records. Preserved existing IDs and manual fit/notes; corrected imported aliases, colours and unsupported assumptions from the source. Distinct brands/colours/usage/condition stay separate; five groups use explicit quantities. Approximate quantities remain labelled approximate, and unspecified quantities are noted rather than invented. No fragrance was invented because the supplied inventory did not name one.

Verification: full transaction dry run rolled back successfully before applying; actual transaction used an existing-count/ID guard and a final count assertion. A separate post-commit read compared every expected field for all 65 records and found 65 full matches with 65 unique IDs. No deletes, finance-table writes, Auth changes, quota changes or model calls. This was a direct user-authorized data operation, not verification of AI extraction or signed-in browser UX. Personal source text, item payloads and user identifiers are intentionally excluded from repository artifacts; do not replay this one-off reconciliation. No code/schema change or additional test run was needed.

## Missing assignments and reviewed AI suggestions (12 November 2026)

Added category-aware missing-field detection in src/assignments.ts, card badges/borders with field lists, a Needs details filter and empty-filter state, and Assign details actions from cards/details. A new AssignmentReview dialog offers per-field manual values or external AI suggestions. Manual choices work without consent/network; external inference requires explicit consent and session. Only details for the selected piece are sent, without record/owner IDs or creation time. No full-inventory provider request occurs. Every AI suggestion is unselected initially; manual selection checks that field, and Save applies only selected, valid, currently missing fields. Existing ID, quantities, notes, known values remain intact. Account changes close the sheet; existing save RPC and owner guards handle persistence. Cancel/Escape/refresh protect selected drafts and provider/save failures retain choices.

Missing assignments cover type, colour and use for every category; occasion for wearable clothing/footwear; pattern for clothing; sleeves for relevant tops. Known generic printed/other patterns count as assigned. Fit/material/condition/season remain optional in Edit piece and are not used to flag every garment incomplete. api/capture.mjs now accepts task=assign with a dedicated single-piece recommendation prompt, preserving existing auth, quotas, free-model routing and provider data_collection=deny. Physical attributes must be grounded in supplied facts, while use/occasion are explicitly styling recommendations. Client whitelist validates suggestions and prevents updates to existing known fields; the model never writes inventory.

Verification: 25 Node/database tests plus 21 DOM/API tests pass, production build passes (existing bundle size warning). Tests cover category-aware omissions, unknown vs printed patterns, invalid/known-field rejection, no-credentials manual saving, consent and identity-free provider payloads, initial unselected AI values, selected-only saves, live app filter/action wiring, and recommendation prompt with unchanged quotas/privacy/no inventory writes. Provider tests use mocks; live signed-in inference and device screenshots are not claimed. No schema/production inventory writes were performed for this feature. README updated.

## User-authorized backend assignment audit (12 November 2026)

User asked the assistant to analyse and directly fix the saved wardrobe, asking questions when uncertain. Fresh read included intervening user edits, which were preserved. Updated 50 of 65 records, filling 55 attributes: 46 missing wearable occasion classifications, seven missing use groups, and two conditions explicitly supported by existing notes. Inferred use/occasion classifications are labelled AI styling recommendations in each changed item's notes; no external inference provider was used. Known assignments, physical attributes, names, quantities, manual fit and existing note text were preserved. No insertions, deletions, archiving, merging, schema, Auth, membership or finance changes. All items now have a use group, and all wearable items have an occasion classification.

Applied using the existing save RPC under the selected owner's authenticated role/RLS in one transaction with per-item updated_at guards. Full dry run rolled back before application. Separate post-commit verification matched all expected fields in all 65 records. No source inventory dump/IDs were stored in the repository. No code/schema changes or test-suite run needed for this data-only operation. Physical ambiguities remain unassigned pending three user questions about sleeves/plain vs patterned garments, colours of unspecified items, and footwear type; unspecified counts and perfume details also remain unverified. Do not infer physical details or replay the one-off update.

## User-confirmed physical corrections and removals (12 November 2026)

Applied the user's replies to the physical-detail questions. Updated 35 retained records with confirmed sleeve lengths, solid patterns and an explicitly supplied colour; retained named logo/graphic designs and the existing printed kurta pattern. Archived 10 user-requested items (including interpreting underwear to encompass boxers/briefs/banyans) rather than permanently deleting them. Archive scope was explained before the operation. There are now 55 active records and 10 recoverable archived records. Other unspecified physical details remain unknown.

Used the existing owner-scoped authenticated save RPC/RLS, an atomic transaction, per-record updated_at guards and count assertions. Dry run rolled back successfully; post-commit verification matched every expected field for all 65 records. Existing IDs, quantities, notes and other details were preserved. No schema, Auth, membership, finance or application-code changes. No personal source text or item dump committed. This is a one-off user-authorized data operation and must not be replayed.

## UX overhaul (13 November 2026)

User asked to run the app, review it and overhaul it to be "much much better and friendly to use". Answers to scoping questions: restructure UX + restyle (no new features, no database changes); better illustrations (not real photos); fresh modern app look; ship to production when build and tests pass.

Review findings that drove the changes: app navigation shown before sign-in; desktop sidebar background stopped at the viewport height; the wardrobe page put a hero, stats card, starter checklist, three different add buttons, filters and checkboxes before any clothes (clothes started about 1,400px down on a phone); every sample card carried a large "Assign details" button; the editor used dropdowns with raw values ("unknown", "t-shirt"); outfit results sat below a paragraph of technical rules; copy leaked internals (tracker, OpenRouter, finance); all garment types of a category shared one silhouette.

What changed (presentation only; RPC calls, domain logic, AI endpoint, quotas and consent flows are unchanged):

- `main.tsx` reduced to shell, session, routing and data calls. New components: Landing, WardrobePage, ItemEditor, AddSheet, SettingsPage, AuthDialog, theme.ts.
- New token-based `style.css` replacing the old stylesheet and its stacked overrides. Light/dark themes follow the device, with a Settings override stored in localStorage (try/catch; convenience only). Libre Caslon is no longer imported (the dependency remains in package.json, unused).
- Wardrobe: compact header, sticky search, overflow menu (Select pieces, Show archived, Export), category chips, a single needs-details nudge ("Review pieces") that switches into the assignment view, colour-tinted cards, mobile tab bar and floating add button.
- Add flow: "Add a piece" opens a sheet with "Snap or describe" (AI capture; disabled in sample mode with a sign-in prompt) and "Add manually".
- Editor: chips for category, type, colour, occasion, pattern, fit, sleeves and use; less common fields under More details; archive/delete in the footer. Dialogs render as bottom sheets on phones.
- Outfits: occasion chips, rules moved into "How suggestions work", two-column flat-lay (top, bottoms, shoes, optional layer; one-piece layout), rating with optional reason, explanation collapsible.
- Settings: account card with sign in/out, compact colour swatch pickers for preferred/avoided colours, appearance, data export/clear, privacy link.
- Illustrations: distinct SVG per subtype (shirt, polo, blouse, sweater, hoodie, kurta, vest, trousers, jeans, shorts, skirt, dress, jumpsuit, jacket, blazer, coat, cardigan, nine shoe types, belt, bag, scarf, hat, watch, socks, underwear, handkerchief, eyewear, fragrance bottles), with pattern and sleeve-length support.
- Sample mode now shows `demoWardrobe` (14 pieces, two intentionally missing details). `samples` (first six) remains the test fixture.

Verification: `npm run build` passes; `npm test` 25/25; `npm run test:ui` 22/22 (two tests updated for the add sheet and the nudge, one added for sample-mode add options). Sample-mode UI was checked with Playwright screenshots at 390px and 1366px in light and dark themes. Not verified: signed-in flows against production Supabase, live AI capture, real-device install. The bundle is still about 538 kB (Supabase client); code-splitting remains a possible follow-up.

Next ideas, not started: code-split the Supabase client and dialogs; saved outfits and a wear log (would need a reviewed migration); swipe-to-dismiss sheets.

## Code splitting, filters and UI follow-up (13 November 2026)

User asked for code splitting to speed up load, better filters (all casual / smart / formal pieces) and further UI improvement. Shipped to production on request.

Performance: the Supabase client is now loaded through `src/db.ts` (dynamic import), so the landing page and shell paint with React alone; all callers use `await db()`. Outfits, Settings, Privacy, AI capture, assign-details and sign-in are `React.lazy` chunks and are prefetched when the browser is idle. React has its own vendor chunk (`vite.config.ts`, rolldown `codeSplitting.groups`). Entry JS went from about 154 kB gzip in one 538 kB file to about 92 kB gzip (React 68 + app 23 + runtime); Supabase (56 kB gzip) follows after first paint. Production-build smoke test: landing painted in about 150 ms locally, lazy screens render. Vitest mocks of `./client` still apply because the dynamic import resolves the same module.

Filters: occasion bar (All / Casual / Smart / Formal / Not set when present) with counts on the wardrobe page; Filter & sort sheet with occasion, colour, worn-for, season (all-season pieces always included), fit, pattern and condition, each option showing a live count computed with the other filters applied; facets with fewer than two values are hidden. Sorting by category (grouped sections with headings), recently added, name, colour or occasion; sort choice is remembered per browser (localStorage, convenience only). Active filters appear as removable pills. Category chip counts reflect active filters. Occasion filters match the stored formality exactly; the outfit engine's own rule (smart includes formal) is unchanged.

UI: occasion tag on every card, "Style a formal/smart/casual look" button follows the active occasion into the Outfits page, outfit occasion chips show how many pieces qualify, archive/restore from the detail sheet with an Undo toast, "/" focuses search on desktop, compact mobile nudge, sample banner hidden on phones (header pill remains), full-width filter and add sheets on phones.

Verification: `npm run build` passes with no chunk warning; `npm test` 32/32 (7 new filter tests); `npm run test:ui` 24/24 (new tests for occasion + colour filtering and archive undo; assign-details test now awaits the lazy dialog). Sample-mode screenshots at 390px and 1366px, light and dark. Still not verified: signed-in production flows, live AI capture, device install, and the production deploy itself (the executor's proxy blocks vercel.app).

## December reset (5 December 2026)

User asked to step back, forget the heavy AI features and build a basic digital wardrobe: take a photo, let AI fill in details, keep only the details (never the photo), show a clean illustration, log a few key pieces, build and save outfit ideas. Mid-task they added: design references (soft neutral tiles, pill filters, floating tab bar, flat-lay outfit cards), desktop support, and a perfume journal (how it feels, what it is inspired by, whether it is a clone of another scent's DNA). The user prefers no em dashes in written content.

Decisions: kept sign-in, Supabase project, existing items table and data, `Garment.tsx` illustrations and the OpenRouter endpoint (simplified to one photo, one item). Removed ~20 files of extra scope (bulk import, assignments, filters, preferences, ratings, privacy page). Perfumes moved to their own tab. Outfit shuffle is rule-based (occasion, at most one bold colour, at most one pattern), no AI.

Database: new migration `supabase/migrations/20261205134758_wardrobe_outfits_and_perfume_notes.sql` adds item columns (favourite, brand, inspired_by, is_clone, rating, impression), `wardrobe.outfits` with RLS, `wardrobe_list_outfits/save_outfit/delete_outfit` RPCs, and replaces `wardrobe_save_item` and `wardrobe_clear_data` (Wardrobe-only). **Not applied to production. Needs the owner's explicit approval.** No tracker/Auth changes, no enrollment. The client detects the missing RPC (PGRST202) and disables saved looks, favourites and perfume notes with an explanation, so the current production database keeps working.

Verification: `npm run build` passes; `npm test` 12/12 (domain rules, AI sanitiser, auth, both PGlite database tests including the new migration); `npm run test:ui` 6/6 (sample closet, manual add, perfume journal, outfit builder save, live account without migration, mocked photo capture never sending the photo to the database). Sample-mode screenshots at 390px and 1440px, light and dark, no console errors. Not verified: signed-in production flows, live AI capture, the migration on production, device install.

Release: committed to branch `claude/determined-gates-1m8dnr` only. Not merged to `wardrobe-foundation`, so production is unchanged until the owner approves.

Next: owner approves migration, apply it, merge to `wardrobe-foundation` to deploy, then test signed in on a phone.

## App icon (5 December 2026)

User asked for a better home-screen icon, sharing hanger-style references. New mark: cream hanger on espresso (#2a2420) with a soft warm glow, matching the app palette. Files in `public/`: `icon.svg` (rounded, favicon and in-app brand mark), `icon-192.png`/`icon-512.png` (rounded, purpose any), `icon-maskable-192.png`/`icon-maskable-512.png` (full bleed, hanger inside the 80% safe zone for Android masks), `apple-touch-icon.png` (180px, full bleed; iOS rounds it). Before this, iOS had no apple-touch-icon and saved a page screenshot instead. `index.html` now links the touch icon and iOS web-app meta tags; manifest colours match the December palette. Rendered with the bundled Chromium. Verified: build, 12/12 unit, 6/6 UI tests, icons served with 200 from a production preview. Phones cache home-screen icons: remove and re-add the shortcut after deploy to see the new one.

## Font: Geist (5 December 2026)

User asked to match the font of their other app (Geist via next/font, Latin only). Replaced DM Sans and Libre Caslon Display with `@fontsource-variable/geist` 5.3.0 (one variable file, weights 100 to 900, self-hosted, no Google request). Serif headings became Geist 600 with tight tracking. Geist Mono was not added because nothing here needs it. Verified: build, 12/12 unit, 6/6 UI tests; in a production preview the computed font is Geist and only `geist-latin-wght-normal.woff2` (about 29 kB) downloads.

## Migration applied and production release (5 December 2026)

Owner replied "go ahead" to the explicit request to approve the database update and deploy. Before applying, production was checked: migration absent, `wardrobe.items` columns matched the expected pre-state, 61 items, 1 membership. Applied via Supabase `apply_migration` as `wardrobe_outfits_and_perfume_notes`, recorded version `20261205134758`; the local file was renamed to that version. **Never reapply it.** Verified after: six new item columns present, `wardrobe.outfits` RLS on, three outfit RPCs exist, anon cannot execute `wardrobe_list_outfits`, authenticated can execute `wardrobe_save_outfit`, still 61 items and 1 membership, 0 outfits. Security advisors show no new findings from this change (remaining lints are pre-existing tracker items and the intentional policy-less `wardrobe.capture_usage`). No tracker/Auth objects, signup settings or memberships were changed.

Release: branch `claude/determined-gates-1m8dnr` merged into `wardrobe-foundation`, which auto-deploys production on Vercel.

Production verification (5 December 2026): commit `c67442a` on `wardrobe-foundation`; Vercel status success. The stable alias briefly served an edge-cached old page (x-vercel-cache HIT) and caught up within about a minute. Live checks: new bundle contains the outfit/perfume UI and `wardrobe_list_outfits`; apple-touch, maskable and SVG icons and the manifest return 200; `/api/capture` returns 401 without a session; a real browser run of sample mode (closet, outfit suggestion, perfumes) showed Geist loaded and no console errors. Still not verified: signed-in use with the owner's account, saving a look or perfume notes against production, and live AI photo capture. These need the owner to try them on their phone.

## Perfume layering (5 December 2026)

User asked for a perfume note "Layer with" chosen from their current perfumes, which must remain even after those perfumes are finished. Built: `layer_with` jsonb array of `{item_id, name}` on items; `layeringPartners()` resolves each entry to the live perfume (current name) or flags it "finished" (archived) or "removed" (deleted) while keeping the saved name. Picker in the perfume sheet lists active perfumes; off-shelf entries stay as removable chips. For perfumes, Archive reads "Mark as finished" / "Back on shelf", and the Perfumes page has a Finished filter. The UI hides the picker if items lack `layer_with` (older database).

Migration `supabase/migrations/20261205140810_wardrobe_perfume_layering.sql` adds the column (array, at most 20 entries, at most 4000 chars) and replaces `wardrobe_save_item` (keeps value when a payload omits it). **Applied to production 5 December 2026 (see release section below).** Verified locally: build; `npm test` 13/13 (new PGlite checks: saved by name, survives partner deletion, preserved for older clients, rejects non-arrays and over 20 entries); `npm run test:ui` 7/7; phone screenshots, no console errors. Committed to `claude/determined-gates-1m8dnr` only; production is unchanged. Release order once approved: apply migration, then merge to `wardrobe-foundation`.

## Buy list (5 December 2026)

User asked for a buy list section if not already present (it was not; wishlist had been later scope). Built as a fourth tab (`#buylist`, `src/BuyList.tsx`). Wanted entries are ordinary items with `lifecycle_status = 'wanted'`, reusing illustrations, photo capture and the edit sheet; extra fields `want_price` (numeric, shown as INR via en-IN formatting, assumed from the owner's context), `want_link` (free text; only http/https rendered as a link with rel="noopener noreferrer") and `want_priority` (high/medium/low shown as Must have/Want/Someday). "Bought it" sets status to active, keeping all details. Closet, Perfumes, outfit builder and layering picker exclude wanted items; Closet's Archived and Perfumes' Finished filters now match `archived` only. Wanted perfumes skip rating, feel and layering but keep brand and inspired-by.

Migration `supabase/migrations/20261205141818_wardrobe_buy_list.sql` (apply after the layering migration): extends `items_lifecycle_status_check` (constraint name confirmed on production by a read-only query), adds the three columns with checks, replaces `wardrobe_save_item`, and replaces `wardrobe_save_outfit` to reject wanted items server-side. **Applied to production 5 December 2026 (see release section below).** Verified locally: build; `npm test` 14/14 (PGlite: wanted fields saved, wanted items rejected from outfits, buying keeps price, invalid priority/negative price/unknown status rejected); `npm run test:ui` 8/8; phone and desktop screenshots, no console errors. Branch only; production unchanged. Release order once approved: apply layering migration, then buy-list migration, then merge to `wardrobe-foundation`.

## Sign-in sheet fix (5 December 2026)

The owner reported the production sign-in sheet looked broken on iPhone. Cause: the December style rewrite dropped layout rules for the kept AuthDialog/EmailSignIn markup, so the email field and button touched, the button was not full width and the links were cramped. Fixed in CSS only: auth forms use a grid with gaps, full-width 50px primary buttons, 16px inputs (no iOS zoom), links in a divided footer row, safe-area bottom padding, an inset focus ring for inputs, and hover backgrounds only on hover-capable devices so a tap no longer leaves a grey circle on the close button. Verified with iPhone 14 emulation screenshots (dark, light, password step); build, unit/DB tests (14) and UI tests (8) pass. Released with the layering and buy-list work (see below).

## Clipped closet names on iPhone (5 December 2026)

The owner reported closet tile names cut in half on iPhone Safari. Cause: `.tile-hit` was a grid inside a `<button>`, and `.tile-name` uses `overflow: hidden` (for the ellipsis), which lets WebKit shrink that grid row below the line height. Fix: tile buttons now use plain block layout, `.tile-name` has `min-height: 1.3em`, and main content bottom padding adds the safe-area inset. WebKit is not installed in this environment, so verification is Chromium iPhone 14 emulation (names render 19.75px tall, unclipped) plus build, 14 unit/DB tests and 8 UI tests. Owner should confirm on the phone after deploy.

## Layering + buy list release and wardrobe reset (5 December 2026)

Owner said: "Also empty my list now I'll start from scratch. Do all the above changes ... regarding perfume and ui changes make it live." Pre-check on production: 61 items, all owned by the single member; 0 outfits; 1 membership; new columns absent. Applied via `apply_migration`: `wardrobe_perfume_layering` (recorded `20261205140810`) then `wardrobe_buy_list` (recorded `20261205141818`); local files renamed to those versions. **Never reapply either.** Verified after: `layer_with`, `want_price`, `want_link`, `want_priority` present; lifecycle check allows active/archived/wanted; `wardrobe_save_item` is SECURITY INVOKER, executable by authenticated, not anon. Security advisors: no new findings (remaining lints are pre-existing tracker items and the intentional policy-less `wardrobe.capture_usage`).

Wardrobe reset (owner-requested data operation): in one guarded transaction, deleted the member's 61 items, 0 outfits and 10 stale recommendation rows from the old app (they referenced the deleted items; no foreign keys). The transaction asserted exactly one membership and the exact counts before committing. After: 0 items, 0 outfits, 0 recommendations, membership and preferences untouched. No tracker finance tables, Auth settings, triggers or memberships were changed.

Release: `claude/determined-gates-1m8dnr` merged into `wardrobe-foundation` (auto-deploys production), including the sign-in sheet and tile-name fixes.

## No signed-out flash on open (5 December 2026)

Owner saw the signed-out home screen for about a second before their wardrobe appeared. Cause: the Supabase client is a lazy chunk, and until `getSession()` resolved the app treated the visitor as signed out. Fix: `hasStoredSession()` checks localStorage `wardrobe-auth-v1` synchronously; while that key exists and the session is still resolving, a centred pulsing icon splash renders instead of the landing page. New visitors still see the landing page immediately. Verified: new UI test (9/9), unit/DB 14/14, build; Playwright with the client chunk delayed 1s shows the splash for a stored session and the landing page directly for a fresh visitor. Released with the wear-for filters below.

## Owner-requested item entry (5 December 2026)

Owner asked for lists of items to be added from the backend. Inserted 5 bottoms, then 15 more (14 tops, 1 blazer), then 10 perfumes, then 3 layers (sweatshirt, zip hoodie, zip jacket with a custom `colour_hex`), then 6 shoes, then 11 buy-list entries (`wanted`, priorities high/medium/low; combined wishes split so each can be marked bought) (day/evening kept in notes, mapped to casual/smart/formal; new `deodorant` fragrance subtype drawn as a tall bottle), directly into `wardrobe.items` for the single member in one guarded statement (each batch asserted one membership and its exact row count), using only values allowed by the table checks; chinos filed as subtype `trousers` so the edit sheet's type chips match. Read-back confirmed all fields. Item details are personal data and intentionally not repeated here. No schema, Auth, membership or tracker changes.

## Wear-for filters: Going out / Work / Everyday (5 December 2026)

Owner decided to use the app mainly for going-out, occasion and work outfits, not daily casual wear, and approved ("please proceed") building purpose filters and deploying. Built without a schema change: the existing `usage_group` text column now holds a comma-separated set of `out`, `work`, `daily` (`wearGroups`, `groupsOf`, `toggleGroup`, `forGroup` in `src/domain.ts`). The edit sheet has a multi-select "Wear it for" row (not for perfumes). Closet adds a chip per group in use. Outfits adds an "Outfit for" row (Anything plus groups in use) that limits Suggest/Shuffle and the slot picker; perfumes are untagged and always available; untagged clothes only appear under Anything. Backend-added items already carry `out`. Verified: build; unit/DB 15/15 (new group helper test); UI 10/10 (new tag, closet filter and outfit pool test); iPhone emulation screenshots of the sheet and Outfits.

Release: deployed with the session splash fix by fast-forwarding `wardrobe-foundation`.

## Colour picker (5 December 2026)

Owner asked for the most common colours first, then a way to pick any colour directly. `ColourPicker` (src/Choices.tsx) shows 12 common clothing colours (10 bottle colours for perfumes), a rainbow swatch wrapping a native `<input type="color">`, and "More colours" for the remaining named swatches. A picked shade is drawn exactly (`fillOf`) and also snaps `primary_colour` to the nearest named colour by CIE Lab distance (`nearestColour`), so clash checks, search and outfit logic keep working. Choosing a named swatch clears the custom shade.

Migration `supabase/migrations/20261205172824_wardrobe_colour_hex.sql` adds nullable `colour_hex` (`^#[0-9a-f]{6}$`) and replaces `wardrobe_save_item` (stores lowercase, keeps value when omitted, clears on null). **Applied to production 5 December 2026 as `20261205172824` after the owner chose "Add column and go live"; never reapply.** Pre-check 31 items, 1 membership, column absent; after: same counts, check constraint present, save RPC SECURITY INVOKER and not executable by anon. Without it the app still works: a picked shade saves as its nearest named colour. Verified: build; unit/DB 16/16 (PGlite colour_hex storage, preservation, clearing, validation; Lab snapping); UI 11/11; iPhone emulation screenshot. Deployed via `wardrobe-foundation`.

## Hide empty optional outfit slots; zip hoodie as a layer (5 December 2026)

Owner asked to remove the "No accessory yet" slot from Outfits until they add accessories. Layer, accessory and perfume slots now appear only when the owner has at least one active piece in that category; top, bottom (or one-piece) and shoes always show. Owner also asked whether the zip hoodie belongs under layers: moved that one item to `outerwear` / `hoodie` in the database, and added `hoodie` to the outerwear subtypes (drawn with the jacket illustration). Verified: new UI test (12/12), unit/DB 16/16, build. Deployed to production via `wardrobe-foundation` after the owner said "deploy".

## Outfit canvas (5 December 2026)

Owner asked for the outfit builder to look like the outfit in real life, with top, bottom and shoes one after another and perfume etc. at the side. The builder grid became a canvas: a dotted flat-lay column stacks top (80% width), bottom (74%, tucked under the hem) and shoes (52%) with percentage overlaps tuned to the 200x200 garment art; a one-piece replaces top and bottom. A chosen layer is drawn over the top with a CSS `clip-path` opening down the middle so it reads as a jacket worn open; the layer still has its own rail slot. Layer, accessory and perfume sit on a side rail and are hidden until owned. Piece names appear as a caption under the canvas; every slot keeps its accessible "Choose …" / "…: name. Change" button and lock. Saved-look cards (`FlatLay`) use the same worn arrangement in miniature with extras at the side. Garment floor shadows get a `floor-shadow` class so stacked views can hide them. Verified: build; UI 12/12; unit/DB 16/16; screenshots in iPhone light/dark and 1280px desktop, with and without a layer. Deployed to production via `wardrobe-foundation` after the owner said "deploy".

## Brand marks on sneakers (5 December 2026)

Owner asked for logos on known brands, especially shoes. Rather than copying official logo artwork, `Garment` draws simple hand-made marks on the sneaker side panel: a slanted N (New Balance), a swoosh curve (Nike), a sweeping side stripe (Puma), three stripes (Adidas). `brandMark()` matches the brand field or the name. The mark colour is the first other colour named in the notes ("Black and grey" gives grey), else a contrast colour. Only sneaker-shaped shoes get marks, front shoe of the pair only; formal shoes, slippers etc. are unchanged. Verified: UI 13/13 (brand detection and rendering), unit/DB 16/16, build, rendered preview of all four marks. Deployed via `wardrobe-foundation` after the owner said "Deploy".

## Backlog (5 December 2026)

The full improvement list now lives in the owner's private Notion page "Wardrobe app: ideas and todo". Summary, in priority order:

1. Perfume shelf upgrade (recommended first): bottle size and amount left, wear-time field (Day, Evening, Gym, Festive), scent tags, running-low items added to the buy list, perfume of the day. Needs a Wardrobe-only migration, which requires explicit owner approval before it is applied.
2. Bulk edit in Closet plus occasion presets in Outfits.
3. Tucked-in formal shirts on the canvas plus colour-pairing rules in Suggest.
4. Wear log with cost per wear, laundry status and repeat avoidance.
5. "What to buy next" analysis ranking buy-list items by outfits unlocked.
Also: edit saved looks, share a look as an image, paste-a-list entry, two-tone colours, packing lists, accessories, PWA install check. Live photo capture and signed-in canvas on a real iPhone remain unverified.

## Perfume shelf and perfume of the day (5 December 2026)

Owner chose the perfume upgrade as the first bet and asked for it to be smart. Built:
- Migration `20261205202413_wardrobe_perfume_shelf.sql`, applied to production on 5 December 2026 after the owner said "Go live". Never reapply. Adds `wear_time` (day/evening/gym/festive list), `scent_tags` (fixed list), `bottle_ml`, `fill_level` (full/half/low/empty/unknown), `last_worn_on`, `wear_count` to `wardrobe.items`, all with checks and safe defaults, and recreates `wardrobe_save_item` to store the first four (kept when omitted). New SECURITY INVOKER `wardrobe_log_wear(target_id, worn_on)` is the only writer of the wear log: once per local day, never moves backwards, rejects dates outside the last week, owner and active items only, no anon execute.
- `src/scent.ts`: transparent rule-based "Perfume of the day". Scores wear time vs moment (clock or chosen purpose), weather or month (India seasons), rating, favourite, days since last worn, fill level, with a stable daily tiebreak. Every point has a plain reason shown on the card. Deodorants, empty and finished bottles are never suggested. This is rule-based, not learned personalisation.
- Perfumes page: pick card with purpose chips (Right now, Work, Going out, Festive, Gym), reasons, layering partner, "Wearing it today", "Another", optional "Use my weather" (browser location rounded to ~10 km, sent only to Open-Meteo, cached on device for an hour). Filters for wear times and Running low. Cards show wear time, scent tags, bottle size and fill, last worn.
- Item sheet: wear time, scent, bottle size, how much is left; when a bottle is set to low or empty, "Add a refill to my buy list" (on by default, offered once). Buying a buy-list perfume that matches a bottle on the shelf asks to top up that bottle instead of adding a duplicate.
- Outfit builder picks the scent from the same ranking for the outfit's purpose (random among the top three) and lists the scent choices best first.
- Features are gated on the `fill_level` column, so the app keeps working before the migration.
Verified: build; unit/DB 25/25 (PGlite covers new checks, wear log rules, cross-user denial); UI 17/17 (pick card, wear logging in sample and live mocks, filters, refill, top-up); sample-mode screenshots at 390px light and dark. Not verified: production migration, signed-in use, real weather on a phone.
Release: before apply, 1 membership, 51 items, none of the new columns. After apply: functions SECURITY INVOKER, no anon execute, security advisors show no new findings (only pre-existing tracker ones), still 1 membership and 51 items. In a guarded transaction (exactly 1 membership, exact row counts asserted), filled wear time, scent tags and bottle size for the owner's 8 active perfumes from details they had given, and 50 ml on the 3 buy-list bottles. Fill levels left as "Not sure" for the owner to set. Deployed via `wardrobe-foundation`.

## "Wearing it today" removed (6 December 2026)

Owner does not want to log what they wear. Removed the "Wearing it today" button, the "Worn today/N days ago" card text and the app's call to `wardrobe_log_wear`. The database columns and function stay (additive, unused, no migration needed); the engine still honours `last_worn_on` if it is ever set. To keep variety without a log, the daily rotation in `rankPerfumes` was raised to up to 1 point (about one star), so comparable bottles take turns day to day while the pick stays fixed within a day; "Another" still browses the top three. Verified: unit/DB 25/25, UI 16/16, build.

## Perfume of the day card removed (8 December 2026)

Owner asked to remove the "Perfume of the day" section and keep just the perfume listing. Removed the `TodaysPick` card (purpose chips, reasons, "Another", "Use my weather") from the Perfumes page, its UI test and its CSS. The perfume list, filters, scent tags and bottle info are unchanged. `src/scent.ts` (`rankPerfumes`) stays because the outfit builder still uses it to pick a scent; `src/weather.ts` stays but is no longer called from the UI. No database change. Verified: build, unit/DB 25/25, UI 15/15 (sample mode).

## Perfume views and pairings (8 December 2026)

Owner wanted to experiment with layering: see the shelf listed and grouped, and create, edit and delete pairings with their own notes. No database change: a pairing is a `layer_with` entry on the base perfume (sprayed first), now carrying optional `verdict` (keep/testing/skip, shown as Works/Testing/Didn't work), `when` (a wear time) and `note` (max 300 chars). Older entries without a verdict count as "Works". The existing column check (array, at most 20 entries, at most 4000 chars) still applies and is checked client-side with a clear message.
- `src/pairing.ts`: `pairingsOf` (one pairing per pair of perfumes; older two-way notes collapse), `pairingsFor`, `roleOf` (Layers well / Being tested / Wear alone), `groupByWhen`, `savePairing` (rejects duplicates in either order and self pairs; editing replaces any old link in both directions so each pair is stored once; a pairing whose top bottle was deleted can still be edited by its saved name), `deletePairing` (both directions). Unit tests in `src/pairing.test.ts`.
- Perfumes page: "View perfumes" chips List / By when / By role / Pairings. Filters still apply to the list and grouped views. Pairings view groups by verdict, shows the spray order, time, note, Edit and Delete (with confirm). Pairing sheet: base, top, swap order, verdict, best for, notes. Cards' "Layers with" now reads pairings from both sides and hides "Didn't work".
- The outfit builder's scent partner ignores Testing and Didn't work pairings.
- `main.tsx` `savePerfumes` saves the one or two bottles a pairing change touches through `wardrobe_save_item`.
Verified: build; unit/DB 30/30; UI 17/17 (grouping views; edit with note; duplicate refused; delete); sample-mode screenshots at 390px, no console errors, no horizontal scroll. Not verified signed in on production.

## Fragrance wheel and filter chip redesign (8 December 2026)

Owner asked for a fragrance wheel showing where each perfume and attar sits (no deodorants), and for the filter chips to look better.
- `src/wheel.ts`: the 14 families of the perfumers' wheel in order (Floral, Soft Floral, Floral Amber, Soft Amber, Amber, Woody Amber, Woods, Mossy Woods, Dry Woods, Aromatic, Citrus, Water, Green, Fruity) in four groups. The chosen family is stored as a `family:<key>` token in the item's existing free-text `style_tags` column (≤200 chars, saved by `wardrobe_save_item`, unused for perfumes), so no migration. Without a choice the family is estimated from scent tags and shown as "estimated". `onWheel` keeps active, non-deodorant fragrances (attars included). `pairingIdeas` suggests untried pairs: fresh top over an amber/woody base ("Contrast") or neighbours within two steps ("Blend"), skipping recorded pairs, same family and two clones of the same scent. Tests in `src/wheel.test.ts`.
- `src/Wheel.tsx`: SVG wheel with a dot per bottle (tap to open; dashed ring = estimated), group legend, "Pairings to try" with "Try this pairing" opening the pairing sheet prefilled, and "Where each one sits" by family, plus "Not placed yet".
- Item sheet: "Family on the fragrance wheel" picker (grouped chips; tap again to clear) for non-deodorant perfumes.
- UI: new `Segmented` view switcher (List, By when, By role, Wheel, Pairings) distinct from filters. Filter chips (all pages via `.chip`) are now smaller, outlined, with a soft accent fill and count badge when on, and the row fades at the edges on phones to show it scrolls (wraps on desktop).
- Production data (guarded, exactly 7 rows, only blank `style_tags` on the owner's active perfumes): 24th Eve Amber, Black Oud Woody Amber, Dusk Till Dawn and Palermo Soft Amber, Illusion Citrus, Tres Nuit Green, West Coast Aromatic. Swiss Arabian attar left unplaced: the owner needs to say which attar it is. Deodorants untouched.
Verified: build; unit/DB 35/35; UI 18/18; sample-mode screenshots at 390px light and dark and 1280px desktop, no console errors, no horizontal scroll. Not verified signed in on production.

## Fragrance wheel layout fix (8 December 2026)

Owner's iPhone screenshot showed bottles in the same family overlapping (Dusk Till Dawn and Palermo), dots covering the radial family names, and white initials unreadable on light bottle colours. Fixed in `src/Wheel.tsx`: family names now run along curved arcs (`textPath`, flipped on the lower half so they read left to right) in an outer band separated by a ring; bottles sit only in the inner area, stacked out from the hub in one column (up to three, 28 units apart) or two columns when more crowded; initials pick dark or white text from the bottle colour's luminance. Label arcs live in `<defs>` so the sector CSS fill does not paint them. Verified: build; unit/DB 35/35; UI 18/18; a throwaway preview with 8 bottles (three in Soft Amber, light and dark bottle colours) at 390px in light and dark, no console errors.

## Attar placed (8 December 2026)

Owner described the Swiss Arabian attar as dense, evening, spicy and oudy, strong but not overpowering. Guarded single-row update (only where its family, scent tags were blank and wear time was "festive"): family Woody Amber, scent tags spicy,oud, wear time evening,festive, impression filled from their words. All 8 perfumes and attars are now placed on the wheel; deodorants untouched. No code change.

## Perfume filters regrouped (8 December 2026)

Owner shared a dark-mode desktop screenshot asking to improve the filters. Problems: the selected view segment was darker than its track in dark mode, filters of different kinds sat in one look-alike row and could only be used one at a time, and every chip had a count bubble. Changes:
- New `FilterBar` in `src/ui.tsx`: labelled groups (Show: All, Favourites, Running low, Finished; When: wear times present on the shelf; Origin: Originals, Clones & inspired, only when both exist). One choice per group, combined across groups; tapping the chosen When/Origin again clears that group; a Clear button appears first when anything is filtered. Counts show what each choice would give with the other groups applied; zero-result choices are disabled. Empty results offer "Clear filters". Scrolls with edge fade on phones, wraps on desktop.
- Chip counts are plain muted numbers (no bubbles) across the app. Segmented switcher uses `--seg-track`/`--seg-on` tokens so the selected view is lighter than the track in dark mode.
Verified: build; unit/DB 35/35; UI 19/19 (new: combining, disabled zero choice, toggle off, Clear); sample-mode screenshots at 1280px dark and light and 390px dark, no console errors, no horizontal scroll.

## Researched perfume notes, simpler cards, bottles by size (8 December 2026)

Owner asked to replace their perfume notes with researched ones (asking about anything unknown), simplify the Perfumes page, and draw bottles by size.
- Data (guarded, exactly 8 active non-deodorant perfumes): `notes` now holds the note pyramid (Top/Heart/Base) of each scent or the original it clones, `impression` a short researched description and when to wear it; `inspired_by` names corrected (Azzaro The Most Wanted Parfum, Emporio Armani Stronger With You Intensely, Louis Vuitton Pacific Chill, Creed Green Irish Tweed). Sources: retailer and database listings (Scento, Parfumo, Ababel, brand and retailer pages). 24th Eve mapped to Most Wanted Parfum from Ababel's ginger/neroli, spicy-woody-vanilla listing. Tres Nuit uses Armaf's own pyramid. Open questions for the owner: HOT Black Oud's top and heart notes are not published (only base notes found on a marketplace listing); the Swiss Arabian attar's name is unknown, so its notes are blank and its impression keeps the owner's own description; Black Oud and the attar have no bottle size. The owner's previous text was backed up only in the session scratchpad (not the repo). Deodorants and buy-list items untouched.
- Cards (`PerfumeCard`): brand, name, one-line lineage, stars, size, running low/finished, wear-time chips. Impression, scent tags, layering, formality and season moved out of the card (still in the sheet, Pairings and Wheel). Header shows bottle and pairing counts only.
- `bottleShape(subtype, ml)` in `src/Garment.tsx`: thin vial up to 20 ml, compact bottle up to 60 ml, larger above 60 ml, small crystal vial for attars, default when size unknown; all on one floor line.
Verified: build; unit/DB 35/35; UI 20/20 (updated card assertions, new bottle size test); throwaway preview of a shelf like the owner's at 390px light and 1100px dark, no console errors.

## Perfume filters removed; List groups by when (8 December 2026)

Owner asked to remove the perfume filters, remove the plain List view and rename "By when" to "List". The Perfumes page now has views List (grouped by wear time, default), By role, Wheel and Pairings, and no filter bar. Finished bottles, previously reached through a filter, show as a "Finished" section at the end of List. Without the shelf columns, List falls back to one "On your shelf" group. The `FilterBar` component and its CSS were removed (Closet keeps its own chip filters). Verified: build; unit/DB 35/35; UI 19/19 (filter tests replaced by List/Finished assertions; a bottle worn at two times appears in both groups); sample-mode screenshots at 1100px dark and 390px light, no console errors.

## List order and wear-time moves (8 December 2026)

Owner asked for Gym below Day, Black Oud to night (Evening), Palermo to Festive alongside the attar, and both deodorants to Gym. Code: `wearTimes` order is now day, gym, evening, festive (drives List sections and the sheet's chips); unit test added. Data (guarded, exactly 4 rows): Black Oud evening (was evening,festive), Palermo festive (was evening), Black Oud deodorant and Emotions deodorant gym (were unset). Attar unchanged (evening,festive). Verified: build; unit/DB 36/36; UI 19/19.

## Gym moved to the bottom (8 December 2026)

Owner asked for Gym at the bottom. `wearTimes` order is now day, evening, festive, gym (List sections and sheet chips); order test updated. Verified: build; unit/DB 36/36; UI 19/19.

## By role view removed (8 December 2026)

Owner said the By role section is not needed. Perfumes views are now List, Wheel and Pairings. Removed the role grouping from `Perfumes.tsx` and `roleOf`/`roleLabels` from `src/pairing.ts` (no other users); tests updated. Verified: build; unit/DB 36/36; UI 19/19.

## Bulk edit and occasion presets (10 December 2026)

Owner asked to proceed with backlog item 2 (Notion: "Bulk edit plus occasion presets"; presets Office, Date night, Wedding or festive, Interview, Travel). No database change.
- `src/domain.ts`: `applyBulk(item, change)` adds/removes wear groups and sets occasion, season, favourite or archived/active; invalid values are ignored, buy-list items are never moved, and an unchanged piece returns the same object so it is not saved. `outfitPresets` and `presetOutfit(items, preset, locked)`: preferred subtypes per slot, allowed formalities (best first), layer chance, plain-only for Interview; scored for clashes, non-preferred types and patterns; a slot with nothing fitting falls back to anything owned. Office is smart casual, matching the owner's style notes. Presets do not pick the scent; Outfits uses `rankPerfumes` with the preset's scent moment (work, out, festive, now).
- Closet: "Select" chip in the header turns tiles into checkboxes; a floating bar shows the count, Select all / Unselect all (shown pieces), Edit and Archive (Restore when viewing Archived or only archived are picked). `src/BulkEdit.tsx` sheet: per wear group Leave/Add/Remove with how many already have it, occasion, season, favourite (only when favourites are available). No bulk delete, by design.
- `main.tsx` `bulkEdit`: saves changed pieces one at a time through `wardrobe_save_item`, replacing them in place; on failure stops and reports "Saved X of N" (selection kept for retry).
- Outfits: "Dress for" chip row above the existing filters with a one-line hint; choosing a preset sets Occasion and (only if the closet has a complete look tagged for it) Outfit for, then builds a look keeping locked pieces. Shuffle keeps using the preset; tapping it again or changing Occasion / Outfit for clears it.
Verified: build; unit/DB 41/41 (bulk edit rules, interview and travel presets, fallback); UI 22/22 (select, bulk edit, archive and restore in sample mode; live mock saving per item with partial failure; presets); sample-mode screenshots at 390px light and dark and 1280px dark, no console errors, no horizontal scroll. Not verified signed in on production.

## Perfume list: Daily and Special, each with Day and Night (12 December 2026)

Owner asked for perfume sections Daily (Day, Night) and Special (Day, Night).
- Wear times are now `day` (Daily day), `evening` (Daily night), `special_day`, `special_night` and `gym`, in that order (`wearTimes`, `wearSections` in `src/scent.ts`). Older `festive` values, on bottles or pairing `when`, are read as Special night (`legacyWearTime`, `normalWearTime`), and are rewritten as `special_night` when the bottle is next saved.
- List view: a "Daily" section with "Day" and "Night" subsections, a "Special" section with the same, then Gym, No wear time set and Finished. Empty sections and subsections are hidden. Card chips read "Daily day", "Special night" and so on.
- Item sheet: "When do you wear it?" shows rows Daily [Day][Night], Special [Day][Night], then [Gym]. Pairing "Best for" uses the full labels.
- Outfit scent ranking: the Festive purpose now asks for Special day before 5 pm and Special night after; any special bottle still counts as a match.
- Migration `20261212131416_wardrobe_special_wear_times` (APPLIED 12 December 2026 under the standing authorization): widens `items_wear_time_check` to also allow `special_day` and `special_night`; every older value (including `festive`, for stale cached clients) stays valid; no rows changed. Before: 46 items, 1 membership, 2 bottles on `festive` (they show as Special night). After: same counts, new constraint confirmed.
Verified: build; unit/DB 42/42 (PGlite accepts the new values and rejects unknown ones; legacy festive mapping; festive purpose by hour); UI 22/22; sample-mode screenshots at 390px of the list and sheet, no console errors.

## Wear times set; pairings removed for now (12 December 2026)

Owner set their shelf: Daily day Tres Nuit, West Coast; Daily night "Westside", Dusk Till Dawn, HOT Black Oud; Special day Illusion; Special night Palermo, attar.
- Data (guarded: exactly 1 membership, each update asserted by id, name and previous value): Illusion day -> special_day; Palermo and Swiss Arabian attar festive -> special_night. Tres Nuit, West Coast, Dusk Till Dawn and Black Oud already matched. No bottle named Westside exists (closest unlisted bottle: Ababel 24th Eve, left on Daily night); asked the owner whether Westside is 24th Eve or a new bottle to add.
- Owner asked to remove the pairing section and creating pairings, and simplify. Removed: Pairings view, New pairing button and sheet, pairing count in the header, "Pairings to try" on the Wheel, the "Layers well with" picker in the item sheet, `savePerfumes` in `main.tsx`. Perfumes views are now List and Wheel. Saved pairing data (`layer_with` on HOT Black Oud and Tres Nuit) is untouched in the database and still saved back unchanged when a bottle is edited; `src/pairing.ts` and `pairingIdeas` in `src/wheel.ts` stay (List grouping and the outfit scent partner use them) with their unit tests, so pairings can return later.
Verified: build; unit/DB 42/42; UI 21/21 (pairing UI test replaced by an absence check); sample-mode screenshot of the Wheel at 390px, no console errors.

## Rasasi Emotions deodorant added (12 December 2026)

Owner asked to add Rasasi Emotions deo to Daily day. The earlier Emotions deodorant row no longer existed (deleted at some point), so one row was inserted in a guarded block (exactly 1 membership, one owner across fragrance items, no existing "Emotions" row): name Emotions, brand Rasasi, fragrance / deodorant, wear time day, colour unknown. Deodorants stay off the wheel and out of scent suggestions as before. No code change.

## Five new stitched formals added (19 December 2026)

Owner sent photos of 2 trousers and 3 newly stitched formal shirts and asked to add them. Photos were viewed in chat only, not stored anywhere. Guarded insert (exactly 1 membership, one owner, no name clashes), 5 rows, all formal, season all, usage out, notes end "New, stitched.": Beige check formal shirt (beige, checked, beige/white/thin navy), Black formal shirt, Pink striped formal shirt (pink/white pinstripe), Navy formal trousers, Light grey formal trousers. Full sleeves assumed for the shirts; fit and material left unknown. No code change.

## Three more shirts added (19 December 2026)

From the owner's photos (viewed in chat only, not stored). Guarded insert, 3 rows: Maroon half-sleeve shirt (Snitch, maroon, solid, casual, half sleeve, matching their other Snitch half-sleeves); Maroon and navy check shirt (Abercrombie & Fitch, multicolour, checked, casual, full sleeve, fit slim for the label's "Muscle", size M in notes); Light blue striped formal shirt (light blue, white pinstripe, formal, full sleeve). No code change.

## Realistic drawings, three ways to add, calmer editor (24 December 2026)

Owner asked to make items look realistic, applied to all existing items, plus a reusable way to do the same for future photos in or outside the app, and for Add to offer upload / describe / manual with a less cluttered editor. Chosen: upgrade the SVG drawings (no photos stored; the December decision stands).
- `src/look.ts` (new): `fabricOf` (weave, denim, knit, leather, suede, canvas, none from material, name, notes and type), `accentColours` (other colours named in name or notes, in order, longest name first), `baseFill` (multicolour pieces use their first named colour), `stripeWeight` (pinstripe vs bold).
- `src/Garment.tsx`: per-piece SVG filter with fabric noise and soft diffuse lighting (leather adds a specular sheen), blurred fold lines clipped to the garment, jeans fades, real prints (vertical stripes, two-colour checks, small prints, denim twill, knit rib) in the named accent colours. Perfume, watch and eyewear keep the plain drawing. Applies to every existing item with no data change.
- `/api/capture` now accepts `{ text }` (up to 600 chars) as well as `{ image }`, and the prompt asks for `colour_hex`, `other_colours`, `pattern_detail`, `sleeve_length` and an obvious `material`. Text requests may use text-only free models. `lookDetails` in `src/domain.ts` sanitises these; other colours and print go into notes as "Also white, navy. Pinstripe." No migration (all columns existed).
- Add sheet: Upload a photo (no `capture` attribute, so phones offer camera or gallery), Describe it, Add manually. Editor: smaller uppercase labels, one-line sideways-scrolling chip rows on phones, smaller preview, Occasion / Wear it for / Notes under a collapsed "More details" with a summary.
- `docs/PHOTO_INTAKE.md`: the shared rules for photos in the app and photos sent to an agent in chat.
Verified: build; unit/DB 46/46 (new `src/look.test.ts`); UI 22/22 (new describe-flow test: sends text not image, notes and sleeve/material saved); gallery and iPhone 13 sample-mode screenshots, no console errors. Not verified: live AI describe/photo with the new fields on production, rendering performance on an older phone with many items.
Release: commit `4156705` pushed to `wardrobe-foundation`; Vercel status success. Live bundle at https://my-wardrobe-wine.vercel.app contains the describe step and the new drawing filters; `/api/capture` returns 401 without a session.

## Update from photo for existing pieces (24 December 2026)

Owner approved re-reading pieces already in the closet. Edit sheet (signed in, existing pieces only) shows Update from photo and Describe again under the drawing. `refreshLook` (`src/domain.ts`) changes only look fields (category, subcategory, primary_colour, colour_hex, pattern, sleeve_length, material), skips unknown readings, keeps name, brand, favourite, formality, usage_group, wear history and the owner's notes, replaces an earlier "Also ..." colour line, does not repeat print words, clears a stale shade when the colour changes without a new one, and refuses clothing vs perfume mix-ups. The sheet says which fields changed; saving is still explicit. No migration, same capture quota.
Verified: build; unit/DB 48/48 (merge rules, idempotent on repeat, keeps old colour note when the reading has none); UI 23/23 (refresh from photo keeps owner fields and saves only details, never the photo); editor screenshots at 390px and 1280px in sample mode. Not verified: live AI re-read on production.
Release: commit `1fb4b0c` pushed to `wardrobe-foundation`; Vercel status success; live bundle contains Update from photo and Describe again.

## Apple design review fixes (24 December 2026)

Owner ran an Apple HIG review of the whole app (rating: Needs work) and asked to fix the critical and high items.
- Contrast: light `--ink-3` `#8c847a` (3.33:1 on `#f6f3ee`) to `#736b61` (4.74:1; about 5.3:1 on white). Dark mode already passed (5.2:1).
- Touch targets: `.link`, `.fav`, `.chip`, `.choice-chip`, `.avatar-button` and `.icon-button` get an invisible `::after` layer so every hit region is at least 44 x 44 px with unchanged visuals (inset is from the padding box, hence -6px for 1px-bordered chips). Sideways-scrolling chip rows got 6px vertical padding (offset by negative margin) so the layer is not clipped. `.fav` keeps `position: absolute` (it must not be in the `position: relative` list).
- One add action: removed the header "Add perfume" and "Add to buy list" buttons; the + button (phone) and sidebar Add (desktop) add to the open tab and are named "Add a piece", "Add a perfume" or "Add to buy list". Disabled on Buy list until its columns exist. Per-section "Add top" links now desktop only.
Not done (Medium/Low from the review, for later): phone logo bar plus large title, sheet grabber and swipe to close, in-app delete dialog instead of `confirm()`, reduced-transparency / increased-contrast fallbacks for the blurred bars, merging the two Outfits filter rows, "tracker account" wording on sign-in.
Verified: build; unit/DB 48/48; UI 23/23; Playwright hit-test at 390px (all on-screen controls have a 44px region; chips scrolled out of view and hearts under the floating tab bar excluded); screenshots at 390px and 1280px, no console errors. Sample mode only.
Release: commit `b388d79` pushed to `wardrobe-foundation`; Vercel status success; live CSS contains the new `--ink-3`.

## Perfume wear time: Day, Night, Versatile (24 December 2026)

Owner asked to drop Daily day / Daily night / Special / Gym and show just Day, Night and Versatile.
- `src/scent.ts`: `wearTimes` is now `day`, `evening`; Versatile is stored as `day,evening` (no migration). Older values read as: special_day and gym as day; special_night and festive as night (`legacyWearTime`). `whenOf` gives day / night / versatile / "", `wearTimeFor` maps a choice back to the column. Outfit scent purposes (Work, Going out, Gym, Festive) stay as occasions; Festive still boosts rich scents and attars, Gym still avoids heavy ones; Versatile bottles match any time ("Versatile, works any time").
- Perfumes list: sections Day, Night, Versatile, No wear time set, Finished; each bottle in exactly one. Card shows one chip. Sheet: "When do you wear it?" is three chips; tapping the chosen one clears it.
- Production data read-only check: 9 bottles; Illusion (special_day) now shows as Day, Palermo and Swiss Arabian attar (special_night) as Night. No rows changed; they are rewritten only if the owner re-picks.
Verified: build; unit/DB 47/47; UI 23/23; 390px screenshots of the list and sheet, no console errors. Sample mode only.

## Perfume cards: no wear-time tag (24 December 2026)

Owner asked to drop the Day / Night / Versatile chip on perfume cards because the list is already sectioned by wear time. `PerfumeCard` no longer renders it; the `.perfume-text .scent-tags` and `.scent-tags .when` styles were removed. Wear time is still set in the sheet ("When do you wear it?") and still decides the section. Finished bottles sit in the Finished section and no longer show their wear time on the card.
Verified: build; unit/DB 47/47; UI 23/23 (card sits in the Night region and repeats no "Night"); 390px screenshot of the list in sample mode.

## Outfits simplified and design critique fixes (24 December 2026)

Owner asked whether pieces need so many groupings (casual/formal, wear-for, layers) and to fix the Outfits page and the rest of the design critique.
- Decision on groupings: keep what a piece is (Top, Bottom, One-piece, Layer, Shoes, Accessory: the builder needs it) and one dressiness (Casual / Smart / Formal) on the piece. Proposed but NOT done, pending the owner's go-ahead: dropping "Wear it for" (Going out / Work / Everyday) from the editor, bulk edit and closet filters. The data would stay; no migration.
- Outfits: the three rows (Dress for presets, Outfit for, Occasion) are now one sideways-scrolling "Dress for" row: Anything, Everyday (new preset: casual, t-shirt/polo, jeans, sneakers), Office, Date night, Festive (was "Wedding or festive"; the hint mentions weddings), Interview, Travel. Anything means a plain shuffle from everything. Presets still use wear-for tags internally when a complete look is tagged. Suggest an outfit (primary when empty), the one-piece toggle and Clear sit above the canvas. With nothing picked, the canvas is a short row of Top / Bottom / Shoes outlines with Layer / Accessory / Scent in a row under it. `.builder` got `grid-template-columns: minmax(0, 1fr)` so the scrolling row cannot widen the page.
- Add sheet without sign-in: Add manually first, then one line "Sign in to add pieces from a photo or a description." and the two disabled AI options without their own explanations.
- Edit sheet: Delete moved out of the footer to the end of the form ("Delete this piece / this perfume / from buy list", still confirms). Field names (legends) are sentence case like the input labels, not uppercase.
- Sample banner on phones: one line ("Sample wardrobe." and Use my account); the "Changes last until you leave" sentence shows from 700px.
- Perfume card heart sits in a soft circle like closet tiles. Buy list: "Inspired by / Clone of" is plain text (`.lineage`), Shop and Bought it are a matched pair of small secondary buttons; unused `.badge` styles removed.
- Chip icons are no longer all red; only the filled Favourites heart is.
- Critique items found already done: 44px touch areas (Apple review fixes) and fades on scrolling chip rows. Section "+ Add top" links stay desktop only, keeping the owner's earlier one-add-action decision.
Verified: build; unit/DB 48/48 (new: Everyday preset dresses casually with everyday shoes); UI 23/23 (single Dress for row, Anything default and clear, no Outfit for / Occasion groups); 390px screenshots of Outfits empty and with Office, closet, add sheet, edit sheet bottom, perfumes and buy list; 1280px Outfits; dark Outfits; no console errors. Sample mode only.
