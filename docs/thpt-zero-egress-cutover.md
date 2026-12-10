# THPT zero-egress cutover — staged file delivery guard

This draft removes the browser-side legacy Supabase Storage download and automatic migration on lesson open. It is deliberately not a complete zero-egress migration. Existing Drive delivery and metadata behavior remain unchanged until a private, authorized catalog and all original file mappings are verified.

Release gates:
- Reconcile all 39 current approved lessons, including the directly uploaded lesson, with original HTML and checksums; preserve current visibility, owner, version, review status and links. 38 HTML files have been located in the Drive THPT folder; matching individual metadata is still required.
- Verify the server-side Drive delivery authorization path without changing access policies or making private files public.
- Replace THPT-only database list and realtime dependencies with an authorized non-Supabase catalog; do not claim zero for Auth or other applications.
- Sandbox must use the verified live-release handshake and nonce-bound isolated session, no credentials and no external writes, with a reviewed read-only lesson distribution mechanism. Do not expose raw private material as public static assets.
- Run node scripts/test-thpt-no-storage-download.mjs, full release checks, authenticated browser network tests and sandbox fixtures before production release. No production deployment or migration from this draft.
