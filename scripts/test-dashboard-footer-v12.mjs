import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const footer=read('src/components/Footer.jsx'),css=read('src/components/SiteFooter.css');
// The approved December footer replaces the October V12 markup, not its content and accessibility requirements.
assert.match(footer,/Designed &amp; developed by/);
assert.match(footer,/const teacherName = 'Nguyễn Anh Tuấn'/);
assert.match(footer,/className="hue-credit"/);
assert.match(footer,/aria-haspopup="dialog"/);
assert.match(footer,/className="hue-partners"/);
assert.match(footer,/logo-so-gddt-tphcm\.webp/);
assert.match(footer,/logo-petrus-ky\.webp/);
assert.match(footer,/logo-cambridge-assessment\.webp/);
assert.match(css,/\.hue-footer-grid\s*\{[^}]*grid-template-columns:/);
assert.match(css,/@media\s*\(max-width: 800px\)[\s\S]*?\.hue-footer-grid\s*\{[^}]*grid-template-columns: 1fr/);
assert.equal((css.match(/{/g)||[]).length,(css.match(/}/g)||[]).length);
console.log('PASS: current shared footer preserves attribution, partner logos and responsive content.');
