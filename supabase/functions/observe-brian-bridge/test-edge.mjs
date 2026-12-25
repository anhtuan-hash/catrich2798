import assert from 'node:assert/strict';
import fs from 'node:fs';
let handler;
const ORIGIN='https://catrich2798-git-preview-observe-studi-94f3cf-totienganhpek-1590.vercel.app',OBSERVE='https://iobggylkrwnjjziusgyn.supabase.co';
const ID='11111111-1111-4111-8111-111111111111',DEPT='22222222-2222-4222-8222-222222222222',OTHER='33333333-3333-4333-8333-333333333333';
let profile={id:ID,full_name:'QA',approved:true,role:'teacher',must_change_password:false},assigned=null,dept=[{department_id:DEPT,role:'teacher'}],member=null,authUser=null,recipient=null,forwarded=[],creates=0,valid=true;
const ok=data=>({data,error:null});
function query(table,source){
 let filters={},patch,operation='select';
 const b={select(){return b},eq(k,v){filters[k]=v;return b},order(){return b},limit(){return b},maybeSingle(){return b},update(v){patch=v;operation='update';return b},upsert(v){patch=v;operation='upsert';return b},then(resolve){let data;
 if(source==='brian'){data=table==='profiles'?profile:table==='system_roles'?assigned:dept;}
 else if(operation==='upsert'||operation==='update'){member={...member,...patch};data=null;}
 else data=filters.user_id===OTHER?recipient:member;
 resolve(ok(data));}};
 return b;
}
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?OBSERVE:'not-a-real-key'},serve:f=>handler=f};
globalThis.mockCreate=(url,key)=>url.includes('xpkbg')?{auth:{getUser:async()=>valid?ok({user:{id:ID}}):{error:true}},from:t=>query(t,'brian')}:{
 auth:{admin:{getUserById:async()=>authUser?ok({user:authUser}):{error:{status:404}},createUser:async attrs=>{creates++;authUser={...attrs};return ok({user:authUser});},generateLink:async()=>ok({user:authUser,properties:{hashed_token:'internal'}})},verifyOtp:async()=>ok({user:authUser,session:{access_token:'private-token',expires_at:Date.now()/1000+3600}})},from:t=>query(t,'observe')};
globalThis.fetch=async(url,init)=>{forwarded.push({url:String(url),headers:init.headers,method:init.method});return new Response('[]',{headers:{'Content-Type':'application/json'}})};
const src=fs.readFileSync(new URL('index.ts',import.meta.url),'utf8').replace(/^import .*?;\n/,"const createClient=globalThis.mockCreate;\n");
await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const req=async(path='session',method='POST',token='real-brian-token',origin=ORIGIN,body)=>handler(new Request(OBSERVE+'/functions/v1/observe-brian-bridge?path='+encodeURIComponent(path),{method,headers:{origin,...(token?{authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body)}));
let n=0;
async function test(name,fn){await fn();n++;console.log('PASS '+name);}
await test('wrong origin rejected',async()=>assert.equal((await req('session','POST','token','https://esl-brian.vercel.app')).status,404));
await test('unauthenticated rejected',async()=>assert.equal((await req('session','POST','')).status,401));
await test('invalid token rejected',async()=>{valid=false;assert.equal((await req()).status,401);valid=true;});
await test('unapproved denied',async()=>{profile.approved=false;assert.equal((await req()).status,403);profile.approved=true;});
await test('student denied',async()=>{profile.role='student';assert.equal((await req()).status,403);profile.role='teacher';});
await test('password reset required denied',async()=>{profile.must_change_password=true;assert.equal((await req()).status,403);profile.must_change_password=false;});
await test('teacher existing identity and no token disclosure',async()=>{let r=await req();assert.equal(r.status,200);const x=await r.json();assert.deepEqual(x,{id:ID,name:'QA',role:'teacher',member:true});assert.equal(creates,1);assert.equal(member.member_role,'teacher');assert.equal(authUser.id,ID);assert.equal(authUser.email,ID+'@observe-preview.invalid');});
await test('reconnect reuses internal identity',async()=>{assert.equal((await req()).status,200);assert.equal(creates,1);});
await test('teacher cannot elevate via department role alone',async()=>{dept[0].role='department_head';assert.equal((await (await req()).json()).role,'teacher');});
await test('verified leader only',async()=>{assigned={role:'department_head'};assert.equal((await (await req()).json()).role,'leader');assert.equal(member.member_role,'leader');});
await test('role downgrade synced',async()=>{assigned=null;assert.equal((await (await req()).json()).role,'teacher');assert.equal(member.member_role,'teacher');});
await test('no department gives personal and revokes group',async()=>{dept=[];assert.equal((await (await req()).json()).role,'personal');assert.equal(member.active,false);dept=[{department_id:DEPT,role:'teacher'}];});
await test('multiple departments fail closed to personal',async()=>{dept.push({department_id:OTHER,role:'teacher'});assert.equal((await (await req()).json()).role,'personal');dept.pop();});
await test('only Observe routes',async()=>{for(const path of ['/rest/v1/profiles','/auth/v1/user','/storage/v1/object/other-bucket/x','/rest/v1/rpc/privileged','/storage/v1/object/observe-preview-evidence/../other'])assert.equal((await req(path,'GET')).status,404);});
await test('members cannot be written via proxy',async()=>assert.equal((await req('/rest/v1/observe_preview_members','PATCH','token',ORIGIN,{})).status,404));
await test('REST forward uses only internal identity',async()=>{assert.equal((await req('/rest/v1/observe_preview_snapshots','GET')).status,200);assert.equal(forwarded.at(-1).headers.get('authorization'),'Bearer private-token');assert.ok(forwarded.at(-1).url.startsWith(OBSERVE));});
await test('storage scopes to evidence bucket',async()=>assert.equal((await req('/storage/v1/object/list/observe-preview-evidence','POST','token',ORIGIN,{prefix:ID})).status,200));
await test('share to different department denied',async()=>assert.equal((await req('/rest/v1/observe_preview_shared_reports','POST','token',ORIGIN,{owner_id:ID,recipient_id:OTHER})).status,403));
await test('share within verified department allowed',async()=>{recipient={user_id:OTHER};assert.equal((await req('/rest/v1/observe_preview_shared_reports','POST','token',ORIGIN,{owner_id:ID,recipient_id:OTHER})).status,200);});
await test('department transfer requires review',async()=>{dept=[{department_id:OTHER,role:'teacher'}];assert.equal((await req()).status,409);assert.equal(member.active,false);});
console.log(n+' bridge tests passed');
