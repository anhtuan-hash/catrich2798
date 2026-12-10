import {useCallback,useEffect,useRef,useState} from 'react';
// Local synthesis only. Nothing plays before an explicit user action.
export function useHueAmbient(){
 const ref=useRef(null),[active,setActive]=useState(false),[mode,setMode]=useState('water'),[volume,setVolume]=useState(22),[error,setError]=useState(false);
 const stop=useCallback(()=>{const s=ref.current;ref.current=null;if(s){clearInterval(s.timer);s.ctx.close().catch(()=>{});}setActive(false);},[]);
 const play=useCallback(async(kind)=>{
   stop();setError(false);const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio){setError(true);return;}
   let ctx;try{ctx=new Audio();const master=ctx.createGain();master.gain.value=volume/100*.25;master.connect(ctx.destination);const s={ctx,master,timer:0};ref.current=s;await ctx.resume();if(ref.current!==s)return;
   if(kind==='water'||kind==='rain'){
     const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),data=buffer.getChannelData(0);let last=0;
     for(let i=0;i<data.length;i++){last=.97*last+.03*(Math.random()*2-1);data[i]=kind==='water'?last*3:Math.random()*2-1;}
     const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=kind==='water'?650:4200;source.connect(filter);filter.connect(master);source.start();
   }else{
     const tone=()=>{if(ref.current!==s||document.hidden)return;const t=ctx.currentTime;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(kind==='bell'?440:1700+Math.random()*650,t);if(kind==='birds')o.frequency.exponentialRampToValueAtTime(2300+Math.random()*800,t+.18);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(kind==='bell'?.34:.10,t+.055);g.gain.exponentialRampToValueAtTime(.001,t+(kind==='bell'?2.8:.35));o.connect(g);g.connect(master);o.start(t);o.stop(t+(kind==='bell'?3:.4));};
     tone();s.timer=setInterval(tone,kind==='bell'?14000:2300);
   }setMode(kind);setActive(true);
   }catch{if(ref.current?.ctx===ctx)stop();else ctx?.close().catch(()=>{});setError(true);}
 },[stop,volume]);
 useEffect(()=>{const s=ref.current;if(s)s.master.gain.setTargetAtTime(volume/100*.25,s.ctx.currentTime,.12);},[volume]);
 useEffect(()=>{const sync=()=>{const s=ref.current;if(s){if(document.hidden)s.ctx.suspend().catch(()=>{});else s.ctx.resume().catch(()=>{});}};document.addEventListener('visibilitychange',sync);return()=>{document.removeEventListener('visibilitychange',sync);const s=ref.current;ref.current=null;if(s){clearInterval(s.timer);s.ctx.close().catch(()=>{});}};},[]);
 return {active,mode,volume,setVolume,error,play,stop};
}
