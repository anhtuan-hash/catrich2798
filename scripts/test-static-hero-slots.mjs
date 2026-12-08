import assert from 'node:assert/strict';
import {STATIC_HERO_SLOTS,staticHeroPath,renderStaticHeroCss} from '../src/utils/staticHeroSlots.js';
assert.equal(new Set(STATIC_HERO_SLOTS.map(s=>s.id)).size,STATIC_HERO_SLOTS.length);
assert.equal(staticHeroPath('https://evil.test/a.png'),'');
assert.equal(staticHeroPath('/hero/media/../../x'),'');
const url='/hero/media/section-0123456789abcdef01234567.webp';
assert.equal(staticHeroPath(url),url);
const css=renderStaticHeroCss({apps:{url},'monthly-reports':{url},unknown:{url}});
assert.match(css,/editorial-apps-hue-art/);assert.match(css,/mr-report-lead::before/);assert.doesNotMatch(css,/unknown|gbmac-hero|gd-hue-editorial/);
assert.equal(renderStaticHeroCss({}).includes('background-image'),false);
console.log('Static hero registry tests passed');

assert.equal(renderStaticHeroCss({}), '/* Generated artwork overrides. No functional UI is modified. */\n');
assert.ok(STATIC_HERO_SLOTS.every(slot => slot.art.includes('/fine-ink/')));
