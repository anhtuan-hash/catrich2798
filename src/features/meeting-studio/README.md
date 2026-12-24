# Meeting Studio — development foundation (V1 alpha)

This branch adds an explicitly granted tool at `/#/tool/meeting-studio`. Administrators retain access via the existing permission guard; other users need the new `tool:meeting-studio` grant. No production migration, auth change or deployment is included.

## Implemented
- Private-to-account namespace in the browser IndexedDB (not server authorization or encrypted storage); library, edit, archive, delete, local saves and revision conflict detection.
- Import individual images, self-contained HTML, supported video/audio, and PDF resources (native PDF embedding is browser dependent). Render images in contain/cover without resizing originals.
- Ordered slide list, drag and keyboard-accessible up/down controls; text, countdown and blackout items, notes, skip and auto advance configuration.
- Sandboxed HTML with no same-origin permission, no form/popup/top-navigation permission, additional CSP restricting subresource/network requests. Self-contained inline HTML only; external links may navigate within its own sandbox. Do not use unknown or sensitive HTML; this is not a malware scanner.
- User-provided audio background with volume, loop, play/pause; preview and audience window. Audience window excludes presenter notes; on a single display controls auto-hide, notes stay private.
- Preflight checks file presence, not compatibility.
- Isolated CSS, lazy route, no new global nav; no server data changes.

## Not completed (release blockers for the full master spec)
- HTML ZIP and remote dependencies; cloud storage/RLS for meeting objects; multi-device remote; full audio mixer/fade/ducking; PDF.js page renderer and PDF splitting; rich sections and meeting archive snapshots; export/offline guarantee; macOS Safari and mobile end-to-end.
- Website embedding and internal application data integration.
- Production hardening, screenshots, complete build/lint/regression and UAT.

## Verification
- `node src/features/meeting-studio/test-core.mjs`: 8 unit assertions.
- `node --check src/features/meeting-studio/runtime.js`: syntax check.
- Browser integration attempt in the development environment was blocked: Chromium launcher existed but the binary was missing. Do not claim E2E, accessibility, screenshot review, media playback, visual fidelity or full build success until verified in an actual preview.
- Test inputs use synthetic test fixtures only; never upload real school data into a preview without explicit approval.

A future revision must use server-authorized writes and private storage before cloud sync is enabled. Do not transfer local preview data to production without explicit user action.
