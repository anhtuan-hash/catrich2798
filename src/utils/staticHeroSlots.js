// Static artwork slots, shared by the admin panel and server publisher.
// These are visual surfaces only. The existing five CMS editors stay authoritative.
const art='/assets/hue-editorial/fine-ink/ngo-mon-blossoms.webp';
const collectionDefaults=Object.freeze({
  "apps": "/assets/hue-editorial/collection-2026/01-ngo-mon.webp",
  "monthly-reports": "/assets/hue-editorial/collection-2026/10-phu-van-lau.webp",
  "learning-reports": "/assets/hue-editorial/collection-2026/12-vuon-cung-dinh.webp",
  "settings": "/assets/hue-editorial/collection-2026/15-ngo-mon-ho-sen.webp",
  "news": "/assets/hue-editorial/collection-2026/08-cho-dong-ba.webp",
  "library": "/assets/hue-editorial/collection-2026/06-lang-tu-duc.webp",
  "resource-library": "/assets/hue-editorial/collection-2026/19-dai-noi-hoa-xuan.webp",
  "thpt": "/assets/hue-editorial/collection-2026/16-truong-tien-hoa-phuong.webp",
  "question-bank": "/assets/hue-editorial/collection-2026/11-lang-minh-mang.webp",
  "student-support": "/assets/hue-editorial/collection-2026/09-cau-ngoi-thanh-toan.webp",
  "textlab": "/assets/hue-editorial/collection-2026/18-thien-mu-thuyen-rong.webp",
  "textcare": "/assets/hue-editorial/collection-2026/13-ngu-binh.webp",
  "tax": "/assets/hue-editorial/collection-2026/14-ngu-binh-song-huong.webp",
  "admin": "/assets/hue-editorial/collection-2026/05-lang-khai-dinh.webp",
  "cloud": "/assets/hue-editorial/collection-2026/20-toan-canh-song-huong.webp",
  "data-governance": "/assets/hue-editorial/collection-2026/17-lang-khai-dinh-goc-nghieng.webp",
  "platform": "/assets/hue-editorial/collection-2026/19-dai-noi-hoa-xuan.webp",
  "hardening": "/assets/hue-editorial/collection-2026/05-lang-khai-dinh.webp",
  "health": "/assets/hue-editorial/collection-2026/13-ngu-binh.webp",
  "vault": "/assets/hue-editorial/collection-2026/11-lang-minh-mang.webp",
  "trash": "/assets/hue-editorial/collection-2026/06-lang-tu-duc.webp",
  "external": "/assets/hue-editorial/collection-2026/20-toan-canh-song-huong.webp",
  "tools": "/assets/hue-editorial/collection-2026/14-ngu-binh-song-huong.webp",
  "route-hero": "/assets/hue-editorial/collection-2026/15-ngo-mon-ho-sen.webp"
});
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
].map(([id,vi,en,selector,kind])=>Object.freeze({id,vi,en,selector,kind,art:collectionDefaults[id]||art})));
export const staticHeroPath = value => typeof value==='string' && /^\/hero\/media\/section-[a-f0-9]{24}\.(webp|png|jpg)$/.test(value) ? value : '';
export function renderStaticHeroCss(images) {
  const rules=['/* Generated artwork overrides. No functional UI is modified. */'];
  const defaultFrames=[];
  const defaultMobileFrames=[];
  for(const slot of STATIC_HERO_SLOTS) {
    const customPath=staticHeroPath(images?.[slot.id]?.url);
    const path=customPath||collectionDefaults[slot.id];
    if(!path)continue;
    const selector=customPath ? slot.selector : slot.selector.replace('.app-shell','.app-shell:where(:not([data-route="home"]))');
    const s='html:not([data-theme="dark"]) body:not(.theme-dark) #root#root#root '+selector;
    const url=customPath?'url("'+path+'")':'image-set(url("'+path+'") 1x, url("'+path.replace(/\.webp$/,'@2x.webp')+'") 2x)';
    rules.push(s+'{--brian-hue-editorial-art:'+url+'!important;--av-hero-art:'+url+'!important;}');
    if(slot.kind==='pseudo')rules.push(s+'::before{background-image:'+url+'!important;background-size:contain!important;background-position:right center!important;background-repeat:no-repeat!important;}');
    if(slot.kind==='learning')rules.push(s+' .blr-editorial-hero__art{background-image:'+url+'!important;background-size:contain!important;background-position:right center!important;background-repeat:no-repeat!important;}');
    if(slot.kind==='apps')rules.push(s+' .editorial-apps-hue-art{background-image:'+url+'!important;background-size:contain!important;mask-image:none!important;-webkit-mask-image:none!important;}');
    if(slot.kind==='generic')rules.push(s+'{background-image:linear-gradient(90deg,#f8f4ed 0%,#f8f4ed 35%,transparent 70%),'+url+'!important;background-size:100% 100%,contain!important;background-position:center,right center!important;background-repeat:no-repeat!important;}');
    if(!customPath && slot.kind==='generic') {
      rules.push(s+'{--av-collection-edge:max(35%,calc(100% - var(--av-dashboard-hero-height,382px) * 16 / 9));--av-collection-clear:calc(var(--av-collection-edge) + 16%);}');
    }
    if(!customPath && slot.kind!=='generic') {
      const layer=slot.kind==='pseudo'?'::before':slot.kind==='learning'?' .blr-editorial-hero__art':' .editorial-apps-hue-art';
      const frame='html:not([data-theme="dark"]) body:not(.theme-dark) #root#root#root#root '+selector+layer;
      const width=slot.kind==='apps'?'min(100%, 488px)':'min(58%, calc(var(--av-dashboard-hero-height, 382px) * 16 / 9))';
      defaultFrames.push(frame+'{inset:50% 0 auto auto!important;width:'+width+'!important;height:auto!important;aspect-ratio:16/9;translate:0 -50%;mask-image:linear-gradient(90deg,transparent,#000 20%)!important;}');
      if(slot.kind==='apps') {
        defaultMobileFrames.push(s+' .editorial-apps-hero-side{position:static!important;}');
        defaultMobileFrames.push(frame+'{inset:auto auto 0 0!important;width:min(51%,240px)!important;translate:none;mask-image:linear-gradient(transparent,#000 34%)!important;}');
      } else {
        defaultMobileFrames.push(frame+'{inset:auto 0 0 auto!important;width:min(100%,480px)!important;translate:none;mask-image:linear-gradient(transparent,#000 34%)!important;}');
      }
    }
  }
  if(defaultFrames.length)rules.push('@media screen{',...defaultFrames,'}');
  if(defaultMobileFrames.length)rules.push('@media screen and (max-width:800px){',...defaultMobileFrames,'}');
  return rules.join('\n')+'\n';
}
