# DEMO — native admin observer (replacement of modal pilot)

## Acceptance contract
- Only the existing DEMO teacher identity (`demo@accounts.brianenglish.studio`) can enter; the server independently resolves the explicitly authorized subject (`anhtuan@pek.edu.vn`).
- Render the production application's actual App shell and native route components, not the previous AdminObserverEntry dialog, separate report lists, rewritten cards or mock screens.
- Same admin-visible menu, routes, fonts, hero images, class filters, current-year assignment selection, charts, tabs, and data. For example, GradebookStudio uses its existing verified teaching-assignment lifecycle, not all active database workspaces.
- Actor identity always stays DEMO, including auth session, JWT, audit and API calls. Subject identity is for display and explicitly delegated reads only. No admin token, password, secret, MFA seed, API key or privileged login impersonation.
- Read source data on demand; never persist admin data in DEMO localStorage, IndexedDB, browser caches or personal workspaces. Clear transient data on switch, logout and revocation.
- Keep the existing teacher personal mode fully intact. All writes, deletes, imports, uploads, permission changes, autosaves, server-side mutations, and background synchronizers are disabled in observer mode. Do not expose raw secrets or bypass existing data privacy rules.
- No changes to any other account or sandbox implementation.

## Observed current architecture
`src/main.jsx`: App shell, currentUser drives navigation, global storage user setters, visibility, and native route components; split actor from subject presentation before wiring observer mode.
`src/pages/ToolPage.jsx`: loads actual GradebookStudio, LessonCheckStudio, BrianTeamPortal.
`src/pages/GradebookStudio.jsx`: direct workspace reads/writes, shared roster sync, assignment lifecycle, local selection keys. No full observer prop today.
`src/pages/HomeroomWorkspace.jsx`: direct workspace store, autosave, local cache, roster sync, native application shell. No full observer prop today.
`src/utils/supabase.js`: real auth session and egress-aware client, shared across routes. Do not replace the globally authenticated user or grant admin role.

## Implementation sequence
1. Introduce a separate observer data context and dependency-injected module repositories; all unregistered operations deny by default.
2. Expand exact owner-scoped server projections for each native module using audited field lists, assignment and visibility semantics. Reuse current explicit grant; do not expose an arbitrary table/SQL or generic impersonation endpoint.
3. Adapt native gradebook and homeroom stores with explicit observer read transport and disabled persistence, then add dashboard, TTCM, assessment, reports, resources and settings in the same manner. Audit direct fetches, RPCs, realtime, storage, linked apps and background effects per route.
4. Switch native shell navigation between actor and subject presentation, retaining the real actor for all authentication and mutation checks. Replace modal pilot only after parity tests.
5. On preview, test DEMO positive reads and ordinary personal writes, observer negative writes including direct API, unauthorized account and revoked grant, navigation, visual comparison, data parity per route and refresh/logout cleanup. No production rollout until required checks pass.

## Release blockers
Current live modal is not native parity. Existing RPC supports partial projected data only, with some record limits and fields intentionally omitted. Browser-only admin data and external applications require their own supported delegation contracts. No claim of 100% parity until the native route matrix and tests are complete.
