# Wave 6 checkpoint — authorization review (19 Dec 2026)
**Review-only SQL, no production DDL or data changes.**

## Read-only evidence
| Finding | Severity | Live policy evidence | Review candidate |
|---|---|---|---|
| Creator retains canonical roster visibility after assignment revoked | High | `bes_can_access_class_roster_v3` allows created_by regardless of active assignment; used by SELECT and UPDATE | Require approved actor and current assigned scope, exact canonical key; historical/private owner-only |
| Assigned subject/homeroom teacher can directly insert/update shared roster | High | `bes_class_rosters_insert` checks any class assignment; UPDATE uses same broad read guard | Direct policies approve actor and restrict canonical mutations to Admin or registry-owning manager; existing review trigger protects immutable row identity and privileged RPC paths |
| Weekly manager dashboard may miss registry/teacher directory under RLS | High | `school_class_registries_select_own` is owner-only; `profiles` SELECT is self/admin | Use verified `get_my_assigned_school_classes` and existing manager-gated account directory, keep dashboard INVOKER |
| Duplicate registries can silently select a conflicting assignment | High (potential) | Previous review RPC used DISTINCT ON after actor visibility filtering | Reject duplicate class entries across current-year registries before evaluating actor visibility; require complete 27-class scope for weekly dashboard |
| Unverified roster results displayed as current truth | High | Old weekly dashboard lacks marker | New UI requires explicit canonical-source marker; old DB intentionally fails closed |

RLS verified enabled on eight relevant production tables from metadata, but policy existence is **not** a successful test as an authenticated teacher. Existing definer `bes_has_any_class_assignment` delegates to the assignment RPC. Review RPC uses approved actor, locked assignments, exact current-year class roster; registry-owning managers use the existing manager permission predicate. No added anonymous grants, no added DELETE policy. No attempt to execute staged writes.

42/42 local focused tests pass (including source-level contracts). These tests do not compile/execute PostgreSQL policies or prove authenticated access. Wave 5 Vercel Preview READY at commit e4acb043582aac8ffe2159293f96ad6f761d6f24; integration candidate still needs its own preview build.

## Release gates
1. Isolated main-school database with equivalent schema/policies, safe authorization accounts, approved UAT; not the unrelated attendance sandbox. Verify SQL compilation and role/session-specific positive/negative cases (Admin, TTCM owner/non-owner, subject teacher, GVCN, revoked/unapproved, anon).
2. Test class transfer and GVCN handover with durable student identities, preserved historical grades/attendance; introduce server transaction and identity uniqueness, not browser-only writes.
3. Test weekly import/read paths, general Dashboard, Student Support and separate attendance backend with current assignment revocation; confirm responsive/mobile and cross-device refresh. No production mutation until explicit coordinated release.

## Dashboard follow-up
- General work Dashboard previously read the currently selected local Homeroom workspace and counted its active flags; it could show stale enrollment after roster change or GVCN reassignment. New integration code verifies the selected official class against the main-school assignment/roster source; class membership count is master count, and a revoked or unverified official class and its local timeline are suppressed. The Dashboard listens for both assignment and roster change events; existing focus/visibility refresh remains.
- Current-day absence is a count of distinct current master identities with a recorded absence (not lateness); unverified/no matching marks display a dash instead of a fabricated zero. Cached local attendance, alerts and reminders are not treated as cloud-verified; linked items for removed students are excluded from current summary without mutating their history. Private non-school workspaces remain local. If no local workspace exists, Dashboard still does not create/discover it; Homeroom initialization and cross-device history need authenticated testing.
- 46/46 focused local tests now pass. Four tests cover canonical count, removal, reassignment, historical exclusion, absence deduplication/unknown and event wiring. No authenticated browser UAT. Wave 6 RLS commit fa56d48ad3bd24d6c8b1887f1bdf150c50102538 Vercel Preview READY before this Dashboard follow-up.
