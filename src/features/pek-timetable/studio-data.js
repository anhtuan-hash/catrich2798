import {supabase} from '../../utils/supabase.js';
import {listAssessmentSessions} from '../../utils/lessonCheckAssessment.js';
import {listGradebookClasses,readGradebookOverviewWorkspaces} from '../../utils/gradebookWorkspaceStore.js';
import {loadLocalHomeroomWorkspace,listLocalHomeroomWorkspaces} from '../../utils/homeroomClassWorkspaceStore.js';
import {sameClass,normalizedYear,schoolYear,gradebookMatches} from './studio-model.mjs';
const result=(data,error)=>({ok:!error,items:data||[],message:error?.message||''});
export async function studioAssignments(){
 const {data,error}=await supabase.rpc('brian_ti_audit_assignments');return result(data,error);
}
async function ownGradebook(user,className,subject,year,term){
 const catalog=await listGradebookClasses(user);
 if(!catalog.ok)return {ok:false,message:catalog.message||'Không đọc được danh mục sổ điểm.',items:[]};
 const ids=(catalog.items||[]).filter(w=>sameClass(w.className,className)&&normalizedYear(w.schoolYear)===year&&w.status!=='archived').map(w=>w.id);
 if(!ids.length)return {ok:true,items:[]};
 const data=await readGradebookOverviewWorkspaces(user,ids);
 return {ok:true,items:gradebookMatches(data.workspaces,className,subject,year,term),offline:data.offline};
}
async function ownHomeroom(user,className,year){
 // Only own workspace; no broad read of learners / other teachers.
 const {data,error}=await supabase.from('bes_homeroom_workspaces').select('workspace_id,class_name,school_year,payload,updated_at').eq('owner_id',user.id).eq('class_name',className).eq('school_year',year).eq('status','active').limit(3);
 if(error)return {ok:false,message:error.message,items:[]};
 const cloud=(data||[]).filter(x=>x.payload&&sameClass(x.payload.classProfile?.className,className)&&normalizedYear(x.payload.classProfile?.schoolYear)===year&&x.payload.classProfile?.classType!=='subject');
 if(cloud.length===1)return {ok:true,items:[cloud[0].payload],source:'cloud'};
 if(cloud.length>1)return {ok:true,items:[],message:'Nhiều hồ sơ chủ nhiệm phù hợp; mở Chủ nhiệm để xác minh.'};
 const local=(listLocalHomeroomWorkspaces(user)||[]).filter(x=>sameClass(x.className,className)&&normalizedYear(x.schoolYear)===year&&x.status!=='archived'&&x.classType!=='subject');
 if(local.length===1){const w=loadLocalHomeroomWorkspace(user,local[0].id);if(w&&sameClass(w.classProfile?.className,className)&&normalizedYear(w.classProfile?.schoolYear)===year)return {ok:true,items:[w],source:'local'};}
 return {ok:true,items:[]};
}
export async function loadStudioContext({user,className,subject,effective,term}){
 const year=schoolYear(effective),start=year.split('-')[0]+'-08-01',end=year.split('-')[1]+'-07-31';
 const allocations=[
  ['records',async()=>{const q=await supabase.from('brian_ti_records').select('id,owner_id,kind,class_name,subject,period_date,shift,period,title,notes,status,target_periods,plan_id,created_at').eq('class_name',className).eq('subject',subject).gte('period_date',start).lte('period_date',end).order('period_date',{ascending:false}).limit(1000);return {...result(q.data,q.error),limited:q.data?.length===1000};}],
  ['handovers',async()=>{const q=await supabase.from('brian_ti_handovers').select('*').eq('class_name',className).eq('subject',subject).order('created_at',{ascending:false}).limit(100);return {...result(q.data,q.error),limited:q.data?.length===100};}],
  ['contacts',async()=>{const q=await supabase.rpc('brian_ti_contacts',{p_class:className,p_subject:subject});return result(q.data,q.error);}],
  ['permission',async()=>{const q=await supabase.rpc('brian_ti_can_record',{p_class:className,p_subject:subject});return {ok:!q.error,allowed:q.data===true,message:q.error?.message||''};}],
  ['sessions',async()=>{const q=await listAssessmentSessions(className,200);return {...q,limited:q.items?.length>=200};}],
  ['gradebook',()=>ownGradebook(user,className,subject,year,term)],
  ['homeroom',()=>ownHomeroom(user,className,year)]
 ];
 const values=await Promise.allSettled(allocations.map(x=>x[1]()));
 return Object.fromEntries(values.map((v,i)=>[allocations[i][0],v.status==='fulfilled'?v.value:{ok:false,items:[],message:v.reason?.message||'Không tải được nguồn dữ liệu.'}]));
}
async function insertRow(table,row){
 const {data,error}=await supabase.from(table).insert(row).select().single();
 if(error)throw new Error(error.message);return data;
}
export function saveStudioRecord(row){return insertRow('brian_ti_records',row);}
export function sendStudioHandover(row){return insertRow('brian_ti_handovers',row);}
export async function acknowledgeStudioHandover(id){
 const {data,error}=await supabase.from('brian_ti_handovers').update({acknowledged_at:new Date().toISOString()}).eq('id',id).select('id').single();
 if(error||!data)throw new Error(error?.message||'Không thể xác nhận bàn giao.');
}
export async function updateStudioRecord(id,patch){
 const {data,error}=await supabase.from('brian_ti_records').update(patch).eq('id',id).select('id').single();
 if(error||!data)throw new Error(error?.message||'Không thể cập nhật hồ sơ.');
}
