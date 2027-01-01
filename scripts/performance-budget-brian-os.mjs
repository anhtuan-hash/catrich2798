import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';

// Baseline: production 54b0950922f3ff427e92ebc58fbd44764f239799,
// built with the same installed Vite 8.1.3 toolchain on 2027-01-01.
// No relaxation of the historical absolute CSS target is implied.
const baseline = { mainCss: 2151071, mainCssGzip: 302368, mainJs: 631207, mainJsGzip: 170379 };
const dir = 'dist/assets';
const html = fs.readFileSync('dist/index.html','utf8');
const names = fs.readdirSync(dir);
function largest(pattern) {
  const matches = names.filter(n => pattern.test(n)).map(n => {
    const bytes = fs.readFileSync(dir + '/' + n);
    return { name:n, bytes:bytes.length, gzip:gzipSync(bytes).length };
  }).sort((a,b)=>b.bytes-a.bytes);
  assert(matches.length, 'Missing expected active asset ' + pattern);
  return matches[0];
}
const css = largest(/^main-.*\.css$/);
const js = largest(/^main-.*\.js$/);
for (const [label, actual, limit] of [
  ['main CSS raw incremental', css.bytes, Math.ceil(baseline.mainCss * 1.01)],
  ['main CSS gzip incremental', css.gzip, Math.ceil(baseline.mainCssGzip * 1.01)],
  ['main JS raw incremental', js.bytes, Math.ceil(baseline.mainJs * 1.01)],
  ['main JS gzip incremental', js.gzip, Math.ceil(baseline.mainJsGzip * 1.01)],
  ['Brian OS lazy JS', largest(/^BrianOS-.*\.js$/).bytes, 40000],
  ['Brian OS lazy CSS', largest(/^BrianOS-.*\.css$/).bytes, 60000],
  ['normal background', largest(/^hue-evening-(?!4k-).+\.webp$/).bytes, 400000],
  ['4K background', largest(/^hue-evening-4k-.*\.webp$/).bytes, 800000],
]) {
  assert(actual <= limit, label + ': ' + actual + ' > ' + limit);
  console.log('PASS:', label, actual, '/', limit, 'bytes');
}
assert(!/BrianOS-|hue-evening-/.test(html), 'Private V3 chunks/images must not be eagerly included in entry HTML.');
assert(!names.some(n => /^WorksheetFactory-/.test(n)), 'Retired module must remain absent.');
console.warn('Inherited CSS debt: historical 1.5 MB absolute main CSS target is still exceeded; this guard measures incremental V3 impact, not a site-wide optimization certificate.');
