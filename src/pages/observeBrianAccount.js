import {createClient} from '@supabase/supabase-js';
import {supabase} from '../utils/supabase.js';
export const OBSERVE_PILOT='35085699-8cc0-4e2e-a24a-2d65c8fc2413';
export const OBSERVE_HOST='esl-brian.vercel.app';
const OBSERVE_URL='https://iobggylkrwnjjziusgyn.supabase.co';
const KEY='sb_publishable_z-A2OccSdkqU-wMTk0x7nQ_FDKzI3jc';
const EDGE=OBSERVE_URL+'/functions/v1/observe-brian-production';
export async function brianToken(id){
 if(window.location.hostname!==OBSERVE_HOST||!supabase||id!==OBSERVE_PILOT)throw Error('Vui lòng đăng nhập Brian được cấp quyền Soft Launch.');
 const {data,error}=await supabase.auth.getSession();
 if(error||data?.session?.user?.id!==id||!data.session.access_token)throw Error('Phiên Brian đã thay đổi. Vui lòng đăng nhập lại.');
 return data.session.access_token;
}
export async function identifyBrian(id){
 const token=await brianToken(id);
 const response=await fetch(EDGE+'?path=session',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token},cache:'no-store',redirect:'error'});
 const data=await response.json();
 if(!response.ok)throw Error(data.message||'Không thể xác minh tài khoản Brian.');
 if(data.id!==id||data.role!=='leader'||data.member!==true)throw Error('Thông tin tài khoản không hợp lệ.');
 await brianToken(id);
 return data;
}
// Guard bridge operations against sign-out, rapid account switching, and iframe replacement.
// A delayed cloud response must never restore another account's local workspace.
export async function withCurrentFrame(frame,id,isActive,operation){
 const target=frame.current?.contentWindow;
 const guard=async()=>{
  if(!target||!isActive()||frame.current?.contentWindow!==target)throw Error('Không gian làm việc đã thay đổi. Vui lòng mở lại Observe.');
  await brianToken(id);
  if(!isActive()||frame.current?.contentWindow!==target)throw Error('Không gian làm việc đã thay đổi. Vui lòng mở lại Observe.');
 };
 await guard();
 const result=await operation({current:{contentWindow:target}});
 await guard();
 return result;
}
export function observeClient(id){
 if(window.location.hostname!==OBSERVE_HOST||id!==OBSERVE_PILOT)return null;
 return createClient(OBSERVE_URL,KEY,{accessToken:()=>brianToken(id),global:{fetch:async(input,init)=>{
  const req=new Request(input,init),url=new URL(req.url);
  if(url.origin!==OBSERVE_URL||!/^\/(rest\/v1|storage\/v1)\//.test(url.pathname))throw Error('Observe chỉ kết nối kho dữ liệu Brian Observe.');
  const target=new URL(EDGE);target.searchParams.set('path',decodeURIComponent(url.pathname));
  for(const [key,val] of url.searchParams)if(key!=='path')target.searchParams.append(key,val);
  const headers=new Headers(req.headers);headers.set('Authorization','Bearer '+await brianToken(id));headers.set('apikey',KEY);
  return fetch(target,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:await req.arrayBuffer(),signal:req.signal,cache:'no-store',redirect:'error'});
 }}});
}
export {supabase};

