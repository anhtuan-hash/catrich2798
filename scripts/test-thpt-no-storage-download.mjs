import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/utils/thptPracticeHubDrive.js',import.meta.url),'utf8');
const section=source.slice(source.indexOf('export async function loadThptLessonHtml('),source.indexOf('export function subscribeThptLessons('));
assert.ok(section.startsWith('export async function loadThptLessonHtml('));
assert.doesNotMatch(section,/supabase\s*\.\s*storage|saveThptLesson\s*\(/);
const fn=section.replace('export async function','async function')+'\nloadThptLessonHtml';
const user={id:'fixture-user'};
const lesson={id:'fixture',filePath:'legacy/file.html'};
let driveCalls=0,localWrites=0;
const get=(cached,driveResult={ok:true,html:'<html>Drive</html>'})=>vm.runInNewContext(fn,{
  localGet:async()=>cached, enrichFromResource:x=>x, normalizeLesson:x=>x,
  isDriveFileId:x=>x==='fixture-drive-id', fetchDriveHtml:async()=>{driveCalls++;return driveResult},
  localPut:async()=>{localWrites++},
  supabase:new Proxy({}, {get(){throw Error('Supabase must not be accessed by the lesson file loader')}})
});
const cached=await get({html:'<html>Local</html>'})(user,lesson);
assert.equal(cached.source,'local');assert.equal(driveCalls,0);assert.equal(localWrites,0);
const missing=await get(null)(user,lesson);
assert.equal(missing.ok,false);assert.equal(missing.code,'THPT_LEGACY_FILE_REQUIRES_IMPORT');
assert.equal(driveCalls,0);assert.equal(localWrites,0);
const drive=await get(null)(user,{...lesson,driveFileId:'fixture-drive-id'});
assert.equal(drive.source,'google-drive');assert.equal(driveCalls,1);assert.equal(localWrites,1);
const failed=await get(null,{ok:false,message:'Drive unavailable'})(user,{...lesson,driveFileId:'fixture-drive-id'});
assert.equal(failed.ok,false);assert.equal(driveCalls,2);assert.equal(localWrites,1);
console.log('PASS: local hit, legacy refusal, Drive success and Drive failure without Supabase Storage fallback.');
