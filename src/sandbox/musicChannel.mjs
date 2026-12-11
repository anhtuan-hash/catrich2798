// A narrowly scoped cross-origin playback channel; no URLs, credentials or data.
export const MUSIC_COMMAND='av-sandbox-music-command-v1';
export const MUSIC_STATE='av-sandbox-music-state-v1';
export function musicCommand(data){
 if(!data||data.type!==MUSIC_COMMAND)return null;
 if(!['sync','toggle','next','route','previous','shuffle','select','playlist'].includes(data.action))return null;
 if(data.action==='route'&&!['home','other'].includes(data.route))return null;
 if(data.action==='select'&&(!Number.isInteger(data.position)||data.position<0||data.position>=100))return null;
 return {action:data.action,route:data.action==='route'?data.route:undefined,...(data.action==='select'?{position:data.position}:{})};
}
export function musicState(data){
 if(!data||data.type!==MUSIC_STATE||typeof data.available!=='boolean'||typeof data.playing!=='boolean'||typeof data.blocked!=='boolean'||!Number.isInteger(data.count)||data.count<0||data.count>100)return null;
 const state={available:data.available,playing:data.playing,blocked:data.blocked,count:data.count};
 if(typeof data.shuffle==='boolean')state.shuffle=data.shuffle;
 if(Number.isInteger(data.currentIndex)&&data.currentIndex>=-1&&data.currentIndex<data.count)state.currentIndex=data.currentIndex;
 // Only bounded display labels cross the bridge. Never send file URLs or keys.
 if(typeof data.trackTitle==='string')state.trackTitle=data.trackTitle.slice(0,140);
 if(Array.isArray(data.playlist)&&data.playlist.length<=data.count&&data.playlist.every(t=>t&&typeof t.title==='string'))state.playlist=data.playlist.map((t,i)=>({title:t.title.slice(0,140),position:i}));
 return state;
}
