import assert from 'node:assert/strict';
import {professionalActions,professionalScope,assignmentPayloads,professionalProgressRows,professionalCsv,submissionAllowed,professionalManagedReport,professionalOverdue,professionalReportText} from '../src/features/workspace/professionalWorkflow.js';
const item={owner_id:'head',assignee_ids:['teacher'],status:'assigned'};
assert.deepEqual(professionalActions(item,'teacher'),['accepted','in_progress','submitted']);
assert.deepEqual(professionalActions(item,'other',true),[]);
assert.equal(professionalScope(item,'other',true),false);
assert.equal(professionalScope(item,'head',false),false);
assert.equal(professionalScope(item,'head',true),true);
assert.deepEqual(professionalActions({...item,status:'submitted'},'head',true),['changes_requested','approved']);
assert.deepEqual(professionalActions({...item,status:'submitted'},'teacher'),[]);
assert.deepEqual(professionalActions({...item,status:'approved'},'head',true),[]);
assert.deepEqual(professionalActions({...item,status:'changes_requested'},'teacher'),['in_progress','submitted']);
console.log('Professional workflow role and status guards passed');

const owner='00000000-0000-4000-8000-000000000001',teacher='00000000-0000-4000-8000-000000000002',group={id:'00000000-0000-4000-8000-000000000003',member_ids:[teacher,teacher]};
const inputs={owner,group,title:'  Lesson plan  ',due:'2026-12-15',makeId:()=> '00000000-0000-4000-8000-000000000004'};
const rows=assignmentPayloads(inputs);
assert.equal(rows.length,1);assert.equal(rows[0].owner_id,owner);assert.equal(rows[0].visibility,'restricted');assert.deepEqual(rows[0].assignee_ids,[teacher]);assert.equal(rows[0].title,'Lesson plan');assert.equal(rows[0].due_at,'2026-12-15T23:59:59+07:00');
assert.throws(()=>assignmentPayloads({...inputs,group:{...group,member_ids:['unknown']}}));
assert.throws(()=>assignmentPayloads({...inputs,title:' '}));
console.log('Group assignment payload guards passed');

const work=[{...rows[0],id:'a',status:'completed'},{...rows[0],id:'b',status:'assigned',due_at:'2026-12-01'},{...rows[0],id:'c',status:'submitted'},{...rows[0],id:'d',status:'cancelled'},{...rows[0],id:'e',owner_id:'other'},{...rows[0],id:'b',status:'assigned'}];
const progress=professionalProgressRows(work,owner,'2026-12-11',v=>v.slice(0,10));
assert.deepEqual(progress,[{id:teacher,total:3,done:1,review:1,overdue:1,open:1,percent:33}]);
assert.ok(professionalCsv([{...progress[0],name:'=unsafe'}]).includes('"\'=unsafe"'));
console.log('Teacher progress scope, deduplication and CSV guards passed');

assert.equal(submissionAllowed(item,'teacher'),true);
assert.equal(submissionAllowed(item,'head'),false);
assert.equal(submissionAllowed({...item,status:'submitted'},'teacher'),false);
assert.equal(submissionAllowed({...item,status:'changes_requested'},'teacher'),true);
console.log('Submission eligibility passed');

const report=professionalManagedReport(work,owner,'2026-12-11',v=>v.slice(0,10),true);
assert.deepEqual(report,{total:3,done:1,review:1,open:1,overdue:1,percent:33,teachers:1,limited:true});
assert.equal(professionalOverdue({...item,status:'submitted',due_at:'2026-12-01'},'2026-12-11',v=>v.slice(0,10)),false);
assert.ok(professionalReportText(report,'2026-12-11').includes('Chưa đầy đủ'));
console.log('Managed report and overdue consistency passed');

import {driveArchiveFileId,assertDriveArchiveSource} from '../server/api/_workHubArchivePolicy.js';
const attachment={provider:'google-drive',path:'exampleDriveFile123'};
const archiveItem={id:'item1',owner_id:owner,assignee_ids:[teacher],status:'approved'};
const comment={item_id:'item1',author_id:teacher,comment_type:'submission'};
const file={id:attachment.path,size:'1024',appProperties:{category:'work-hub-submission',workHubItemId:'item1',uploaderId:teacher}};
const archive={file,item:archiveItem,comment,attachment,userId:owner,role:'department_head',maxBytes:2048};
assert.equal(driveArchiveFileId(attachment),attachment.path);assert.equal(assertDriveArchiveSource(archive),1024);
assert.throws(()=>assertDriveArchiveSource({...archive,userId:'other'}));assert.throws(()=>assertDriveArchiveSource({...archive,item:{...archiveItem,status:'submitted'}}));assert.throws(()=>assertDriveArchiveSource({...archive,file:{...file,appProperties:{...file.appProperties,workHubItemId:'other'}}}));assert.throws(()=>assertDriveArchiveSource({...archive,file:{...file,size:4096}}));
console.log('Drive archive authorization guards passed');

import {isWorkHubDriveFile,canArchiveWorkHubDriveFile,containsWorkHubDriveFile} from '../server/api/_workHubFilePolicy.js';
assert.equal(isWorkHubDriveFile(file,'item1',file.id),true);
assert.equal(isWorkHubDriveFile(file,'different',file.id),false);
assert.equal(isWorkHubDriveFile({...file,trashed:true},'item1',file.id),false);
assert.equal(containsWorkHubDriveFile([attachment],file.id),true);
assert.equal(containsWorkHubDriveFile([attachment],'otherFile'),false);
assert.equal(canArchiveWorkHubDriveFile(file,'item1',file.id,teacher,'teacher',archiveItem),true);
assert.equal(canArchiveWorkHubDriveFile(file,'item1',file.id,'other','teacher',archiveItem),false);
assert.equal(canArchiveWorkHubDriveFile(file,'item1',file.id,'other','department_head',archiveItem),false);
assert.equal(canArchiveWorkHubDriveFile(file,'item1',file.id,owner,'department_head',archiveItem),true);
console.log('Work Hub signed file and archive scope guards passed');
