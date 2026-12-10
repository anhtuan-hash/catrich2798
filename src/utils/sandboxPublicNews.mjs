// Public RSS snapshot only. No auth headers, user data or live sandbox requests.
export const CHANNELS=Object.freeze({vi:'all',en:'top'});
export const SNAPSHOT_PATHS=Object.freeze({vi:'/sandbox-news-feed.json',en:'/sandbox-news-feed-en.json'});
const sources=Object.freeze({'Giáo dục & Thời đại':['giaoducthoidai.vn'],'Tuổi Trẻ':['tuoitre.vn'],'BBC News':['bbc.com','bbc.co.uk'],'The Guardian':['theguardian.com']});
const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
function articleUrl(raw,source){
 try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||!sources[source]?.some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))return '';u.hash='';return u.href.slice(0,2048);}catch{return '';}
}
export function normalizePublicNews(data,channel){
 if(!Object.hasOwn(CHANNELS,channel))throw Error('Unsupported news channel');
 const items=[],seen=new Set();
 for(const raw of (Array.isArray(data?.items)?data.items:[]).slice(0,60)){
  const source=text(raw?.source,100),title=text(raw?.title,400),link=articleUrl(raw?.link,source);
  if(!title||!link||seen.has(link))continue;seen.add(link);
  // Text only, no embedded HTML, external image requests, tokens or unknown metadata.
  items.push({id:text(raw.id,180)||link,title,link,source,category:text(raw.category,60),publishedAt:text(raw.publishedAt,50),author:text(raw.author,200),summary:text(raw.summary,900),content:text(raw.content,9000),image:''});
 }
 return {language:channel,category:CHANNELS[channel],fetchedAt:text(data?.fetchedAt,50)||new Date().toISOString(),items,snapshot:true};
}
export async function capturePublicNews(channel,fetcher=fetch){
 if(!Object.hasOwn(CHANNELS,channel))throw Error('Unsupported news channel');
 const response=await fetcher('https://esl-brian.vercel.app/api/news-feed?language='+channel+'&category='+CHANNELS[channel],{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Public feed HTTP '+response.status);
 return normalizePublicNews(await response.json(),channel);
}
export function snapshotReader(item){
 const content=String(item?.content||item?.summary||item?.title||'').trim();
 return {full:false,method:'sandbox-rss-snapshot',title:item.title,author:item.author||item.source,publishedAt:item.publishedAt,image:'',blocks:content.split(/\n{2,}/).filter(Boolean).map(text=>({type:'paragraph',text}))};
}
