import React,{useState} from 'react';
import {readLocalUserProfile} from '../utils/userProfile.js';
import './AccountAvatar.css';

function safeAvatar(value){
 const url=String(value||'').trim();
 return /^(https?:\/\/|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(url)?url:'';
}
export function resolveAccountAvatar(user){
 if(!user)return '';
 const local=readLocalUserProfile(user);
 const localTime=Date.parse(local?.updatedAt||'')||0;
 const userTime=Date.parse(user.profileUpdatedAt||'')||0;
 // Respect an explicit deletion in the latest saved profile.
 if(local&&localTime>=userTime&&typeof local.avatarUrl==='string')return safeAvatar(local.avatarUrl);
 if(typeof user.avatarUrl==='string'&&user.profileUpdatedAt)return safeAvatar(user.avatarUrl);
 return safeAvatar(user.avatarUrl)||safeAvatar(user.avatar_url)||safeAvatar(user.user_metadata?.avatar_url)||safeAvatar(user.user_metadata?.picture)||safeAvatar(local?.avatarUrl);
}
function AvatarImage({src,fallback,photoOnly,className}){
 const [failed,setFailed]=useState(false);
 if(photoOnly&&(!src||failed))return null;
 return <span className={['av-account-avatar',className,src&&!failed?'has-photo':''].filter(Boolean).join(' ')} aria-hidden="true">
 {src&&!failed?<img src={src} alt="" decoding="async" onError={()=>setFailed(true)}/>:fallback}
 </span>;
}
export default function AccountAvatar({user,fallback='',photoOnly=false,className=''}){
 const src=resolveAccountAvatar(user);
 return <AvatarImage key={String(user?.id||user?.email||'')+'|'+src} src={src} fallback={fallback} photoOnly={photoOnly} className={className}/>;
}
