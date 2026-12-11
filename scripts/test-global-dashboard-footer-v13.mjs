import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const footer=read('src/components/Footer.jsx'),main=read('src/main.jsx'),css=read('src/components/SiteFooter.css');
// Preserve the shared footer component and route-aware behavior, without restoring V13's retired design.
assert.match(main,/<Footer language=\{language\} home=\{currentRoute === 'home'\} interactive=/);
assert.match(main,/routeKey=\{\`\$\{currentRoute\}:\$\{selectedTool\?\.slug \|\| 'root'\}\`\}/);
assert.equal((footer.match(/<footer\b/g)||[]).length,1);
assert.match(footer,/data-app-shell-footer="true"/);
assert.match(footer,/const details = <>/);
assert.match(footer,/className="hue-profile"/);
assert.match(footer,/className="hue-qualifications"/);
assert.match(footer,/className="av-footer-details-inner">\{details\}/);
assert.match(footer,/: details\}/);
assert.match(css,/\.av-smart-footer .*\.av-footer-details/);
assert.match(css,/@media print/);
console.log('PASS: shared route-aware footer, reusable content, attribution and print layout.');
