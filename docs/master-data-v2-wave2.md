# Master Data V2.0 – wave 2 (review only)

## Evidence from production SELECT queries, 2026-12-19
- All 27 subject-teacher assignments resolve to six approved real accounts. All four homeroom pairs resolve to four approved accounts. No missing profile, unapproved account, or missing/ambiguous department membership in the observed six teachers.
- Existing class registry and personnel projection disagree: only 9 subject pairs in the legacy projection.
- Evaluated the proposed SQL RPC body as a **read-only SELECT**, parameterized over the actual six distinct teacher IDs (identifiers and student records omitted from results): 6 rows, 27 subject pairs, 4 homeroom pairs, 6 current-year canonical rows. No schema, row, auth, or permission changes were performed. This is query validation, not runtime role-based UAT.
- Existing canonical row write policies allow assigned teachers and two security-definer RPCs can write directly (`bes_restore_class_roster`, `bes_cloud_permanent_delete_archived_v1`). These must be addressed before the new policy is installed.
- Registry is currently implicitly current-year; future rollover needs explicit year/version and multi-department subject identity.

## Client implementation
- Brian Team class assignment edits are cloud-only CAS on owner/revision. A local or default registry is never accepted as the write base; failure disables editing until a successful reload. Existing lock snapshots, roster arrays, and unknown raw metadata survive edits. Confirmation after cloud success emits the already-supported class-registry update event.
- Personnel cards, CSV and profile show a derived assignment view. Duplicate class/homeroom input removed from create/edit forms; existing legacy fields not rewritten. Ambiguous multi-department membership fails closed. Member removal re-reads registry; blocked if the teacher is still assigned or membership cannot be verified. Initial personnel load no longer triggers a write.
- Task, document, evaluation, and absence structures remain separate and unchanged.

## SQL review assets (not installed)
- `supabase/review/master-data-v2-assignment-projection.sql`: existing `bes_my_brian_assignments()` signature preserved; return class/grade/homeroom fields derived from locked/current registry and preserve tasks/personnel. Approved caller only; no student payload. Ambiguous memberships fail closed. Existing old consumers receive the improved data after the reviewed SQL is deployed.
- `supabase/review/master-data-v2-roster-permission-gate.sql`: staged guard on canonical writes, including legacy definer RPC writes. Prevent direct canonical deletion and identity changes; approved manager role/owner only; historical rosters read-only. **Not deployed or runtime-tested**. It is deliberately not an automatic migration because the remaining consuming apps still contain canonical write paths. Existing manager clients can still call those paths; RPC-only enforcement and transaction-safe cross-class transfers remain a later step.

## Verification
Node tests: wave 1 (10) + wave 2 (8) = 18/18 PASS. Fixtures are isolated in memory; no records inserted in live Supabase. Checks added to Vercel release build. Build/visual/UAT status must be recorded separately.

## Next release gates
- Validate candidate SQL against isolated Postgres with admin/TTCM/teacher/unapproved/anon roles and both definer mutation RPCs, not on production. Do not install staged policy until frontend write paths and task sync/permission tests are complete.
- Migrate consumer rosters to canonical read-only flow, retain unmatched local history as inactive and prevent legacy bootstrap/promotion writes. Ensure revocation, class changes and student restorations refresh all apps.
- Introduce transaction-safe cross-class transfer and school-year identity uniqueness; resolve two existing missing student codes via authorized review.
- Test actual responsive UI, permission and API flows with isolated data. Acquire separate approval for production.

Weighted progress: previous 40% + 15 percentage points of assignment/permissions implementation (client and SQL review verified read-only) = 55%. Remaining 5 points in assignment/permissions require installed isolated SQL and role tests. No production changes.
