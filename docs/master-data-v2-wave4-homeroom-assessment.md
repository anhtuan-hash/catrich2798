# Wave 4 — Chủ nhiệm / Kiểm tra: canonical read bridge
19 Dec 2026 (Vietnam time). Feature branch only. No production merge, DB write, RLS change, or migration execution.

## Implemented
- Shared verifier accepts exact canonical class/year/version. Before the staged RPC is live, it batch-reads authorized exact keys; legacy fallback, missing row, RLS/network error and duplicate IDs never mean an empty class.
- Homeroom uses stable master ID, keeps local ID/history/notes, archives absent members without hard deletion, handles verified empty classes, and does not replay old canonical-write queues. Profile identity/lifecycle changes are blocked for assigned classes; private operations remain. Explicitly blocks unsafe GVCN handover because existing subject workspace sanitization would drop private family fields.
- Assessment reads the same assignment endpoint and verifies the exact roster before displaying eligible students; unavailable classes are hidden with a warning. Teacher class filter uses verified cloud assignment and locked snapshot.
- Build-time replacement was audited and updated so it cannot restore the class-name-only or unverified behavior.
- Review-only SQL returns canonical verification metadata, honors lock snapshots, current year and approved users; old assessment RPC delegates to the same endpoint. Second review-only SQL blocks legacy destructive RPCs BEFORE either backup scrub or permanent deletion for institutional classes.

## Evidence
- 31/31 focused tests passed locally (6 Wave 4 + 25 previous); legacy Gradebook bridge regression passed.
- Read-only aggregate query evaluated proposed assigned roster SELECT against approved admin/teacher actors (up to 100): admin 54 assigned-class rows, teacher 23; all 77 had exact canonical roster rows and zero missing. Counts across accounts, not distinct classes/students. No actor/student PII returned. This is not authenticated RLS/UAT.
- Pending Vercel Preview build; gradebook and old production data not modified.

## Remaining release blockers
- Stage migrations in an isolated DB and validate actual authenticated roles, current-year access, revocation, existing registry/canonical identity checks, historic/private scope, authorization and transaction-safe global uniqueness/transfers.
- GVCN handover archive/read-only transition must preserve family/portal records; intentionally blocked rather than silently sanitize prior data.
- Old apps and cross-project attendance require bridge contract; Weekly/Dashboard and Student Support still require consumer-specific verification. Existing offline/local caches require invalidation/revocation audit, especially when account switches.
- Do not deploy until authenticated role, end-to-end, responsive and cross-device sync tests pass. No claim of production readiness.

- Existing assigned-school-class-bootstrap navigation/contract regression also passed.
