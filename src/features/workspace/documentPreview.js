// Read-only previews; never execute document scripts or Office macros.
export function parseCsv(text,limit=100){
 const result=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}
 else if(c==='"'&&!field)quoted=true;else if(c===','){row.push(field);field='';}
 else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);result.push(row.slice(0,30));row=[];field='';if(result.length>=limit)return result;}
 else field+=c;}
 if(row.length||field)result.push([...row,field].slice(0,30));return result;
}
export async function readPptxOutline(blob){
 if(blob.size>5*1024*1024)throw Error('PPTX preview limit: 5 MB');
 const {default:JSZip}=await import('jszip');
 const zip=await JSZip.loadAsync(blob);
 const entries=Object.values(zip.files).filter(f=>/^ppt\/slides\/slide\d+\.xml$/.test(f.name)).sort((a,b)=>Number(a.name.match(/(\d+)\.xml$/)[1])-Number(b.name.match(/(\d+)\.xml$/)[1])).slice(0,100);
 let total=0;const out=[];
 for(const entry of entries){
  const size=entry._data?.uncompressedSize;
  if(!Number.isFinite(size)||size>512*1024||total+size>4*1024*1024)throw Error('Slide XML exceeds preview limit');
  total+=size;const xml=await entry.async('string');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  const lines=[...doc.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main','t')].map(x=>x.textContent||'').filter(Boolean);
  out.push({number:Number(entry.name.match(/(\d+)\.xml$/)[1]),lines});
 }return out;
}
