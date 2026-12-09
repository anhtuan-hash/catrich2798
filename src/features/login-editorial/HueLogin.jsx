import React from 'react';
import { Menu } from 'lucide-react';
import './hue-login.css';

export function HueMasthead({ language }) {
  const [expanded, setExpanded] = React.useState(false);
  return <header className="hue-masthead">
    <a href="#/home" aria-label={language === 'vi' ? '@augustverse · Trang chủ' : '@augustverse · Home'}>
      <img src="/augustverse-mark.svg" width="50" height="54" alt="" />
      <span>@augustverse</span>
    </a>
    <button type="button" className="hue-nav-trigger" aria-controls="hue-site-navigation"
      aria-label={language === 'vi' ? 'Điều hướng' : 'Navigation'} aria-expanded={expanded}
      onClick={() => setExpanded(value => !value)}><Menu aria-hidden="true" size={20} /></button>
  </header>;
}

export function HueIllustration({ language }) {
  return <div className="hue-illustration">
    <img src="/assets/login-editorial/ngo-mon.webp" width="876" height="538" fetchPriority="high"
      alt={language === 'vi' ? 'Ngọ Môn, Huế qua tranh nét mực' : 'Ink drawing of the Meridian Gate in Huế'} />
  </div>;
}
