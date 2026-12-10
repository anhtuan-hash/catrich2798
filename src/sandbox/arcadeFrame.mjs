// External gameplay is a separate origin, not an authenticated Augustverse API.
export function sandboxArcadeUrl(value){
 if(typeof value!=='string'||value.length>1024)return null;
 try{
  const url=new URL(value);
  if(url.origin!=='https://arcade.padlet.com'||url.username||url.password||!/^\/game\/[A-Za-z0-9_-]{1,150}\/?$/.test(url.pathname))return null;
  // Retain only the public game identifier; do not relay arbitrary query data.
  return 'https://arcade.padlet.com'+url.pathname.replace(/\/$/,'')+'?embed=1';
 }catch{return null;}
}
export const SANDBOX_ARCADE_PERMISSIONS='allow-scripts allow-same-origin allow-pointer-lock allow-presentation';
