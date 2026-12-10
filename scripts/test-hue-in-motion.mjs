import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const js = readFileSync(new URL('../src/features/hue-motion/motionRuntime.mjs', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/features/hue-motion/motion.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
assert.match(js, /IntersectionObserver/);
assert.match(js, /observer\.disconnect\(\)/);
assert.match(js, /mutation\.disconnect\(\)/);
assert.match(js, /WeakSet/);
assert.match(js, /motionEnabled !== 'false'/);
assert.match(js, /node\.complete/);
assert.doesNotMatch(js, /\b(fetch|XMLHttpRequest|WebSocket|supabase|localStorage|sessionStorage|setInterval|import\s*\()\b/i);
assert.doesNotMatch(css, /url\s*\(|@import/i);
assert.match(css, /prefers-reduced-motion: reduce/);
assert.match(main, /useHueMotion\(currentRoute,/);
console.log('PASS Huế in Motion static network isolation contract (not a browser network measurement)');

// December presentation must not disable the approved scroll system.
assert.doesNotMatch(js, /shell\.dataset\.christmas/);
const hookLine = main.split('\n').find(line => line.includes('useHueMotion(currentRoute,'));
assert.ok(hookLine && !hookLine.includes('christmas'));
assert.match(js, /\.bha-home--editorial-v3 \.bha-practice__editorial-header/);
assert.match(js, /\.we-wrap \.we-masthead/);
assert.match(css, /--him-travel: 24px/);
console.log('PASS seasonal compatibility and visible reveal source contract');

await import('./test-hue-in-motion-behavior.mjs');

assert.match(css, /--him-block-travel: 48px/);
assert.match(css, /animation: him-block[^;]+!important/);
assert.match(js, /repeat: isRepeat\(kind\)/);
console.log('PASS V2 full-card reveal and repeat-on-return contract');

assert.match(js, /nativeScrub/);
assert.match(js, /if \(route === 'home' && !nativeScrub\)/);
assert.match(css, /view-timeline-name: --him-world/);
assert.match(css, /animation-timeline: --him-world/);
assert.match(css, /--him-block-x: -14px/);
assert.match(js, /removeEventListener\('focusin', focus\)/);
console.log('PASS V3 native scroll timeline, directional reveal, fallback and focus cleanup contracts');


// Shared navigation must never fall back to the legacy pastel route skin.
const navShellCss = readFileSync(new URL('../src/features/hue-editorial/shell.css', import.meta.url), 'utf8');
const navRuntime = readFileSync(new URL('../src/components/GlobalEditorialAuthorityRuntime.jsx', import.meta.url), 'utf8');
assert.match(main, /data-hue-navigation=\{usesHueSite && \(currentUser \|\| hueEditorial\) \? 'on' : undefined\}/);
const globalNavRules = navShellCss.split('\n').filter(line => line.includes('.brian-nav') || line.includes('.bes-top-chrome'));
assert.ok(globalNavRules.length >= 10);
assert.ok(globalNavRules.every(line => line.includes("[data-hue-navigation='on']")), 'Navigation must not depend on the workspace allowlist');
assert.match(navRuntime, /if \(shell\?\.dataset\.hueNavigation === 'on'\) return true;/);
assert.match(navRuntime, /attributeFilter: \['data-tool', 'data-hue-editorial', 'data-hue-navigation'/);
console.log('PASS global Huế navigation source authority contract');
