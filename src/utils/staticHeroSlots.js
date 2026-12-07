// Static artwork slots, shared by the admin panel and server publisher.
// These are visual surfaces only. The existing five CMS editors stay authoritative.
const art='/assets/hue-editorial/fine-ink/ngo-mon-blossoms.webp';
export const STATIC_HERO_SLOTS = Object.freeze([
  ['apps','Kho ứng dụng','Apps directory','.app-shell:not([data-apps-scrapbook="on"]) .apps-directory--hue .editorial-apps-hero','apps'],
  ['monthly-reports','Báo cáo công việc tháng','Monthly reports','.app-shell .btp-shell .mr-report-lead','pseudo'],
  ['learning-reports','Bồi dưỡng & Phụ đạo','Learning support reports','.app-shell .blr-shell .blr-editorial-hero','learning'],
  ['settings','Cài đặt hệ thống','Settings','.app-shell .sl2-hue-editorial .sl2-heading','pseudo'],
  ['news','Newsroom – Đọc báo','Newsroom','.app-shell .newsroom-v823-hero','generic'],
  ['library','Thư viện giáo viên','Teacher library','.app-shell .library-v46-hero','generic'],
  ['resource-library','Kho học liệu','Resource library','.app-shell .resource-library-hero','generic'],
  ['thpt','Luyện thi THPT','THPT practice','.app-shell .thpt-hero','generic'],
  ['question-bank','Ngân hàng câu hỏi','Question bank','.app-shell .qb-v6-hero','generic'],
  ['student-support','Hỗ trợ học sinh','Student support','.app-shell .student-support-hero','generic'],
  ['textlab','Brian TextLab','TextLab','.app-shell .textlab-material-hero','generic'],
  ['textcare','TextCare','TextCare','.app-shell .tcg-workspace-hero','generic'],
  ['tax','Tính thuế TNCN','Personal income tax','.app-shell .tax-studio-hero','generic'],
  ['admin','Quản trị hệ thống','Administration','.app-shell .admin-v41-hero','generic'],
  ['cloud','Vận hành đám mây','Cloud operations','.app-shell .v1097-hero','generic'],
  ['data-governance','Quản trị dữ liệu','Data governance','.app-shell .v1098-hero','generic'],
  ['platform','Mức sẵn sàng nền tảng','Platform readiness','.app-shell .v1095-hero','generic'],
  ['hardening','An toàn hệ thống','Production hardening','.app-shell .v1099-hardening-hero','generic'],
  ['health','Sức khỏe hệ thống','System health','.app-shell .bes-health-hero','generic'],
  ['vault','Ứng dụng ẩn','Hidden apps','.app-shell .hidden-vault-hero','generic'],
  ['trash','Thùng rác','Trash','.app-shell .bes-trash-hero','generic'],
  ['external','Ứng dụng website độc lập (mẫu chung)','External apps (shared)','.app-shell .external-app-editorial-shell','generic'],
  ['tools','Công cụ khác (mẫu chung)','Other tools (shared)','.app-shell .tool-hero','generic'],
  ['route-hero','Trang tiện ích (mẫu chung)','Utility pages (shared)','.app-shell .route-hero','generic'],
].map(([id,vi,en,selector,kind])=>Object.freeze({id,vi,en,selector,kind,art})));
export const staticHeroPath = value => typeof value==='string' && /^\/hero\/media\/section-[a-f0-9]{24}\.(webp|png|jpg)$/.test(value) ? value : '';
export function renderStaticHeroCss(images) {
  const rules=['/* Generated artwork overrides. No functional UI is modified. */'];
  for(const slot of STATIC_HERO_SLOTS) {
    const path=staticHeroPath(images?.[slot.id]?.url);
    if(!path)continue;
    const s='html:not([data-theme="dark"]) body:not(.theme-dark) #root#root#root '+slot.selector;
    const url='url("'+path+'")';
    rules.push(s+'{--brian-hue-editorial-art:'+url+'!important;--av-hero-art:'+url+'!important;}');
    if(slot.kind==='pseudo')rules.push(s+'::before{background-image:'+url+'!important;background-size:contain!important;background-position:right center!important;background-repeat:no-repeat!important;}');
    if(slot.kind==='learning')rules.push(s+' .blr-editorial-hero__art{background-image:'+url+'!important;background-size:contain!important;background-position:right center!important;background-repeat:no-repeat!important;}');
    if(slot.kind==='apps')rules.push(s+' .editorial-apps-hue-art{background-image:'+url+'!important;background-size:contain!important;mask-image:none!important;-webkit-mask-image:none!important;}');
    if(slot.kind==='generic')rules.push(s+'{background-image:linear-gradient(90deg,#f8f4ed 0%,#f8f4ed 35%,transparent 70%),'+url+'!important;background-size:100% 100%,contain!important;background-position:center,right center!important;background-repeat:no-repeat!important;}');
  }
  return rules.join('\n')+'\n';
}
