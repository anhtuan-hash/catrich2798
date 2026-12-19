# Wave 7 — Atomic transfer + GVCN handover preflight
19 Dec 2026, Vietnam time. Feature branch only. NO production write, migration, account change, fabricated database row, or deletion.

## Production observations (SELECT-only, aggregate)
| Observation | Result | Implication |
|---|---:|---|
| Canonical current-year memberships | 716 total; 715 active | existing inactive membership preserved |
| Missing active durable IDs | 0 | stable transfer identity available |
| Duplicate active IDs / active nonblank codes | 0 / 0 | baseline is compatible with the proposed active unique constraints |
| Conflicting nonblank code across different IDs (all memberships) | 0 | no observed conflict before migration |
| Actual active GVCN assignment pairs | 4 | compare with owner/year/class workspace |
| Matching active homeroom workspace rows | 5 | 3 assignments match one, 1 matches two |
| Unassigned current active homeroom workspace rows | 0 | no authorization test implied |
| Existing roster table constraints | PK roster_key, JSON array; per-row ID/code validation trigger | no cross-class active uniqueness |
| Existing grants | anon/authenticated both hold TRUNCATE/TRIGGER/REFERENCES | RLS does not cover TRUNCATE; review REVOKE dangerous maintenance grants (not a claim of REST exploit) |
| Existing history | 120 newest snapshots per roster | membership tombstones and existing grade/attendance records kept; permanent transfer ledger still a future decision |

## Implemented candidate
- Brian Team student manager: single student transfer workflow with target class, reason, explicit confirmation. Only one RPC call, no client two-step write or automatic retry. Missing RPC fails safely. Positive acknowledgment followed by failed refresh is reported as committed but reload-required. Emits both class roster/registry events only after server acknowledgment.
- Source retains same `rosterStudentId` as inactive `transferred` member with reason and target; destination reuses same ID, including return transfers. Existing local workspace score/attendance/history records are not deleted or rewritten. Old class transfer tombstones cannot be restored directly; Excel import chooses the non-transferred current membership and rejects cross-class/ambiguous codes.
- Review-only SQL `master-data-v2-atomic-transfer.sql`: private minimal membership projection, unique active identity and code indexes across each year, trigger-only private definer (no API grant), guard against removal and invalid historical writes, current approved manager checks, RPC SECURITY INVOKER with deterministic row lock order and two revision checks; source and destination updated within one database transaction. Existing history triggers capture each committed roster version. No new PII names in projection. Revoke browser-role maintenance grants. Requires isolated SQL execution, role and concurrent transaction validation before rollout; not installed.
- Handover preflight: exact year, one active workspace, do not reactivate archived ID; returning assignment chooses separate unused ID. Ambiguous clouds or local conflicts block automatic writes. Preserve explicit homeroom payload type rather than sanitizing private fields due to stale type cache; subject minimization retains durable master ID. Existing fast homeroom RPC review SQL now checks locked verified assignment and rejects duplicate active workspaces instead of selecting newest.
- Important limitation: does not yet automatically archive/revoke the old GVCN workspace during registry change, transfer family/portal info, or clean stale preferred-entry browser cache. The real duplicate workspace requires authorized identity/history reconciliation (never guess newest or delete either). Existing historical/private owner access needs explicit archival/read-only RLS policy. New teacher should get master roster and only explicitly authorized history; prior private records stay intact.

## Verification
- 61/61 focused Node tests pass (15 new; fixtures only in memory). Existing assigned-class bootstrap, verified Gradebook and attendance roster regression scripts pass. Static syntax checks for changed JS pass.
- Prior integrated Dashboard preview at 35685a04347076fcc29a3a5046623c51ce899b8b is READY; this new candidate requires its own build.
- SQL tests are source contract assertions only; no PostgreSQL server installed in available executor, no main-school isolated DB accessible. Never test DML on production. Actual SQL compilation, transaction failure/rollback, unique index races, authenticated RLS and responsive interaction remain BLOCKED.

## Rollout checklist
1. Confirm isolated equivalent school schema/database; execute reviewed SQL in dependency order; validate approved Admin/TTCM/teacher/anon/unapproved cases, current/historical rosters and both concurrent transfer directions.
2. Reconcile duplicate GVCN workspace without deletion. Explicit archival/read-only handover with durable historical IDs and no private fields copied without authorization; secure preferred-entry cache and cross-device revocation.
3. Run consumer integration UAT (gradebook/assessment/weekly/attendance/support/Dashboard); isolated browser UI and responsive; protect production data and monitor API/latency.
4. Obtain separate production release authorization. No production change on this checkpoint.

Weighted estimate: 85% implementation and review progress, not production acceptance. Remaining items include all authenticated database/browser tests and explicit publication.

## 12.6 reconciliation evidence (additional read-only queries)
The one ambiguous class is 12.6, the user's GVCN class. No student names, student IDs or individual status disclosures were retrieved.
- `default`: 28 student rows, 161 attendance session keys, 0 conduct records; updated 2026-12-19 00:03 Vietnam time.
- `school-12-6-2026-2027`: 28 student rows, 152 attendance keys, 73 conduct records.
- Both sets of 28 students uniquely map to the 28 current active canonical students (0 ambiguous/unmatched). All 8,764 attendance mark rows map through local student ID to the canonical durable identity.
- 150 session keys overlap, 11 only default, 2 only school workspace: 163 distinct sessions in the union. Raw JSON differs in all 150 shared sessions; comparing **status by master student and session** aligns 4,195/4,200 shared marks, with 5 differing statuses across 4 sessions. No missing-mark asymmetry in shared sessions.
- Do not choose the newest payload or simply copy over the other. Preserve both source snapshots and existing IDs; reconcile locked sessions, attendance marks, notes, correction requests, conduct, parent/portal records and related IDs, then present the 5 disagreements for authorized review. No archive/write/deletion or selection has been performed.

## Build correction
First Wave 7 preview (8e95033d0e64f4b03043f108d451a225bebeaef4) was ERROR: full-site i18n audit detected six new static labels without English mappings. Added real mappings and anchored transfer status messages/confirmation, without disabling audit. Final Preview rebuild status to be checked.

## Additional 12.6 preflight (after bilingual commit; local checkpoint for next wave)
- Status conflicts by date: 2026-07-31 (2), 2026-08-13 (1), 2026-08-17 (1), 2026-08-21 (1).
- Default workspace has no attendance lock keys or student-record keys; school workspace has 4 lock-session keys and 28 student-record keys. Both have 28 portal credential fields, and all 28 differ between matching canonical students. Only aggregate counts queried; no credential value was returned. Never choose or rotate credentials silently; reconcile which portal was actually issued before any migration. Existing credential/record/attendance history is unchanged.
- Preserve school workspace records and locks, both original snapshots, and establish explicit protected credential policy. Transfer source code does not solve this merge; next phase is a read-only reconciliation plan with explicit conflict review.
