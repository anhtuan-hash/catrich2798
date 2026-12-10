// Shared print branding: real approved SVG paths and the live canonical website footer.
// All resources are same-origin static assets; no Supabase reads or writes.
import footerCss from '../components/SiteFooter.css?raw';

export const REPORT_BRAND = Object.freeze({
  school:'PETRUS KY SCHOOL SYSTEM',
  department:'ENGLISH DEPARTMENT',
  app:'FUN FOR ASSESSMENT',
  watermarkOpacity:.09,
  watermarkWidth:.85,
});
const originalLogo='/assets/assessment/01_Primary_Stacked.svg';
const svgUrl=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
function dataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob);
  });
}
async function staticBlob(url){
  const absolute=new URL(url,location.origin);
  if(absolute.origin!==location.origin)throw Error('Tài nguyên in không thuộc website.');
  const response=await fetch(absolute.href,{cache:'force-cache'});
  if(!response.ok)throw Error('Không tải được tài nguyên in: '+absolute.pathname);
  return response.blob();
}
async function rasterize(url,width,height,scale=3){
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Không tạo được ảnh in.');
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  // Reject a blank capture rather than silently substituting inaccurate logos.
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let ink=0;
  for(let i=0;i<pixels.length;i+=64){if(pixels[i+3]>80&&Math.min(pixels[i],pixels[i+1],pixels[i+2])<220)ink++;}
  if(ink<20)throw Error('Ảnh thương hiệu in bị trống.');
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!png)throw Error('Không chuyển được tài nguyên in sang PNG.');
  return {png:new Uint8Array(await png.arrayBuffer()),url:await dataUrl(png),width,height};
}
async function approvedMark(){
  const raw=await (await staticBlob(originalLogo)).text();
  const svg=new DOMParser().parseFromString(raw,'image/svg+xml').documentElement;
  const paths=[...svg.querySelectorAll(':scope > path')];
  if(svg.localName!=='svg'||paths.length!==4)throw Error('Logo SVG không đúng bản đã duyệt.');
  // The approved mockup uses only the emblem, not the stacked wordmark.
  // Keep both original emblem paths and colors byte-for-byte; crop empty space.
  paths.slice(2).forEach(path=>path.remove());
  svg.setAttribute('viewBox','449 160 660 566');
  svg.setAttribute('width','660');svg.setAttribute('height','566');
  const url=svgUrl(new XMLSerializer().serializeToString(svg));
  return {...await rasterize(url,660,566,4),svgUrl:url};
}
async function websiteFooter(source=document.querySelector('footer.hue-footer[data-app-shell-footer="true"]')){
  if(!source?.querySelector('.hue-footer-grid')||source.querySelectorAll('.hue-partners img').length!==3)
    throw Error('Không tìm thấy footer gốc của website. Hãy tải lại trang.');
  // The live smart footer can be collapsed, inert or mid-animation. Capture
  // only its canonical full report content, never its transient rail/geometry.
  // Do not alter the live footer, scroll position or motion controller.
  const grid=source.querySelector('.hue-footer-grid');
  const credit=source.querySelector('.hue-credit');
  const clone=source.cloneNode(false);
  clone.className='hue-footer';
  for(const attr of [...clone.attributes]){
    if(attr.name==='style'||attr.name==='id'||attr.name==='inert'||attr.name==='aria-hidden'||attr.name.startsWith('data-'))clone.removeAttribute(attr.name);
  }
  clone.append(grid.cloneNode(true));
  if(credit)clone.append(credit.cloneNode(true));
  // The canonical stylesheet renders the full three-column footer without
  // reveal controls, duplicate miniature logos or transition state.
  const originals=[...grid.querySelectorAll('img'),...(credit?[...credit.querySelectorAll('img')]:[])];
  await Promise.all([...clone.querySelectorAll('img')].map(async(img,i)=>{
    const url=originals[i].currentSrc||originals[i].src;
    img.src=await dataUrl(await staticBlob(url));img.removeAttribute('srcset');img.removeAttribute('sizes');img.loading='eager';
  }));
  const width=1440;
  const iframe=document.createElement('iframe');
  iframe.setAttribute('aria-hidden','true');iframe.tabIndex=-1;
  Object.assign(iframe.style,{position:'fixed',left:'-20000px',top:'0',width:width+'px',height:'900px',border:'0',pointerEvents:'none'});
  document.body.append(iframe);
  try{
    const doc=iframe.contentDocument;
    doc.open();doc.write('<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"><div id="root"></div></body></html>');doc.close();
    const style=doc.createElement('style');style.textContent=footerCss;doc.head.append(style);
    const root=doc.getElementById('root');root.style.width=width+'px';root.append(doc.importNode(clone,true));
    await Promise.all([...root.querySelectorAll('img')].map(img=>img.decode()));
    const height=Math.ceil(root.getBoundingClientRect().height);
    if(height<40||height>650)throw Error('Kích thước footer gốc không hợp lệ.');
    // CSS/DOM are the original web component. SVG foreignObject is only a
    // lossless browser-rendering wrapper; the PDF receives a 3x raster snapshot.
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
    svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));svg.setAttribute('viewBox','0 0 '+width+' '+height);
    const foreign=doc.createElementNS(ns,'foreignObject');foreign.setAttribute('width','100%');foreign.setAttribute('height','100%');
    const wrapper=doc.createElement('div');wrapper.setAttribute('xmlns','http://www.w3.org/1999/xhtml');
    wrapper.style.cssText='width:'+width+'px;height:'+height+'px;background:white;overflow:hidden';
    const css=doc.createElement('style');css.textContent=footerCss;wrapper.append(css,root.cloneNode(true));
    foreign.append(wrapper);svg.append(foreign);
    return await rasterize(svgUrl(new XMLSerializer().serializeToString(svg)),width,height,3);
  }finally{iframe.remove();}
}
export async function loadAssessmentPrintBranding(sourceFooter){
  const [mark,footer]=await Promise.all([approvedMark(),websiteFooter(sourceFooter)]);
  return {mark,footer};
}
