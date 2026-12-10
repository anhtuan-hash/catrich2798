import { getAppDesignProfile } from '../data/designProfiles.js';
import { getRoutePermissionId, getToolPermissionId, hasRouteAccess, hasToolAccess } from '../utils/permissions.js';
import { launchRoute } from '../utils/navigation.js';
import { ROUTE_APP_SHORTCUTS } from '../data/appVisibilityRegistry.js';

export const APP_ORDER = [
  'hidden-apps-vault', 'workspace-studio', 'gradebook-studio', 'assessment-core', 'lesson-check-studio', 'thpt-practice-hub', 'resource-library-hub', 'textlab-activities',
  'photo-slideshow', 'news-reader', 'vietnam-tax', 'textcare', 'student-practice',
  'ttcm-hub', 'homeroom-hub', 'admin-hub',
];
export const ROUTE_APPS = [...ROUTE_APP_SHORTCUTS, {slug:'workspace-studio',route:'workspace',icon:'WS',tone:'blue',title:'Workspace Studio',titleVi:'Không gian làm việc',desc:'Personal local-first workspace',descVi:'Tài liệu, ghi chú, dự án và nhật ký cá nhân',status:'Local first',statusVi:'Google Drive · Local first',group:'Management',groupVi:'Quản lý'}];

export const copy = {
  vi: {
    brand: '@augustverse', kicker: 'Creative App Directory', titleA: 'cửa sổ', titleB: 'ứng dụng', titleC: 'sáng tạo',
    subtitle: 'Khám phá, sắp xếp và mở nhanh toàn bộ công cụ dạy học trong một không gian trực quan, gọn gàng và đồng nhất.',
    open: 'Mở ứng dụng', locked: 'Cần quyền', aiOn: 'Hệ thống sẵn sàng', aiOff: 'Cài AI', role: 'Vai trò', total: 'Công cụ',
    browse: 'Duyệt ứng dụng', browseHint: 'Xem toàn bộ công cụ', pinned: 'Ứng dụng đã ghim', flow: 'Các ứng dụng yêu thích được truy cập nhanh tại đây.',
    customize: 'Tùy biến launcher', finish: 'Thoát chỉnh sửa', save: 'Lưu thay đổi', reset: 'Khôi phục mặc định', all: 'Tất cả', hidden: 'Đã ẩn',
    addGroup: 'Tạo nhóm ứng dụng', groupName: 'Tên nhóm mới', create: 'Tạo nhóm',
    dragHint: 'Kéo thẻ để sắp xếp · dùng các nút trên thẻ để ghim, ẩn, đưa lên thanh điều hướng hoặc đổi nhóm.',
    pin: 'Ghim', unpin: 'Bỏ ghim', hide: 'Ẩn', show: 'Hiện', navOn: 'Đưa lên thanh điều hướng', navOff: 'Gỡ khỏi thanh điều hướng', group: 'Nhóm',
    saved: 'Đã lưu và đồng bộ cấu hình launcher toàn hệ thống.', savedLocal: 'Đã lưu trên thiết bị. Hãy chạy migration launcher để đồng bộ toàn hệ thống.',
    saving: 'Đang lưu…', navLimit: 'Thanh điều hướng tối đa 12 mục.', empty: 'Chưa có ứng dụng phù hợp.',
    search: 'Tìm ứng dụng', searchPlaceholder: 'Tìm theo tên hoặc chức năng…', density: 'Mật độ', comfortable: 'Thoáng', compact: 'Gọn',
    command: 'Tìm nhanh toàn hệ thống', noSearch: 'Không có ứng dụng phù hợp với từ khóa.',
    launcherStyleTitle: 'Tùy biến launcher', launcherStyleHint: 'Chọn cách các ứng dụng đã ghim xuất hiện trong launcher.',
    radialLauncher: 'Launcher tròn', radialLauncherDesc: 'Ứng dụng được sắp xếp quanh một dock tròn, rõ ràng và dễ chọn.',
    waterLauncher: 'Hộp nước', waterLauncherDesc: 'Ứng dụng nổi và chuyển động nhẹ bên trong một hộp nước mềm mại.',
    chooseStyle: 'Chọn kiểu này', selectedStyle: 'Đang sử dụng', previewTitle: 'Không gian ứng dụng', previewHint: 'Mọi công cụ ở đúng vị trí bạn cần.',
    ready: 'Sẵn sàng', pinnedLabel: 'Đã ghim', navLabel: 'Điều hướng',
    nav: { home: 'Trang chủ', apps: 'Ứng dụng', admin: 'Quản trị' },
  },
  en: {
    brand: '@augustverse', kicker: 'Creative App Directory', titleA: 'creative', titleB: 'app', titleC: 'windows',
    subtitle: 'Discover, organize and launch every teaching tool from one polished, consistent workspace.',
    open: 'Open app', locked: 'Locked', aiOn: 'AI ready', aiOff: 'Set up AI', role: 'Role', total: 'Tools',
    browse: 'Browse apps', browseHint: 'View every tool', pinned: 'Pinned apps', flow: 'Favorite apps stay within quick reach.',
    customize: 'Customize launcher', finish: 'Exit editor', save: 'Save changes', reset: 'Restore defaults', all: 'All', hidden: 'Hidden',
    addGroup: 'Create app group', groupName: 'New group name', create: 'Create group',
    dragHint: 'Drag cards to reorder. Use card controls to pin, hide, add to navigation or move between groups.',
    pin: 'Pin', unpin: 'Unpin', hide: 'Hide', show: 'Show', navOn: 'Add to navigation', navOff: 'Remove from navigation', group: 'Group',
    saved: 'Launcher configuration saved and synced.', savedLocal: 'Saved on this device. Run the launcher migration for system-wide sync.',
    saving: 'Saving…', navLimit: 'The navigation supports up to 12 items.', empty: 'No apps are available yet.',
    search: 'Search apps', searchPlaceholder: 'Search by name or function…', density: 'Density', comfortable: 'Comfortable', compact: 'Compact',
    command: 'Search the whole system', noSearch: 'No app matches this search.',
    launcherStyleTitle: 'Customize launcher', launcherStyleHint: 'Choose how pinned apps appear in the launcher.',
    radialLauncher: 'Circular launcher', radialLauncherDesc: 'Apps orbit a circular dock for a clear, playful launcher.',
    waterLauncher: 'Water box', waterLauncherDesc: 'Apps float gently inside a soft liquid container.',
    chooseStyle: 'Use this style', selectedStyle: 'In use', previewTitle: 'App workspace', previewHint: 'Every tool, exactly where you need it.',
    ready: 'Ready', pinnedLabel: 'Pinned', navLabel: 'Navigation',
    nav: { home: 'Home', apps: 'Apps', admin: 'Admin' },
  },
};

export function titleOf(item, language) { return language === 'vi' ? item.titleVi || item.title : item.title; }
export function descOf(item, language) { return language === 'vi' ? item.descVi || item.desc : item.desc; }
export function statusOf(item, language) {
  if (item?.shared || item?.externalUrl) return language === 'vi' ? item.statusVi || item.status || 'Ứng dụng' : item.status || item.statusVi || 'Application';
  const profile = getAppDesignProfile(item.slug);
  return language === 'vi' ? profile.styleVi || item.statusVi || item.status : profile.style || item.status;
}
export function shortDesc(item, language) {
  const vi = {
    'gradebook-studio': 'Sổ điểm độc lập cho mọi giáo viên, có Excel và PDF.',
    'lesson-check-studio': 'Dán iframe/HTML và lưu thành từng hoạt động dạy học.',
'textlab-activities': '18 hoạt động tương tác từ văn bản.', textcare: 'Chuẩn hoá văn bản hành chính.',
    'news-reader': 'Tin giáo dục Việt Nam và báo tiếng Anh.',
    'vietnam-tax': 'Thuế TNCN, bảo hiểm và lương Net 2026.', 'student-practice': 'Bài luyện có chấm điểm.', 'homeroom-hub': 'Học sinh, điểm danh và rèn luyện.',
    'resource-library-hub': 'Kho học liệu dùng chung trên Drive TTCM.', 'admin-hub': 'Người dùng, quyền, cấu hình.',
  };
  const en = {
    'gradebook-studio': 'Independent teacher gradebook with Excel and PDF reports.',
    'lesson-check-studio': 'Paste iframe/HTML and save each item as a teaching activity.',
'textlab-activities': '18 interactive activities from text.', textcare: 'Clean official documents.',
    'news-reader': 'Vietnam education and English news.',
    'vietnam-tax': 'Vietnam PIT, insurance and 2026 net salary.', 'student-practice': 'Scored learner practice.', 'homeroom-hub': 'Students, attendance and conduct.',
    'resource-library-hub': 'Shared department Drive resources.', 'admin-hub': 'Users and permissions.',
  };
  return (language === 'vi' ? vi[item.slug] : en[item.slug]) || descOf(item, language);
}
export function targetFor(item) {
  if (item?.externalUrl) return item.externalUrl;
  return item.route ? `#/${item.route}` : `#/tool/${item.slug}`;
}
export function launch(target, label, color, sourceEl = null) {
  const href = String(target || '').trim();
  if (/^https?:\/\//i.test(href)) {
    if (typeof window !== 'undefined') {
      const url = new URL(href);
      if (url.origin === window.location.origin && url.hash.startsWith('#/')) { launchRoute({target:url.hash,label,color,sourceEl}); return; }
      window.dispatchEvent(new CustomEvent('bes-launcher-inline-app', {detail:{href:url.href,label:String(label||url.hostname)}}));
    }
    sourceEl?.blur?.();
    return;
  }
  launchRoute({ target: href, label, color: color || '#191515', sourceEl });
}
export function navLaunch(route, label, color, sourceEl) { launch(route.startsWith('#/') ? route : `#/${route}`, label, color, sourceEl); }
export function defaultGroupOf(item) {
  if (item?.shared || item?.externalUrl) return item.groupId || 'create';
  if (['textcare', 'resource-library-hub'].includes(item.slug)) return 'plan';
  if (['gradebook-studio', 'homeroom-hub'].includes(item.slug)) return 'manage';
  if (['textlab-activities', 'photo-slideshow', 'news-reader', 'vietnam-tax'].includes(item.slug)) return 'create';
  if (['thpt-practice-hub', 'student-practice', 'lesson-check-studio'].includes(item.slug)) return 'assess';
  return 'manage';
}
export function permissionFor(item) {
  if (item?.shared || item?.externalUrl) return '';
  if (!item.route) return getToolPermissionId(item.slug);
  if (item.route === 'department' && item.slug) return getToolPermissionId(item.slug);
  return getRoutePermissionId(item.route) || '';
}
export function lockedFor(item, currentUser) {
  if (item?.shared || item?.externalUrl) return false;
  if (!currentUser || currentUser.role === 'admin') return false;
  if (item.adminOnly) return true;
  if (item.route) return !hasRouteAccess(currentUser, item.route, item);
  return !hasToolAccess(currentUser, item.slug);
}
