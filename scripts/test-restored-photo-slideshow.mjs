import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.window={location:{hostname:'esl-brian.vercel.app'}};
const {isMainSiteDisabledPath,isLegacyModuleRequestBlocked,isSlideshowRoute}=await import('../src/data/mainSiteModulePolicy.js');
for(const path of ['slideshow','photo-slideshow','#/slideshow?album=halloween','route:slideshow'])assert.equal(isMainSiteDisabledPath(path),false,path);
for(const path of ['attendance','immersive-gallery','gallery-create','museum-lab'])assert.equal(isMainSiteDisabledPath(path),true,path);
assert.equal(isSlideshowRoute('#/slideshow?album=halloween&view=home'),true);
assert.equal(isSlideshowRoute('#/slideshow-other'),false);
for(const path of ['/rest/v1/bes_slideshow_albums','/rest/v1/bes_slideshow_slides','/rest/v1/rpc/bes_slideshow_vote','/storage/v1/object/public/brian-slideshows/photo.webp','/storage/v1/object/sign/brian-slideshow-html/index.html']){
  assert.equal(isLegacyModuleRequestBlocked(path,'#/slideshow?album=halloween'),false,path);
  assert.equal(isLegacyModuleRequestBlocked(path,'#/home'),true,path);
}
for(const path of ['/rest/v1/bes_museum_artworks','/rest/v1/brian_gallery_projects','/storage/v1/object/public/museum-artwork-private/a.jpg'])assert.equal(isLegacyModuleRequestBlocked(path,'#/slideshow'),true,path);
const read=p=>readFileSync(p,'utf8');
assert.ok(read('src/data/appVisibilityRegistry.js').includes("slug: 'photo-slideshow', route: 'slideshow'"));
assert.ok(read('src/pages/appsDirectoryData.js').includes("'photo-slideshow', 'news-reader'"));
assert.ok(!read('src/utils/permissions.js').includes('|route:slideshow$'));
assert.ok(read('src/utils/supabase.js').includes('isLegacyModuleRequestBlocked(path,hash)'));
assert.ok(read('src/components/HomePublishedSlideshow.jsx').includes('mainSiteModulesDisabled ? null'));
assert.ok(read('src/main.jsx').includes("currentRoute === 'slideshow' && <PhotoSlideshow"));
console.log('Standalone slideshow restoration and egress scope PASS');
