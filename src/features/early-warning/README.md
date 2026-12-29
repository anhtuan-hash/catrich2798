# Early Warning & Learning Intervention — PILOT simulation only

Entry: Brian Apps → Cảnh báo sớm & Can thiệp học tập (`#/early-warning`). Lazy-loaded; existing navigation, footer, real learner APIs and student-support route are unchanged.

## Dataset and calculations

Source: `Du_lieu_mo_phong_can_thiep.csv`, cohort PILOT, 458 pseudonymous simulated records across 18 classes (315 grade 10; 143 grade 11). Five skill components at weeks 0/2/4/6/8, three assessment scores, completion, attendance, participation, assigned simulation group, session counts. Original rounded ARI and warning fields are preserved; calculation rounding differs by 0.01 in 16 records with no risk classification or warning changes. VAL is a separate simulation validation scenario, not a further 458 real learners.

ARI = 0.30 R1 + 0.30 R2 + 0.15 R3 + 0.15 R4 + 0.10 R5. Warning = ARI ≥ 35 or any of first four skills < 40. Internal mastery = mean ≥ 60 and each of four skills ≥ 50. This is not a national standard. Teachers manually review every flag; no automatic consequences. Dashboard totals: 224 alerts; levels 79/160/173/46; mastery 236→309; means 62.49→68.52. Transition counts 141/81/8/228. Group comparisons and week-8 outcomes are fixed descriptive synthetic data, not effects estimated from teacher-created plans.

## Workflow and exports

Overview / filters → Cảnh báo & hồ sơ → profile → review with rationale → tiered plan with measurable objective and review date → support journal → re-open and monitor. Analytics tab includes mastery transition, week-by-week rates and group comparisons. Word (.docx) is a summary with native tables; Excel (.xlsx) has eight sheets including filtered detailed profiles, 5 time points per record, and journal; CSV exports remain. In/PDF opens an A4 print report for browser Save as PDF. Exports follow filters (plans tab restricts to planned records). Supervision totals are separate from personal scope.

## Supabase and access boundaries

Production approved Supabase staff only, with the existing Brian route permission. Dedicated `bes_early_warning_sim_workspaces` RLS table: own authenticated account only, including admin and department head; no anon access, no browser service-role key, no delete grant. Atomic insert/revision compare-and-swap for updates; conflicts require refresh, never silently overwrite. A previously local-only workspace is imported only by explicit user choice when no cloud row exists; legacy local data is preserved. New cloud writes are disabled while connection is unavailable; no silent local fallback. Offline-demo mode remains local only. No real pupil identifiers or notes should be entered.

The privacy-minimized `bes_early_warning_sim_summaries` table holds counts only, calculated by restricted private trigger. TTCM reads own and assigned-team summaries through existing `department_teacher_sync`; admin reads counts across accounts; no one can read another account's workspace contents. Counts are per-account operations, not deduplicated learners. No real learner tables changed. Migration: `supabase/migrations/20261229020120_brian_early_warning_sim_cloud_sync.sql`.

## Verification

- `node scripts/test-early-warning.mjs` validates source data and local behavior.
- `node scripts/test-early-warning-browser.mjs` exercises actual route policy, all UI flows, mock Supabase adapter including revision conflicts, exports, accessibility/layout, isolation.
- CI isolated PostgreSQL fixture exercises exact migration, teacher/admin/TTCM/denied role boundaries, CAS and validation: `supabase/early-warning/`.
- `supabase/early-warning/verify_cloud_sync.sql` is a rollback-only live test against an empty PILOT workspace table, never alter existing profiles.
- Existing Vercel release build remains the final QA gate.

Simulation is evidence of technical feasibility, not evidence of real educational efficacy; school authorization, data protection review and validated real-world pilot are separate prerequisites.
