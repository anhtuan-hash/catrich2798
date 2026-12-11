import fs from 'node:fs';
import assert from 'node:assert/strict';

const bar = fs.readFileSync('src/components/BrianNewswireBar.jsx', 'utf8');
const css = fs.readFileSync('src/components/BrianNewswireBar.css', 'utf8');
const slot = fs.readFileSync('src/components/GlobalEditorialBriefBar.jsx', 'utf8');
const nav = fs.readFileSync('src/components/GlobalFlatNavigation.jsx', 'utf8');
const reader = fs.readFileSync('src/pages/NewsReader.jsx', 'utf8');
const regionalCss = fs.readFileSync('src/styles/GlobalRegionalFontSystem.css', 'utf8');
const regionalRuntime = fs.readFileSync('src/utils/globalRegionalFontSystem.js', 'utf8');
const motionReset = fs.readFileSync('src/styles/v1159.css', 'utf8');

assert.match(bar, /fetch\('\/api\/news-feed\?language=vi&category=all'\)/);
// Approved measured right-to-left ticker.
assert.match(bar, /SCROLL_PX_PER_SECOND = 65/);
assert.match(bar, /lane\.clientWidth/);
assert.match(bar, /story\.scrollWidth/);
assert.match(bar, /--wire-start/);
assert.match(bar, /--wire-end/);
assert.match(bar, /\(start \+ storyWidth \+ 20\) \/ SCROLL_PX_PER_SECOND/);
assert.match(bar, /event\.animationName === "av-wire-cross"\) move\(1, false\)/);
assert.match(bar, /new ResizeObserver\(measure\)/);
assert.match(bar, /onFocus=\{\(\) => setFocused\(true\)\}/);
assert.match(bar, /paused \|\| hovered \|\| focused/);
assert.match(bar, /onMouseEnter=\{\(\) => setHovered\(true\)\}/);
assert.match(bar, /setPaused\(\(value\) => !value\)/);
assert.match(bar, /bes-newswire-open-item/);
assert.match(bar, /window\.location\.hash = '#\/news'/);
assert.match(bar, /Xem tất cả/);
assert.match(bar, /aria-label=\{t\.prev\}/);
assert.match(bar, /aria-label=\{paused \? t\.play : t\.pause\}/);
assert.match(bar, /aria-label=\{t\.next\}/);

assert.match(css, /av-cinematic-newswire/);
assert.match(css, /animation:av-wire-cross var\(--wire-duration,20s\) linear both/);
assert.match(css, /@keyframes av-wire-cross\{from\{transform:translate3d\(var\(--wire-start,1000px\),0,0\)\}to\{transform:translate3d\(var\(--wire-end,-1000px\),0,0\)\}\}/);
assert.match(css, /animation-play-state:paused/);
assert.match(css, /white-space:nowrap/);
assert.match(css, /contain:layout paint/);
assert.match(css, /overflow:hidden/);
assert.equal(/translate3d\(0,[^0]/.test(css), false, 'newswire transitions must not move vertically');
assert.match(css, /@media\(max-width:620px\)/);
assert.match(css, /@media\s*\(prefers-reduced-motion:reduce\)/);
assert.match(css, /animation:none!important;transform:none!important/);
assert.equal(css.includes('marquee'), false, 'newswire must not use legacy marquee motion');
assert.match(motionReset, /:not\(\.brian-newswire\):not\(\.brian-newswire \*\)/);

assert.match(regionalCss, /:is\(\.brian-editorial-brief, \.brian-newswire\)/);
assert.match(regionalCss, /font-family: var\(--bes-font-newswire\) !important/);
assert.match(regionalCss, /data-font-size-newswire/);
assert.match(regionalCss, /font-size: var\(--bes-font-size-newswire\) !important/);
assert.match(regionalRuntime, /:is\(\.brian-editorial-brief,\.brian-newswire\) :is\(div,span,strong,b,em,small,p,button,a,time\)/);
assert.match(regionalRuntime, /closest\?\.\('\.brian-editorial-brief,\.brian-newswire'\)/);

assert.match(slot, /<BrianNewswireBar language=\{language\} \/>/);
assert.match(slot, /if \(!currentUser \|\| HIDDEN_ROUTES\.has\(route\)\) return null/);
assert.match(nav, /!mobile && props\.chromeSettings\?\.showNewswire !== false \? <GlobalEditorialBriefBar route=\{props\.route\} language=\{props\.language\} currentUser=\{props\.currentUser\} \/> : null/);

assert.match(reader, /NEWSWIRE_OPEN_ITEM_KEY = 'bes-newswire-open-item-v1'/);
assert.match(reader, /window\.addEventListener\('bes-newswire-open-item'/);
assert.match(reader, /openArticle\(item\)/);

console.log('Global Brian Newswire contract: PASS');
