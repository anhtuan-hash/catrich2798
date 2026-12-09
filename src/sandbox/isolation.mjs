// Deliberately no production credentials or production writes.
export const PARENT_ORIGINS=Object.freeze(['https://esl-brian.vercel.app','https://esl-pek.vercel.app']);
export const SANDBOX_ORIGIN='https://augustverse-admin-sandbox.vercel.app';
export const SEED_EVENT='av-sandbox-seed-v1';
export const READY_EVENT='av-sandbox-ready-v1';
export const LOADED_EVENT='av-sandbox-loaded-v1';
export const CLOSED_EVENT='av-sandbox-closed-v1';
export const PROTOCOL_VERSION=2;
export const MAX_SEED_BYTES=12*1024*1024;
export const SIM_ID='offline-demo-admin';
const blocked=/^\/(?:api|rest\/v1|auth\/v1|storage\/v1|functions\/v1|realtime\/v1)(?:\/|$)/i;
export function allowedRequest(raw,method='GET',origin=SANDBOX_ORIGIN){
  try{
    const url=new URL(raw,origin);
    const normalizedPath=decodeURIComponent(url.pathname).replace(/\\/g,'/').replace(/\/{2,}/g,'/');
    return url.origin===origin&&['GET','HEAD'].includes(String(method).toUpperCase())&&!blocked.test(normalizedPath);
  }catch{return false;}
}
export function trustedSeedEvent(event,parent,origin,nonce){
  return Boolean(origin===SANDBOX_ORIGIN&&parent&&event.source===parent&&PARENT_ORIGINS.includes(event.origin)&&event.data?.type===SEED_EVENT&&event.data?.protocol===PROTOCOL_VERSION&&typeof nonce==='string'&&nonce.length>=16&&event.data?.nonce===nonce);
}
export function trustedChildEvent(event,child,nonce,type){
  return Boolean(child&&event.source===child&&event.origin===SANDBOX_ORIGIN&&event.data?.type===type&&event.data?.protocol===PROTOCOL_VERSION&&typeof nonce==='string'&&nonce.length>=16&&event.data?.nonce===nonce);
}
export function validateSeed(seed){
  if(!seed||seed.version!==1||!Array.isArray(seed.homeroom)||!Array.isArray(seed.gradebook)||seed.homeroom.length>30||seed.gradebook.length>30)throw Error('Invalid sandbox snapshot');
  if(new TextEncoder().encode(JSON.stringify(seed)).length>MAX_SEED_BYTES)throw Error('Snapshot too large');
  for(const workspace of [...seed.homeroom,...seed.gradebook]){
    if(!workspace||typeof workspace.id!=='string'||!workspace.classProfile?.className||!Array.isArray(workspace.students))throw Error('Invalid workspace');
  }
  return seed;
}
export function simulatedUser(){
  return {id:SIM_ID,authId:SIM_ID,role:'admin',name:'Nguyễn Anh Tuấn',school:'Pétrus Ký',email:'demo.admin@brianenglish.local',approved:true,permissions:{mode:'all',allowed:[]},provider:'offline-demo',demo:true,sandbox:true};
}

// Storage facade deliberately scoped to the lifetime of the isolated document.
// The actual application's storage calls keep working without writing student
// copies to persistent localStorage or sessionStorage.
export function createEphemeralStorage(){
  const entries=new Map();
  const methods={
    getItem:key=>entries.has(String(key))?entries.get(String(key)):null,
    setItem:(key,value)=>entries.set(String(key),String(value)),
    removeItem:key=>entries.delete(String(key)),
    clear:()=>entries.clear(),
    key:index=>Array.from(entries.keys())[Number(index)]??null
  };
  const target=Object.create(null);
  return new Proxy(target,{
    get(_target,key){
      if(key==='length')return entries.size;
      if(key===Symbol.toStringTag)return 'Storage';
      if(Object.hasOwn(methods,key))return methods[key];
      return typeof key==='string'?entries.get(key):undefined;
    },
    set(_target,key,value){
      if(typeof key!=='string'||key==='length'||Object.hasOwn(methods,key))return false;
      entries.set(key,String(value));return true;
    },
    deleteProperty(_target,key){entries.delete(String(key));return true;},
    ownKeys(){return Array.from(entries.keys());},
    has(_target,key){return key==='length'||Object.hasOwn(methods,key)||entries.has(key);},
    getOwnPropertyDescriptor(_target,key){
      if(entries.has(key))return {value:entries.get(key),enumerable:true,configurable:true,writable:true};
    }
  });
}
export function installEphemeralStorage(target){
  // Fail closed if either browser storage surface cannot be overridden.
  const local=createEphemeralStorage(),session=createEphemeralStorage();
  Object.defineProperty(target,'localStorage',{value:local,configurable:false,writable:false});
  Object.defineProperty(target,'sessionStorage',{value:session,configurable:false,writable:false});
  if(target.localStorage!==local||target.sessionStorage!==session)throw Error('Ephemeral storage unavailable');
  return {local,session};
}
