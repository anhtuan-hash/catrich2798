# Checkpoint · Huế Cultural Editorial

The checkpoint starts from production commit
`46b7293f8a1d7f717cea03e127d1e3f5045180a3`. All changes are isolated on
`hue-design-system-overhaul`. The original deployment remains the rollback
reference before any production release.

## Route, component and legacy inventory

Run `node scripts/inventory-hue-ui.mjs ui-inventory.json` from the repository
root to regenerate the machine-readable lists. The first pass found 39
route/alias records, 43 Vercel rewrite or redirect sources, 19 tool catalog
records, 10 standalone HTML files, 485 JSX/TSX sources, 242 sources with
overlay or conditional-state signals, 88 DOM-writing script candidates and
475 reachable stylesheet imports. Route records include identifiers declared
in the router that may be unmounted or redirected. The remaining audit needs
to reconcile those with application permissions, runtime catalog entries,
direct paths, feature switches, generated child screens and nested surfaces.
API rewrite entries are listed for discovery and are not UI route counts.

Priority findings from the initial pass:

| Area | Finding | Change at this checkpoint |
|---|---|---|
| Account sheet | The body portal has a separate cool-blue palette | Shared role tokens, editorial frame, full-width form and visible focus |
| TTCM | Pastel gradients and decorative effects persist after opening the feed | Shared header and workspace skins, pressed-state semantics, denser two-pane feed |
| TTCM calendar and personnel | Embedded views have separate palettes and selection treatments | Neutral schedule ledger, shared directory surfaces, bounded controls and status accents |
| Teacher administration | Forms and permission groups use their own colors | Shared token usage and reusable submit component |
| Homeroom | Default campus illustration and clipped navigation differ from the approved family | Approved responsive Ngọ Môn art and editorial shell |
| Other workspaces | Styles remain layered across route CSS, public links and runtime-injected markup | Migrated specified landmarks and documented active-source discovery. Embedded/dynamic and nested tools still need individual review |

## Visual and functional QA

`scripts/test-hue-deep-browser.mjs` compares local Vercel-style builds with
offline fixtures. Requests are fulfilled from the local build or blocked.
It captures desktop, tablet and mobile screenshots, checks one canonical
footer, tests calendar day navigation and escape-to-close, and checks
Homeroom art decoding. The existing footer regression covers the previously
approved workspace entry screens and verifies the circular Cambridge frame.
These fixtures establish local UI behavior only.

Use a distinct read-only test session for each real role when verifying the
preview. Use an isolated dataset for flows that write. The current test
matrix has no production data or live role accounts, so OAuth, MFA enrollment,
permission writes, imports against live services, and data integrity under
production roles are pending. The branch changes UI only. The data schema, API contracts and access policy
remain those of the production baseline. The Vercel release build and auth security checks passed.
A separate shell sweep observed 60 of 63 offline route/role scenarios. The declarations
for `content-ecosystem`, `automation-center` and `collaboration-hub` need
active-route reconciliation. A shell render alone is not visual or business-flow acceptance.
The standalone `npm test` smoke entry currently errors on a bare CSS import
(`hide-conduct-period.css`) on both the original production source and the candidate.

## Quality gates

| Gate | Status | Evidence or requirement |
|---|---|---|
| G01 Routes | PARTIAL | Static catalog and policies indexed; conditional URLs need runtime reconciliation |
| G02 Components | PARTIAL | JSX/TSX and stylesheet imports indexed; verify active owner and usage |
| G03 Interaction layers | PARTIAL | Portal/conditional-state signals indexed; unopened states remain |
| G04 Tokens | PARTIAL | Huế profile and workflow token consumers integrated; legacy values remain |
| G05 Typography | PARTIAL | Drawer and workspace landmarks use shared fonts; nested tool labels pending |
| G06 Palette | PARTIAL | Migrated shared surfaces and selected workspaces; old hard-coded colors remain |
| G07 Iconography | PARTIAL | Existing action icons retained; broader audit pending |
| G08 Layout | PARTIAL | Account, TTCM and Homeroom migrated; inner module layouts pending |
| G09 Navigation | PARTIAL | Extended editorial chrome to more routes; nested and role menus pending |
| G10 Header/footer | PARTIAL | Canonical footer and marks tested locally; full route audit pending |
| G11 Forms | PARTIAL | Settings, account and teacher forms sampled; other conditional forms pending |
| G12 Tables/charts | PARTIAL | Question bank, personnel and operations headers migrated; other tables and chart states pending |
| G13 Dialogs | PARTIAL | TTCM and account verified locally; nested dialogs remain |
| G14 Drawers | PARTIAL | Settings and personnel styles applied; remaining drawer matrix pending |
| G15 Academic workspaces | PARTIAL | Entry pages and selected controls migrated; deeper editing, exports and assessment flows pending |
| G16 Administration | PARTIAL | Teacher administration UI sampled; live operation verification pending |
| G17 Roles | BLOCKED | No preview accounts for the full set of real roles or protected data fixtures |
| G18 Interaction states | PARTIAL | Keyboard close, buttons, empty states and calendar paging sampled |
| G19 Desktop | PARTIAL | Local 1440px screenshot cases; full desktop matrix pending |
| G20 Tablet | PARTIAL | Local 768px screenshot cases; full tablet matrix pending |
| G21 Mobile | PARTIAL | Local 390px screenshot cases; full mobile matrix pending |
| G22 Huế identity | PARTIAL | Approved imagery and editorial typography applied; review every module |
| G23 Sharpness | PARTIAL | Original logo geometry and responsive Homeroom artwork checked locally; remaining assets pending |
| G24 Accessibility | PARTIAL | Focus, calendar controls, contrast colors and reduced motion support sampled; full audit pending |
| G25 Performance | PARTIAL | Initial local bundle comparison measured about 5.5 KB more gzipped CSS across generated chunks; route timing and egress measurement pending |
| G26 Regression | PARTIAL | Release and targeted browser checks; standalone smoke failure reproduced on baseline |
| G27 Data/security | PARTIAL | Auth contracts passed the release build; live-role and integration verification pending |
| G28 Build/runtime | PARTIAL | Release build passed; runtime results apply to covered scenarios |
| G29 Preview | PARTIAL | Vercel Preview built successfully and the application HTML returned HTTP 200; hosted role and interaction matrix pending |
| G30 Production | BLOCKED | Candidate cannot be promoted until pre-release gates pass |

## Continue from this branch

Use the inventory to prioritize the actual route and overlay owners, starting with
interactive tool content and the smaller conditional screens in assessment,
TTCM, report, student support and administration. Check branches that hold real
data, role combinations, empty and failure states, then run visual, interaction,
accessibility and performance regressions. A completion percentage requires
an adjudicated active inventory and corresponding test coverage.
