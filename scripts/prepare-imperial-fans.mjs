import sharp from 'sharp';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';

for(const grade of [10,11,12]){
  const root=resolve('public/assets/home/royal-fans-v3/fan-'+grade);
  const source=await sharp(root+'.png').metadata();
  if(source.width!==1448||source.height!==1086||!source.hasAlpha)throw Error('Unexpected source artwork: '+grade);
  await sharp(root+'.png').resize({width:1200,withoutEnlargement:true}).webp({quality:94,alphaQuality:100,effort:6}).toFile(root+'.webp');
  const result=await sharp(root+'.webp').metadata();
  if(result.width!==1200||result.height!==900||!result.hasAlpha)throw Error('Invalid WebP derivative: '+grade);
  console.log('[imperial-fans] '+grade+': '+(await stat(root+'.png')).size+' -> '+(await stat(root+'.webp')).size+' bytes');
}
