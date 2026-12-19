# Wave 8 — Read-only homeroom reconciliation
19 Dec 2026 (Vietnam). Feature branch only; no production mutation, test rows, archival or migration.

## Production evidence (aggregate SELECT only)
The current verified GVCN assignment for class 12.6 has two active workspaces for 2026–2027. The exact computational SELECT body of the candidate reconciliation RPC was executed with the verified assigned scope and default non-detailed output. Output passed the application normalizer.

| Observation | Actual values |
|---|---:|
| Current canonical students matched uniquely in both workspaces | 28/28 |
| Attendance sessions, first / second / union | 161 / 152 / 163 |
| Shared / first-only / second-only sessions | 150 / 11 / 2 |
| Raw marks resolved to canonical IDs | 8,764/8,764 |
| Equal statuses in shared sessions | 4,195 |
| Equal statuses with unequal raw metadata | 4,195 |
| Conflicting statuses | 5 (4 days) |
| Conflicts in locked sessions | 2 |
| One-sided marks in shared sessions / orphan locks | 0 / 0 |
| Student credential differences (counts only) | 28 |
| Linked portal identities | 1 on default, 0 on other |
| Second workspace student details / conduct records | 28 / 73 |
| Second workspace audit events / backups | 158 / 19 |
| Second workspace custom conduct rules / weekly summaries | 10 / 15 |
| Second workspace deletion audit records / tombstones | 2 / 2 |
| Second workspace internal gradebook subjects | 1 |

Both source workspaces must be retained. No automatic preference by newest timestamp or by highest record count. The default workspace has an existing portal link; preserving that identity matters, but selecting the target and credential policy requires GVCN review. Differing credentials must never be exposed or silently replaced. Two attendance conflicts are locked. All equal-status but metadata-different marks also need preservation. Do not discard historic audit/backups, weekly conduct summaries, gradebook, tombstones, student records or portal bindings.

## Implemented candidate
- Review SQL: `supabase/review/master-data-v2-homeroom-reconciliation.sql`, SECURITY INVOKER, fixed search path, approved current GVCN assignment and owner scope, exact two active typed workspaces, canonical identity mapping. Read-only; authenticated execution grant proposed. Optional explicit conflict detail, limited to 200, without student IDs or credentials. Default returns aggregates only. No merge or update action.
- `src/utils/homeroomReconciliation.js`: RPC-only loader, strict response/scope checks, no direct fallback or storage, scrub unexpected fields, flag conflicts and protect the linked portal.
- `HomeroomReconciliationPanel`: available within the verified class Homeroom Classes and Data Safety views; explicit detail opt-in, handles unavailable RPC, rejects stale requests, responsive layout CSS. No merge buttons. Bilingual strings.
- 72/72 focused tests passed (11 new, fixtures in memory only); actual aggregate JSON accepted by report normalizer. Release build script includes all new tests and existing mock exam regression.

## Remaining safeguards
- Actual reviewed RPC DDL compilation, authenticated role/RLS isolation, opt-in detail, responsive UAT and isolated write/rollback acceptance remain blocked until equivalent isolated DB and authorized browser session exist.
- Implement explicit, revocable GVCN handover and archived historical access policy before release. Reconcile the 5 marks (2 locked) with authorized review and preserve all 4,195 metadata variants; plan portal binding continuity without exposing credentials; keep both originals immutable and create an auditable revision-checked reconciliation process. No automatic archival.
- Separate release authorization required; no production changes are part of this checkpoint.

Weighted engineering/review estimate: 89%. This is not an end-to-end acceptance or production readiness measure.
