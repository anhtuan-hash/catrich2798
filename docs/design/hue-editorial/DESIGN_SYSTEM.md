# Brianverse · Huế Cultural Editorial

## Foundations

The Huế profile extends the existing semantic contract in
[`src/theme/brianDesignTokens.css`](../../../src/theme/brianDesignTokens.css).
Its palette uses paper for canvas and surfaces, ink for reading, and lacquer red
for actions and selection. Green and ochre communicate success and warnings.
Shared spacing, type scale, radii, elevation, focus and reduced-motion settings
come from the same file. Existing font preferences still resolve through
`--brian-font-ui` and the global font system.

The root profile is enabled on Brian's main site and local development. It
therefore reaches React routes, as well as controls rendered into `document.body`.
Existing independent deployments keep their host-specific policy and appearance.
Approved route-specific covers and the site's three-logo footer retain their own
artwork and layout. The TTCM Scrapbook still honors its existing toggle.

## Applying the system

- Compose workflows from existing primitives in
  [`src/components/ui`](../../../src/components/ui), including `Button`,
  `PageHeader`, `Card`, `Fields`, `Modal` and `Drawer`.
- Portalled surfaces use the same role-based tokens as routed pages. Maintain
  the existing portal host so positioning, focus, scrolling and dismissal
  continue to work. Replace hard-coded component styles when their owners can
  safely be migrated. Compatibility selectors in `surfaces.css` are scoped
  to the actual Settings and TTCM surfaces.
- Use a compact masthead and a warm neutral background for administrative
  workflows. Keep filters adjacent to their results. Keep contextual actions
  with the records they affect. Distinguish selected items with a visible
  border or accent line as well as color. Check keyboard focus and overflow
  at the table, drawer and dialog level.
- Keep the heading, labels, counts and control text as HTML. Use existing
  approved artwork at the page level where it has room, and generally use a
  restrained accent rule on dense workflow surfaces.
- Supply responsive image variants from real source sizes. Preserve image
  aspect ratios. The default Homeroom scene uses the approved Ngọ Môn artwork
  with 1152w and 2060w variants. Custom hero media continues to take priority.
  The footer retains the original school, Department of Education and
  Cambridge marks and its circular CSS frame.

## Checkpoint migration

- Settings panel framing and account layout, teacher creation and access
  settings.
- TTCM masthead, feed and reading pane, schedule controls and panels, personnel
  directory and profile drawer.
- Homeroom class hero, with the original roster actions.
- Shared workspace styles in the question bank, student support, knowledge,
  cloud operations, governance, readiness, news, trash, library and admin surfaces
  selected in `workspaces.css`.

The legacy layers within many deeper screens, portalled tools and conditional
states still require specific migration and verification. See
[PROJECT_CHECKPOINT.md](PROJECT_CHECKPOINT.md) for validation status.
