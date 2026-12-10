# THPT zero-egress cutover — staged file delivery guard

This draft removes the browser-side legacy Supabase Storage download and automatic migration on lesson open. It is deliberately not a complete zero-egress migration. Existing Drive delivery and metadata behavior remain unchanged until a private, authorized catalog and all original file mappings are verified.

Release gates:
- Reconcile all 39 current approved lessons, including the directly uploaded lesson, with original HTML and checksums; preserve current visibility, owner, version, review status and links. 38 HTML files have been located in the Drive THPT folder; matching individual metadata is still required.
- Verify the server-side Drive delivery authorization path without changing access policies or making private files public.
- Replace THPT-only database list and realtime dependencies with an authorized non-Supabase catalog; do not claim zero for Auth or other applications.
- Sandbox must use the verified live-release handshake and nonce-bound isolated session, no credentials and no external writes, with a reviewed read-only lesson distribution mechanism. Do not expose raw private material as public static assets.
- Run node scripts/test-thpt-no-storage-download.mjs, full release checks, authenticated browser network tests and sandbox fixtures before production release. No production deployment or migration from this draft.

## Verified server dependency audit
The existing /api/google-drive-file rewrite invokes serverless-handlers/google-drive-file.js. requireUser calls Supabase Auth getUser; getConnection reads resource_drive_connections; readResource reads resource_items; isManagerUser may read profiles; and the file handler writes view/download counters. A Drive media response alone is therefore not zero Supabase egress. Do not reuse this handler for the zero-egress reader or remove its authorization checks.
The sandbox bootstrap already validates the parent origin, child nonce, protocol and source release and disables persistent storage and API requests. Keep those gates; never put the pack or a Drive credential into public/ or the static release relay. The new thptPrivatePack.mjs contract and synthetic tests are staged building blocks only, not connected to live auth or the sandbox bootstrap. A trusted, independently authorized private catalog is still required. The expected IDs supplied to the validator are not an authentication mechanism. No changes to account permissions, no credential extraction, and no changes to existing snapshot RPC.

## Recovery of the directly uploaded lesson
The production browser stores direct lessons in IndexedDB database bes-thpt-practice-hub-v1, store lessons. The reviewed recovery helper scripts/recover-thpt-cached-lesson.browser.js is intentionally not imported into the application or automatically executed. It reads only the existing lesson store, selects exactly one approved row titled Chuyên đề 1., checks a stored SHA-256 if available, requests user confirmation and downloads only its HTML. It neither calls an API nor creates a database nor exports account metadata. If the match is absent or ambiguous it stops. Use the authorized account/device where the original lesson actually opens; do not execute it in the sandbox.
