// Local content index: no network calls, no cloud backups, no AI inference.
import {officeKind,readOfficeFields} from './officeCopy.js';
import {readPdfTextFromBuffer} from '../../utils/documentParsers.js';
import {textFile} from './core.js';
const MAX_CHARS=100000;
export const normalizeSearch=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
export function searchableDocument(doc){return !!doc?.blob&&(textFile(doc)||officeKind(doc.name)||doc.mime==='application/pdf'||/\.pdf$/i.test(doc.name));}
export async function extractIndex(doc){
 if(!searchableDocument(doc))throw Error('Document must be available locally in a supported format.');
 if(doc.blob.size>8*1024*1024)throw Error('Content indexing supports files up to 8 MB.');
 let value;
 if(officeKind(doc.name))value=(await readOfficeFields(doc.blob,doc.name)).map(f=>f.text).join('\n');
 else if(doc.mime==='application/pdf'||/\.pdf$/i.test(doc.name))value=await readPdfTextFromBuffer(await doc.blob.arrayBuffer(),{maxPages:30,maxChars:MAX_CHARS});
 else value=await doc.blob.slice(0,MAX_CHARS*4).text();
 return {id:'index:'+doc.id,kind:'content-index',localOnly:true,documentId:doc.id,text:value.slice(0,MAX_CHARS),indexedAt:new Date().toISOString(),size:doc.blob.size};
}
export function contentMatches(rows,query){
 const terms=normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
 if(!terms.length)return [];
 const docs=new Map(rows.filter(r=>r.kind==='document').map(r=>[r.id,r]));
 return rows.filter(r=>r.kind==='content-index'&&docs.has(r.documentId)&&(!docs.get(r.documentId).blob||docs.get(r.documentId).blob.size===r.size)).flatMap(r=>{
 const hay=normalizeSearch(r.text);
 if(!terms.every(t=>hay.includes(t)))return [];
 const i=hay.indexOf(terms[0]);
 return [{doc:docs.get(r.documentId),snippet:r.text.slice(Math.max(0,i-80),Math.min(r.text.length,i+180)),indexedAt:r.indexedAt}];
 }).slice(0,100);
}
export function resumeSuggestions(rows,now=Date.now()){
 const docs=new Map(rows.filter(r=>r.kind==='document').map(r=>[r.id,r]));
 const drafts=rows.filter(r=>r.kind==='draft'&&docs.has(r.documentId)).map(r=>docs.get(r.documentId));
 const recent=new Map();for(const e of rows.filter(r=>r.kind==='event'&&['document.open','document.edit','version.create'].includes(r.action)&&docs.has(r.documentId))){if(!recent.has(e.documentId)||String(e.createdAt)>String(recent.get(e.documentId).createdAt))recent.set(e.documentId,e);}
 const recentDocs=[...recent.values()].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,5).map(e=>({doc:docs.get(e.documentId),at:e.createdAt}));
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
 const overdue=rows.filter(r=>r.kind==='task'&&!r.completed&&r.due&&r.due<=day).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,10);
 return {drafts,recentDocs,overdue};
}
