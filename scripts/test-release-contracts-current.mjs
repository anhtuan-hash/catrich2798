// These tests execute locally with synthetic inputs or inspect source contracts.
import { spawnSync } from 'node:child_process';
const scripts = [
  'audit-inactive-modules-removed.mjs',
  'audit-no-ai.mjs',
  'test-app-wide-hardening-v11.9.0.mjs',
  'test-production-certification-v11.9.2.mjs',
  'test-public-route-restoration-v11.9.3.mjs',
  'test-release-metadata-v11.9.5.mjs',
  'test-permission-driven-access-v11.9.4.mjs',
  'test-canonical-leader-guards-v11.9.5.mjs',
  'test-brian-os.mjs',
  'test-brian-teaching-studio.mjs',
  'test-global-timetable-navigation.mjs',
  'test-pek-timetable-sync.mjs',
  'test-pek-timetable.mjs',
  'test-timetable-shared-cache.mjs',
  'test-pek-drive-cache.mjs',
  'test-pek-runtime-cache.mjs',
  'test-auth-security-hardening.mjs',
  'test-egress-runtime.mjs',
  'test-egress-guardian.mjs',
  'test-egress-cross-tab.mjs',
  'test-egress-signed-requests.mjs',
  'test-egress-resource-refresh.mjs',
  'test-work-schedule-week-bulk-delete.mjs',
  'test-homeroom-production-safety.mjs',
  'test-homeroom-catalog-projection.mjs',
  'test-homeroom-cross-device-cloud-hydration.mjs',
  'test-homeroom-student-conflict-merge.mjs',
  'test-brian-public-preview.mjs',
  'test-dashboard-news-reader-no-loading-bars.mjs',
  'e2e-contract-test-v10.99.mjs',
];
const failures = [];
for (const script of scripts) {
  console.log('\n--- ' + script);
  const result = spawnSync(process.execPath, ['scripts/' + script], { stdio: 'inherit', timeout: 120000 });
  if (result.status !== 0 || result.error) failures.push(script);
}
if (failures.length) {
  console.error('Release contract failures:', failures.join(', '));
  process.exitCode = 1;
}
console.log(`Release contracts: ${scripts.length - failures.length}/${scripts.length} passed`);
