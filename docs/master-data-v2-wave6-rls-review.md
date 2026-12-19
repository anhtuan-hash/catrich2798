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
