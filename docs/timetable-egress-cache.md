# Shared timetable egress mitigation (preview)
Base production: 84f3e476d6a4c336b1c1c880e40b6cacd1518873.

- Dashboard and modal previously each called shared-list on mount, focus,
  visibility and every 30 seconds; each freshly mounted view fetched the
  full selected shared-read snapshot. Each API call authenticates via Supabase
  and checks authorized publishers, then reads metadata or the snapshot.
- Both now share a per-account 120-second catalog cache, coalesce concurrent
  requests, and reuse immutable revision IDs in memory (8 snapshots). An
  IndexedDB adapter stores up to 8 snapshots per account for reuse after reload
  (24-hour reuse window). A fresh authorized catalog is required on reload
  before reading a local revision; no offline-login bypass. Sign-out/account
  change clears caches. An unavailable IndexedDB falls back to network.
- Day/teacher/class/department/view filters stay client-side. Explicit publish
  and archive still force fresh catalog reads; after publication the shared
  catalog is invalidated. Other sessions see updates within ~2 minutes while
  visible in normal network conditions (rather than ~30 seconds).
- No CSS, modal animation, API contract, schema or authorization change.
- Automated cache test uses a counted mock transport and storage adapter; this
  is not a measurement of Supabase wire bytes or a real browser IndexedDB test.
  The first visit to a previously uncached revision still uses Supabase.
- Google Drive credentials are configured on the project, but actual folder
  access, separate preview database, and migration/backfill have not been
  verified. Keep Supabase as source of truth for this preview. A future migration
  should use private Drive files and an authenticated metadata/version pointer,
  validate checksums, preserve old snapshots and support rollback. Do not expose
  public URLs or migrate production data without an approved tested rollout.

Run:
  node scripts/test-timetable-shared-cache.mjs
  node scripts/test-global-timetable-navigation.mjs
  node scripts/test-pek-timetable.mjs
