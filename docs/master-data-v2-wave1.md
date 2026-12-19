# Augustophile Master Data V2.0 — wave 1 (review branch, not production)

## Verified production baseline (2026-12-19, read-only)
- The authoritative school-year roster keys are `class:2026-2027||<class>` in `bes_class_rosters`: exactly 27 rows / 27 classes, 716 entries (715 active under the observed active flag), 2 entries missing codes, no duplicate nonempty codes. Legacy scoped keys remain intact.
- `school_class_registries`: 27 class metadata records, 27 assignment locks, 4 homeroom teachers; no student arrays populated. The 718 shown previously is the expected size, not the actual shared roster.
- The class registry contains 27 distinct subject teacher/class pairs; the personnel projection contains 9, all within the registry. 18 pairs are absent in the personnel projection.
- Existing `get_my_assigned_school_classes()` joins canonical students to the authorized assignment metadata. Lesson Check and other clients already have read-through paths.
- Production was not changed.

## Wave 1 code
- Brian Team's class count comes from exact canonical keys for the current year; unknown/failed fetch is not presented as enrolled students. Expected counts stay labeled expected.
- Direct student manager reads the canonical shared rows, supports adding an identified student, soft removal, and explicit restoration. It writes only `bes_class_rosters.students` and its normal revision metadata, guarded by existing RLS and compare-and-swap version checks. It never overwrites whole grade/attendance/workspace payloads.
- Excel import previews an additive change plan, preserves immutable IDs and inactive rows, rejects ambiguous codes and cross-class moves, and never interprets omissions as deletion. Each class is CAS-protected; a multi-class import can partially commit and must report the completed classes.
- The existing gradebook/attendance historical records and all legacy roster rows are retained. No new production schema or services.

## Test evidence
`node --test scripts/test-school-master-roster.mjs`: 10/10 isolated tests (synthetic fixtures, no live writes), including actual vs expected size, lifecycle and immutable IDs, duplicate codes, import preservation, explicit permission and version check, failed partial import.
Not a full frontend build or authenticated UAT.

## Release gate / remaining implementation
1. Build the complete repository, run all app regression scripts, compare UI/screenshots (desktop/mobile), and verify canonical changes reflected in each consumer after reload/realtime.
2. Implement server-verified year/class assignment metadata read path with minimal payload, reconcile the 18 missing personnel projection pairs, and replace duplicate class membership fields safely. Keep task/department metadata separate; do not guess subject or teacher identity.
3. Enforce authorization to mutate canonical class rosters at the database boundary (existing RLS currently allows assigned teachers to update; this wave restricts only the new UI operations). Use an explicit approved migration, update any existing app workflows, and verify all role paths. Do not revoke permissions before migrating consumers.
4. Add transaction-safe school-wide unique-ID/code constraints and cross-class transfer workflow preserving historical IDs. The client checks all 27 classes, but cross-class concurrent writes still need a server constraint/transaction; current wave uses per-class CAS.
5. Reconcile the two code-less canonical student records manually using actual identifiers; never invent codes. Resolve legacy differences with a read-only plan before any write.
6. Validate notifications/task assignment and all six app integrations, audit logs, failure and recovery; approve production separately. No production merge or database migration until the release gate passes.

Progress definition: 15% baseline audit; 25% canonical roster core and isolated tests; 20% assignment synchronization and permissions; 20% all consumers; 15% full integration UAT; 5% production verification. Wave 1 branch completion is 40% of this weighted estimate only if review branch commit has been created.
