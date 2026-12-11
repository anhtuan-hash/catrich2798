import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {driveIdsFromLinks,liveDriveAllowed,scopeFor,connectGoogle,backupRecords} from '../src/features/workspace/core.js';
globalThis.location={hostname:'augustverse-admin-sandbox.vercel.app'};
assert.equal(liveDriveAllowed(),false);
assert.match(scopeFor('test'),/preview/);
await assert.rejects(connectGoogle('test.apps.googleusercontent.com'),/Production/);
assert.deepEqual(driveIdsFromLinks('https://drive.google.com/file/d/abcdefghijk/view https://docs.google.com/document/d/abcdefghijk/edit\nhttps://drive.google.com/open?id=12345678901 https://evil.example/d/abcdefghijk'),['abcdefghijk','12345678901']);
globalThis.location={hostname:'esl-brian.vercel.app'};
assert.equal(liveDriveAllowed(),true);
assert.notEqual(scopeFor('a'),scopeFor('b'));
const calls=[];
globalThis.fetch=async(url,opts)=>{calls.push({url,opts});return new Response(JSON.stringify({files:[{id:'existing',name:'test'}]}),{status:200,headers:{'Content-Type':'application/json'}});};
const result=await backupRecords({token:'test-token',expires:Date.now()+10000},scopeFor('a'),[{id:'note1',kind:'note',body:'example'}]);
assert.equal(result.unchanged,true);
assert.equal(calls.length,1);
assert.match(calls[0].url,/^https:\/\/www.googleapis.com\/drive\/v3\//);
assert.match(calls[0].url,/spaces=appDataFolder/);
assert.equal(calls[0].opts.headers.Authorization,'Bearer test-token');
const core=readFileSync('src/features/workspace/core.js','utf8');
const ui=readFileSync('src/features/workspace/WorkspaceStudio.jsx','utf8');
assert.doesNotMatch(core+ui,/from ['"]@supabase|supabase\.from\(|supabase\.storage|supabase\.channel/);
assert.match(core,/appDataFolder/);
assert.match(ui,/withWorkspaceLock\(scope,'sync'/);
console.log('Workspace core tests passed: isolation, link parsing, snapshot deduplication and no Supabase dependencies.');

const {unionDuration,evidenceRows,csvEvidence,searchRecords}=await import('../src/features/workspace/insights.js');
const events=[{kind:'event',action:'active.sample',createdAt:'2026-12-10T08:00:15Z',durationMs:15000,documentId:'d'},{kind:'event',action:'active.sample',createdAt:'2026-12-10T08:00:20Z',durationMs:15000,documentId:'d'}];
assert.equal(unionDuration(events),20000);
assert.equal(searchRecords([{kind:'note',title:'Nghiên cứu tiếng Anh'}],'nghien cuu').length,1);
const ev=evidenceRows([...events,{kind:'document',id:'d',name:'=danger',projectId:'p',driveFileId:'abcdefghijk'},{kind:'project',id:'p',title:'Research'}],{projectId:'p'});
assert.equal(ev.length,2);
assert.match(csvEvidence(ev),/"'=danger"/);
assert.match(csvEvidence(ev),/https:\/\/drive.google.com\/open\?id=abcdefghijk/);
console.log('Workspace insights tests passed: overlapping intervals, accent-insensitive search, project evidence and CSV formula protection.');

const {parseCsv}=await import('../src/features/workspace/documentPreview.js');
assert.deepEqual(parseCsv('a,b\r\n"c,d","e""f"\r\n'),[['a','b'],['c,d','e"f']]);
assert.deepEqual(parseCsv('"line1\nline2",x'),[['line1\nline2','x']]);
assert.equal(parseCsv('1\n2\n3',2).length,2);
console.log('Workspace CSV preview tests passed.');

const {planSnapshotMerge,backupPayload}=await import('../src/features/workspace/snapshotMerge.js');
const local=[{id:'a',kind:'note',body:'local'},{id:'d',kind:'document',name:'local',driveFileId:'abcdefghijk'},{id:'tombstone:b',kind:'tombstone',targetId:'b'}];
const remote=[{id:'a',kind:'note',body:'remote'},{id:'d',kind:'document',name:'remote',driveFileId:'abcdefghijk'},{id:'b',kind:'note',body:'deleted'},{id:'c',kind:'note',body:'new'}];
const plan=planSnapshotMerge(local,remote);assert.deepEqual(plan.inserts.map(r=>r.id),['c']);assert.equal(plan.conflicts.length,2);assert.equal(plan.conflicts[0].canReplace,true);assert.equal(plan.conflicts[1].canReplace,false);assert.deepEqual(plan.skipped,['b']);assert.equal(backupPayload([{id:'a',kind:'note',body:'x'},{id:'backup-checkpoint',kind:'settings',digest:'different'}]),backupPayload([{body:'x',kind:'note',id:'a'}]));console.log('Workspace snapshot comparison and stable backup payload tests passed.');

const {dailyActivity,localDay,projectRelations,parseTags}=await import('../src/features/workspace/insights.js');
assert.equal(localDay('2026-12-09T17:00:00Z'),'2026-12-10');
assert.equal(dailyActivity([{action:'active.sample',createdAt:'2026-12-09T17:00:05Z',durationMs:15000}],2,Date.parse('2026-12-10T08:00:00Z'))[0].ms,10000);
assert.equal(dailyActivity([{action:'active.sample',createdAt:'2026-12-09T17:00:05Z',durationMs:15000}],2,Date.parse('2026-12-10T08:00:00Z'))[1].ms,5000);
assert.deepEqual(parseTags('a,b,a, tiếng Anh'),['a','b','tiếng Anh']);
assert.equal(projectRelations([{id:'1',kind:'document',projectId:'p'},{id:'2',kind:'note',projectId:'q'}],'p').documents.length,1);
console.log('Workspace activity, tags and relationship tests passed.');

const {evidenceHtml,reorderTabs,splitRatio}=await import('../src/features/workspace/workbenchTools.js');
assert.deepEqual(reorderTabs(['a','b','c'],'a','c'),['b','c','a']);assert.deepEqual(reorderTabs(['a','b'],'a','missing'),['a','b']);assert.equal(splitRatio(90),75);assert.equal(splitRatio(5),25);
const html=evidenceHtml([{event:'document.open',timestamp:'2026-12-10T08:00:00Z',document:'<script>alert(1)</script>',documentId:'d',project:'P',driveLink:'javascript:alert(1)'}]);assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(!html.includes('href="javascript:'));assert.ok(html.includes('Content-Security-Policy'));
console.log('Workspace printable evidence and workbench layout tests passed.');

const {sourceFor}=await import('../src/features/workspace/exportBridge.js');
assert.equal(sourceFor('tool','gradebook-studio'),'gradebook');assert.equal(sourceFor('homeroom'),'homeroom');assert.equal(sourceFor('tool','unrelated'),'');
const protectedRows=[{id:'student-file',kind:'document',name:'private',localOnly:true},{id:'copy',kind:'document',versionOf:'student-file',driveFileId:'test'},{id:'e',kind:'event',documentId:'student-file',title:'private'},{id:'annotation',kind:'annotation',documentId:'copy',body:'private'},{id:'snapshot',kind:'snapshot',tabs:['student-file']},{id:'public-note',kind:'note',title:'ordinary'}];
const payload=JSON.parse(backupPayload(protectedRows));assert.deepEqual(payload.records.map(r=>r.id),['public-note']);
console.log('Workspace export source and local-only backup isolation tests passed.');

assert.deepEqual(JSON.parse(backupPayload([{id:'tombstone:removed',kind:'tombstone',targetId:'removed',localOnly:true},{id:'old-event',kind:'event',documentId:'removed',title:'private'}])).records,[]);

const {officeKind,officePartNames,officeCopyName}=await import('../src/features/workspace/officeCopy.js');
assert.equal(officeKind('Document.DOCX'),'docx');assert.equal(officeKind('macro.docm'),'');assert.equal(officeCopyName('test.xlsx'),'test - edited copy.xlsx');
assert.deepEqual(officePartNames('pptx',['ppt/slides/slide10.xml','ppt/slides/slide2.xml','ppt/notesSlides/notesSlide1.xml']),['ppt/slides/slide2.xml','ppt/slides/slide10.xml']);assert.deepEqual(officePartNames('docx',['word/document.xml','word/header1.xml']),['word/document.xml']);
console.log('Workspace Office copy scope checks passed.');

const {normalizeSearch,contentMatches,resumeSuggestions}=await import('../src/features/workspace/contentIndex.js');
assert.equal(normalizeSearch('Đề kiểm tra'),'de kiem tra');
const searchFixture=[{kind:'document',id:'d',name:'Test'},{kind:'content-index',id:'index:d',documentId:'d',text:'Đề kiểm tra Tiếng Anh',indexedAt:'2026-12-10',localOnly:true},{kind:'content-index',id:'index:missing',documentId:'missing',text:'Đề kiểm tra',localOnly:true}];
assert.equal(contentMatches(searchFixture,'de kiem tra').length,1);assert.equal(contentMatches(searchFixture,'unrelated').length,0);
assert.deepEqual(JSON.parse(backupPayload(searchFixture)).records,[]);
const rec=resumeSuggestions([...searchFixture,{kind:'draft',documentId:'d'},{kind:'task',id:'t',due:'2026-12-10',completed:false}],Date.parse('2026-12-10T08:00:00Z'));assert.equal(rec.drafts.length,1);assert.equal(rec.overdue.length,1);
console.log('Workspace local search and work suggestions tests passed.');

const {uploadDocument}=await import('../src/features/workspace/core.js');
const sampleBlob=new Blob(['workspace file'],{type:'text/plain'});
const contentHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await sampleBlob.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');
let requests=[];
globalThis.fetch=async(url,opts)=>{requests.push({url,method:opts.method||'GET'});return new Response(JSON.stringify({files:[{id:'wrong',sha256Checksum:'bad'},{id:'correct',sha256Checksum:contentHash}]}),{status:200,headers:{'Content-Type':'application/json'}});};
const file=await uploadDocument({token:'test-token',expires:Date.now()+10000},{id:'doc-1',name:'sample.txt',blob:sampleBlob},'folder-1');
assert.equal(file.id,'correct');assert.equal(requests.length,1);assert.match(decodeURIComponent(requests[0].url),/'folder-1' in parents/);
await assert.rejects(uploadDocument({token:'test-token',expires:Date.now()+10000},{id:'doc-2',name:'private.txt',blob:sampleBlob,localOnly:true},'folder-1'),/Local-only/);
assert.equal(requests.length,1);
assert.match(readFileSync('src/features/workspace/WorkspaceStudio.jsx','utf8'),/commitRecords\(scope,\[edited\],\['index:'/);
console.log('Workspace checksum reuse, local-only upload protection and atomic save wiring checks passed.');

const isolationRows=[{id:'private',kind:'document',localOnly:true},{id:'view',kind:'state',active:'private'},{id:'tracking',kind:'settings',enabled:false},{id:'drive-binding',kind:'binding',account:'private-account'},{id:'snapshot-secondary',kind:'snapshot',tabs:[],secondary:'private'},{id:'position:private',kind:'position',documentId:'private'},{id:'ordinary',kind:'note',body:'safe'}];
assert.deepEqual(JSON.parse(backupPayload(isolationRows)).records.map(x=>x.id),['ordinary']);
assert.equal(planSnapshotMerge(isolationRows,[{id:'remote-snapshot',kind:'snapshot',secondary:'private'}]).inserts.length,0);
assert.equal(planSnapshotMerge(isolationRows,[{id:'tracking',kind:'settings',enabled:true}]).inserts.length,0);
console.log('Workspace device preference and protected reference isolation passed.');

const {planLocalRecovery,readRecoveryZip}=await import('../src/features/workspace/localRecovery.js');
const recoveryFixture={schemaVersion:1,records:[{id:'p',kind:'project',title:'Project'},{id:'d',kind:'document',name:'sample.txt',driveFileId:'private-drive-id',projectId:'p',scope:'old'},{id:'draft:d',kind:'draft',documentId:'d',value:'unsaved'},{id:'event',kind:'event',title:'historical log'},{id:'binding',kind:'binding',account:'old'},{id:'missing',kind:'document',name:'no-cache.pdf'}]};
let recoverySeq=0;
const recoverPlan=planLocalRecovery(recoveryFixture,new Map([['d',new Blob(['sample'],{type:'text/plain'})]]),()=>String(++recoverySeq));
assert.equal(recoverPlan.records.length,3);assert.equal(recoverPlan.skipped,3);
const recoveredDoc=recoverPlan.records.find(r=>r.kind==='document');assert.equal(recoveredDoc.projectId,recoverPlan.records.find(r=>r.kind==='project').id);assert.equal(recoveredDoc.driveFileId,undefined);assert.equal(recoveredDoc.scope,undefined);assert.ok(recoverPlan.records.every(r=>r.localOnly));assert.equal(recoverPlan.records.find(r=>r.kind==='draft').documentId,recoveredDoc.id);assert.deepEqual(JSON.parse(backupPayload(recoverPlan.records)).records,[]);
const {default:RecoveryZip}=await import('jszip');const testZip=new RecoveryZip();testZip.file('metadata.json',JSON.stringify(recoveryFixture));testZip.file('documents/d/sample.txt','sample');
const recoveryRead=await readRecoveryZip(await testZip.generateAsync({type:'blob'}),()=>String(++recoverySeq));assert.equal(recoveryRead.records.length,3);assert.equal(await recoveryRead.records.find(r=>r.kind==='document').blob.text(),'sample');
console.log('Workspace offline ZIP recovery, account isolation, draft remapping and no automatic Drive upload passed.');

const {taskState,taskPriority,orderTasks}=await import('../src/features/workspace/taskBoardModel.js');
const taskFixture=[{id:'a',title:'Write',priority:'low',due:'2026-12-10'},{id:'b',title:'Review',status:'doing',priority:'high',due:'2026-12-09'},{id:'c',title:'Done',completed:true,priority:'high',due:'2026-12-09'}];
assert.equal(taskState(taskFixture[0]),'todo');assert.equal(taskState(taskFixture[1]),'doing');assert.equal(taskState(taskFixture[2]),'done');assert.equal(taskPriority({}),'normal');assert.deepEqual(orderTasks(taskFixture,{todayOnly:true,now:Date.parse('2026-12-10T08:00:00Z')}).map(t=>t.id),['b','a']);
console.log('Workspace Kanban status, priorities and task filters passed.');

const deepPrivacy=[{id:'p-private',kind:'project',localOnly:true,title:'Private project'},{id:'d-private',kind:'document',projectId:'p-private',driveFileId:'drive-private',name:'Private doc'},{id:'e-private',kind:'event',documentId:'d-private',title:'Private event'},{id:'note-private',kind:'note',projectId:'p-private',body:'Private note'},{id:'safe',kind:'note',title:'Safe',scope:'bad',account:'bad',token:'secret',body:'body'}];
assert.deepEqual(JSON.parse(backupPayload(deepPrivacy)).records,[{body:'body',id:'safe',kind:'note',title:'Safe'}]);
assert.equal(planSnapshotMerge(deepPrivacy,[{id:'remote-private',kind:'note',projectId:'p-private',title:'Remote'}]).inserts.length,0);
assert.match(readFileSync('src/main.jsx','utf8'),/WorkspaceStudio key=\{currentUser.id\|\|currentUser.email\}/);
console.log('Workspace transitive privacy, portable field allowlist and account remount passed.');

const {listBackups,fetchDocument}=await import('../src/features/workspace/core.js');
const mockScope=scopeFor('mock-drive-account');
const scopeDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(mockScope)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const mockedSession={token:'synthetic-only',expires:Date.now()+60000,account:'mock-account'};
let mockedRequests=[];
globalThis.fetch=async(url,opts)=>{mockedRequests.push({url,method:opts.method||'GET'});if(url.includes('spaces=appDataFolder'))return Response.json({files:[{id:'own',name:'workspace.'+scopeDigest+'.backup.json',createdTime:'2026-12-10T10:00:00Z',appProperties:{workspaceScope:scopeDigest}},{id:'other',name:'workspace.other.backup.json'}]});if(url.includes('alt=media'))return new Response('sample',{headers:{'Content-Type':'text/plain'}});return Response.json({id:'abcdefghijk',mimeType:'text/plain',size:'6',trashed:false});};
assert.deepEqual((await listBackups(mockedSession,mockScope)).map(r=>r.id),['own']);
const mockDoc=await fetchDocument(mockedSession,{id:'d',driveFileId:'abcdefghijk',name:'sample.txt'});assert.equal(await mockDoc.blob.text(),'sample');
assert.ok(mockedRequests.every(r=>r.method==='GET'&&r.url.startsWith('https://www.googleapis.com/drive/v3/')));
const countBefore=mockedRequests.length;globalThis.location={hostname:'augustverse-admin-sandbox.vercel.app'};await assert.rejects(fetchDocument(mockedSession,{driveFileId:'abcdefghijk'}),/Google Drive/);assert.equal(mockedRequests.length,countBefore);globalThis.location={hostname:'esl-brian.vercel.app'};
console.log('Workspace mocked Drive listing, scoped backup filtering, direct media download and preview network gate passed.');

const historyFixture=[{id:'d-history',kind:'document',name:'Document',projectId:'later-project'},{id:'later-project',kind:'project',title:'Later project'},{id:'e-old',kind:'event',documentId:'d-history',projectId:'',action:'document.open',createdAt:'2026-12-10T08:00:00Z'},{id:'e-legacy',kind:'event',documentId:'d-history',action:'document.open',createdAt:'2026-12-10T08:00:01Z'}];
const historic=evidenceRows(historyFixture,{projectId:'later-project'});assert.equal(historic.length,1);assert.match(historic[0].source,/inferred/);assert.equal(evidenceRows(historyFixture)[0].project,'');
console.log('Workspace historical evidence attribution passed.');

const {validateBackupIntegrity}=await import('../src/features/workspace/core.js');
const digestFixture=JSON.parse(backupPayload([{id:'digest-note',kind:'note',body:'original'}]));
const digestText=backupPayload([{id:'digest-note',kind:'note',body:'original'}]);
const expectedDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(digestText)))).map(x=>x.toString(16).padStart(2,'0')).join('');
assert.equal(await validateBackupIntegrity(digestFixture,expectedDigest),true);
await assert.rejects(validateBackupIntegrity({...digestFixture,records:[{id:'digest-note',kind:'note',body:'tampered'}]},expectedDigest),/integrity/);
await assert.rejects(validateBackupIntegrity(digestFixture,''),/integrity/);
const oauthScopes='https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata';
let oauthScope=oauthScopes.split(' ')[0],oauthCalls=0;
globalThis.window={google:{accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:'fake-token',scope:oauthScope,expires_in:3600})})}}}};
globalThis.fetch=async()=>{oauthCalls++;return Response.json({user:{permissionId:'synthetic-account',displayName:'Synthetic'}});};
await assert.rejects(connectGoogle('test.apps.googleusercontent.com'),/permissions are incomplete/);assert.equal(oauthCalls,0);
oauthScope=oauthScopes;const fakeSession=await connectGoogle('test.apps.googleusercontent.com');assert.equal(fakeSession.account,'synthetic-account');assert.equal(oauthCalls,1);
delete globalThis.window;
console.log('Workspace snapshot integrity and OAuth scope grant regression passed (mock responses only).');

const {workspacePilotAccess}=await import('../src/features/workspace/pilotPolicy.js');
assert.equal(workspacePilotAccess({id:'a',role:'admin',approved:true}),true);assert.equal(workspacePilotAccess({id:'a',role:'administrator',approved:true}),true);for(const role of ['teacher','department_head','editor','ttcm'])assert.equal(workspacePilotAccess({id:'a',role,approved:true}),true);for(const role of ['student','guest','unknown'])assert.equal(workspacePilotAccess({id:'a',role,approved:true}),false);assert.equal(workspacePilotAccess({id:'a',role:'admin',approved:false}),false);assert.equal(workspacePilotAccess(null),false);
assert.match(readFileSync('src/utils/permissions.js','utf8'),/route === 'workspace'\) return workspacePilotAccess\(user\)/);assert.match(readFileSync('src/main.jsx','utf8'),/VITE_WORKSPACE_EXPORT_BRIDGE_ENABLED === 'true'/);
console.log('Workspace staff access and disabled-by-default cross-app export entry passed.');

const {separateDriveScope}=await import('../src/features/workspace/core.js');
assert.equal(separateDriveScope('staff-a','google-a','google-a'),scopeFor('staff-a'));
assert.notEqual(separateDriveScope('staff-a','google-b','google-a'),scopeFor('staff-a'));
assert.notEqual(scopeFor('staff-a','google-b'),scopeFor('staff-b','google-b'));
assert.notEqual(scopeFor('staff-a','google-a'),scopeFor('staff-a','google-b'));
console.log('Workspace Google account scope separation and legacy preservation passed.');

let pageRequests=0;
globalThis.fetch=async(url)=>{pageRequests++;const query=new URL(url).searchParams;assert.match(query.get('q'),/workspaceScope/);const second=query.get('pageToken')==='next';return Response.json({files:[{id:second?'second':'first',name:'workspace.'+scopeDigest+'.json',appProperties:{workspaceScope:scopeDigest}},{id:'wrong',name:'workspace.'+scopeDigest+'.wrong.json',appProperties:{workspaceScope:'other'}}],nextPageToken:second?undefined:'next'});};
assert.deepEqual((await listBackups(mockedSession,mockScope,{limit:1000})).map(r=>r.id),['first','second']);assert.equal(pageRequests,2);
pageRequests=0;assert.deepEqual((await listBackups(mockedSession,mockScope,{limit:1})).map(r=>r.id),['first']);assert.equal(pageRequests,1);
console.log('Workspace scoped paginated backup listing and bounded latest lookup passed.');

const metadataLocal={id:'same-doc',kind:'document',name:'Local title',driveFileId:'abcdefghijk',mime:'text/plain',size:4,contentRevision:'r1',tags:['old']};
const metadataRemote={...metadataLocal,name:'Drive title',pinned:true};delete metadataRemote.tags;
const metaPlan=planSnapshotMerge([metadataLocal],[metadataRemote]);
assert.equal(metaPlan.conflicts[0].metadataOnly,true);assert.equal(metaPlan.conflicts[0].canReplace,true);
const {applyRemoteDocumentMetadata}=await import('../src/features/workspace/snapshotMerge.js');
const blob=new Blob(['keep']);const adopted=applyRemoteDocumentMetadata({...metadataLocal,blob},metadataRemote);
assert.equal(adopted.blob,blob);assert.equal(adopted.name,'Drive title');assert.equal(adopted.tags,undefined);assert.equal(adopted.pinned,true);
assert.equal(planSnapshotMerge([metadataLocal],[{...metadataRemote,contentRevision:'r2'}]).conflicts[0].canReplace,false);
assert.throws(()=>applyRemoteDocumentMetadata(metadataLocal,{...metadataRemote,driveFileId:'other-file'}),/identity/);
console.log('Workspace same-file metadata resolution preserves immutable content.');

const {closeWorkbenchTabs,workbenchDirection}=await import('../src/features/workspace/workbenchTools.js');
assert.deepEqual(closeWorkbenchTabs(['a','b','c'],'b',['b']),{tabs:['a','c'],active:'c'});
assert.deepEqual(closeWorkbenchTabs(['a','b','c'],'c',['b','c']),{tabs:['a'],active:'a'});
assert.deepEqual(closeWorkbenchTabs(['a','b'],'a',['a','b']),{tabs:[],active:null});
assert.equal(workbenchDirection('vertical'),'vertical');assert.equal(workbenchDirection('bad'),'horizontal');
console.log('Workspace tab navigation and split orientation passed.');

const {dashboardSummary}=await import('../src/features/workspace/insights.js');
const dashboardNow=Date.parse('2026-12-11T05:00:00Z');
const dash=dashboardSummary({docs:[{id:'d',blob:new Blob(['x'])},{id:'p',blob:new Blob(['x'])}],events:[{id:'e1',action:'document.open',documentId:'d',createdAt:'2026-12-11T02:00:00Z'},{id:'e2',action:'document.open',documentId:'d',createdAt:'2026-12-11T03:00:00Z'},{id:'future',action:'document.open',documentId:'p',createdAt:'2026-12-11T08:00:00Z'},{action:'active.sample',durationMs:15000,createdAt:'2026-12-11T02:00:15Z'},{action:'active.sample',durationMs:15000,createdAt:'2026-12-11T02:00:20Z'}],tasks:[{id:'t',due:'2026-12-10',projectId:'pr'},{id:'t2',completed:true,projectId:'pr'}],projects:[{id:'pr',title:'Project'}],tabs:['d','missing'],protectedIds:new Set(['p'])},7,dashboardNow);
assert.equal(dash.daily.length,7);assert.equal(dash.openedCount,1);assert.equal(dash.ms,20000);assert.equal(dash.activeDays,1);assert.equal(dash.overdue,1);assert.equal(dash.pending,1);assert.equal(dash.privateCount,1);assert.equal(dash.byProject[0].percent,50);assert.equal(dash.activeDocuments.length,1);
console.log('Workspace dashboard metrics, overlap deduplication and private pending counts passed.');

const {textMatches,replaceTextMatches,textMetrics}=await import('../src/features/workspace/textEditorTools.js');
const literal=textMatches('A.b a.b axb','a.b');assert.deepEqual(literal,[{start:0,end:3},{start:4,end:7}]);
assert.equal(replaceTextMatches('A.b a.b axb',literal,'$&'),'$& $& axb');
assert.equal(textMatches('A.b a.b','a.b',true).length,1);
assert.equal(textMatches('x [y] x','[y]').length,1);
assert.equal(textMatches('abc','').length,0);
assert.deepEqual(textMetrics('Xin chào\n🌿'),{words:3,characters:10,lines:2,bytes:14});
console.log('Workspace literal text search, replace and Unicode metrics passed.');

const {taskProgress,taskDeadline,taskReportCsv}=await import('../src/features/workspace/taskBoardModel.js');
const taskNow=Date.parse('2026-12-11T08:00:00Z');
const progressFixture=[{id:'one',title:'Soạn đề kiểm tra',body:'Tiếng Anh 12',priority:'high',due:'2026-12-10',status:'doing'},{id:'two',title:'Chấm bài',due:'2026-12-11',projectId:'p'},{id:'three',title:'=unsafe',completed:true,due:'2026-12-09'},{id:'four',title:'Lập kế hoạch'}];
assert.deepEqual(taskProgress(progressFixture,taskNow),{total:4,todo:2,doing:1,done:1,overdue:1,today:1,none:1,percent:25});
assert.equal(taskDeadline(progressFixture[2],taskNow),'done');
assert.deepEqual(orderTasks(progressFixture,{query:'soan de tieng anh',now:taskNow}).map(x=>x.id),['one']);
assert.deepEqual(orderTasks(progressFixture,{status:'doing',deadline:'overdue',now:taskNow}).map(x=>x.id),['one']);
assert.deepEqual(orderTasks(progressFixture,{project:'p',deadline:'today',now:taskNow}).map(x=>x.id),['two']);
assert.ok(taskReportCsv(progressFixture,[{id:'p',title:'English'}],false,taskNow).includes('"\'=unsafe"'));
assert.ok(taskReportCsv(progressFixture,[{id:'p',title:'English'}],false,taskNow).includes('"English"'));
console.log('Task progress, deadline and accent-insensitive filters and safe report export passed.');

const {noteKind,noteTags,noteTemplate,noteExportText}=await import('../src/features/workspace/notebookModel.js');
assert.equal(noteKind('legacy'),'general');
assert.deepEqual(noteTags(' HKI,HKI; 12, ,dự giờ'),['HKI','12','dự giờ']);
assert.ok(noteTemplate('meeting').includes('## Kết luận'));
assert.ok(noteTemplate('observation',true).includes('Observed evidence'));
assert.equal(noteTemplate('general'),'');
const notebookFixture={id:'note-a',kind:'note',title:'Meeting',noteType:'meeting',tags:['HKI'],documentId:'file-a',body:'Meeting notes'};
assert.deepEqual(JSON.parse(backupPayload([notebookFixture])).records[0],notebookFixture);
assert.deepEqual(JSON.parse(backupPayload([notebookFixture,{id:'file-a',kind:'document',localOnly:true}])).records,[]);
assert.ok(noteExportText(notebookFixture,'Biên bản họp','plan.pdf').includes('Tài liệu liên kết: plan.pdf'));
console.log('Notebook templates, tags, export metadata and linked-document privacy passed.');

const {activityEvidence,activityEvidenceSummary}=await import('../src/features/workspace/insights.js');
const activityNow=Date.parse('2026-12-11T10:00:00Z');
const activityFixture=[{id:'d-public',kind:'document',name:'Đề kiểm tra'},{id:'d-private',kind:'document',name:'Private',localOnly:true},{id:'a1',kind:'event',action:'document.create',documentId:'d-public',createdAt:'2026-12-11T08:00:00Z'},{id:'a2',kind:'event',action:'document.open',documentId:'d-private',createdAt:'2026-12-11T08:00:01Z'},{id:'a3',kind:'event',action:'active.sample',documentId:'d-public',durationMs:15000,createdAt:'2026-12-11T08:00:15Z'},{id:'a4',kind:'event',action:'active.sample',documentId:'d-public',durationMs:15000,createdAt:'2026-12-11T08:00:20Z'},{id:'future-event',kind:'event',action:'note.create',createdAt:'2026-12-12T08:00:00Z'}];
const publicActivity=activityEvidence(activityFixture,{includePrivate:false,privateIds:new Set(['d-private']),now:activityNow});
assert.deepEqual(publicActivity.map(e=>e.id),['a1','a3','a4']);
assert.deepEqual(activityEvidenceSummary(publicActivity),{events:1,documents:1,days:1,ms:20000});
assert.equal(activityEvidence(activityFixture,{query:'de kiem tra',category:'document',now:activityNow}).length,1);
assert.deepEqual(activityEvidence(activityFixture,{from:'2026-12-12',to:'2026-12-10'}),[]);
console.log('Activity evidence date, category, search, privacy and deduplicated interaction checks passed.');

const metadataRecovery={schemaVersion:1,records:[{id:'doc1',kind:'document',name:'meeting.txt'},{id:'note1',kind:'note',title:'Meeting',noteType:'meeting',tags:['HKI','HKI'],documentId:'doc1',pinned:true},{id:'task1',kind:'task',title:'Review',status:'doing',priority:'high'}]};
let metadataSequence=0;const metadataPlan=planLocalRecovery(metadataRecovery,new Map([['doc1',new Blob(['meeting'],{type:'text/plain'})]]),()=>String(++metadataSequence));
const restoredNote=metadataPlan.records.find(r=>r.kind==='note');
assert.equal(restoredNote.noteType,'meeting');assert.deepEqual(restoredNote.tags,['HKI']);assert.equal(restoredNote.documentId,metadataPlan.records.find(r=>r.kind==='document').id);assert.equal(restoredNote.pinned,true);
assert.equal(metadataPlan.records.find(r=>r.kind==='task').priority,'high');assert.equal(metadataPlan.records.find(r=>r.kind==='task').status,'doing');assert.ok(metadataPlan.records.every(r=>r.localOnly));
assert.deepEqual(JSON.parse(backupPayload(metadataPlan.records)).records,[]);
console.log('Recovery preserves note metadata, remaps linked files, keeps task state and isolates private copies.');
