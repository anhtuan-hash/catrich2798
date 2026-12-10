# Workspace Studio release candidate — acceptance gate

## Scope
Local-first Workspace, no new Supabase tables, buckets or Workspace API calls. Existing site auth and global services may still use Supabase. Preview and sandbox do not connect to live Drive. No AI API or paid service added.

## Confirmed on RC3 (commit 4b77ac1)
- GitHub Actions 48550512573 succeeded: unit/regression checks; isolated Chromium with real IndexedDB, draft reload, immutable versions, DOCX/XLSX/PPTX XML samples, Kanban, account separation, concurrent binding, stale conflict rejection, local tombstones.
- Drive API tests use mocked responses, not a real Google account.
- Preview builds do not establish full-site network behavior.

## Required before general production acceptance
1. Verify the final commit's Vercel build and browser workflow both succeed.
2. Review the current main diff; preserve approved homepage, header, navigation and footer. No force push or release from stale preview.
3. Verify the public OAuth client ID is configured in production and its Google Cloud authorized JavaScript origins include https://esl-brian.vercel.app. Enable Drive API; approve only drive.file and drive.appdata. Picker optional; separately configure its public key and project number. Never expose client secret or service account keys.
4. On a designated test account, connect Drive, create a synthetic TXT file, back up, refresh and reconnect, then restore from a separate browser/device. Verify file bytes, version lineage, metadata and conflict handling. Confirm wrong-account binding is rejected.
5. Check recovery ZIP roundtrip and export, including local-only documents; verify they do not appear in Drive.
6. Test all workspace navigation and document viewers on desktop/mobile in the real authenticated site; test actual Office documents without claiming full Office fidelity.
7. Measure browser network traffic during the test. Confirm no Workspace-specific Supabase database/storage/realtime requests; report baseline site traffic separately.
8. Record evidence and release authorization. If any gate fails, leave production unchanged or roll back to the previous known-good deployment. Do not create real student data as test fixtures.

## Known limitations
20 MB binary upload limit; bounded Office text editing; no background sync after browser closes; snapshot-based, manual conflict review rather than real-time collaborative editing. Deletions are local tombstones, not propagated globally. Simultaneous uploads on separate devices may create separate snapshots or orphan files; do not silently delete Drive files. Actual Google OAuth/Drive access has not been verified. No claimed zero total site egress. Local storage is not a substitute for device-level access control.

## Admin pilot rollout
- RC5 commit 4f2484b passed Vercel and Chromium; workflow 48551706059.
- Pilot restricts Workspace route and launcher entry to authenticated existing admins; teachers, students, guests and department heads do not enter. No change to existing role assignments.
- Cross-app export strip disabled by default to preserve layout; use private import in Workspace library. No existing header or footer modifications.
- Private import is device-only; normal uploads can be backed up to the linked Google Drive. Use synthetic files for acceptance, not student records.
- The Draft PR remains unmerged until the pilot commit's checks pass and deployment is authorized. After pilot launch, use Settings > Drive connection check (read-only), then explicitly test backup/restore. Keep production rollout distinct from general availability.
