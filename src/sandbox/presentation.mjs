// In-memory presentation database. No credentials, network, or live mutations.
const tables=new Map(), assets=new Map();
const permitted=new Set(['brian_global_font_settings','brian_global_motion_settings','brian_global_motion_history','brian_global_display_settings','bes_navigation_theme_settings','bes_launcher_settings','app_visibility_settings','vietnam_atmosphere_settings','dashboard_hero_public','dashboard_hero_drafts','gradebook_hero_public','gradebook_hero_drafts','homeroom_hero_public','homeroom_hero_drafts','lesson_check_hero_public','lesson_check_hero_drafts','homepage_hero_public','homepage_hero_settings']);
for(const name of ['lesson_check_activities','lesson_check_activity_content','lesson_check_activity_attributes','lesson_check_workspace_state','lesson_check_teaching_queue','lesson_check_activity_journal','lesson_check_interventions','lesson_check_grant_audit','lesson_check_activity_versions','lesson_check_session_recovery','lesson_check_activity_requests','lesson_check_activity_grants','resource_items','resource_smart_metadata','resource_user_state','resource_collections','resource_collection_items','work_hub_items','work_hub_comments','profiles','audit_events'])permitted.add(name);
for(const name of ['assessment_items','assessment_bundles','assessment_blueprints','assessment_tests','assessment_test_items','assessment_import_events','assessment_taxonomy_terms','assessment_exam_batches','assessment_bank_snapshots','assessment_item_versions','assessment_bundle_versions','assessment_practice_sets','assessment_practice_items','assessment_practice_attempts','assessment_practice_responses','question_bank_integrations'])permitted.add(name);
const bankAccess=new Map();
const receipts=new Map();
const clone=v=>structuredClone(v);
const ok=data=>({data:clone(data),error:null});
const bad=()=>({data:null,error:{message:'This operation is not supported in the isolated simulation.'}});
export function seedPresentation(seed={}){
 tables.clear();assets.clear();receipts.clear();bankAccess.clear();
 for(const name of permitted)tables.set(name,Array.isArray(seed[name])?clone(seed[name]):[]);
 for(const [dest,source] of [['dashboard_hero_drafts','dashboard_hero_public'],['gradebook_hero_drafts','gradebook_hero_public'],['homeroom_hero_drafts','homeroom_hero_public'],['lesson_check_hero_drafts','lesson_check_hero_public'],['homepage_hero_settings','homepage_hero_public']]){
   if(!tables.get(dest).length)tables.set(dest,tables.get(source).map(r=>({id:r.id,draft_config:r.published_config,updated_at:r.updated_at})));
 }
}
function query(name){
 let action='read',payload,filters=[],sort=[],offset=0,limit=Infinity,columns='*',single=false,required=false,key='id';
 const q={
 select(c='*'){columns=c;return q},eq(k,v){filters.push(r=>r[k]===v);return q},is(k,v){filters.push(r=>(r[k]??null)===v);return q},in(k,vs){filters.push(r=>vs.includes(r[k]));return q},neq(k,v){filters.push(r=>r[k]!==v);return q},order(k,{ascending=true}={}){sort.push([k,ascending]);return q},limit(n){limit=n;return q},range(a,b){offset=a;limit=b-a+1;return q},gte(k,v){filters.push(r=>r[k]>=v);return q},gt(k,v){filters.push(r=>r[k]>v);return q},lt(k,v){filters.push(r=>r[k]<v);return q},lte(k,v){filters.push(r=>r[k]<=v);return q},contains(k,v){filters.push(r=>v&&typeof v==='object'&&Object.keys(v).every(x=>r[k]?.[x]===v[x]));return q},
 upsert(v,opts={}){action='upsert';payload=v;key=opts.onConflict||'id';return q},
 insert(v){action='insert';payload=v;return q},update(v){action='update';payload=v;return q},delete(){action='delete';return q},
 maybeSingle(){single=true;return q},single(){single=true;required=true;return q},
 then(resolve,reject){return Promise.resolve().then(()=>{
 if(!permitted.has(name)||(name==='profiles'&&action!=='read'))return bad();
 let rows=tables.get(name)||[], matched=rows.filter(r=>filters.every(f=>f(r))), result=matched;
 if(action==='upsert'||action==='insert'){
   result=(Array.isArray(payload)?payload:[payload]).map(v=>{const val=clone(v);if(action==='upsert'){const idx=rows.findIndex(r=>key.split(',').every(k=>val[k]!==undefined&&r[k]===val[k]));if(idx>=0){rows[idx]={...rows[idx],...val};return rows[idx];}}if(val.id==null)val.id=crypto.randomUUID();if(name.startsWith('assessment_')&&!val.updated_at)val.updated_at=new Date().toISOString();if(!val.created_at)val.created_at=new Date().toISOString();rows.push(val);return val;});
 }else if(action==='update'){result=matched.map(r=>Object.assign(r,clone(payload)));}
 else if(action==='delete'){rows=rows.filter(r=>!matched.includes(r));if(name==='work_hub_items'){const ids=new Set(matched.map(r=>r.id));tables.set('work_hub_comments',(tables.get('work_hub_comments')||[]).filter(r=>!ids.has(r.item_id)));}}
 tables.set(name,rows);
 if(sort.length)result=[...result].sort((a,b)=>{for(const [k,asc] of sort){const d=String(a[k]??'').localeCompare(String(b[k]??''))*(asc?1:-1);if(d)return d;}return 0});
 result=result.slice(offset,offset+limit);
 if(columns!=='*'){const keys=columns.split(',').map(x=>x.trim());result=result.map(r=>Object.fromEntries(keys.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]])));}
 if(single){if(result.length>1||(required&&!result.length))return bad();return ok(result[0]||null);}
 return ok(result);
 }).then(resolve,reject)}
 };return q;
}
const flags={bes_set_halloween_navbar_enabled:'halloween_enabled',bes_set_halloween_home_enabled:'halloween_home_enabled',bes_set_halloween_footer_enabled:'halloween_footer_enabled',bes_set_november_home_enabled:'november_home_enabled',bes_set_dashboard_scrapbook_enabled:'dashboard_scrapbook_enabled',bes_set_apps_scrapbook_enabled:'apps_scrapbook_enabled',bes_set_attendance_scrapbook_enabled:'attendance_scrapbook_enabled',bes_set_gradebook_scrapbook_enabled:'gradebook_scrapbook_enabled',bes_set_ttcm_scrapbook_enabled:'ttcm_scrapbook_enabled',bes_set_assessment_scrapbook_enabled:'assessment_scrapbook_enabled',bes_set_login_scrapbook_enabled:'login_scrapbook_enabled'};
async function dispatchRpc(name,args={}){
  const actor='offline-demo-admin',now=new Date().toISOString();
  if(name==='qb_access_state')return ok({can_use:true,can_share:true,can_contribute:true,shared_owner_ids:[actor]});
  if(name==='qb_list_access_users')return ok((tables.get('profiles')||[]).filter(p=>p.id!==actor).map(p=>({user_id:p.id,full_name:p.full_name,role:p.role,assessment_enabled:bankAccess.get(p.id)||false,inherited_leader_access:false})));
  if(name==='qb_set_user_access'){bankAccess.set(args.p_user_id,Boolean(args.p_enabled));return ok(true);}
  if(name==='bes_assessment_increment_usage'){const ids=new Set(args.p_item_ids||[]);for(const r of tables.get('assessment_items')||[])if(ids.has(r.id))r.usage_count=Number(r.usage_count||0)+1;return ok(true);}
  if(name==='qb_department_contributor_stats')return ok([]);
  if(name==='lesson_check_list_activities')return ok((tables.get('lesson_check_activities')||[]).map(r=>({...r,has_access:true,grant_count:(tables.get('lesson_check_activity_grants')||[]).filter(g=>g.activity_id===r.id).length})));
  if(name==='lesson_check_get_activity_content')return ok((tables.get('lesson_check_activity_content')||[]).filter(r=>r.activity_id===args.target_activity));
  if(['lesson_check_save_activity','lesson_check_save_activity_reliable'].includes(name)){
    if(!args.p_title||!args.p_embed_code)return bad();
    if(args.p_request_id&&receipts.has(args.p_request_id))return ok(receipts.get(args.p_request_id));
    const id=args.target_activity||crypto.randomUUID();
    const before=(tables.get('lesson_check_activities')||[]).find(r=>r.id===id);
    const old=(tables.get('lesson_check_activity_content')||[]).find(r=>r.activity_id===id);
    if(before&&old)await query('lesson_check_activity_versions').insert({activity_id:id,metadata:before,embed_code:old.embed_code,edited_by:actor,created_at:now});
    const row={id,created_by:actor,created_at:before?.created_at||now,updated_at:now,has_access:true};
    for(const k of ['title','book_key','grade','unit_no','unit_title','lesson_key','lesson_title','class_label','activity_type','notes','source_host','embed_kind','focus_area'])if(Object.hasOwn(args,'p_'+k))row[k]=args['p_'+k];
    await query('lesson_check_activities').upsert(row);
    await query('lesson_check_activity_content').upsert({activity_id:id,embed_kind:args.p_embed_kind,embed_code:args.p_embed_code,updated_at:now},{onConflict:'activity_id'});
    if(args.p_request_id)receipts.set(args.p_request_id,id);
    return ok(id);
  }
  if(name==='lesson_check_delete_activity'){
    await query('lesson_check_activities').delete().eq('id',args.target_activity);
    for(const t of ['lesson_check_activity_content','lesson_check_activity_attributes','lesson_check_activity_grants','lesson_check_activity_requests'])await query(t).delete().eq('activity_id',args.target_activity);
    return ok(true);
  }
  if(name==='lesson_check_set_favorite'||name==='lesson_check_mark_recent'){
    const t='lesson_check_workspace_state',r=(tables.get(t)||[]).find(x=>x.user_id===actor)||{user_id:actor,favorites:[],recent_ids:[],collections:[],runner:{}};
    const k=name.endsWith('favorite')?'favorites':'recent_ids',old=r[k]||[],id=args.p_activity;
    const list=name.endsWith('favorite')&&!args.p_favorite?old.filter(x=>x!==id):[id,...old.filter(x=>x!==id)].slice(0,k==='favorites'?200:30);
    await query(t).upsert({...r,[k]:list,updated_at:now},{onConflict:'user_id'});return ok(list);
  }
  if(name==='lesson_check_list_access_requests')return ok(tables.get('lesson_check_activity_requests')||[]);
  if(name==='lesson_check_list_teacher_access')return ok([{user_id:'sandbox-teacher-1',full_name:'Giáo viên mô phỏng',email:'teacher01@example.invalid',role:'teacher',approved:true,has_access:(tables.get('lesson_check_activity_grants')||[]).some(g=>g.user_id==='sandbox-teacher-1'&&g.activity_id===args.target_activity)}]);
  if(name==='lesson_check_set_teacher_access'){if(args.allowed)await query('lesson_check_activity_grants').upsert({activity_id:args.target_activity,user_id:args.target_user,created_at:now},{onConflict:'activity_id,user_id'});else await query('lesson_check_activity_grants').delete().eq('activity_id',args.target_activity).eq('user_id',args.target_user);return ok(true);}

  if(Object.hasOwn(flags,name))return query('bes_navigation_theme_settings').upsert({id:true,[flags[name]]:args.p_enabled,updated_at:new Date().toISOString()}).select().single();
  if(name==='bes_set_global_chrome_visibility'){const patch={id:true,updated_at:new Date().toISOString()};for(const key of ['show_action_dock','show_newswire'])if(typeof args['p_'+key]==='boolean')patch[key]=args['p_'+key];return query('brian_global_display_settings').upsert(patch).select().single();}
  return bad();
}
export const presentationClient={
 from:query,
 rpc(name,args={}){const p=dispatchRpc(name,args);p.abortSignal=()=>p;return p;},
 channel(){const channel={on(){return channel},subscribe(){return channel}};return channel;},removeChannel(){return Promise.resolve();},
 storage:{from(bucket){return {
  async upload(path,file){if(bucket!=='brian-global-fonts'||!file||file.size>8*1024*1024||!/\.(woff2?|ttf|otf)$/i.test(path))return bad();const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});assets.set(bucket+'/'+path,url);return ok({path});},
  getPublicUrl(path){return {data:{publicUrl:assets.get(bucket+'/'+path)||''}}},
  async remove(paths){for(const path of paths)assets.delete(bucket+'/'+path);return ok([])}
 }}}
};
export const supabase=presentationClient;
export const isSupabaseConfigured=true;
