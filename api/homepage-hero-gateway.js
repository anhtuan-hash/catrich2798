import homepagePublish from '../serverless-handlers/homepage-hero-publish.js';
import homepageMobilePublish from '../serverless-handlers/homepage-mobile-hero-publish.js';
import sectionPublish from '../serverless-handlers/section-hero-publish.js';

import musicPublish from '../serverless-handlers/home-music-publish.js';

const handlers = Object.freeze({
  'music-publish': musicPublish,
  publish: homepagePublish,
  'mobile-publish': homepageMobilePublish,
  'section-publish': sectionPublish,
});

export default async function homepageHeroGateway(req, res) {
  const key = String(req.query?.handler || '').trim();
  const selected = handlers[key];
  if (!selected) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'Homepage Hero API route not found' }));
  }
  return selected(req, res);
}
