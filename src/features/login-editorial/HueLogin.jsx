import React from 'react';
import { Building2, GraduationCap, Landmark, Menu, Phone, ShieldCheck } from 'lucide-react';
import './hue-login.css';

const teacherName = 'Nguyễn Anh Tuấn';
const profile = [
  [Landmark, 'Pétrus Ký Primary and Secondary School'],
  [GraduationCap, 'Head of the English Department'],
  [Phone, '0339 270798', 'tel:0339270798'],
  [Building2, 'Cambridge English Exam Centre VN070'],
  [ShieldCheck, 'Speaking Examiner for Cambridge English Qualifications'],
];
const qualifications = [
  'BA in English Language',
  'Postgraduate Diploma in Educational Management and Leadership (UK)',
  'Master’s in TESOL',
  'Master’s in Educational Management',
  'Master’s in English Language Studies (in progress)',
];

export function HueMasthead({ language }) {
  const [expanded, setExpanded] = React.useState(false);
  return <header className="hue-masthead">
    <a href="#/home" aria-label={language === 'vi' ? '@brianverse · Trang chủ' : '@brianverse · Home'}>
      <img src="/brian-english-brand-mark.png" width="50" height="54" alt="" />
      <span>@brianverse</span>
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

export function HueFooter({ onPortfolio, triggerRef }) {
  return <footer className="hue-footer" lang="en" aria-label="Brian English">
    <div className="hue-footer-grid">
      <div className="hue-partners">
        <img src="/assets/login-editorial/partners/so-gddt-tphcm.jpg" width="299" height="300" alt="Sở Giáo dục và Đào tạo Thành phố Hồ Chí Minh" />
        <img src="/assets/login-editorial/partners/petrus-ky.webp" width="421" height="512" alt="Pétrus Ký School" />
        <img className="hue-cambridge-crest" src="/assets/login-editorial/partners/cambridge-crest.png" width="320" height="320" alt="University of Cambridge" />
      </div>
      <section className="hue-profile">
        <h2>Mr {teacherName}</h2>
        <ul>{profile.map(([Icon, text, href]) => <li key={text}>
          <Icon aria-hidden="true" strokeWidth={1.8} />
          {href ? <a href={href}>{text}</a> : <span>{text}</span>}
        </li>)}</ul>
      </section>
      <section className="hue-qualifications">
        <h2>Academic Qualifications</h2>
        <ul>{qualifications.map(text => <li key={text}>{text}</li>)}</ul>
      </section>
    </div>
    <div className="hue-credit"><button type="button" ref={triggerRef} onClick={onPortfolio} aria-haspopup="dialog">
      Designed &amp; developed by <strong>{teacherName}</strong>
    </button></div>
  </footer>;
}
