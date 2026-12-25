import assert from 'node:assert/strict';
import fs from 'node:fs';
const code=fs.readFileSync(new URL('../src/pages/ObserveCollaboration.jsx',import.meta.url),'utf8').split('export default function')[0].replace(/^import[^\n]+\n/gm,'')+'\nexport {objectName,parseName};';
const {objectName,parseName}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const id='1a-b2-c3';
for (const f of [{id,code:'',name:'brian-observe-qa-20261225.pdf'},{id,code:'LPED01',name:'Minh chứng – Tiếng Việt_日本語.pdf'},{id,code:'CD05',name:'file with spaces (1).jpg'}]){
 const key=objectName(f);assert.match(key,/^[A-Za-z0-9_.-]+$/);assert(!key.includes('..'));assert.deepEqual(parseName(key),f);
}
assert.throws(()=>objectName({id:'../escape',name:'evil.pdf'}));assert.equal(parseName('not.a.valid.key'),null);assert.equal(parseName('a~0~YQ').name,'a');
console.log('PASS evidence storage keys: portable ASCII, Unicode round trip, empty criterion, malformed and legacy keys');
