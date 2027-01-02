import React from 'react';
import useFocusSoundMixer from '../../components/BrianFocus/useFocusSoundMixer.js';
import {FOCUS_SOUNDS,FOCUS_SOUND_LABELS} from '../../components/BrianFocus/useFocusSoundscape.js';
export default function BrianOS3Soundscape({currentUser,language='vi'}){
 const mixer=useFocusSoundMixer(currentUser.id);
 return <div className="bos3-tools"><h2>Brian Soundscape</h2><p>Âm thanh môi trường từ bộ trộn gốc Brian Focus. Dừng âm thanh khi đóng cửa sổ.</p>
 <button onClick={()=>mixer.playing?mixer.stop():mixer.start()}>{mixer.playing?'Dừng':'Phát âm thanh'}</button>{mixer.error&&<p role="alert">{mixer.error}</p>}
 {FOCUS_SOUNDS.map(x=><label key={x}>{FOCUS_SOUND_LABELS[x][language==='en'?1:0]} <input type="range" min="0" max="100" value={mixer.levels[x]} onChange={e=>mixer.setLevel(x,+e.target.value)}/><span>{mixer.levels[x]}%</span></label>)}
 <label>Âm lượng tổng <input type="range" min="0" max="100" value={mixer.master} onChange={e=>mixer.setMaster(+e.target.value)}/><span>{mixer.master}%</span></label></div>
}
