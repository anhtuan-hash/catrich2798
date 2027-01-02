export const SPACES=['teaching','management','personal'];
export function openWindow(windows,id,space,z){
 const old=windows.find(w=>w.id===id);
 if(old)return windows.map(w=>w.id===id?{...w,space,min:false,z}:w);
 const offset=(windows.length%5)*20;
 return [...windows,{id,space,z,min:false,mode:'normal',x:24+offset,y:20+offset,width:960,height:690}];
}
export function clampRect(rect,bounds){
 const width=Math.min(Math.max(320,rect.width),Math.max(1,bounds.width));
 const height=Math.min(Math.max(260,rect.height),Math.max(1,bounds.height));
 return {...rect,width,height,x:Math.max(0,Math.min(rect.x,bounds.width-width)),y:Math.max(0,Math.min(rect.y,bounds.height-height))};
}
export function updateWindow(windows,id,patch){return windows.map(w=>w.id===id?{...w,...patch}:w);}
export function permittedWindows(windows,allowed){return windows.filter(w=>allowed(w.id));}
