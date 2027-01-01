import {randomBytes,createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {newRoom,transition,publicRoom} from '../src/features/learning-race/model.mjs';
const digest=t=>createHash('sha256').update(String(t||'')).digest('hex');
const token=()=>randomBytes(32).toString('hex');
const validCode=c=>/^[A-F0-9]{10}$/.test(c);
const teacherRoles=new Set(['admin','administrator','teacher','editor','department_head','ttcm','leader','department_leader']);
const budgets=new Map();
function rate(k,limit=90){const now=Date.now();if(budgets.size>2000)budgets.clear();const b=budgets.get(k)||{until:0,n:0};if(now>b.until){b.until=now+60000;b.n=0;}b.n++;budgets.set(k,b);return b.n<=limit;}
async function verifiedTeacher(req){
 const auth=String(req.headers.authorization||'').replace(/^Bearer /i,'');
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!auth||!url||!key)return false;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user}={},error}=await db.auth.getUser(auth);
 if(error||!user)return false;
 const {data:p}=await db.from('profiles').select('role,approved').eq('id',user.id).maybeSingle();
 return p?.approved===true&&teacherRoles.has(String(p.role).toLowerCase());
}
function config(){const url=process.env.RACE_PREVIEW_SUPABASE_URL,key=process.env.RACE_PREVIEW_SUPABASE_KEY,secret=process.env.RACE_PREVIEW_SECRET;
 if(process.env.VERCEL_ENV!=='preview'||url!=='https://iobggylkrwnjjziusgyn.supabase.co'||!key||!secret)return null;return {url,key,secret};}
async function db(c,query,method='GET',body){
 const r=await fetch(c.url+'/rest/v1/learning_race_preview_v1'+query,{method,headers:{apikey:c.key,Authorization:'Bearer '+c.key,'x-race-secret':c.secret,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 if(!r.ok){if(r.status===409)return [];throw Error('Kho phòng đua chưa sẵn sàng.');}return r.status===204?[]:r.json();
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,x)=>res.status(status).json(x);
 if(req.method!=='POST')return send(405,{error:'POST only'});
 const c=config();if(!c)return send(503,{error:'Phòng trực tuyến chỉ được bật trên Preview riêng.'});
 if(req.headers.origin&&req.headers.origin!=='https://'+req.headers.host)return send(403,{error:'Nguồn không hợp lệ.'});
 const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'unknown').split(',')[0];if(!rate('ip:'+ip,600))return send(429,{error:'Thao tác quá nhanh.'});
 let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>100000)throw Error();}catch{return send(400,{error:'Yêu cầu không hợp lệ.'});}
 if(!rate('action:'+ip+':'+(b.token?digest(b.token):String(b.action)),b.token?100:90))return send(429,{error:'Thao tác quá nhanh.'});
 try{
 if(b.action==='create'){
 if(!await verifiedTeacher(req))return send(403,{error:'Cần tài khoản giáo viên đã được duyệt.'});
 const host=token(),state=newRoom(b.questions,b.count,b.duration,b.names);state.host=digest(host);
 await db(c,'?expires_at=lt.'+encodeURIComponent(new Date().toISOString()),'DELETE');
 for(let i=0;i<4;i++){const code=randomBytes(5).toString('hex').toUpperCase();const rows=await db(c,'','POST',{code,state,version:0});if(rows.length)return send(200,{code,token:host,version:0,room:publicRoom(state,true)});}
 throw Error('Không thể cấp mã phòng.');
 }
 const code=String(b.code||'').toUpperCase();if(!validCode(code))return send(400,{error:'Mã phòng không hợp lệ.'});
 const filter='?code=eq.'+code+'&expires_at=gt.'+encodeURIComponent(new Date().toISOString());
 for(let attempt=0;attempt<6;attempt++){
 const [row]=await db(c,filter);if(!row)return send(404,{error:'Phòng không tồn tại hoặc đã hết hạn.'});
 let s=row.state;const hash=digest(b.token),teacher=hash===s.host,team=s.teams.findIndex(t=>t.token===hash);
 if(b.action==='discover')return send(200,{room:{phase:s.phase,teams:s.teams.map(({id,name,joined})=>({id,name,joined}))}});
 if(b.action==='view'){if(!teacher&&team<0)return send(403,{error:'Chưa tham gia phòng.'});return send(200,{version:row.version,room:publicRoom(s,teacher,team)});}
 let issued;
 if(b.action==='join'){issued=token();s=transition(s,'join',{team:b.team,token:digest(issued)});}
 else if(b.action==='answer'&&team>=0)s=transition(s,'answer',{team,answer:b.answer,index:b.index});
 else if(teacher&&['start','pause','resume','reveal','next','finish'].includes(b.action))s=transition(s,b.action);
 else return send(403,{error:'Không có quyền thao tác.'});
 const updated=await db(c,filter+'&version=eq.'+row.version,'PATCH',{state:s,version:row.version+1});
 if(updated.length)return send(200,{...(issued?{token:issued}:{}),version:row.version+1,room:publicRoom(s,teacher,issued?b.team:team)});
 }
 return send(409,{error:'Phòng vừa thay đổi, thử lại.'});
 }catch(e){return send(400,{error:e.message||'Không thể xử lý.'});}
}
