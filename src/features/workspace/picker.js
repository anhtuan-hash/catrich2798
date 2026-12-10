import {liveDriveAllowed} from './core.js';
let loader;
export function pickerConfigured(){
 return Boolean(import.meta.env.VITE_WORKSPACE_PICKER_API_KEY&&/^\d+$/.test(import.meta.env.VITE_WORKSPACE_PICKER_PROJECT_NUMBER||''));
}
function loadPicker(){
 if(window.google?.picker)return Promise.resolve(window.google.picker);
 if(!loader)loader=new Promise((resolve,reject)=>{
  const fail=()=>reject(Error('Google Picker could not load.'));
  const start=()=>window.gapi.load('picker',{callback:()=>resolve(window.google.picker),onerror:fail,timeout:12000,ontimeout:fail});
  if(window.gapi?.load)start();else{const script=document.createElement('script');script.src='https://apis.google.com/js/api.js';script.async=true;script.onload=start;script.onerror=fail;document.head.append(script);}
 }).catch(e=>{loader=null;throw e;});
 return loader;
}
export async function pickDriveFiles(session,language='vi'){
 if(!liveDriveAllowed()||!session?.token||Date.now()>=session.expires)throw Error('Connect Drive again.');
 if(!pickerConfigured())throw Error('Google Picker requires its own browser API key and Cloud project number.');
 const p=await loadPicker();
 return new Promise((resolve,reject)=>{
  let dialog;
  try{dialog=new p.PickerBuilder().addView(new p.DocsView(p.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(false))
   .enableFeature(p.Feature.MULTISELECT_ENABLED).setMaxItems(50)
   .setAppId(import.meta.env.VITE_WORKSPACE_PICKER_PROJECT_NUMBER)
   .setDeveloperKey(import.meta.env.VITE_WORKSPACE_PICKER_API_KEY)
   .setOAuthToken(session.token).setOrigin(location.origin).setLocale(language)
   .setCallback(data=>{if(data.action===p.Action.PICKED){dialog.setVisible(false);resolve([...new Set((data.docs||[]).map(d=>d.id).filter(Boolean))]);}else if(data.action===p.Action.CANCEL){resolve([]);}}).build();
   dialog.setVisible(true);
  }catch(e){reject(e);}
 });
}
