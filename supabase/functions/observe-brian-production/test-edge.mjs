import assert from 'node:assert/strict';
import fs from 'node:fs';
let handler;
const ORIGIN='https://esl-brian.vercel.app',OBSERVE='https://iobggylkrwnjjziusgyn.supabase.co';
const ID='35085699-8cc0-4e2e-a24a-2d65c8fc2413',DEPT='22222222-2222-4222-8222-222222222222',OTHER='33333333-3333-4333-8333-333333333333';
let actualID=ID;
let profile={id:ID,full_name:'QA',approved:true,role:'department_head',must_change_password:false},assigned=null,dept=[{department_id:DEPT,role:'department_head'}],member=null,authUser=null,recipient=null,forwarded=[],creates=0,valid=true;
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
globalThis.mockCreate=(url,key)=>url.includes('xpkbg')?{auth:{getUser:async()=>valid?ok({user:{id:actualID}}):{error:true}},from:t=>query(t,'brian')}:{
 auth:{admin:{getUserById:async()=>authUser?ok({user:authUser}):{error:{status:404}},createUser:async attrs=>{creates++;authUser={...attrs};return ok({user:authUser});},generateLink:async()=>ok({user:authUser,properties:{hashed_token:'internal'}})},verifyOtp:async()=>ok({user:authUser,session:{access_token:'private-token',expires_at:Date.now()/1000+3600}})},from:t=>query(t,'observe')};
globalThis.fetch=async(url,init)=>{forwarded.push({url:String(url),headers:init.headers,method:init.method});return new Response('[]',{headers:{'Content-Type':'application/json'}})};
const src=fs.readFileSync(new URL('index.ts',import.meta.url),'utf8').replace(/^import .*?;\n/,"const createClient=globalThis.mockCreate;\n");
await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const req=async(path='session',method='POST',token='real-brian-token',origin=ORIGIN,body)=>handler(new Request(OBSERVE+'/functions/v1/observe-brian-production?path='+encodeURIComponent(path),{method,headers:{origin,...(token?{authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body)}));
let n=0;
async function test(name,fn){await fn();n++;console.log('PASS '+name);}
await test('wrong origin rejected',async()=>assert.equal((await req('session','POST','token','https://esl-pek.vercel.app')).status,404));
await test('unauthenticated rejected',async()=>assert.equal((await req('session','POST','')).status,401));
await test('invalid token rejected',async()=>{valid=false;assert.equal((await req()).status,401);valid=true;});
await test('unapproved denied',async()=>{profile.approved=false;assert.equal((await req()).status,403);profile.approved=true;});
await test('student denied',async()=>{profile.role='student';assert.equal((await req()).status,403);profile.role='department_head';});
await test('password reset required denied',async()=>{profile.must_change_password=true;assert.equal((await req()).status,403);profile.must_change_password=false;});
await test('pilot only, other verified leader denied',async()=>{actualID=OTHER;assert.equal((await req()).status,403);actualID=ID;});
await test('teacher and missing/ambiguous department denied',async()=>{profile.role='teacher';assert.equal((await req()).status,403);profile.role='department_head';dept=[];assert.equal((await req()).status,403);dept=[{department_id:DEPT,role:'department_head'},{department_id:OTHER,role:'department_head'}];assert.equal((await req()).status,403);dept.pop();});
await test('verified pilot leader receives no internal token',async()=>{const r=await req();assert.equal(r.status,200);assert.deepEqual(await r.json(),{id:ID,name:'QA',role:'leader',member:true});assert.equal(creates,1);});
await test('preview schema, PEK, and unknown paths denied',async()=>{for(const path of ['/rest/v1/observe_preview_snapshots','/rest/v1/profiles','/auth/v1/user','/storage/v1/object/list/observe-preview-evidence','/rest/v1/rpc/privileged'])assert.equal((await req(path,'GET')).status,404);});
await test('production read scoped to private token',async()=>{assert.equal((await req('/rest/v1/observe_prod_snapshots','GET')).status,200);assert.equal(forwarded.at(-1).headers.get('authorization'),'Bearer private-token');});
await test('production evidence allowed, member writes and unverified share denied',async()=>{assert.equal((await req('/storage/v1/object/list/observe-prod-evidence','POST','token',ORIGIN,{prefix:ID})).status,200);assert.equal((await req('/rest/v1/observe_prod_members','PATCH','token',ORIGIN,{})).status,404);assert.equal((await req('/rest/v1/observe_prod_shared_reports','POST','token',ORIGIN,{owner_id:ID,recipient_id:OTHER})).status,403);});
await test('role downgrade denied even after authorization',async()=>{profile.role='teacher';assert.equal((await req()).status,403);profile.role='department_head';});
console.log(n+' production bridge tests passed');
