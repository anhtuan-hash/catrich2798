// Only explicit, user-selected exports enter the workspace. Never reads source-app data.
import {put,record,scopeFor} from './core.js';
export const SOURCE_ROUTES=Object.freeze({
 'dashboard':'dashboard','homeroom':'homeroom','attendance':'attendance','work-hub':'department','assessment-core':'assessment','tool/gradebook-studio':'gradebook','tool/lesson-check-studio':'lesson-check'
});
export function sourceFor(route,tool){return SOURCE_ROUTES[route==='tool'?'tool/'+String(tool||''):route]||'';}
export async function importSelectedExports(user,source,files){
 const identity=user?.id||user?.email;
 if(!identity||user.approved===false||!Object.values(SOURCE_ROUTES).includes(source))throw Error('Invalid workspace account or source.');
 const scope=scopeFor(identity),added=[],skipped=[];
 for(const file of files){
  if(!(file instanceof Blob)||!file.name||file.size>20*1024*1024){skipped.push(file?.name||'file');continue;}
  const d=record('document',{name:file.name,mime:file.type,size:file.size,blob:file,source:'app-export',sourceApp:source,localOnly:true});
  await put(scope,d);added.push(d.id);
 }
 return {added,skipped};
}
export function protectedDocumentIds(rows){
 const ids=new Set(rows.filter(r=>r.kind==='document'&&r.localOnly).map(r=>r.id));
 let changed=true;
 while(changed){changed=false;for(const r of rows){if(r.kind==='document'&&r.versionOf&&ids.has(r.versionOf)&&!ids.has(r.id)){ids.add(r.id);changed=true;}}}
 return ids;
}
