import React from 'react';
import { HOMEROOM_TABS } from '../../data/homeroom.js';
import { isSubjectClass } from '../../utils/homeroomClassTypes.js';

export default function HomeroomApplicationShell({ active, language = 'vi', workspace, navigation, children }) {
  const vi = language === 'vi';
  const tab = HOMEROOM_TABS.find(item => item.key === active);
  const label = isSubjectClass(workspace) && active === 'classes' ? (vi ? 'Quản lý lớp' : 'Class management') : (vi ? tab?.titleVi : tab?.title);
  return <div className="hrs-shell" data-section={active}>
    <aside className="hrs-sidebar" aria-label={vi ? 'Điều hướng chủ nhiệm' : 'Homeroom navigation'}>{navigation}</aside>
    <div className="hrs-main">
      <header className="hrs-page-heading">
        <div><h2>{label || (vi ? 'Không gian chủ nhiệm' : 'Homeroom studio')}{active === 'attendance' ? <span className="hra-class-title"> {vi ? 'lớp' : 'class'} {workspace?.classProfile?.className || ''}</span> : null}</h2></div>
        {active !== 'overview' ? <span className="hrs-year">{workspace?.classProfile?.schoolYear || '—'}</span> : null}
      </header>
      {children}
    </div>
  </div>;
}
