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

export function simulateTeacherAccounts(admin,teacher,body){
 if(!isSimulationSession(admin))return {ok:false,message:'Simulation session required.'};
 const rows=simulationAccounts(admin,teacher);
 if(body?.action==='bulk_create'){
   const input=Array.isArray(body.accounts)?body.accounts:[];
   if(!input.length||input.length>50)return {ok:false,message:'Invalid simulation account count.'};
   const results=input.map((item,index)=>{
     const username=String(item?.username||'').trim().toLowerCase(),fullName=String(item?.fullName||'').trim();
     if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)||!fullName||String(item?.password||'').length<8||String(item?.password||'').length>128||rows.some(u=>u.username===username||u.email===username+'@example.invalid'))return {index,username,ok:false,message:'Tên đăng nhập trùng hoặc dữ liệu không hợp lệ / Duplicate username or invalid data.'};
     const id='sandbox-'+crypto.randomUUID(),email=username+'@example.invalid';
     rows.push({id,authId:id,username,name:fullName,school:String(item.school||''),email,role:'teacher',approved:true,permissions:{mode:'all',allowed:[]},provider:'offline-demo',sandbox:true,mustChangePassword:true,createdAt:new Date().toISOString()});
     return {index,username,fullName,internalEmail:email,ok:true,simulated:true};
   });
   write(KEY,rows);
   const createdCount=results.filter(x=>x.ok).length;
   return {ok:createdCount>0,createdCount,failedCount:results.length-createdCount,results,simulated:true,message:createdCount?'Đã tạo tài khoản mô phỏng / Simulation accounts created.':'Không tạo được tài khoản / No accounts created.'};
 }
 if(body?.action==='reset_password'){
   const target=rows.find(u=>u.username===body.username&&u.id!==admin.id);
   const length=String(body.password||'').length;
   if(!target||length<8||length>128)return {ok:false,message:'Invalid simulation reset.'};
   write(KEY,rows.map(u=>u.id===target.id?{...u,mustChangePassword:true}:u));
   return {ok:true,username:body.username,simulated:true};
 }
 return {ok:false,message:'This action is not implemented in the simulation.'};
}
