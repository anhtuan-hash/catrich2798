import { isMainSiteDisabledPath } from './mainSiteModulePolicy.js';
import { APPS, SPECIAL_TOOLS } from './apps.js';
import { isRetiredApp } from './retiredApps.js';

export const ROUTE_APP_SHORTCUTS = [
  { slug:'early-warning-studio', route:'early-warning', visibilityId:'route:early-warning', icon:'EW', tone:'blue', title:'Early Warning & Intervention', titleVi:'Cảnh báo sớm & Can thiệp học tập', desc:'Review English learning risk and create intervention plans using a simulation of 458 learners.', descVi:'Rà soát nguy cơ học Tiếng Anh, theo dõi tiến bộ và lập kế hoạch can thiệp trên 458 hồ sơ mô phỏng.', status:'Simulation · Staff only', statusVi:'Mô phỏng · Giáo viên', group:'School Management', groupVi:'Quản lý lớp học' },
  { slug:'weekly-practice-studio',route:'weekly-practice',visibilityId:'route:weekly-practice',icon:'WP',tone:'red',title:'Weekly Practice Studio',titleVi:'Luyện tập tiếng Anh',desc:'Assign lessons, publish HTML and review student submissions.',descVi:'Giao bài, công bố HTML và theo dõi kết quả học sinh.',status:'Department workspace',statusVi:'Dành cho Admin và TTCM',group:'Management',groupVi:'Quản lý' },
  { slug:'workspace-studio',route:'workspace',visibilityId:'route:workspace',icon:'WS',tone:'blue',title:'Workspace Studio',titleVi:'Không gian làm việc',desc:'Personal local-first workspace',descVi:'Tài liệu, ghi chú, dự án và nhật ký cá nhân',status:'Personal staff workspace',statusVi:'Không gian riêng của giáo viên',group:'Management',groupVi:'Quản lý' },
  { slug: 'ttcm-hub', route: 'work-hub', visibilityId: 'route:work-hub', icon: 'TC', tone: 'red', group: 'School Management', groupVi: 'Quản lý trường học', title: 'Department Channel', titleVi: 'Kênh TTCM', desc: 'Department communications, work schedule, personnel and teacher files.', descVi: 'Trao đổi, lịch làm việc, nhân sự và lịch sử tệp giáo viên.', status: 'Department workspace', statusVi: 'Không gian tổ chuyên môn', hideable: false },
  {
    slug: 'photo-slideshow', route: 'slideshow', visibilityId: 'route:slideshow', icon: 'PS', tone: 'blue',
    group: 'Creative Studio', groupVi: 'Trình chiếu & sáng tạo',
    title: 'Photo Slideshow', titleVi: 'Trình chiếu ảnh',
    desc: 'Present school photos in an immersive slideshow. Guests can view published albums without signing in.',
    descVi: 'Trình chiếu ảnh, Halloween Showcase, bình chọn và trao giải.',
    status: 'Public viewer', statusVi: 'Xem công khai · Không cần đăng nhập', hideable: false,
  },
  {
    slug: 'homeroom-hub', route: 'homeroom', icon: 'HR', tone: 'mint',
    group: 'School Management', groupVi: 'Quản lý lớp học',
    title: 'Homeroom Teacher', titleVi: 'Giáo viên chủ nhiệm',
    desc: 'Learning analytics, subject feedback, team competition, family/student portals and school-wide summaries.',
    descVi: 'Phân tích học tập, nhận xét bộ môn, thi đua, cổng phụ huynh/học sinh và thống kê toàn trường.',
    status: 'Phase 2 · Connected', statusVi: 'GVCN · Liên thông',
  },
  {
    slug: 'admin-hub', route: 'admin', icon: 'AD', tone: 'red',
    group: 'Administration', groupVi: 'Quản trị',
    title: 'Admin', titleVi: 'Quản trị',
    desc: 'Manage users, permissions, system configuration and activity logs.',
    descVi: 'Quản lý người dùng, vai trò, quyền truy cập và cấu hình hệ thống.',
    status: 'Control room', statusVi: 'Trung tâm điều khiển', adminOnly: true, hideable: false,
  },
].filter(item => !isMainSiteDisabledPath(item.route));

export const HIDDEN_APPS_FOLDER = {
  slug: 'hidden-apps-vault',
  route: 'app-vault',
  icon: 'HV',
  tone: 'purple',
  group: 'Administration',
  groupVi: 'Quản trị ứng dụng',
  title: 'Hidden Apps Vault',
  titleVi: 'Thư mục ứng dụng đã ẩn',
  desc: 'Temporarily hide unused apps from teachers and restore them whenever needed.',
  descVi: 'Tạm ẩn các ứng dụng chưa sử dụng khỏi tài khoản giáo viên và khôi phục bất cứ lúc nào.',
  status: 'Admin only · Visibility control',
  statusVi: 'Chỉ Admin · Kiểm soát hiển thị',
  adminOnly: true,
  hideable: false,
};

export function appVisibilityId(item) {
  if (!item || isRetiredApp(item)) return '';
  if (item.visibilityId) return String(item.visibilityId);
  if (item.slug && !item.routeOnly) return `tool:${item.slug}`;
  if (item.route) return `route:${item.route}`;
  return '';
}

function normalizeCatalogItem(item, source) {
  if (!item || isRetiredApp(item)) return null;
  const id = appVisibilityId(item);
  return {
    ...item,
    id,
    source,
    target: item.route ? `#/${item.route}` : `#/tool/${item.slug}`,
    hideable: item.hideable !== false && !item.adminOnly,
  };
}

export function getAppVisibilityCatalog() {
  const merged = [
    ...APPS.map((item) => normalizeCatalogItem(item, 'apps')),
    ...SPECIAL_TOOLS.map((item) => normalizeCatalogItem(item, 'tools')),
    ...ROUTE_APP_SHORTCUTS.map((item) => normalizeCatalogItem({ ...item, routeOnly: true }, 'routes')),
  ].filter(Boolean);
  const seen = new Set();
  return merged.filter((item) => {
    if (!item.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function findVisibilityItemByRoute(route) {
  const app = [...APPS, ...SPECIAL_TOOLS]
    .find((item) => item.route === route && !isRetiredApp(item));
  if (app) return normalizeCatalogItem(app, 'apps');
  const shortcut = ROUTE_APP_SHORTCUTS.find((item) => item.route === route && !isRetiredApp(item));
  if (shortcut) return normalizeCatalogItem({ ...shortcut, routeOnly: true }, 'routes');
  return null;
}

export function visibilityIdForRoute(route, selectedTool = null) {
  if (route === 'tool' && selectedTool?.slug && !isRetiredApp(selectedTool)) return appVisibilityId(selectedTool);
  return findVisibilityItemByRoute(route)?.id || (route ? `route:${route}` : '');
}

