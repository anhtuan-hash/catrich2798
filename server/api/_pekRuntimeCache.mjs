// Vercel regional runtime cache; ciphertext only. Never cache authorization,
// publisher lists, personal archives or user/session credentials.
import crypto from 'node:crypto';
import {packSnapshot,unpackSnapshot} from './_pekDriveCache.mjs';
const TTL=6*60*60,MAX_ENCODED=1900000;
const scopeKey=(secret,id,meta)=>crypto.createHmac('sha256',secret).update(JSON.stringify([id,meta.week_id,meta.week_label,Date.parse(meta.exported_at)])).digest('hex');
export function createRuntimeSnapshotCache({cache,secret,log=event=>console.info('[pek-runtime]',event)}){
  const flights=new Map();
  if(!cache||!secret)return null;
  const cipherKey=crypto.createHmac('sha256',secret).update('pek-runtime-v3-cipher').digest('hex');
  const key=(id,meta)=>'pek-v3-'+scopeKey(secret,id,meta);
  async function get(id,meta){
    try{
      const value=await cache.get(key(id,meta));
      if(typeof value!=='string'||value.length>MAX_ENCODED){log('miss');return null;}
      const payload=unpackSnapshot(id,Buffer.from(value,'base64'),cipherKey);
      log('hit');return payload;
    }catch{log('read-fallback');return null;}
  }
  async function put(id,meta,payload){
    try{
      const value=packSnapshot(id,payload,cipherKey).toString('base64');
      if(value.length>MAX_ENCODED){log('oversize-skip');return;}
      await cache.set(key(id,meta),value,{ttl:TTL,name:'PEK shared encrypted snapshot'});
      log('write');
    }catch{log('write-fallback');}
  }
  async function coalesce(id,meta,load){
    const k=key(id,meta);
    if(flights.has(k)){log('coalesced');return flights.get(k);}
    const task=Promise.resolve().then(load).finally(()=>flights.delete(k));
    flights.set(k,task);return task;
  }
  return {get,put,coalesce};
}
let runtime;
export async function runtimeSnapshotCache(){
  if(process.env.VERCEL!=='1'||process.env.PEK_TIMETABLE_DRIVE_ENABLED==='false'||!process.env.GOOGLE_OAUTH_STATE_SECRET)return null;
  if(!runtime){
    try{
      const {getCache}=await import('@vercel/functions');
      runtime=createRuntimeSnapshotCache({cache:getCache(),secret:process.env.GOOGLE_OAUTH_STATE_SECRET});
    }catch{console.info('[pek-runtime] unavailable');return null;}
  }
  return runtime;
}
