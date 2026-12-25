// Shared by Dashboard, modal and full-page timetable. The catalog is the
// server's authorization check; persistent snapshots are never read before it.
export const LIST_TTL = 120_000;
const SNAPSHOT_TTL = 24 * 60 * 60_000;
const LIMIT = 8;
function abortCheck(signal) {
  if (signal?.aborted) throw signal.reason || new Error('Cancelled');
}
export function createSharedCache({storage, now=Date.now, validate=x=>x}={}) {
  const accounts = new Map();
  function account(owner) {
    if (!owner) throw new Error('Session expired');
    if (!accounts.has(owner)) accounts.set(owner,{catalog:null, listFlight:null, snapshots:new Map(), flights:new Map()});
    return accounts.get(owner);
  }
  function remember(a,id,payload) {
    a.snapshots.delete(id);
    a.snapshots.set(id,payload);
    while(a.snapshots.size>LIMIT) a.snapshots.delete(a.snapshots.keys().next().value);
  }
  async function list(owner,request,signal,{force=false}={}) {
    abortCheck(signal);
    const a=account(owner);
    if (!a.listFlight && (force || !a.catalog || now()-a.catalog.at>=LIST_TTL)) {
      a.listFlight=(async()=>{
        const result=await request({action:'shared-list'});
        if(!Array.isArray(result.rows)) throw new Error('Invalid shared timetable list.');
        if(accounts.get(owner)!==a) throw new Error('Session changed');
        a.catalog={rows:result.rows,canPublish:result.canPublish===true,at:now()};
        const allowed=new Set(result.rows.map(r=>r.id));
        for(const id of a.snapshots.keys()) if(!allowed.has(id)) a.snapshots.delete(id);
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
    if(!catalog.rows.some(row=>row.id===id)) throw new Error('Shared timetable unavailable.');
    if(!a.snapshots.has(id) && !a.flights.has(id)){
      const task=(async()=>{
        let payload;
        try{
          const cached=await storage?.get(owner,id);
          if(cached && now()-cached.at<SNAPSHOT_TTL && now()>=cached.at) payload=validate(cached.payload);
        }catch{/* Cache failures never prevent reading the server. */}
        if(!payload){
          const row=await request({action:'shared-read',id});
          if(row.id!==id) throw new Error('Invalid shared timetable version.');
          payload=validate(row.payload);
          if(accounts.get(owner)===a) {
            try{await storage?.put(owner,id,{at:now(),payload});}catch{/* quota/private mode */}
          }
        }
        if(accounts.get(owner)!==a || !a.catalog?.rows.some(row=>row.id===id)) throw new Error('Session or timetable access changed');
        remember(a,id,payload);
        return payload;
      })().finally(()=>a.flights.delete(id));
      a.flights.set(id,task);
    }
    const payload=await (a.flights.get(id)||a.snapshots.get(id));
    abortCheck(signal);
    if(accounts.get(owner)!==a || !a.catalog?.rows.some(row=>row.id===id)) throw new Error('Session or timetable access changed');
    return {id,payload};
  }
  function clear(){accounts.clear();return storage?.clear?.();}
  function invalidate(owner){const a=accounts.get(owner);if(a?.catalog)a.catalog.at=-Infinity;}
  return {list,read,clear,invalidate};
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
