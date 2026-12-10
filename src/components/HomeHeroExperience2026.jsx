import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock3,
  Cloud,
  Image as ImageIcon,
  Pencil,
  Play,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  UsersRound,
} from 'lucide-react';
import { isDepartmentLeaderRole } from '../utils/roles.js';
import { useHalloweenHomeTheme } from '../utils/halloweenHomeTheme.js';
import ChristmasHero from '../features/christmas/ChristmasHero.jsx';
import { usePresentedNovemberTheme } from '../features/christmas/presentation.js';
import {
  DEFAULT_HOME_HERO_CONFIG,
  HOME_HERO_EVENT,
  HOME_HERO_LOCAL_KEY,
  loadHomeHeroSettings,
  normalizeHomeHeroConfig,
  subscribeToPublishedHomeHero,
} from '../utils/homepageHeroCms.js';
import HomeHeroCmsEditor from './HomeHeroCmsEditor.jsx';
import HomeHeroCmsPreviewDock from './HomeHeroCmsPreviewDock.jsx';

// Invalidate the prior ten-minute visitor cache once after removing the published white Hero veil.
const HERO_REMOTE_CHECK_KEY = 'bes-home-hero-remote-check-v2';
const HERO_REMOTE_CHECK_TTL = 10 * 60 * 1000;

const INFO_ICONS = {
  shield: ShieldCheck,
  cloud: Cloud,
  users: UsersRound,
  book: BookOpen,
  star: Star,
  clock: Clock3,
};

const BUTTON_ICONS = {
  rocket: Rocket,
  play: Play,
  arrow: ArrowRight,
  sparkles: Sparkles,
};

function localized(config, language, viKey, enKey, fallback = '') {
  const primary = language === 'en' ? config?.[enKey] : config?.[viKey];
  const secondary = language === 'en' ? config?.[viKey] : config?.[enKey];
  return String(primary || secondary || fallback).trim();
}

// The approved home title intentionally ignores account-wide handwriting fonts.
function lockMasterHeadline(node) {
  if (!node) return;
  node.style.setProperty('font-family', 'Georgia, "Times New Roman", serif', 'important');
  node.style.setProperty('font-style', 'italic', 'important');
  node.style.setProperty('font-weight', '500', 'important');
  for (const line of node.querySelectorAll('span')) {
    line.style.setProperty('font-family', 'Georgia, "Times New Roman", serif', 'important');
    line.style.setProperty('font-style', 'italic', 'important');
    line.style.setProperty('font-weight', '500', 'important');
  }
}

function headlineLines(value) {
  return String(value || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 5);
}

function isExternalTarget(target) {
  return /^https:\/\//i.test(String(target || ''));
}

function navigateDirectly(target, newTab = false) {
  const destination = String(target || '#/apps').trim();
  if (isExternalTarget(destination)) {
    if (newTab) window.open(destination, '_blank', 'noopener,noreferrer');
    else window.location.assign(destination);
    return;
  }
  if (/^#\//.test(destination)) {
    window.location.hash = destination;
    return;
  }
  window.location.hash = '#/apps';
}

function readHeroBootstrapCache() {
  const fallback = normalizeHomeHeroConfig(DEFAULT_HOME_HERO_CONFIG);
  if (typeof window === 'undefined') {
    return {
      cached: false,
      settings: { draft: fallback, published: fallback, databaseReady: false, source: 'default' },
    };
  }
  try {
    const parsed = JSON.parse(window.localStorage.getItem(HOME_HERO_LOCAL_KEY) || '{}');
    if (!parsed?.published) throw new Error('No published Hero cache');
    const published = normalizeHomeHeroConfig(parsed.published);
    return {
      cached: true,
      settings: {
        draft: published,
        published,
        databaseReady: false,
        source: 'local-cache',
        updatedAt: parsed.updatedAt || '',
      },
    };
  } catch {
    return {
      cached: false,
      settings: { draft: fallback, published: fallback, databaseReady: false, source: 'default' },
    };
  }
}

function shouldRefreshRemoteHero({ canEdit, cached }) {
  if (canEdit || !cached || typeof window === 'undefined') return true;
  const checkedAt = Number(window.localStorage.getItem(HERO_REMOTE_CHECK_KEY) || 0);
  return !checkedAt || Date.now() - checkedAt >= HERO_REMOTE_CHECK_TTL;
}

function markRemoteHeroChecked() {
  try {
    window.localStorage.setItem(HERO_REMOTE_CHECK_KEY, String(Date.now()));
  } catch {
    // Storage may be unavailable in private browsing; the Hero still works.
  }
}

function BackgroundMedia({ background, motionEnabled }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [background.url, background.type]);
  if (!background.url || background.type === 'none' || failed) return <div className="hero-cms__empty-media" aria-hidden="true" />;

  const className = `hero-cms__media${motionEnabled ? ' has-motion' : ''}`;
  const style = {
    '--media-x': `${background.positionX}%`,
    '--media-y': `${background.positionY}%`,
    '--media-scale': background.scale / 100,
    '--media-opacity': background.opacity / 100,
    '--media-brightness': background.brightness / 100,
    '--media-blur': `${background.blur}px`,
    '--media-fit': background.fit,
  };

  if (background.type === 'video') {
    return (
      <video
        className={className}
        style={style}
        src={background.url}
        poster={background.posterUrl || undefined}
        autoPlay={background.autoplay}
        loop={background.loop}
        muted
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <img
      className={className}
      style={style}
      src={background.url}
      alt=""
      draggable="false"
      loading="eager"
      decoding="async"
      fetchPriority="high"
      onError={() => setFailed(true)}
    />
  );
}

function HeroInfoItem({ item, language }) {
  const Icon = INFO_ICONS[item.icon] || Star;
  return (
    <span className="hero-cms__info-item" style={{ '--item-color': item.color }}>
      <i>{item.icon === 'none' ? null : <Icon size={17} strokeWidth={2.15} />}</i>
      <span>
        <strong>{localized(item, language, 'titleVi', 'titleEn')}</strong>
        <small>{localized(item, language, 'textVi', 'textEn')}</small>
      </span>
    </span>
  );
}

function HeroButton({ button, language, onActivate }) {
  if (!button.enabled) return null;
  const Icon = BUTTON_ICONS[button.icon];
  return (
    <button
      type="button"
      className={`hero-cms__button is-${button.style}`}
      style={{ '--button-color': button.color }}
      onClick={(event) => onActivate(button, event)}
    >
      {Icon ? <Icon size={18} fill={button.icon === 'play' ? 'currentColor' : 'none'} strokeWidth={2.2} /> : null}
      <span>{localized(button, language, 'labelVi', 'labelEn')}</span>
      {button.style === 'primary' ? <ArrowRight size={17} /> : null}
    </button>
  );
}

export default function HomeHeroExperience2026({
  currentUser,
  language = 'vi',
  t,
  onStart,
  onGuide,
  onLaunch,
  cinematic = false,
}) {
  const [bootstrap] = useState(readHeroBootstrapCache);
  const [settings, setSettings] = useState(bootstrap.settings);
  const [previewConfig, setPreviewConfig] = useState(null);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(!bootstrap.cached);
  const seasonalHome = useHalloweenHomeTheme();
  const halloweenOn = Boolean(seasonalHome.enabled);
  const november = usePresentedNovemberTheme();

  const canEdit = isDepartmentLeaderRole(currentUser?.role);
  const activeConfig = normalizeHomeHeroConfig(previewConfig || settings.published);
  const vi = language !== 'en';

  useEffect(() => {
    let active = true;
    const refreshRemote = shouldRefreshRemoteHero({ canEdit, cached: bootstrap.cached });

    if (refreshRemote) {
      if (!bootstrap.cached) setLoading(true);
      loadHomeHeroSettings({ canEdit })
        .then((result) => {
          if (!active) return;
          setSettings(result);
          markRemoteHeroChecked();
        })
        .catch((error) => console.warn('Could not load homepage Hero settings:', error))
        .finally(() => active && setLoading(false));
    } else {
      setLoading(false);
    }

    // Realtime is useful for editors. Normal visitors use a short local cache,
    // avoiding one persistent Realtime connection per homepage visitor.
    const unsubscribe = canEdit
      ? subscribeToPublishedHomeHero((config) => {
          if (!active) return;
          setSettings((previous) => ({ ...previous, published: config }));
          markRemoteHeroChecked();
        })
      : () => {};

    const handleUpdate = (event) => {
      if (event.detail?.mode !== 'published' || !event.detail?.config) return;
      setSettings((previous) => ({ ...previous, published: normalizeHomeHeroConfig(event.detail.config) }));
      markRemoteHeroChecked();
    };
    window.addEventListener(HOME_HERO_EVENT, handleUpdate);
    return () => {
      active = false;
      unsubscribe?.();
      window.removeEventListener(HOME_HERO_EVENT, handleUpdate);
    };
  }, [bootstrap.cached, canEdit]);

  const originalHeadline = localized(activeConfig.content, language, 'headlineVi', 'headlineEn', t.headline);
  const legacyDefault = originalHeadline.replace(/\s+/g,' ') === localized(DEFAULT_HOME_HERO_CONFIG.content, language, 'headlineVi', 'headlineEn', '').replace(/\s+/g,' ');
  const masterScene = cinematic && !previewConfig && !november.enabled && !halloweenOn && !november.christmasActive;
  const cinematicDefault = cinematic && legacyDefault && !previewConfig;
  const headline = cinematicDefault ? (vi ? 'Học tập.\nKết nối.\nKhám phá.' : 'Learn.\nConnect.\nExplore.') : originalHeadline;
  const highlight = localized(activeConfig.content, language, 'highlightVi', 'highlightEn', t.highlight);
  const description = localized(activeConfig.content, language, 'descriptionVi', 'descriptionEn', t.subtitle);
  const badgeText = localized(activeConfig.badge, language, 'textVi', 'textEn', t.badge);
  const visibleInfoItems = useMemo(
    () => activeConfig.infoItems.filter((item) => item.enabled).slice(0, 4),
    [activeConfig.infoItems],
  );

  const handleButton = (button, event) => {
    const target = button.target || '#/apps';
    if (onLaunch) {
      onLaunch(target, localized(button, language, 'labelVi', 'labelEn'), button.color, event, button.newTab);
      return;
    }
    if (button.id === 'primary' && target === '#/apps' && onStart) {
      onStart(event);
      return;
    }
    if (button.id === 'secondary' && target === '#/apps' && onGuide) {
      onGuide(event);
      return;
    }
    navigateDirectly(target, button.newTab);
  };

  const heroStyle = {
    '--hero-min-height': `${activeConfig.layout.minHeight}px`,
    '--hero-content-width': `${activeConfig.layout.contentWidth}%`,
    '--hero-radius': `${activeConfig.layout.borderRadius}px`,
    '--hero-headline-color': activeConfig.content.headlineColor,
    '--hero-highlight-color': activeConfig.content.highlightColor,
    '--hero-description-color': activeConfig.content.descriptionColor,
    '--hero-badge-color': activeConfig.badge.color,
    '--hero-badge-background': activeConfig.badge.background,
    '--hero-overlay-color': activeConfig.overlay.color,
    '--hero-overlay-opacity': `${activeConfig.overlay.opacity}%`,
    '--hero-left-protection': `${activeConfig.overlay.leftProtection}%`,
    '--hero-left-width': `${activeConfig.overlay.leftProtectionWidth}%`,
  };

  const editorPreviewConfig = previewConfig || settings.draft || settings.published;
  const buttons = activeConfig.buttons.filter((button) => {
    const isGuide = (button.id === 'secondary' && (!button.target || button.target === '#/apps'))
      || /^(xem hướng dẫn|view guide)$/i.test(String(button.labelVi || '').trim())
      || /^(xem hướng dẫn|view guide)$/i.test(String(button.labelEn || '').trim());
    return !isGuide;
  }).map((button) =>
    <HeroButton key={button.id} button={button} language={language} onActivate={handleButton} />);
  const info = visibleInfoItems.length > 0 && (
    <div className={`hero-cms__info hero-cms__info--${visibleInfoItems.length}`}>
      {visibleInfoItems.map((item) => <HeroInfoItem key={item.id} item={item} language={language} />)}
    </div>
  );

  return (
    <>
      {november.christmasActive && !editorOpen ? (
        <ChristmasHero language={language} actions={buttons} onEdit={canEdit ? () => setEditorOpen(true) : undefined}>{info}</ChristmasHero>
      ) : <section
        className={`${masterScene ? 'av-cinematic-master-hero' : 'bha-hero hero-cms'}${cinematicDefault && !masterScene ? ' av-master-headline' : ''}${loading ? ' is-loading' : ''}${activeConfig.animation.enabled ? ' has-animation' : ''}${activeConfig.animation.contentReveal ? ' has-reveal' : ''}${activeConfig.animation.buttonPulse ? ' has-button-pulse' : ''}${previewConfig ? ` is-preview is-preview-${previewDevice}` : ''}`}
        style={heroStyle}
        data-halloween-hero-season={halloweenOn ? 'true' : 'false'}
        data-content-align={activeConfig.layout.contentAlign}
        data-vertical-align={activeConfig.layout.verticalAlign}
        aria-label={vi ? 'Hero trang chủ English Hub' : 'English Hub homepage Hero'}
      >
        {masterScene ? <img className="av-master-scene-image" src="/assets/home/cinematic-v2/01_hue_panorama.webp" alt="" aria-hidden="true" loading="eager" decoding="async" fetchPriority="high" draggable="false" /> : <div className="hero-cms__background" aria-hidden="true">
          <BackgroundMedia background={activeConfig.background} motionEnabled={activeConfig.animation.enabled && activeConfig.animation.mediaMotion} />
          {activeConfig.overlay.enabled ? <div className="hero-cms__overlay" /> : null}
        </div>}

        {halloweenOn ? <>
          <div className="hero-cms__halloween-art" aria-hidden="true" />
          <div className="hero-cms__halloween-ghost" aria-hidden="true" />
          <div className="hero-cms__halloween-sign" aria-hidden="true">
            <span>Same Classroom</span><span>Brighter</span><span>Futures</span>
          </div>
        </> : null}
        <div className={masterScene ? "av-master-scene-content" : "hero-cms__content"}>
          {masterScene && <button type="button" className="av-master-seal" aria-label={vi?'Giới thiệu AUGUSTVERSE':'About AUGUSTVERSE'} aria-haspopup="dialog" data-guest-allow="public-home-navigation"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 51h54M9 46h46M12 30h40v16H12zM8 30h48L48 24H16zM16 22h32L41 16H23zM24 15v-4h16v4M21 31v14M28 31v14M36 31v14M43 31v14M9 51v4h46v-4"/></svg></button>}
          {!masterScene && (november.enabled || activeConfig.badge.enabled) ? (
            <span className="hero-cms__badge" data-repeats-brand={!activeConfig.badge.logoUrl && badgeText?.trim().toUpperCase() === 'BRIAN ENGLISH' || undefined}>
              {activeConfig.badge.logoUrl ? <img src={activeConfig.badge.logoUrl} alt="" loading="eager" decoding="async" /> : <i>B</i>}
              <strong>{november.enabled ? 'BRIAN ENGLISH' : halloweenOn ? 'BRIAN ENGLISH • HALLOWEEN 2026' : badgeText}</strong>
            </span>
          ) : null}

          <h1 data-av-editorial-type={masterScene ? "headline" : undefined} ref={masterScene ? lockMasterHeadline : undefined}>{november.enabled ? <><span>{vi ? 'Tri ân' : 'Thank you'}</span><span className="november-hero-teachers">{vi ? 'Thầy cô' : 'Teachers'}</span><span className="november-hero-date">20/11</span></> : halloweenOn ? <><span>Happy</span><span>Halloween!</span></> : headlineLines(headline).map((line) => <span key={line} ref={masterScene ? lockMasterHeadline : undefined}>{line}</span>)}</h1>
          {!november.enabled && (halloweenOn ? <h2>Learn · Play · Create · Grow</h2> : highlight && !cinematicDefault ? <h2>{highlight}</h2> : null)}
          {november.enabled ? <>
            <p className="november-hero-poem">{vi ? 'Những người thắp sáng ước mơ,' : 'To those who light our dreams,'}<br />{vi ? 'dẫn lối tri thức và luôn tin tưởng' : 'guide our learning and always believe'}<br />{vi ? 'vào chúng ta.' : 'in us.'}</p>
            <p className="november-hero-dedication">{vi ? <>{'Cùng '}<strong>BRIAN ENGLISH</strong>{' lan tỏa lòng biết ơn đến những người thầy, người cô – những người đã và đang làm nên những thế hệ tương lai.'}</> : <>Join <strong>BRIAN ENGLISH</strong> in celebrating the teachers who inspire us and shape brighter futures.</>}</p>
          </> : halloweenOn ? <p>{vi ? 'Khám phá không gian dạy học tiếng Anh đầy sáng tạo, tương tác và truyền cảm hứng mỗi ngày cùng BRIAN.' : 'Turn your English classroom into a world of creativity, curiosity and confidence. Explore interactive tools, fun activities and real learning experiences with BRIAN.'}</p> : description && !cinematicDefault ? <p>{description}</p> : null}

          <div className="hero-cms__actions" data-guest-allow="public-home-navigation">
            {november.enabled ? <>
              <button type="button" className="hero-cms__button is-primary" onClick={onStart}><Rocket size={18} /><span>{vi ? 'Bắt đầu ngay' : 'Get started'}</span><ArrowRight size={17} /></button>
            </> : buttons}
          </div>

          {!masterScene && info}
        </div>

        {canEdit ? (
          <button type="button" className="hero-cms__edit" onClick={() => setEditorOpen(true)}>
            <Pencil size={16} /><span>{vi ? 'Chỉnh sửa Hero' : 'Edit Hero'}</span>
          </button>
        ) : null}

        {!masterScene && !activeConfig.background.url && canEdit ? (
          <button type="button" className="hero-cms__empty-action" onClick={() => setEditorOpen(true)}>
            <ImageIcon size={22} /><span><strong>{vi ? 'Nền Hero đang để trống' : 'Hero background is empty'}</strong><small>{vi ? 'Tải ảnh, GIF hoặc video để phủ vào lớp nền.' : 'Upload an image, GIF or video as the background.'}</small></span>
          </button>
        ) : null}
      </section>}

      <HomeHeroCmsEditor
        open={editorOpen}
        currentUser={currentUser}
        language={language}
        initialConfig={settings.draft || settings.published}
        databaseReady={settings.databaseReady}
        onClose={() => {
          setEditorOpen(false);
          setPreviewConfig(null);
          setPreviewDevice('desktop');
        }}
        onPreview={(config, device) => {
          setPreviewConfig(config);
          setPreviewDevice(device || 'desktop');
        }}
        onPublished={(config) => {
          setSettings((previous) => ({ ...previous, draft: config, published: config }));
          setPreviewConfig(config);
          markRemoteHeroChecked();
        }}
      />
      <HomeHeroCmsPreviewDock open={editorOpen} config={editorPreviewConfig} language={language} device={previewDevice} />
    </>
  );
}
