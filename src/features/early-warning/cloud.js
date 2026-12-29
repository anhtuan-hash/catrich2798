import {readWorkspace} from './model.js';
import {normalizeSystemRole,SYSTEM_ROLES} from '../../utils/roles.js';

export const WORKSPACE_TABLE='bes_early_warning_sim_workspaces';
export const SUMMARY_TABLE='bes_early_warning_sim_summaries';
const fail=(message,code='')=>Object.assign(new Error(message),{code});
export const hasWorkspaceData=w=>Boolean(Object.keys(w?.reviews||{}).length+Object.keys(w?.plans||{}).length);
export function parseCloudRow(row,owner){
  if(!row||row.owner_id!==owner||!Number.isSafeInteger(row.revision)||row.revision<1||!row.payload)throw fail('Bản lưu đám mây không hợp lệ.');
  const parsed=readWorkspace({getItem:()=>JSON.stringify(row.payload)},'');
  if(parsed.error)throw fail('Bản lưu đám mây không hợp lệ; không ghi đè dữ liệu.');
  return {workspace:parsed,revision:row.revision,updatedAt:row.updated_at||''};
}
const columns='owner_id,payload,revision,updated_at';
export function createEarlyWarningCloud(client,user){
  if(!client||user?.provider!=='supabase'||!user.id||user.approved!==true)return null;
  const owner=user.id,role=normalizeSystemRole(user.role,SYSTEM_ROLES.GUEST);
  const supervisor=role===SYSTEM_ROLES.ADMIN||role===SYSTEM_ROLES.DEPARTMENT_HEAD;
  async function load(){
    const {data,error}=await client.from(WORKSPACE_TABLE).select(columns).eq('owner_id',owner).maybeSingle();
    if(error)throw fail('Không đọc được bản lưu Supabase.',error.code);
    return data?parseCloudRow(data,owner):{workspace:{reviews:{},plans:{},error:''},revision:0,updatedAt:''};
  }
  async function save(next,revision){
    const payload={reviews:next.reviews,plans:next.plans};
    if(new TextEncoder().encode(JSON.stringify(payload)).length>800000)throw fail('Bản lưu quá lớn. Không ghi đè; hãy xuất bản CSV trước.');
    let q=client.from(WORKSPACE_TABLE);
    q=revision===0?q.insert({owner_id:owner,payload,revision:1}):q.update({payload,revision:revision+1}).eq('owner_id',owner).eq('revision',revision);
    const {data,error}=await q.select(columns).maybeSingle();
    if(error?.code==='23505'||(!error&&!data))throw fail('Bản lưu đã thay đổi trên thiết bị khác. Hãy đồng bộ lại trước khi lưu.','conflict');
    if(error)throw fail('Không lưu được vào Supabase; nội dung nhập vẫn được giữ.',error.code);
    return parseCloudRow(data,owner);
  }
  async function summary(){
    if(!supervisor)return [];
    const {data,error}=await client.from(SUMMARY_TABLE).select('reviewed,confirmed,planned,active,completed,sessions').range(0,999);
    if(error)throw fail('Không đọc được tổng hợp giám sát.',error.code);
    if((data||[]).length===1000)throw fail('Quá giới hạn tổng hợp; cần báo cáo phân trang.');
    return data||[];
  }
  return {load,save,summary,supervisor,role};
}
