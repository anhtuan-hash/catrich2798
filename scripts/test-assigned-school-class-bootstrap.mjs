import assert from 'node:assert/strict';
import fs from 'node:fs';

const syncSource = fs.readFileSync(new URL('../src/assignedSchoolClassBootstrap.js', import.meta.url), 'utf8');
const bootstrapSource = fs.readFileSync(new URL('../src/applicationBootstrap.jsx', import.meta.url), 'utf8');
const workspaceSource = fs.readFileSync(new URL('../src/pages/HomeroomWorkspace.jsx', import.meta.url), 'utf8');
const preferredSource = fs.readFileSync(new URL('../src/preferredHomeroomEntry.js', import.meta.url), 'utf8');
const sqlSource = fs.readFileSync(new URL('../supabase/school-class-registry.sql', import.meta.url), 'utf8');

assert.match(syncSource, /get_my_assigned_school_classes/);
assert.match(syncSource, /reconcileVerifiedHomeroomRoster/);
assert.match(syncSource, /if \(!item\.masterRosterVerified\)/);
assert.match(syncSource, /assignmentType === 'homeroom'/);
assert.match(syncSource, /HOMEROOM_CLASS_TYPE/);
assert.match(syncSource, /SUBJECT_CLASS_TYPE/);
assert.match(syncSource, /homeroomWorkspaceId/);
assert.match(syncSource, /preferHomeroom/);
assert.match(syncSource, /openDefaultHomeroom/);
assert.match(syncSource, /setCurrentHomeroomWorkspaceId\(user, selectedWorkspaceId\)/, 'Preserve selected classroom during background roster sync.');
assert.match(syncSource, /enteringHomeroomApp/);
assert.match(syncSource, /bes-school-class-assignment-synced/);
assert.match(syncSource, /preserveTab:\s*true/);
assert.match(preferredSource, /preserveTab:\s*true/);
assert.match(bootstrapSource, /preserveTab:\s*true,\s*source: 'assigned-homeroom-entry-guard'/);
assert.match(workspaceSource, /if \(event\?\.detail\?\.openDefaultHomeroom && targetWorkspaceId !== workspaceId\) \{\s*setWorkspaceId\(targetWorkspaceId\)/);
assert.match(workspaceSource, /if \(isHomeroomAssignmentCommand\(action\)\) \{[\s\S]*?return;\s*\}/);
assert.match(workspaceSource, /canPreserveCurrentTab/);
assert.doesNotMatch(
  workspaceSource,
  /setCurrentHomeroomWorkspaceId\(currentUser, targetWorkspaceId\);\s*setCommandTarget\(\{ workspaceId: targetWorkspaceId, tab: 'overview'/,
  'Repeated assignment sync must not reset an already-open Homeroom tab to Overview.',
);

const prepareIndex = bootstrapSource.indexOf('prepareAssignedSchoolClasses');
const mainIndex = bootstrapSource.indexOf("import('./main.jsx')");
assert.ok(prepareIndex > 0 && mainIndex > prepareIndex, 'Assigned class bootstrap must be registered before the React shell import declaration.');

assert.match(sqlSource, /security definer/i);
assert.match(sqlSource, /p\.approved = true/);
assert.match(sqlSource, /is_homeroom_teacher/);
assert.match(sqlSource, /is_subject_teacher/);
assert.match(sqlSource, /grant execute on function public\.get_my_assigned_school_classes\(\) to authenticated/i);

console.log('assigned-school-class-bootstrap: ok');
