import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizePublicNews,capturePublicNews,SNAPSHOT_PATHS,snapshotReader} from '../src/utils/sandboxPublicNews.mjs';
import {allowedRequest} from '../src/sandbox/isolation.mjs';
const good={id:'a',source:'BBC News',title:'Example',link:'https://www.bbc.com/news/example',summary:'Summary',content:'One paragraph.\n\nAnother paragraph.',image:'https://example.com/tracker',secret:'never copy'};
const en=normalizePublicNews({items:[good,{...good,id:'b'},{...good,link:'https://bbc.com.evil.test/news'},{...good,link:'javascript:alert(1)'},{...good,link:'https://user:password@bbc.com/news'}]},'en');
assert.equal(en.items.length,1);assert.equal(en.items[0].image,'');assert.ok(!Object.hasOwn(en.items[0],'secret'));assert.equal(snapshotReader(en.items[0]).blocks.length,2);assert.equal(snapshotReader(en.items[0]).full,false);
assert.equal(normalizePublicNews({items:[{source:'Tuổi Trẻ',title:'Tin',link:'https://tuoitre.vn/tin.htm'}]},'vi').items.length,1);
for(const ch of ['vi','en']){assert.equal(allowedRequest(SNAPSHOT_PATHS[ch]),true);assert.equal(allowedRequest(SNAPSHOT_PATHS[ch],'POST'),false);await capturePublicNews(ch,async(url,opts)=>{assert.equal(url,'https://esl-brian.vercel.app/api/news-feed?language='+ch+'&category='+(ch==='vi'?'all':'top'));assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');return {ok:true,json:async()=>({items:[]})};});}
assert.equal(allowedRequest('/api/news-feed?language=vi'),false);assert.equal(allowedRequest('/api/news-article','POST'),false);
const dash=fs.readFileSync('src/components/DashboardNewsHub.jsx','utf8');assert.ok(dash.includes('fetch(SNAPSHOT_PATHS[channel]'));assert.ok(dash.indexOf('if (isolatedNews) {')<dash.indexOf("fetch('/api/news-article'"));assert.ok(dash.includes('snapshotReader(item)'));
const build=fs.readFileSync('scripts/build-synced-sandbox.mjs','utf8');assert.ok(build.includes("['vi','en'].map(channel=>capturePublicNews(channel))"));assert.ok(build.includes("'public'+SNAPSHOT_PATHS[channel]"));
console.log('PASS: both public news channels, static isolated reading, strict publisher URLs, no new runtime network permissions.');
