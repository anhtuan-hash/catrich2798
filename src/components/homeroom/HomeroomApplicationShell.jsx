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
        <div><div className="hrs-kicker">{vi ? 'QUẢN LÝ LỚP' : 'CLASS MANAGEMENT'} <span aria-hidden="true">/</span> {workspace?.classProfile?.className || '—'}</div>
          <h2>{label || (vi ? 'Không gian chủ nhiệm' : 'Homeroom studio')}</h2></div>
        <span className="hrs-year">{workspace?.classProfile?.schoolYear || '—'}</span>
      </header>
      {children}
    </div>
  </div>;
}
