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

import {mergeDeadlineRows,serviceReport,reportText} from '../src/features/workspace/educatorServiceModel.js';
const dayVN=v=>{if(!v)return '';const d=new Date(v);return Number.isFinite(d.getTime())?new Date(d.getTime()+7*3600000).toISOString().slice(0,10):'';};
const deadlines=mergeDeadlineRows([{id:'p1',title:'Personal',due:'2026-12-11'}],[{id:'a1',title:'Assigned',status:'assigned',due_at:'2026-12-10T17:00:00Z'},{id:'a1',status:'assigned',due_at:'2026-12-12'},{id:'a2',status:'submitted',due_at:'2026-12-12'},{id:'a3',status:'assigned',due_at:null}], '2026-12-11','2026-12-17',dayVN);
assert.equal(deadlines.length,2);assert.equal(deadlines.find(x=>x.id==='a1').day,'2026-12-11');
const personal=serviceReport({tasks:[{completed:true},{completed:false,due:'2026-12-01'}],events:[{action:'edit',createdAt:'2026-12-04T17:00:00Z'},{action:'active.sample',createdAt:'2026-12-11T00:00:00Z'},{action:'edit',createdAt:'2026-12-11T17:00:00Z'}],today:'2026-12-11',days:7,dayOf:dayVN});
assert.equal(personal.start,'2026-12-05');assert.equal(personal.activity,1);assert.equal(personal.overdue,1);assert.ok(reportText(personal).includes('BẢN NHÁP'));
assert.equal(isWorkHubDriveFile({id:file.id},'item1',file.id),false);
console.log('Educator service deadline, timezone, report and legacy provenance guards passed');

import {submissionDraftAllowsAction} from '../src/features/workspace/professionalWorkflow.js';
for(const action of ['comment','accepted','in_progress','approved','changes_requested']){assert.equal(submissionDraftAllowsAction(action,[{name:'draft.pdf'}]),false);assert.equal(submissionDraftAllowsAction(action,[]),true);}
assert.equal(submissionDraftAllowsAction('submitted',[{name:'draft.pdf'}]),true);
console.log('Submission draft action guard passed');

import {sharedLibraryRows,sharedLibraryOptions,sharedResourceItem} from '../src/features/workspace/educatorServiceModel.js';
const shared={id:'a',title:'Đề kiểm tra học kỳ',category:'assessment',grade:'12',school_year:'2026–2027',unit_name:'Unit 5',tags:['Global Success'],status:'approved',visibility:'department',drive_file_id:'drive1',file_name:'exam.pdf',mime_type:'application/pdf',allow_download:false,updated_at:'2026-12-11'};
const libraryRows=[shared,{...shared,id:'b',grade:'11',title:'Bài giảng',category:'presentation',allow_download:true},{...shared,id:'c',status:'pending'},{...shared,id:'d',visibility:'private'},{...shared,id:'e',deleted_at:'2026-12-10'}];
assert.deepEqual(sharedLibraryRows(libraryRows,{query:'de kiem tra unit 5',grade:'12',year:'2026–2027'}).map(r=>r.id),['a']);
assert.deepEqual(sharedLibraryRows(libraryRows,{category:'presentation'}).map(r=>r.id),['b']);
assert.deepEqual(sharedLibraryRows(libraryRows,{query:'global success',sort:'title'}).map(r=>r.id),['b','a']);
assert.deepEqual(sharedLibraryOptions(libraryRows,'grade'),['11','12']);
assert.equal(sharedResourceItem(shared).cloudId,'a');assert.equal(sharedResourceItem(shared).allowDownload,false);
for(const item of libraryRows.slice(2))assert.equal(sharedResourceItem(item),null);
console.log('Shared library scoped filters, Vietnamese search and approved resource viewer guards passed');

import {filterProfessionalProgress,professionalReviewState} from '../src/features/workspace/professionalWorkflow.js';
const secondTeacher='00000000-0000-4000-8000-000000000005';
const multi={...group,member_ids:[teacher,secondTeacher]};
assert.deepEqual(assignmentPayloads({...inputs,group:multi,recipientIds:[secondTeacher,secondTeacher]}).map(x=>x.assignee_ids),[[secondTeacher]]);
assert.throws(()=>assignmentPayloads({...inputs,group:multi,recipientIds:[owner]}));
assert.throws(()=>assignmentPayloads({...inputs,group:multi,recipientIds:[]}));
assert.throws(()=>assignmentPayloads({...inputs,due:'2026-02-30'}));
const teamProgress=[{id:teacher,total:2,done:1,review:1,open:0,overdue:0,percent:50},{id:secondTeacher,total:1,done:0,review:0,open:1,overdue:1,percent:0}];
const teacherName=id=>id===teacher?'Đào Ngọc Nhã':'Nguyễn Anh Tuấn';
assert.deepEqual(filterProfessionalProgress(teamProgress,teacherName,{query:'dao ngoc',status:'review'}).map(x=>x.id),[teacher]);
assert.deepEqual(filterProfessionalProgress(teamProgress,teacherName,{status:'overdue'}).map(x=>x.id),[secondTeacher]);
assert.deepEqual(filterProfessionalProgress(teamProgress,teacherName,{sort:'completion'}).map(x=>x.id),[teacher,secondTeacher]);
const reviewItem={assignee_ids:[teacher],attachments:[]};
const response={author_id:teacher,comment_type:'submission',attachments:[]};
assert.equal(professionalReviewState(reviewItem,[response],1).canApproveTextOnly,true);
assert.equal(professionalReviewState(reviewItem,[response],2).canApproveTextOnly,false);
assert.equal(professionalReviewState(reviewItem,[{...response,author_id:owner}],1).canApproveTextOnly,false);
assert.equal(professionalReviewState(reviewItem,[{...response,attachments:[{}]}],1).canApproveTextOnly,false);
console.log('Verified group recipient subset, teacher progress filters and review readiness guards passed.');
