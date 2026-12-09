// Only imported by the isolated build. Never receives credentials or calls a network API.
const KEY='av-sandbox-admin-users-v1';
const REQUESTS_KEY='av-sandbox-permission-requests-v1';
const idOf=u=>String(u?.id||'');
function read(key,fallback){
 try{const value=JSON.parse(localStorage.getItem(key)||'null');return Array.isArray(value)?value:fallback;}catch{return fallback;}
}
function write(key,rows){localStorage.setItem(key,JSON.stringify(rows));}
export function isSimulationSession(user){return Boolean(user?.sandbox===true&&user?.provider==='offline-demo'&&user?.id==='offline-demo-admin');}
export function simulationAccounts(admin,teacher){
 if(!isSimulationSession(admin))throw new Error('Simulation session required');
 const rows=read(KEY,null);
 if(rows)return rows;
 const initial=[{...admin},{...teacher,id:'sandbox-teacher-1',authId:'sandbox-teacher-1',name:'Giáo viên mô phỏng',email:'teacher01@example.invalid',sandbox:true}];
 write(KEY,initial);return initial;
}
export function updateSimulationAccount(admin,id,patch,teacher){
 const rows=simulationAccounts(admin,teacher);
 const target=rows.find(u=>idOf(u)===String(id));
 if(!target||target.id===admin.id)return {ok:false,message:'Protected simulation administrator or account not found.'};
 const clean={};
 if('role' in patch)clean.role=patch.role==='admin'?'admin':'teacher';
 if('approved' in patch)clean.approved=Boolean(patch.approved);
 if('permissions' in patch)clean.permissions=patch.permissions;
 write(KEY,rows.map(u=>u.id===target.id?{...u,...clean,updatedAt:new Date().toISOString()}:u));
 return {ok:true,simulated:true};
}
export function listSimulationRequests(admin){
 if(!isSimulationSession(admin))throw Error('Simulation session required');
 return read(REQUESTS_KEY,[]);
}
export function updateSimulationRequest(admin,id,status){
 const rows=listSimulationRequests(admin);
 if(!rows.some(r=>r.id===id))return {ok:false,message:'Simulation request not found.'};
 if(!['pending','approved','rejected','cancelled'].includes(status))return {ok:false,message:'Invalid status.'};
 write(REQUESTS_KEY,rows.map(r=>r.id===id?{...r,status,updated_at:new Date().toISOString()}:r));
 return {ok:true,simulated:true};
}
