// Weekly Practice only: IndexedDB persistence with synchronous in-memory views.
// Never clear unrelated localStorage; migrate a legacy key only after a committed IDB write.
export const PROGRESS_PREFIX='bes-weekly-practice-progress-v2:';
const DB_NAME='bes-weekly-practice-progress';
const STORE='progress';
const DEVICE='@device';
const stamp=value=>{const n=Date.parse(value?.updatedAt||'');return Number.isFinite(n)?n:0;};
function parse(raw){try{const value=JSON.parse(raw||'null');return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}}
export function openWeeklyProgressDatabase(factory){
 return new Promise((resolve,reject)=>{
  if(!factory){reject(Error('IndexedDB unavailable'));return;}
  let done=false,request;
  const settle=(error,db)=>{if(done){db?.close();return;}done=true;clearTimeout(timer);error?reject(error):resolve(db);};
  const timer=setTimeout(()=>settle(Error('IndexedDB open timeout')),4000);
  try{request=factory.open(DB_NAME,1);}catch(error){settle(error);return;}
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();settle(null,db);};
  request.onerror=()=>settle(request.error||Error('IndexedDB open failed'));
  request.onblocked=()=>settle(Error('IndexedDB blocked'));
 });
}
export function indexedWeeklyProgressAdapter(factory){
 let opening;
 const getDb=()=>{if(!opening)opening=openWeeklyProgressDatabase(factory).catch(e=>{opening=null;throw e;});return opening;};
 async function transaction(mode,callback){
  const db=await getDb();
  return new Promise((resolve,reject)=>{
   let tx,result;
   try{tx=db.transaction(STORE,mode);result=callback(tx.objectStore(STORE));}
   catch(e){opening=null;reject(e);return;}
   tx.oncomplete=()=>resolve(result?.());
   tx.onabort=()=>reject(tx.error||Error('IndexedDB transaction aborted'));
   tx.onerror=()=>{}; // transaction abort reports the final failure
  });
 }
 return {
  all:()=>transaction('readonly',store=>{const rows=[];const cursor=store.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){rows.push([String(c.key),c.value]);c.continue();}};return()=>rows;}),
  put:(id,value)=>transaction('readwrite',store=>{store.put(value,id);}),
  remove:id=>transaction('readwrite',store=>{store.delete(id);}),
 };
}
export function createWeeklyProgressStore({legacy,db}={}){
 const cache=new Map(),pending=new Map(),listeners=new Set(),touched=new Set();
 let initialization=null,draining=null,scheduled=false,warning='',device='';
 const notify=()=>{for(const fn of listeners){try{fn(warning);}catch{}}};
 const setWarning=value=>{if(warning!==value){warning=value;notify();}};
 const local=()=>{try{return typeof legacy==='function'?legacy():legacy;}catch{return null;}};
 function legacyRaw(id){try{return local()?.getItem(PROGRESS_PREFIX+id)||null;}catch{return null;}}
 function removeLegacy(id,expected){
  if(id===DEVICE)return;
  try{const storage=local();if(storage&&storage.getItem(PROGRESS_PREFIX+id)===expected)storage.removeItem(PROGRESS_PREFIX+id);}catch{}
 }
 function read(id){
  if(!id)return null;
  if(cache.has(id))return cache.get(id);
  const raw=legacyRaw(id),value=parse(raw);
  if(value)cache.set(id,value);
  return value;
 }
 function initialize(){
  if(initialization)return initialization;
  initialization=(async()=>{
   const previous=[];
   try{const storage=local();for(let n=0;n<(storage?.length||0);n++){const key=storage.key(n);if(key?.startsWith(PROGRESS_PREFIX)){const id=key.slice(PROGRESS_PREFIX.length),raw=storage.getItem(key),value=parse(raw);if(id&&value)previous.push({id,raw,value});}}}catch{}
   try{
    const records=await db.all();
    for(const [id,value] of records){if(!touched.has(id)&&value){const current=cache.get(id);if(!current||stamp(value)>=stamp(current))cache.set(id,value);}}
    for(const {id,raw,value} of previous){
     if(touched.has(id))continue;
     const current=cache.get(id);
     if(!current||stamp(value)>stamp(current)){cache.set(id,value);pending.set(id,{value,legacyRaw:raw});}
     else if(records.some(([key])=>key===id)){removeLegacy(id,raw);}
     else {pending.set(id,{value:current,legacyRaw:raw});}
    }
    if(pending.size)schedule();
   }catch{
    for(const {id,value} of previous)if(!cache.has(id)&&!touched.has(id))cache.set(id,value);
    setWarning('Không thể mở kho lưu trữ cục bộ. Tiến độ mới có thể chỉ được giữ trong phiên này.');
   }
   notify();
  })();
  return initialization;
 }
 function schedule(){
  if(scheduled||draining)return;
  scheduled=true;Promise.resolve().then(()=>{scheduled=false;return drain();}).catch(()=>{});
 }
 async function drain(){
  if(draining)return draining;
  draining=(async()=>{
   await initialize();
   while(pending.size){
    const batch=[...pending];pending.clear();
    for(const [id,entry] of batch){
     try{
      if(entry.value===null)await db.remove(id);else await db.put(id,entry.value);
      removeLegacy(id,entry.legacyRaw);
     }catch{
      // Preserve old progress and the newest in-memory snapshot; never throw into the runner.
      try{
       if(id===DEVICE)throw Error('Device metadata could not be persisted');
       const storage=local();if(!storage)throw Error('Storage unavailable');
       if(entry.value===null)storage.removeItem(PROGRESS_PREFIX+id);
       else storage.setItem(PROGRESS_PREFIX+id,JSON.stringify(entry.value));
      }catch{setWarning('Bộ nhớ trình duyệt không lưu được tiến độ. Hãy giữ bài đang mở và kết nối mạng để đồng bộ.');}
     }
    }
   }
  })().finally(()=>{draining=null;if(pending.size)schedule();});
  return draining;
 }
 function write(id,value){
  if(!id)return null;
  const raw=legacyRaw(id);
  touched.add(id);cache.set(id,value);
  pending.set(id,{value,legacyRaw:raw});schedule();return value;
 }
 function deviceId(make){
  if(device)return device;
  try{device=local()?.getItem('bes-weekly-practice-device-v1')||'';}catch{}
  if(!device)device=cache.get(DEVICE)?.id||'';
  if(!device)device=make();
  try{local()?.setItem('bes-weekly-practice-device-v1',device);}catch{}
  if(cache.get(DEVICE)?.id!==device)write(DEVICE,{id:device,updatedAt:new Date().toISOString()});
  return device;
 }
 return {initialize,read,write,clear:id=>write(id,null),deviceId,flush:async()=>{await initialize();await drain();},subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},warning:()=>warning};
}
let factory;
try{factory=globalThis.indexedDB;}catch{}
export const weeklyProgressStore=createWeeklyProgressStore({legacy:()=>globalThis.localStorage,db:indexedWeeklyProgressAdapter(factory)});
