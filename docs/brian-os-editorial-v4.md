# Brian OS — Editorial Glass preview

## Scope
- Retain the V3 Augustophile brand, sunset background, header, greeting, legacy interface entry, and existing modules.
- Refresh only the OS workspace with a champagne dashboard card, readable forest/teal surfaces, restrained borders, clearer focus treatment, responsive cards, widgets and dock.
- Dashboard and schedule tiles now activate their existing actions across the entire tile. Calendar navigation can return directly to the current month; account dropdown supports outside-click and Escape dismissal.
- Retain the permission filter, existing route launch, timetable event, command palette, floating action bridges, local weather and Vietnam clock. No new network requests, Supabase client, data table, migration, or external asset.
- Add one exact preview host for the existing approved Supabase-admin-only predicate; arbitrary domains, unapproved accounts, other roles, and production 4K capture remain denied.

## Validation
The automated browser fixture renders the actual BrianOSSurface with synthetic local clock/weather, mock action dispatch and no production credentials or student data. Run:
```sh
node scripts/test-brian-os.mjs
npx playwright test --config=playwright.brian-os-editorial.config.js
npm test
npm run build
npm run audit:budget
```
The browser tests cover all existing workspace, navigation, and dock actions, calendar navigation, account keyboard dismissal, hidden actions, bilingual presentation, missing weather, seven viewport sizes from 320px to 4K, and reduced-motion preference. They verify horizontal overflow, visible control geometry, above-the-fold desktop dock, and target dispatch. They do not replace authenticated live integration tests or real device testing.

## Release boundary
Keep the preview on a separate branch. This refresh does not authorize production promotion or database changes. The active production branch and Koi Garden release remain untouched. Review the protected preview with an approved admin account before any production approval. Actual billed Supabase egress and authenticated end-to-end module flows must still be verified on the deployed environment; no claim of zero egress or a numeric quality score is made.
