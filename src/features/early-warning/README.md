# Early Warning & Learning Intervention — simulation only

Entry: Brian Apps → Cảnh báo sớm & Can thiệp học tập (`#/early-warning`). Lazy loaded. Existing navigation, footer, database APIs and student-support route unchanged. Approved staff roles only; Brian's route permissions and visibility controls apply. No real student data or names. The public frontend bundle contains only simulated inputs. No Supabase reads/writes from this module. Teacher review, intervention plans and session notes are local browser storage, namespaced by signed-in account; not encrypted or synchronized cross-device. Do not enter real student records or personal information.

## Dataset and calculations

Source: `Du_lieu_mo_phong_can_thiep.csv`, cohort PILOT, 458 anonymized pseudonymous simulation records across 18 classes. 315 grade 10, 143 grade 11. Five skill components at 0/2/4/6/8 weeks, three assessment scores, completion, attendance, participation, assigned simulation group, session counts. The fixture preserves original rounded ARI and warning fields, recalculates the score for explanation; floating-point rounding differs by 0.01 for 16 records, with **no differences in warning or risk classification**. No recalculated outcomes from teacher-created local plans. VAL confusion matrix is separately aggregated, not another 458 real learners.

ARI = 0.30 R1 + 0.30 R2 + 0.15 R3 + 0.15 R4 + 0.10 R5.
Warning rule: ARI ≥ 35 OR any of first four skills < 40. Internal mastery: mean of five ≥ 60 AND all four skills ≥ 50. Not a national standard. Teachers manually review every flag; no automatically assigned consequences.

Checks: 458 unique IDs; 18 exact class sizes; 224 alerts; levels 79/160/173/46; 236 before, 309 after; school-wide mean 62.49→68.52. Test command `node scripts/test-early-warning.mjs`. Test linked to existing build/test. This does not constitute efficacy evidence; validate with authorized real data before actual deployment.

## Workflow

Overview and filters → Cảnh báo & hồ sơ → open a pseudonymous record → review and enter justification → create a tiered plan with measurable goal and review date → log sessions → CSV export (record/plan report and a separate session journal). Review and plan-status filters and the plan-status/session summary support ongoing intervention monitoring. Export is filtered to current scope (plans tab exports only saved plans). CSV formula-injection protection. User-entered records are HTML-escaped.

## Release checks

Run node scripts/test-early-warning.mjs, node scripts/test-early-warning-browser.mjs (after npm ci and Playwright Chromium installation), and the existing scripts/build-brian-vercel-release.mjs. The synthetic fixture tests actual Brian permission policy and registry with fake identities, not access to any real account. Verify deployment and authenticated preview access separately. Check local storage constraints and cross-device workflow needs before enabling genuine learner data. The module is Vietnamese-first; it does not claim support of bilingual content yet. This change is intentionally isolated from the school's actual student-support center.
