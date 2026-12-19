# Wave 10 — Atomic 27-class Excel import and release preflight
19 Dec 2026 (Vietnam). Review branch only; production deployment/database never modified.

## Found and addressed
The previous confirmed workbook loop issued one independent write per class, so a conflict, timeout or denial part way through could leave a partially applied school import. It also published successful class events before the entire workbook outcome was known. Manual Tải lại refreshed assignments but not the canonical student list.

- Candidate `public.bes_master_import_rosters_v2` (review SQL) requires approved Admin/TTCM via the existing permission helper and profile, current canonical year, 27 valid class revisions, bounded minimal spreadsheet input and matching preview totals/classes.
- Locks all 27 roster rows in deterministic roster_key order, checks entire snapshot before any write, recomputes changes under lock, preserves all existing non-imported metadata and durable IDs, generates new IDs on server, never removes omitted students or reactivates archived/transferred students, and rejects identity conflicts. All changed rows use one database transaction, with existing RLS/identity/history triggers and per-row CAS. No client fallback or retry on ambiguity.
- UI obtains the server acknowledgement before displaying success or publishing roster-change events. Acknowledged saves with refresh problems are clearly distinguished from an unknown outcome. The retry button reloads *both* assignments and canonical rosters, and the class panel coalesces successive event-triggered refreshes. Existing per-class event format retained for compatibility. 
- Request limit 2,000 rows and guarded payload size. Preview uses memory only; no school records created, removed, moved, or changed by tests.

## Evidence and limitations
- Read-only production aggregates: 27 authoritative current-year roster rows, 716 membership records, 715 active, 0 missing durable IDs, 0 duplicate identity per class, 0 conflicting code groups or multiple non-transferred memberships per code, 0 string active flags, 0 oversized import fields in canonical data checked. Counts refer to membership rows, not a distinct student population.
- 101/101 Node test-runner results passed across available scripts, including import acknowledgement, stale revisions, unavailable RPC, denied roles, invalid preview, identity and payload validation, no-change, reload and SQL contract tests. Fixtures are in-memory only. SQL contract tests are static; they do not prove PostgreSQL compilation, RLS or runtime rollback.
- Preview from wave 9 was protected by Vercel login when accessed directly. Production deployment remained the existing release b3c83b501c5dec1ab3615c2d215b462a6189378c. Supabase project has no isolated database branch; separate attendance sandbox is not an equivalent database. No paid resource created or production SQL executed except read-only SELECT.
- No live end-to-end, authenticated role, actual database rollback, responsive UI or load test yet. The candidate intentionally fails closed when imports RPC is unavailable. No migration, application of policies, or production deployment authorized/performed.

## Remaining release gates
1. Existing wave 6-9 review dependencies first (including canonical roster RLS, write gates, atomic enrollment and history guards); then apply wave 10 SQL to a separately authorized equivalent isolated PostgreSQL/Supabase environment. Verify schema, extensions, compile, privileges and role policies. Confirm current-year canonical directory re-read.
2. In an isolated transaction run a multi-class import with a failure in the second class, concurrent transfer, stale revision of an unchanged class, wrong role, archive/transfer history, duplicate codes, valid input, response loss and refresh. Prove all-or-nothing, one active membership, stable IDs and history. No synthetic rows in production.
3. Verify authorized authenticated preview and seven modules across desktop/mobile, student and teacher propagation, revocation, historical retention, API errors/performance. Verify 12.6 historical workspace reconciliation explicitly; no automatic merger.
4. Rehearse recoverability and separately authorize coordinated production migration and release. Review DB lock time and import latency at representative roster workbook size before enabling.

Weighted code/review progress estimate 95% (previous 93%); not a production acceptance score. The last gates are real, not merely paperwork.
