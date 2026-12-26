import assert from 'node:assert/strict';
import {SCHEMA,SOURCE} from '../src/features/timetable/model.mjs';
import {packSnapshot,unpackSnapshot,createTimetableDriveCache} from '../server/api/_pekDriveCache.mjs';
import {sharedRead,publishShared} from '../server/api/_pekShared.mjs';
const id='12345678-1234-1234-1234-123456789abc',other='12345678-1234-1234-1234-123456789abd',secret='test-only-secret';
const week={id:'18',name:'Test week'},entities=[{kind:'teacher',id:'1',name:'Fake teacher'},{kind:'class',id:'2',name:'Fake class'}];
const records=entities.flatMap(e=>[2,3,4,5,6,7].flatMap(day=>['S','C'].flatMap(session=>[1,2,3,4,5].map(period=>({kind:e.kind,entityId:e.id,entityName:e.name,weekId:week.id,weekLabel:week.name,day,session,period,raw:'',empty:true})))));
const payload={schema:SCHEMA,source:SOURCE,complete:true,errors:[],week,exportedAt:'2026-12-20T00:00:00Z',scope:['teacher','class'],entities,expected:entities,records};
const bytes=packSnapshot(id,payload,secret);
assert.deepEqual(unpackSnapshot(id,bytes,secret),payload);
assert.ok(bytes.length<Buffer.byteLength(JSON.stringify(payload)));
assert.equal(bytes.includes(Buffer.from('Fake teacher')),false);
assert.throws(()=>unpackSnapshot(other,bytes,secret));
assert.throws(()=>unpackSnapshot(id,bytes,'wrong-secret'));
const tampered=Buffer.from(bytes);tampered[tampered.length-1]^=1;
assert.throws(()=>unpackSnapshot(id,tampered,secret));

const owner={ownedByMe:true,trashed:false,permissions:[{type:'user',role:'owner'}]};
let stored=null,uploads=0,folderPrivate=true,filePrivate=true;
const drive=createTimetableDriveCache({
 secret,getConnection:async()=>({connection:{id:'connection'},accessToken:'test-token'}),
 ensureFolder:async(_token,name,parent)=>{assert.equal(name,'BRIAN_PEK_TKB_PRIVATE_V1');assert.equal(parent,'root');return 'folder';},
 driveFetch:async url=>{
   if(url.includes('/files/folder?'))return {...owner,mimeType:'application/vnd.google-apps.folder',...(folderPrivate?{}:{permissions:[...owner.permissions,{type:'anyone',role:'reader'}]})};
   const file={id:'file',...owner,size:stored?.length,...(filePrivate?{}:{permissions:[...owner.permissions,{type:'anyone',role:'reader'}]})};
   if(url.includes('/files/file?'))return file;
   return {files:stored?[file]:[]};
 },
 uploadFile:async(_token,buffer,meta,mime)=>{assert.equal(meta.appProperties.pekSnapshotId,id);assert.deepEqual(meta.parents,['folder']);assert.equal(mime,'application/octet-stream');uploads++;stored=buffer;return {id:'file'};},
 fetchImpl:async()=>new Response(stored)
});
assert.equal(await drive.get(id),null);
await Promise.all([drive.put(id,payload),drive.put(id,payload)]);
assert.equal(uploads,1);assert.deepEqual(await drive.get(id),payload);
filePrivate=false;assert.equal(await drive.get(id),null);filePrivate=true;
const deniedDrive=createTimetableDriveCache({secret,getConnection:async()=>({connection:{id:'other'},accessToken:'test'}),ensureFolder:async()=>'folder',driveFetch:async()=>({...owner,mimeType:'application/vnd.google-apps.folder',permissions:[...owner.permissions,{type:'anyone',role:'reader'}]}),uploadFile:async()=>assert.fail('must not upload')});
await assert.rejects(deniedDrive.put(id,payload),/not private/);

let reads=0,meta=0,writes=0,denied=false,gets=0;
const client={from(){let full=false;return {select(cols){full=cols==='id,payload';return this;},eq(){return this;},in(){return this;},contains(){return this;},insert(){return this;},single:async()=>({data:{id}}),maybeSingle:async()=>{if(full)reads++;else meta++;return {data:denied?null:full?{id,payload}:{id,week_id:week.id,week_label:week.name,exported_at:payload.exportedAt}};}}}};
const cache={get:async()=>{gets++;return payload;},put:async()=>{writes++;}};
assert.deepEqual(await sharedRead(client,['publisher'],id,cache),{id,payload});assert.equal(reads,0);assert.equal(meta,1);
denied=true;await assert.rejects(sharedRead(client,['publisher'],id,cache),{status:404});assert.equal(gets,1);denied=false;
await sharedRead(client,['publisher'],id,{...cache,get:async()=>null});assert.equal(reads,1);assert.equal(writes,1);
await sharedRead(client,['publisher'],id,{...cache,get:async()=>{throw Error('Drive unavailable')}});assert.equal(reads,2);assert.equal(writes,1);
await sharedRead(client,['publisher'],id,{...cache,get:async()=>({...payload,week:{...week,id:'19'}})});assert.equal(reads,3);
await publishShared({role:'admin',client,user:{id:'publisher'}},payload,cache);assert.equal(writes,3);
await assert.rejects(publishShared({role:'teacher',client,user:{id:'teacher'}},payload,cache),{status:403});
console.log('PASS: encrypted Drive snapshot, isolation, deduplication, private permissions, authorization, metadata-only hit, fallback and publish.');
