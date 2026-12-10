// Bounded, local OOXML editing. Original archive is never overwritten.
const NS={word:'http://schemas.openxmlformats.org/wordprocessingml/2006/main',drawing:'http://schemas.openxmlformats.org/drawingml/2006/main',sheet:'http://schemas.openxmlformats.org/spreadsheetml/2006/main'};
const XML='http://www.w3.org/XML/1998/namespace';
export function officeKind(name){return String(name||'').match(/\.(docx|xlsx|pptx)$/i)?.[1].toLowerCase()||'';}
export function officePartNames(kind,names){
 if(kind==='docx')return names.filter(n=>n==='word/document.xml');
 if(kind==='pptx')return names.filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>Number(a.match(/(\d+)\.xml$/)[1])-Number(b.match(/(\d+)\.xml$/)[1])).slice(0,60);
 if(kind==='xlsx')return names.filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a,b)=>Number(a.match(/(\d+)\.xml$/)[1])-Number(b.match(/(\d+)\.xml$/)[1])).slice(0,12);
 return [];
}
export function officeCopyName(name){return String(name).replace(/\.(docx|xlsx|pptx)$/i,' - edited copy.$1');}
async function archive(blob){
 if(blob.size>8*1024*1024)throw Error('Office editor supports files up to 8 MB.');
 const {default:JSZip}=await import('jszip');
 const zip=await JSZip.loadAsync(blob);
 const entries=Object.values(zip.files).filter(x=>!x.dir);
 if(entries.length>1500||entries.some(x=>/vbaProject|_xmlsignatures|encryptedPackage/i.test(x.name)))throw Error('Signed, macro-enabled or oversized archive is not supported.');
 let total=0;for(const e of entries){const size=e._data?.uncompressedSize;if(!Number.isFinite(size)||size<0||size>24*1024*1024)throw Error('Unsupported archive entry size.');total+=size;}
 if(total>64*1024*1024)throw Error('Expanded archive exceeds 64 MB.');
 return zip;
}
async function xmlPart(zip,path){
 const entry=zip.file(path);if(!entry||entry._data?.uncompressedSize>4*1024*1024)throw Error('Unsupported XML part.');
 const text=await entry.async('string');
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('XML declarations are not supported.');
 const dom=new DOMParser().parseFromString(text,'application/xml');if(dom.getElementsByTagName('parsererror').length)throw Error('Invalid Office XML.');
 return dom;
}
function editableNodes(dom,kind,shared){
 if(kind==='docx'||kind==='pptx'){
  const ns=kind==='docx'?NS.word:NS.drawing;
  return [...dom.getElementsByTagNameNS(ns,'t')].map((node,i)=>({node,key:String(i),text:node.textContent||''})).filter(x=>x.text.trim()).slice(0,500);
 }
 return [...dom.getElementsByTagNameNS(NS.sheet,'c')].filter(c=>!c.getElementsByTagNameNS(NS.sheet,'f').length&&['s','inlineStr'].includes(c.getAttribute('t'))).map(c=>{
  const type=c.getAttribute('t'),v=c.getElementsByTagNameNS(NS.sheet,'v')[0],str=c.getElementsByTagNameNS(NS.sheet,'is')[0];
  const idx=v&&/^\d+$/.test(v.textContent||'')?Number(v.textContent):-1;
  const text=type==='s'?shared[idx]:str?.textContent;
  return {node:c,key:c.getAttribute('r')||'',text:text??''};
 }).filter(x=>x.key&&x.text.trim()).slice(0,500);
}
async function sharedStrings(zip){
 if(!zip.file('xl/sharedStrings.xml'))return [];
 const dom=await xmlPart(zip,'xl/sharedStrings.xml');
 return [...dom.getElementsByTagNameNS(NS.sheet,'si')].map(si=>[...si.getElementsByTagNameNS(NS.sheet,'t')].map(t=>t.textContent||'').join(''));
}
export async function readOfficeFields(blob,name){
 const kind=officeKind(name);if(!kind)throw Error('Unsupported Office type.');
 const zip=await archive(blob);const shared=kind==='xlsx'?await sharedStrings(zip):[];
 const parts=officePartNames(kind,Object.keys(zip.files));if(!parts.length)throw Error('Office document structure not found.');
 const fields=[];for(const part of parts){const dom=await xmlPart(zip,part);for(const f of editableNodes(dom,kind,shared)){fields.push({id:part+'#'+f.key,part,key:f.key,text:f.text});if(fields.length>=1000)return fields;}}
 return fields;
}
export async function patchOfficeCopy(blob,name,changes){
 const kind=officeKind(name);if(!kind)throw Error('Unsupported Office type.');
 const zip=await archive(blob),shared=kind==='xlsx'?await sharedStrings(zip):[];
 const parts=officePartNames(kind,Object.keys(zip.files));
 const requested=new Map(Object.entries(changes||{}));let patched=0;
 if(!requested.size||requested.size>1000)throw Error('No supported edits or too many edits.');
 for(const part of parts){
  if(![...requested.keys()].some(k=>k.startsWith(part+'#')))continue;
  const dom=await xmlPart(zip,part);let dirty=false;
  for(const f of editableNodes(dom,kind,shared)){
   const id=part+'#'+f.key;if(!requested.has(id))continue;
   const value=requested.get(id);if(typeof value!=='string'||value.length>12000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))throw Error('Invalid text edit.');
   if(kind==='xlsx'){
    const c=f.node;for(const child of [...c.childNodes])if(['v','is'].includes(child.localName)&&child.namespaceURI===NS.sheet)c.removeChild(child);
    c.setAttribute('t','inlineStr');const inline=dom.createElementNS(NS.sheet,'is'),t=dom.createElementNS(NS.sheet,'t');t.setAttributeNS(XML,'xml:space','preserve');t.textContent=value;inline.appendChild(t);c.appendChild(inline);
   }else{f.node.textContent=value;f.node.setAttributeNS(XML,'xml:space','preserve');}
   dirty=true;patched++;requested.delete(id);
  }
  if(dirty)zip.file(part,new XMLSerializer().serializeToString(dom));
 }
 if(requested.size||!patched)throw Error('Some fields no longer match the original document.');
 const type={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}[kind];
 return zip.generateAsync({type:'blob',mimeType:type,compression:'DEFLATE',compressionOptions:{level:3}});
}

export function versionGroups(docs){
 const roots=new Map();
 for(const d of docs){const root=d.versionOf||d.id;if(!roots.has(root))roots.set(root,[]);roots.get(root).push(d);}
 return [...roots.entries()].filter(([,items])=>items.length>1||items.some(d=>d.versionOf)).map(([root,items])=>({root,items:items.sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))),original:items.find(d=>d.id===root)}));
}
