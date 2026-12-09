// In-memory presentation database. No credentials, network, or live mutations.
const tables=new Map(), assets=new Map();
const permitted=new Set(['brian_global_font_settings','brian_global_motion_settings','brian_global_motion_history','brian_global_display_settings','bes_navigation_theme_settings','bes_launcher_settings','app_visibility_settings','vietnam_atmosphere_settings','dashboard_hero_public','dashboard_hero_drafts','gradebook_hero_public','gradebook_hero_drafts','homeroom_hero_public','homeroom_hero_drafts','lesson_check_hero_public','lesson_check_hero_drafts','homepage_hero_public','homepage_hero_settings']);
const clone=v=>structuredClone(v);
const ok=data=>({data:clone(data),error:null});
const bad=()=>({data:null,error:{message:'This operation is not supported in the isolated simulation.'}});
export function seedPresentation(seed={}){
 tables.clear();assets.clear();
 for(const name of permitted)tables.set(name,Array.isArray(seed[name])?clone(seed[name]):[]);
 for(const [dest,source] of [['dashboard_hero_drafts','dashboard_hero_public'],['gradebook_hero_drafts','gradebook_hero_public'],['homeroom_hero_drafts','homeroom_hero_public'],['lesson_check_hero_drafts','lesson_check_hero_public'],['homepage_hero_settings','homepage_hero_public']]){
   if(!tables.get(dest).length)tables.set(dest,tables.get(source).map(r=>({id:r.id,draft_config:r.published_config,updated_at:r.updated_at})));
 }
}
function query(name){
 let action='read',payload,filters=[],sort,limit=Infinity,columns='*',single=false,required=false,key='id';
 const q={
 select(c='*'){columns=c;return q},eq(k,v){filters.push(r=>r[k]===v);return q},order(k,{ascending=true}={}){sort=[k,ascending];return q},limit(n){limit=n;return q},
 upsert(v,opts={}){action='upsert';payload=v;key=opts.onConflict||'id';return q},
 insert(v){action='insert';payload=v;return q},update(v){action='update';payload=v;return q},delete(){action='delete';return q},
 maybeSingle(){single=true;return q},single(){single=true;required=true;return q},
 then(resolve,reject){return Promise.resolve().then(()=>{
 if(!permitted.has(name))return bad();
 let rows=tables.get(name)||[], matched=rows.filter(r=>filters.every(f=>f(r))), result=matched;
 if(action==='upsert'||action==='insert'){
   result=(Array.isArray(payload)?payload:[payload]).map(v=>{const val=clone(v);if(action==='upsert'){const idx=rows.findIndex(r=>r[key]===val[key]);if(idx>=0){rows[idx]={...rows[idx],...val};return rows[idx];}}if(val.id==null)val.id=crypto.randomUUID();rows.push(val);return val;});
 }else if(action==='update'){result=matched.map(r=>Object.assign(r,clone(payload)));}
 else if(action==='delete'){rows=rows.filter(r=>!matched.includes(r));}
 tables.set(name,rows);
 if(sort){const [k,asc]=sort;result=[...result].sort((a,b)=>String(a[k]??'').localeCompare(String(b[k]??''))*(asc?1:-1));}
 result=result.slice(0,limit);
 if(columns!=='*'){const keys=columns.split(',').map(x=>x.trim());result=result.map(r=>Object.fromEntries(keys.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]])));}
 if(single){if(result.length>1||(required&&!result.length))return bad();return ok(result[0]||null);}
 return ok(result);
 }).then(resolve,reject)}
 };return q;
}
const flags={bes_set_halloween_navbar_enabled:'halloween_enabled',bes_set_halloween_home_enabled:'halloween_home_enabled',bes_set_halloween_footer_enabled:'halloween_footer_enabled',bes_set_november_home_enabled:'november_home_enabled',bes_set_dashboard_scrapbook_enabled:'dashboard_scrapbook_enabled',bes_set_apps_scrapbook_enabled:'apps_scrapbook_enabled',bes_set_attendance_scrapbook_enabled:'attendance_scrapbook_enabled',bes_set_gradebook_scrapbook_enabled:'gradebook_scrapbook_enabled',bes_set_ttcm_scrapbook_enabled:'ttcm_scrapbook_enabled',bes_set_assessment_scrapbook_enabled:'assessment_scrapbook_enabled',bes_set_login_scrapbook_enabled:'login_scrapbook_enabled'};
export const presentationClient={
 from:query,
 async rpc(name,args={}){
  if(Object.hasOwn(flags,name))return query('bes_navigation_theme_settings').upsert({id:true,[flags[name]]:args.p_enabled,updated_at:new Date().toISOString()}).select().single();
  if(name==='bes_set_global_chrome_visibility'){const patch={id:true,updated_at:new Date().toISOString()};for(const key of ['show_action_dock','show_newswire'])if(typeof args['p_'+key]==='boolean')patch[key]=args['p_'+key];return query('brian_global_display_settings').upsert(patch).select().single();}
  return bad();
 },
 storage:{from(bucket){return {
  async upload(path,file){if(bucket!=='brian-global-fonts'||!file||file.size>8*1024*1024||!/\.(woff2?|ttf|otf)$/i.test(path))return bad();const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});assets.set(bucket+'/'+path,url);return ok({path});},
  getPublicUrl(path){return {data:{publicUrl:assets.get(bucket+'/'+path)||''}}},
  async remove(paths){for(const path of paths)assets.delete(bucket+'/'+path);return ok([])}
 }}}
};
export const supabase=presentationClient;
export const isSupabaseConfigured=true;
