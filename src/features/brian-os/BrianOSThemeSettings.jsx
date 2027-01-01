import {requestBrianOSSpace} from './shortcut.mjs';
import React,{useState} from 'react';
import {Check,Palette,Sparkles} from 'lucide-react';
import {useBrianOSTheme} from './useBrianOSTheme.js';
import './brian-os-theme-settings.css';

export default function BrianOSThemeSettings({currentUser,language='vi'}){
 const vi=language==='vi';
 const [preference,save]=useBrianOSTheme(currentUser?.id);
 const [status,setStatus]=useState('');
 const options=[
  ['hue',vi?'Huế · Giao diện hiện tại':'Huế · Original',vi?'Bản sắc Augustophile nguyên bản':'Original Augustophile workspace'],
  ['liquid','Liquid Dimension',vi?'Kính lỏng tím ngọc trai':'Pearlescent liquid glass'],
  ['liquid-night','Liquid Night',vi?'Không gian kính lỏng tối dịu':'Soft dark liquid glass'],
 ];
 const change=next=>{setStatus(save(next)?(vi?'Đã lưu giao diện trên thiết bị này.':'Appearance saved on this device.'):(vi?'Không thể lưu trên trình duyệt này.':'This browser could not save your preference.'))};
 return <section className="bos-theme-settings" aria-labelledby="bos-theme-heading">
  <header className="bos-theme-settings-head"><span className="bos-theme-heading-icon"><Palette aria-hidden="true" size={21}/></span><div><h2 id="bos-theme-heading">{vi?'Giao diện Brian OS':'Brian OS appearance'}</h2><p>{vi?'Chọn giao diện cho không gian Brian OS. Không thay đổi các phân hệ.':'Choose your Brian OS workspace appearance. Your modules remain unchanged.'}</p></div></header>
  <fieldset className="bos-theme-options"><legend className="bos-theme-sr">{vi?'Chọn giao diện':'Choose appearance'}</legend>{options.map(([id,name,desc])=><label className="bos-theme-option" data-theme-option={id} key={id}>
   <input type="radio" name="brian-os-theme" value={id} checked={preference.theme===id} onChange={()=>change({...preference,theme:id})}/>
   <span className="bos-theme-swatch" aria-hidden="true">{id==='hue'?<><i/><i/><i/></>:<><i/><i/><i/><i/></>}</span>
   <span className="bos-theme-option-content"><strong>{name}</strong><small>{desc}</small></span>
   {preference.theme===id&&<span className="bos-theme-chosen" aria-hidden="true"><Check size={15}/></span>}
  </label>)}</fieldset>
  <label className="bos-theme-motion"><span className="bos-theme-motion-text"><Sparkles size={18} aria-hidden="true"/><span><strong>{vi?'Chuyển động kính 3D':'3D glass motion'}</strong><small>{vi?'Chỉ áp dụng cho Liquid Dimension và Liquid Night.':'Applies only to Liquid Dimension and Liquid Night.'}</small></span></span><input type="checkbox" checked={preference.motion} onChange={e=>change({...preference,motion:e.target.checked})}/></label>
  <div className="bos-theme-settings-footer"><span aria-live="polite" role="status">{status|| (vi?'Tùy chọn được lưu riêng theo tài khoản trên trình duyệt này.':'Preferences are saved per account on this browser.')}</span><span className="bos-theme-settings-links"><a href="#/brian-os?panel=widgets" onClick={e=>{e.preventDefault();requestBrianOSSpace("widgets")}}>{vi?'Cá nhân hóa nâng cao':'Advanced personalization'}</a><a href="#/brian-os" onClick={e=>{e.preventDefault();requestBrianOSSpace()}}>{vi?'Mở Brian OS':'Open Brian OS'}</a></span></div>
 </section>;
}
