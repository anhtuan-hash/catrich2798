import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './BrianNewswireBar.css';

const FEED_TTL = 8 * 60 * 1000;
const SCROLL_PX_PER_SECOND = 65;
const CACHE_KEY = 'bes-news-feed-v2:vi:all';
const OPEN_ITEM_KEY = 'bes-newswire-open-item-v1';

const TEXT = {
  vi: {
    label: 'TIN VẮN',
    sublabel: 'AUGUSTVERSE NEWSWIRE',
    all: 'Xem tất cả',
    pause: 'Tạm dừng',
    play: 'Tiếp tục',
    prev: 'Tin trước',
    next: 'Tin tiếp',
    category: 'GIÁO DỤC',
    now: 'vừa xong',
    minute: 'phút trước',
    hour: 'giờ trước',
    today: 'hôm nay',
    loading: 'Đang cập nhật tin mới…',
  },
  en: {
    label: 'BRIEFING',
    sublabel: 'AUGUSTVERSE NEWSWIRE',
    all: 'View all',
    pause: 'Pause',
    play: 'Resume',
    prev: 'Previous story',
    next: 'Next story',
    category: 'EDUCATION',
    now: 'just now',
    minute: 'min ago',
    hour: 'hr ago',
    today: 'today',
    loading: 'Updating headlines…',
  },
};

function readCache() {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || Date.now() - Number(parsed.savedAt || 0) > FEED_TTL) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Session cache is optional.
  }
}

function relativeTime(value, language, t) {
  if (!value) return t.today;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t.today;
  const diff = Math.max(0, Date.now() - date.getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t.now;
  if (mins < 60) return language === 'vi' ? `${mins} ${t.minute}` : `${mins} ${t.minute}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return language === 'vi' ? `${hours} ${t.hour}` : `${hours} ${t.hour}`;
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: '2-digit' }).format(date);
}

function categoryLabel(item, t) {
  const raw = String(item?.category || '').trim();
  if (!raw || raw === 'all' || raw === 'top') return t.category;
  return raw.replace(/[-_]+/g, ' ').toUpperCase();
}

function Icon({ name }) {
  const paths = {
    prev: 'm15.4 7.4-1.4-1.4L8 12l6 6 1.4-1.4L10.8 12z',
    next: 'm8.6 16.6 1.4 1.4 6-6-6-6-1.4 1.4 4.6 4.6z',
    pause: 'M7 5h4v14H7zm6 0h4v14h-4z',
    play: 'M8 5v14l11-7z',
    arrow: 'm9 18 6-6-6-6 1.4-1.4 7.4 7.4-7.4 7.4z',
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>;
}

export default function BrianNewswireBar({ language = 'vi' }) {
  const t = TEXT[language] || TEXT.vi;
  const [items, setItems] = useState(() => readCache()?.items || []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [manualSelection, setManualSelection] = useState(false);
  const wrapRef = useRef(null);
  const storyRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [loading, setLoading] = useState(() => !readCache()?.items?.length);
  const [now, setNow] = useState(() => new Date());
  const requestRef = useRef(0);
  const visibleItems = useMemo(
    () => items.filter((item) => item?.title).slice(0, 12),
    [items],
  );
  const current = visibleItems[activeIndex] || null;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const cached = readCache();
    if (cached?.items?.length) {
      setItems(cached.items);
      setLoading(false);
      return undefined;
    }

    const requestId = ++requestRef.current;
    let cancelled = false;
    setLoading(true);

    fetch('/api/news-feed?language=vi&category=all')
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`);
        if (cancelled || requestId !== requestRef.current) return;
        setItems(Array.isArray(data?.items) ? data.items : []);
        writeCache(data);
      })
      .catch(() => {
        if (!cancelled && requestId === requestRef.current) setItems([]);
      })
      .finally(() => {
        if (!cancelled && requestId === requestRef.current) setLoading(false);
      });

    return () => {
      cancelled = true;
      requestRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (activeIndex >= visibleItems.length && activeIndex !== 0) setActiveIndex(0);
  }, [activeIndex, visibleItems.length]);

  // Read the actual headline and lane widths, so the entire title passes
  // through at a stable reading speed, even on ultra-wide displays.
  useLayoutEffect(() => {
    const lane = wrapRef.current;
    const story = storyRef.current;
    if (!lane || !story || !current) return;
    const measure = () => {
      const laneWidth = lane.clientWidth;
      const storyWidth = story.scrollWidth;
      if (!laneWidth || !storyWidth) return;
      const start = manualSelection ? 0 : laneWidth;
      lane.style.setProperty('--wire-start', start + 'px');
      lane.style.setProperty('--wire-end', (-storyWidth - 20) + 'px');
      lane.style.setProperty('--wire-duration', ((start + storyWidth + 20) / SCROLL_PX_PER_SECOND) + 's');
      lane.dataset.measured = 'true';
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(lane);
    observer?.observe(story);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); delete lane.dataset.measured; };
  }, [current, cycle, manualSelection]);

  function move(delta, manual = true) {
    const length = visibleItems.length;
    if (!length) return;
    setManualSelection(manual);
    setActiveIndex(index => (index + delta + length) % length);
    setCycle(value => value + 1);
  }

  const openItem = (item = current) => {
    if (!item) return;
    try {
      window.sessionStorage.setItem(OPEN_ITEM_KEY, JSON.stringify(item));
    } catch {
      // Navigation still works without the hand-off cache.
    }
    window.dispatchEvent(new CustomEvent('bes-newswire-open-item', { detail: { item } }));
    window.location.hash = '#/news';
  };

  const openAll = () => {
    window.location.hash = '#/news';
  };

  const renderStory = (item) => (
    <button
      key={`${item.id || item.link || item.title}-${cycle}`}
      ref={storyRef}
      type="button"
      className="brian-newswire__story"
      onClick={() => openItem(item)}
      title={item.title}
      onAnimationEnd={(event) => { if (event.target === event.currentTarget && event.animationName === "av-wire-cross") move(1, false); }}
    >
      <span className="brian-newswire__category">{categoryLabel(item, t)}</span>
      <strong>{item.title}</strong>
      <span className="brian-newswire__sep" aria-hidden="true">•</span>
      <time>{relativeTime(item.publishedAt, language, t)}</time>
    </button>
  );

  if (!loading && !current) return null;

  return (
    <section
      className="brian-newswire av-cinematic-newswire"
      aria-label={language === 'vi' ? 'Thanh tin vắn AUGUSTVERSE' : 'AUGUSTVERSE newswire'}

    >
      <div className="brian-newswire__identity">
        <svg className="av-wire-megaphone" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h7l14-6v20l-14-6H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Zm7 8 3 8h4l-2-8M25 13c4 0 4 6 0 6"/></svg>
        <span className="brian-newswire__label">
          <strong>{t.label}</strong>
          <small>{t.sublabel}</small>
        </span>
      </div>

      <div className="brian-newswire__divider" aria-hidden="true" />

      <div className="brian-newswire__clock" aria-label={new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-GB', { hour: '2-digit', minute: '2-digit' }).format(now)}>
        {new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-GB', { hour: '2-digit', minute: '2-digit' }).format(now)}
      </div>

      <div className="brian-newswire__divider is-short" aria-hidden="true" />

      <div ref={wrapRef}
        className={`brian-newswire__story-wrap${paused || hovered || focused ? ' is-paused' : ''}`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {loading && !current ? <div className="brian-newswire__story is-loading">{t.loading}</div> : current ? renderStory(current) : null}
      </div>

      <div className="brian-newswire__controls">
        <button type="button" onClick={() => move(-1)} aria-label={t.prev} title={t.prev} disabled={visibleItems.length < 2}><Icon name="prev" /></button>
        <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? t.play : t.pause} title={paused ? t.play : t.pause} aria-pressed={paused} className={paused ? 'is-paused' : ''}><Icon name={paused ? 'play' : 'pause'} /></button>
        <button type="button" onClick={() => move(1)} aria-label={t.next} title={t.next} disabled={visibleItems.length < 2}><Icon name="next" /></button>
      </div>

      <button type="button" className="brian-newswire__all" onClick={openAll}>
        <span>{t.all}</span><Icon name="arrow" />
      </button>
    </section>
  );
}

export { OPEN_ITEM_KEY };
