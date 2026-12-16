import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';

// Vercel builds the app with a short, auditable command; the legacy full
// regression suite remains in GitHub Actions instead of blocking static bundling.
const checks=[
  ['node',['scripts/test-weekly-daily-import.mjs']],
  ['node',['scripts/test-workspace-foundation.mjs']],
  ['node',['scripts/test-restored-photo-slideshow.mjs']],
  ['node',['scripts/test-home-music.mjs']],
  ['node',['scripts/test-sandbox-music-channel.mjs']],
  ['node',['scripts/test-ttcm-standalone-app.mjs']],
  ['node',['scripts/test-hue-in-motion.mjs']],
  ['node',['scripts/test-morphing-hero.mjs']],
  ['node',['scripts/test-smart-footer.mjs']],
  ['node',['scripts/test-document-flow.mjs']],
  ['node',['scripts/test-fluid-motion.mjs']],
  ['node',['scripts/test-egress-bootstrap.mjs']],
  ['node',['scripts/test-egress-font-sources.mjs']],
  ['node',['scripts/test-egress-runtime.mjs']],
  ['node',['scripts/test-egress-guardian.mjs']],
  ['node',['scripts/test-egress-shared-font.mjs']],
  ['node',['scripts/test-egress-cross-tab.mjs']],
  ['node',['scripts/test-egress-signed-requests.mjs']],
  ['node',['scripts/test-egress-image-derivative.mjs']],
  ['node',['scripts/test-egress-font-delivery.mjs']],
  ['node',['scripts/test-egress-derivative-reuse.mjs']],
  ['node',['scripts/test-egress-resource-refresh.mjs']],
  ['node',['scripts/test-egress-missing-rpc.mjs']],
  ['node',['scripts/prepare-egress-fonts.mjs']],
  ['node',['scripts/test-egress-media-delivery.mjs']],
  ['node',['scripts/test-verified-asset-summary.mjs']],
  ['node',['scripts/test-egress-quota.mjs']],
  ['node',['scripts/prepare-egress-media.mjs']],
  ['node',['scripts/test-lesson-check-hero-compact.mjs']],
  ['node',['scripts/test-vercel-hobby-function-budget.mjs']],
  ['node',['scripts/test-client-error-telemetry.mjs']],
  ['node',['scripts/test-report-proofreading.mjs']],
  ['node',['scripts/test-assessment-vietnamese-pdf-font.mjs']],
  ['node',['scripts/test-assessment-report-feedback.mjs']],
  ['node',['scripts/test-assessment-workbook-roundtrip.mjs']],
  ['node',['scripts/test-assessment-pdf-symbols.mjs']],
  ['node',['scripts/test-editorial-app-heroes.mjs']],
  ['npm',['run','version:sync']],
  ['npm',['run','audit:inactive-modules']],
  ['npm',['run','audit:i18n']],
  ['node',['scripts/test-monthly-report-suggestions.mjs']],
  ['node',['scripts/test-gradebook-score-entry.mjs']],
  ['node',['scripts/test-immersive-gallery.mjs']],
  ['node',['scripts/test-museum-approved-layouts.mjs']],
  ['node',['scripts/test-museum-private-passcodes-v56.mjs']],
  ['node',['scripts/test-museum-lesson-paper-v57.mjs']],
  ['node',['scripts/test-museum-quick-classroom-v58.mjs']],
  ['npm',['run','test:i18n']],
  ['node',['scripts/test-learning-reports-contract.mjs']],
  ['node',['scripts/test-learning-report-instructor-scoping.mjs']],
  ['node',['scripts/test-learning-report-attendance-contract.mjs']],
  ['node',['scripts/test-learning-reports-unified-workspace.mjs']],
  ['node',['scripts/test-auth-security-hardening.mjs']],
  ['node',['scripts/test-augustophile-brand.mjs']],
  ['node',['scripts/apply-augustophile-brand.mjs']],
  ['node',['scripts/prepare-imperial-fans.mjs']],
  ['npm',['exec','--','vite','build']],
  ['node',['scripts/test-sandbox-public-news.mjs']],
  ['node',['scripts/build-synced-sandbox.mjs']],
];
for(const [command,args] of checks){
  process.stdout.write('\\n[release-build] '+command+' '+args.join(' ')+'\\n');
  const result=spawnSync(command,args,{cwd:resolve('.'),stdio:'inherit',
    env:process.env,shell:process.platform==='win32'});
  if(result.error){console.error(result.error);process.exit(1);}
  if(result.status!==0){console.error('[release-build] Failed step: '+command+' '+args.join(' '));process.exit(result.status||1);}
}
console.log('[release-build] All release gates and Vite bundling passed.');
