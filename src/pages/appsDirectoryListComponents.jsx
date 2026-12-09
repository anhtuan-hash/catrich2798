import { BookmarkButton, FolderGlyph } from '../components/ui/AugustverseUI.jsx';
import React from 'react';
import { ChevronRight, EyeOff, LockKeyhole, Pin, PinOff, Star, Pencil, Trash2 } from 'lucide-react';
import PermissionRequestButton from '../components/PermissionRequestButton.jsx';
import FlatAppIcon from '../components/FlatAppIcon.jsx';
import { getAppDesignProfile } from '../data/designProfiles.js';
import { launcherItemId, launcherNavId } from '../utils/launcherPreferences.js';
import {
  copy,
  defaultGroupOf,
  descOf,
  launch,
  lockedFor,
  permissionFor,
  shortDesc,
  targetFor,
  titleOf,
} from './appsDirectoryData.js';

const SPECIAL_BADGES = {
  homeroom: { vi: 'Nổi bật', en: 'Featured', tone: 'featured' },
  'thpt-practice-hub': { vi: 'Nổi bật', en: 'Featured', tone: 'featured' },
  educaplay: { vi: 'Nổi bật', en: 'Featured', tone: 'featured' },
  h5p: { vi: 'Thiết yếu', en: 'Essential', tone: 'essential' },
  'hidden-apps-folder': { vi: 'Thiết yếu', en: 'Essential', tone: 'essential' },
};

function badgeFor(item) {
  if (!item) return null;
  if (item.badge && typeof item.badge === 'object') return item.badge;
  if (item.isHiddenFolder) return SPECIAL_BADGES['hidden-apps-folder'];
  if (item.shared) return { vi: 'Dùng chung', en: 'Shared', tone: 'shared' };
  return SPECIAL_BADGES[item.slug] || null;
}

export default function AppListRow({
  item,
  language,
  currentUser,
  editMode,
  config,
  groupOptions,
  onTogglePin,
  onToggleHidden,
  onToggleNav,
  onAssignGroup,
  onDragStart,
  onDrop,
  onRename,
  onDelete,
  observerOpen = null,
}) {
  const t = copy[language] || copy.vi;
  const profile = getAppDesignProfile(item.slug);
  const locked = observerOpen ? false : lockedFor(item, currentUser);
  const permissionId = permissionFor(item);
  const itemId = launcherItemId(item);
  const navId = launcherNavId(item);
  const hidden = config.hidden.includes(itemId);
  const pinned = config.pinned.includes(itemId);
  const inNav = config.nav.includes(navId);
  const groupId = config.assignments[itemId] || defaultGroupOf(item);
  const itemTitle = titleOf(item, language);
  const description = shortDesc(item, language) || descOf(item, language) || '';
  const badge = badgeFor(item);
  const featured = badge?.tone === 'featured';
  const badgeText = badge ? (language === 'vi' ? (badge.vi || badge.labelVi || badge.label) : (badge.en || badge.label || badge.labelVi)) : '';

  const openItem = (event) => {
    if (locked || editMode) return;
    if (observerOpen) { observerOpen(item); return; }
    launch(targetFor(item), itemTitle, profile.accent, event.currentTarget);
  };

  return (
    <article
      className={`editorial-app-card ${item.shared ? 'is-shared' : ''} ${locked ? 'is-locked' : ''} ${hidden ? 'is-hidden' : ''} ${editMode ? 'is-editing' : ''}`}
      style={{ '--app-accent': profile.accent, '--app-soft': profile.soft, '--app-ink': profile.ink }}
      draggable={editMode}
      onDragStart={(event) => onDragStart?.(event, itemId)}
      onDragOver={(event) => { if (editMode) event.preventDefault(); }}
      onDrop={(event) => onDrop?.(event, itemId)}
      data-launcher-item={itemId}
      data-app-pinned={pinned ? 'true' : 'false'}
      data-app-nav={inNav ? 'true' : 'false'}
      data-app-shared={item.shared ? 'true' : 'false'}
      data-app-featured={featured ? 'true' : 'false'}
    >
      <button
        type="button"
        className="editorial-app-card-main"
        onClick={openItem}
        aria-label={`${locked ? (language === 'vi' ? 'Cần quyền truy cập' : 'Access required') : t.open}: ${itemTitle}`}
        aria-disabled={locked || editMode ? 'true' : 'false'}
        disabled={editMode}
      >
        <span className="editorial-app-card-top">
          <span className="editorial-app-card-icon" aria-hidden="true">
            {item.isHiddenFolder ? <FolderGlyph/> : item.shared ? <span>{item.icon || '🎮'}</span> : <FlatAppIcon type={profile.icon} slug={item.slug} />}
          </span>
          <span className="editorial-app-card-top-actions">
            {badgeText ? <span className={`editorial-app-card-badge is-${badge.tone || 'default'}`}>{badgeText}</span> : null}
            <span className={`editorial-app-card-favorite ${pinned ? 'is-pinned' : ''}`} aria-hidden="true">{pinned ? '★' : '☆'}</span>
          </span>
        </span>
        <strong className="editorial-app-card-title">{itemTitle}</strong>
        <small className="editorial-app-card-description">{description}</small>
        <span className="editorial-app-card-cta" aria-hidden="true">
          {locked ? <><LockKeyhole /><b>{language === 'vi' ? 'Cần quyền' : 'Access'}</b></> : <><b>{language === 'vi' ? 'Mở ứng dụng' : 'Open app'}</b><ChevronRight /></>}
        </span>
      </button>

      {onRename && !item.isHiddenFolder && <button type="button" className="av-app-rename" aria-label={`${language === 'vi' ? 'Đổi tên' : 'Rename'}: ${itemTitle}`} title={language === 'vi' ? 'Đổi tên' : 'Rename'} onClick={() => onRename(item)}><Pencil size={15}/></button>}

      {onDelete && !item.isHiddenFolder && <button type="button" className="av-app-rename av-app-delete-icon" aria-label={`${language === 'vi' ? 'Xóa ứng dụng' : 'Delete app'}: ${itemTitle}`} title={language === 'vi' ? 'Xóa ứng dụng' : 'Delete app'} onClick={() => onDelete(item)}><Trash2 size={15}/></button>}

      {locked && permissionId && !editMode ? (
        <div className="editorial-app-card-permission">
          <PermissionRequestButton currentUser={currentUser} permissionId={permissionId} item={item} language={language} compact className="request-access-btn" label={language === 'vi' ? `Yêu cầu quyền cho ${itemTitle}` : `Request access to ${itemTitle}`} />
        </div>
      ) : null}

      {editMode && !item.isHiddenFolder ? (
        <div className="editorial-app-card-admin" role="group" aria-label={`${t.customize}: ${itemTitle}`}>
          <BookmarkButton checked={pinned} onClick={() => onTogglePin(itemId)} label={pinned ? t.unpin : t.pin}><span>{pinned ? t.unpin : t.pin}</span></BookmarkButton>
          <button type="button" className={hidden ? 'active danger' : ''} onClick={() => onToggleHidden(itemId, navId)} title={hidden ? t.show : t.hide}><EyeOff /><span>{hidden ? t.show : t.hide}</span></button>
          <button type="button" className={inNav ? 'active' : ''} onClick={() => onToggleNav(navId)} title={inNav ? t.navOff : t.navOn}><Star /><span>{inNav ? t.navOff : t.navOn}</span></button>
          <label><span>{t.group}</span><select value={groupId} onChange={(event) => onAssignGroup(itemId, event.target.value)} aria-label={t.group}>{groupOptions.map((option) => <option key={option.id} value={option.id}>{language === 'vi' ? option.labelVi : option.label}</option>)}</select></label>
        </div>
      ) : null}
    </article>
  );
}
