# Working on Wardrobe

Read README.md and docs/HANDOFF.md before editing. Keep the handoff updated after each delivery with decisions, scope, verification, blockers and next steps. User chat instructions take precedence over the reference PRD.

Do not store credentials, session tokens, private tracker data or garment photos in the repository. Only public browser configuration belongs in VITE\_ variables.

The shared Supabase tracker database is production. The revised Wardrobe-only migration was explicitly approved and applied on 11 November 2026; the user-selected account was explicitly enrolled. Do not reapply the migration or bulk-enroll users. Never modify tracker finance tables, existing Auth triggers or signup settings as part of Wardrobe. Membership is explicitly administered. Read the approval history and verification record in docs/HANDOFF.md before database work.

Run npm run build, npm test, and npm run test:ui after meaningful behavior changes. SQL is covered by an isolated PostgreSQL/PGlite test, not a production test. Distinguish sample-mode UI verification from authenticated end-to-end verification. Never claim AI/photo capture, personalised ranking, or cloud persistence works until actually implemented and verified.

Keep the Sites project ID in .openai/hosting.json; do not create another Site. Preserve GitHub origin. Site publication stays private. Credentials for source pushes must remain in memory/stdin, never disk or shell arguments.

Production now runs on Vercel project `prj_VluP5OBKeh9uiLAJx9dqsNOAB39C` in `aman-projects8`. The user explicitly approved production access through Supabase app login, with Vercel protection on previews only. Stable URL: https://my-wardrobe-wine.vercel.app. Git pushes to `wardrobe-foundation` automatically deploy production. Keep the separate Sites publication private. Read docs/DEPLOYMENT.md before releases; use this existing project and preserve account isolation.

Standing deploy authorization (owner, 6 December 2026): this is a personal app, and the owner does not want to be asked before releases. After a change passes `npm run build`, `npm test` and `npm run test:ui`, push it to `wardrobe-foundation` to deploy production without asking, then confirm the deploy succeeded and tell the owner it is live. This covers app code. Database migrations still go only to the Wardrobe schema, must be additive and tested in PGlite first, and must never touch tracker finance tables, Auth triggers, signup settings or memberships.

Photos of pieces (in the app or sent in chat) follow docs/PHOTO_INTAKE.md: save details only, never the photo.
