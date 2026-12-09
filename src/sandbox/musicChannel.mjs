// A narrowly scoped cross-origin playback channel; no URLs, credentials or data.
export const MUSIC_COMMAND='av-sandbox-music-command-v1';
export const MUSIC_STATE='av-sandbox-music-state-v1';
export function musicCommand(data){
 if(!data||data.type!==MUSIC_COMMAND)return null;
 if(!['sync','toggle','next','route'].includes(data.action))return null;
 if(data.action==='route'&&!['home','other'].includes(data.route))return null;
 return {action:data.action,route:data.action==='route'?data.route:undefined};
}
export function musicState(data){
 if(!data||data.type!==MUSIC_STATE||typeof data.available!=='boolean'||typeof data.playing!=='boolean'||typeof data.blocked!=='boolean'||!Number.isInteger(data.count)||data.count<0||data.count>100)return null;
 return {available:data.available,playing:data.playing,blocked:data.blocked,count:data.count};
}
