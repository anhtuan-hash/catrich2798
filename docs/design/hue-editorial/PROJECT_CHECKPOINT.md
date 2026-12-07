# Checkpoint · Huế Cultural Editorial

The deep audit starts from production commit
`5aed8f3962457cb97d6e7f52cfc64b879aacf34c` (Vercel deployment
`dpl_AtnJNpDtvrhqkWQdvacSMtUXPrqE`). The V3 fixes are isolated on
`hue-deep-ui-audit`. The integration baseline for this checkpoint is production
commit `4dbf38dac48d42995dc595623f980b30dba3276e` (Vercel deployment
`dpl_Ai7z53s2dxzcDdo9QMbQJKwHhq8n`), which includes the centralized Hero
management and its portal fixes. The original Huế migration and screenshots
remain evidence for the initial baseline. Refresh the production alias before
any release to identify the current rollback reference.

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

## Deep-audit findings and remediation

| ID | Severity | Evidence before | Change |
|---|---|---|---|
| BV-31 | P1 | The mounted shell had no page content for Automation Center, Collaboration Hub, and Content Ecosystem | Added an unavailable-page recovery state while preserving the original route permission checks. The retired workflows remain inactive. |
| BV-32 | P2 | An unknown signed-in hash rendered Home while retaining the invalid URL | Added a page-not-found state and a permission-aware recovery link. Kept the existing guest redirect and disabled-path policy. |
| BV-33 | P1 | At 320 px the TTCM type selector collapsed, several type buttons crossed the viewport, and the floating dock covered the submit area | Made the selector reflow, removed its redundant generated selection badge, reserved the action area, and suppressed the dock while the modal is open. |
| BV-34 | P2 | The nested TTCM editor inherited conflicting blue/purple rules and lacked dialog semantics and a keyboard focus boundary | Used the existing Huế tokens, exposed the editor and selected mode to assistive technology, contained Tab focus, and restored focus on close. |
| BV-35 | P2 | Two appearance tabs extended beyond the visible width at 320 px | Used a reflowing two-column tab strip for narrow layouts and the shared accent for selection. |
| BV-36 | P2 | The request-access portal kept legacy blue controls and a floating layer with higher stacking priority | Applied the Huế palette at the portal, and suppressed the overlapping dock while preserving the existing request and focus flow. |

The updated inventory traverses static imports, lazy import references, local
HTML entry assets, CSS imports, custom-event signals and reverse importers.
Its color detections flag candidates. A color use or reachable source alone
does not establish a visible legacy defect or authorize removal.

## Visual and functional QA

`scripts/test-hue-deep-browser.mjs` compares local Vercel-style builds with
offline fixtures. Requests are fulfilled from the local build or blocked.
It captures desktop, tablet and mobile screenshots, checks one canonical
footer, tests calendar day navigation and escape-to-close, and checks
Homeroom art decoding. The existing footer regression covers the previously
approved workspace entry screens and verifies the circular Cambridge frame.
These fixtures establish local UI behavior only.

The V3 regression is `scripts/test-hue-blind-spots-browser.mjs`. It serves a
local production build with all backend traffic intercepted and uses synthetic
sessions. Checks cover nested composer focus and content changes, permission
dialog input without submission, appearance tab selection, legacy recovery and
back navigation, unknown URL reload, the guest redirect, student access denial,
and footer image decoding and Cambridge geometry from 320 px to 3840 px.
After integrating the latest production version, the browser suite also checks
the five centralized Hero editors on cold loads, at 320 px and 1440 px. These
cases exercise the editor controls, close behavior, parent panel and focus
restoration without saving or publishing.
The independent observation pass also records unclipped landmarks, visible
controls and routes for a broader set of page/role combinations. It is not a
pixel-perfect comparison of every conditional state.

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
| G30 Production | BLOCKED | V3 is aligned with the latest verified production commit. Real-role and full required release coverage are still pending. |
| G31 Hidden interfaces | PARTIAL | TTCM composer, permission dialog and settings tabs tested; remaining overlays and embedded workflows open |
| G32 Orphan routes | PARTIAL | Three blank historical paths and an unknown hash handled; dynamic, embedded and role-specific paths still need reconciliation |
| G33 Conditional states | PARTIAL | Unavailable, not found, loading, access denied and synthetic editor states exercised; failed writes and live data states require isolated fixtures |
| G34 Role interfaces | BLOCKED | Guest plus synthetic student, teacher, department head and admin exercised; authenticated production role matrix unavailable |
| G35 Legacy detection | PARTIAL | Import graph, event signals and CSS candidate scan matched confirmed CSS overrides; unresolved source and runtime candidates remain |
| G36 Pixel consistency | PARTIAL | Before/after in edited surfaces; remaining tools and authored content pending |
| G37 High-definition assets | PARTIAL | Partner logo decoding and Cambridge circle verified at widths 320–3840 px; whole asset catalogue pending |
| G38 Design system | PARTIAL | Shared Huế tokens applied to targeted overlays and notice surfaces; audit remaining isolated tools |
| G39 Responsive edge cases | PARTIAL | Narrow, landscape, tablet, desktop and high resolution sampled; browser zoom sweep and full device/interaction cross product pending |
| G40 Independent full-site audit | PARTIAL | Static discovery and a second browser-based walkthrough cross-checked targeted findings. Complete live-role, interaction and asset coverage remains open. |

## Continue from this branch

Use the inverse import and event index to locate remaining live overlays,
especially gradebook roster/export, assessment editing and presentation,
monthly report previews, and role-dependent administration. Run their
write paths only in a separate authorized test dataset. Check branches that hold real
data, role combinations, empty and failure states, then run visual, interaction,
accessibility and performance regressions. A completion percentage requires
an adjudicated active inventory and corresponding test coverage.
