// Deliberately no production credentials or production writes.
export const PARENT_ORIGINS=Object.freeze(['https://esl-brian.vercel.app','https://esl-pek.vercel.app']);
export const SANDBOX_ORIGIN='https://augustverse-admin-sandbox.vercel.app';
export const SEED_EVENT='av-sandbox-seed-v1';
export const READY_EVENT='av-sandbox-ready-v1';
export const MAX_SEED_BYTES=4*1024*1024;
export const SIM_ID='offline-demo-admin';
const blocked=/^\/(?:api|rest\/v1|auth\/v1|storage\/v1|functions\/v1|realtime\/v1)(?:\/|$)/i;
export function allowedRequest(raw,method='GET',origin=SANDBOX_ORIGIN){
  try{
    const url=new URL(raw,origin);
    return url.origin===origin&&['GET','HEAD'].includes(String(method).toUpperCase())&&!blocked.test(url.pathname);
  }catch{return false;}
}
export function trustedSeedEvent(event,parent,origin){
  return origin===SANDBOX_ORIGIN&&parent&&event.source===parent&&PARENT_ORIGINS.includes(event.origin)&&event.data?.type===SEED_EVENT;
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
