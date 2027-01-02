// Shared by Dashboard, modal and full-page timetable. The catalog is the
// server's authorization check; persistent snapshots are never read before it.
export const LIST_TTL = 120_000;
export const SHARED_REQUEST_TIMEOUT = 15000;
const SNAPSHOT_TTL = 24 * 60 * 60_000;
const LIMIT = 16;
const revision=row=>JSON.stringify([row.id,row.week_id??null,row.week_label??null,row.exported_at?Date.parse(row.exported_at):null,row.teams_complete??null]);
const agrees=(payload,row)=>!row.week_id||(payload?.week?.id===row.week_id&&payload.week.name===row.week_label&&Date.parse(payload.exportedAt)===Date.parse(row.exported_at)&&(row.teams_complete==null||Boolean(payload.teamsComplete)===row.teams_complete));
// Locks share only immutable snapshot reads; every tab independently obtains
// an authenticated catalog. No tokens or timetable contents broadcast.
export async function crossTabSnapshotLock(owner,id,work){
  if(!globalThis.navigator?.locks?.request)return work();
  let entered=false;
  try{return await navigator.locks.request(JSON.stringify(['brian-tkb-v3',owner,id]),{signal:AbortSignal.timeout(12000)},()=>{entered=true;return work();});}
  catch(error){if(entered)throw error;return work();}
}
function abortCheck(signal) {
  if (signal?.aborted) throw signal.reason || new Error('Cancelled');
}
export function createSharedCache({storage, now=Date.now, validate=x=>x,lock=crossTabSnapshotLock,requestTimeout=SHARED_REQUEST_TIMEOUT}={}) {
  // Shared flights have their own lifetime: a closed modal must not cancel the
  // Dashboard's coalesced request. Bound even a stuck auth/session promise.
  async function boundedRequest(request,body) {
    const controller=new AbortController();
    let timer;
    try {
      return await Promise.race([
        Promise.resolve().then(()=>request(body,controller.signal)),
        new Promise((_,reject)=>{timer=setTimeout(()=>{
          const error=new Error('Shared timetable request timed out.');
          controller.abort(error);reject(error);
        },requestTimeout);}),
      ]);
    } finally {clearTimeout(timer);}
  }
  const accounts = new Map();
  function account(owner) {
    if (!owner) throw new Error('Session expired');
    if (!accounts.has(owner)) accounts.set(owner,{catalog:null, listFlight:null, snapshots:new Map(), flights:new Map()});
    return accounts.get(owner);
  }
  function remember(a,id,payload,version) {
    a.snapshots.delete(id);
    a.snapshots.set(id,{payload,version});
    while(a.snapshots.size>LIMIT) a.snapshots.delete(a.snapshots.keys().next().value);
  }
  async function list(owner,request,signal,{force=false}={}) {
    abortCheck(signal);
    const a=account(owner);
    if (!a.listFlight && (force || !a.catalog || now()-a.catalog.at>=LIST_TTL)) {
      a.listFlight=(async()=>{
        const result=await boundedRequest(request,{action:'shared-list'});
        if(!Array.isArray(result.rows)) throw new Error('Invalid shared timetable list.');
        if(accounts.get(owner)!==a) throw new Error('Session changed');
        a.catalog={rows:result.rows,canPublish:result.canPublish===true,at:now()};
        const allowed=new Map(result.rows.map(r=>[r.id,revision(r)]));
        for(const [id,entry] of a.snapshots) if(allowed.get(id)!==entry.version) a.snapshots.delete(id);
        return a.catalog;
      })().finally(()=>{a.listFlight=null;});
    }
    const result=await (a.listFlight||a.catalog);
    abortCheck(signal);
    if(accounts.get(owner)!==a) throw new Error('Session changed');
    return result;
  }
  async function read(owner,id,request,signal) {
    abortCheck(signal);
    const a=account(owner);
    const catalog=await list(owner,request,signal);
    const meta=catalog.rows.find(row=>row.id===id);
    if(!meta) throw new Error('Shared timetable unavailable.');
    const version=revision(meta), flightKey=JSON.stringify([id,version]);
    const stillAllowed=()=>accounts.get(owner)===a&&a.catalog?.rows.some(row=>row.id===id&&revision(row)===version);
    if(a.snapshots.get(id)?.version!==version&&!a.flights.has(flightKey)){
      const task=lock(owner,id,async()=>{
        if(!stillAllowed())throw new Error('Session or timetable access changed');
        let payload;
        try{
          const cached=await storage?.get(owner,id);
          if(cached&&now()-cached.at<SNAPSHOT_TTL&&now()>=cached.at){
            const candidate=validate(cached.payload);
            if(agrees(candidate,meta)&&(!cached.version||cached.version===version))payload=candidate;
          }
        }catch{/* Cache failures never prevent reading the server. */}
        if(!payload){
          const row=await boundedRequest(request,{action:'shared-read',id});
          if(row.id!==id) throw new Error('Invalid shared timetable version.');
          payload=validate(row.payload);
          if(!agrees(payload,meta))throw new Error('Shared timetable version changed.');
          if(stillAllowed()) {
            try{await storage?.put(owner,id,{at:now(),version,payload});}catch{/* quota/private mode */}
          }
        }
        if(!stillAllowed())throw new Error('Session or timetable access changed');
        remember(a,id,payload,version);
        return payload;
      }).finally(()=>a.flights.delete(flightKey));
      a.flights.set(flightKey,task);
    }
    const payload=await (a.flights.get(flightKey)||a.snapshots.get(id)?.payload);
    abortCheck(signal);
    if(!stillAllowed())throw new Error('Session or timetable access changed');
    return {id,payload};
  }
  function clear(){accounts.clear();return storage?.clear?.();}
  function invalidate(owner){const a=accounts.get(owner);if(a?.catalog)a.catalog.at=-Infinity;}
  function peek(owner){
    const a=accounts.get(owner);
    if(!a?.catalog||now()-a.catalog.at>=LIST_TTL||now()<a.catalog.at)return [];
    return a.catalog.rows.flatMap(row=>{const entry=a.snapshots.get(row.id);return entry?.version===revision(row)?[entry.payload]:[];});
  }
  return {list,read,clear,invalidate,peek};
}

const openDB=()=>new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB) return reject(new Error('IndexedDB unavailable'));
  const req=indexedDB.open('brian-private-timetable-cache-v1',1);
  req.onupgradeneeded=()=>{const store=req.result.createObjectStore('snapshots',{keyPath:['owner','id']});store.createIndex('ownerTime',['owner','at']);};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(new Error('IndexedDB blocked'));
});
async function transaction(mode,work) {
  const db=await openDB();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('snapshots',mode),store=tx.objectStore('snapshots');let result;
      tx.oncomplete=()=>resolve(result);
      tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Cache transaction failed'));
      work(store,value=>{result=value;});
    });
  }finally{db.close();}
}
export const indexedSnapshotStorage={
  get:(owner,id)=>transaction('readonly',(store,done)=>{const req=store.get([owner,id]);req.onsuccess=()=>done(req.result);}),
  put:(owner,id,value)=>transaction('readwrite',store=>{
    store.put({owner,id,...value});
    const range=IDBKeyRange.bound([owner,0],[owner,Number.MAX_SAFE_INTEGER]);
    let count=0;
    const req=store.index('ownerTime').openCursor(range,'prev');
    req.onsuccess=()=>{const c=req.result;if(!c)return;if(++count>LIMIT)c.delete();c.continue();};
  }),
  clear:()=>transaction('readwrite',store=>store.clear()),
};

