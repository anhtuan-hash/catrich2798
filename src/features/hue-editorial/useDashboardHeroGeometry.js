import {useLayoutEffect} from 'react';
export const DASHBOARD_HERO_SELECTORS=[".editorial-hero.is-minimal",".editorial-apps-hero",".hr-campus-hero",".gbmac-hero-command",".lch-hero.lch-hero--compact",".mr-report-lead",".blr-editorial-hero",".sl2-hue-editorial .sl2-heading",".route-hero",".thpt-hero",".newsroom-v823-hero",".qb-v6-hero",".student-support-hero",".admin-v41-hero",".library-v46-hero",".resource-library-hero",".textlab-material-hero",".tcg-workspace-hero",".tax-studio-hero",".v1097-hero",".v1098-hero",".v1095-hero",".v1099-hardening-hero",".bes-health-hero",".hidden-vault-hero",".bes-trash-hero",".external-app-editorial-shell",".tool-hero",".v1093-hero",".bt-hero",".mr-hero",".bsd-hero"];
const KNOWN=DASHBOARD_HERO_SELECTORS.join(',');
const EXCLUDED='[role="dialog"],[aria-modal="true"],.db-he-backdrop,.lch-editor-overlay,.hero-editor,.settings-launcher-portal,.hero-editor-preview,.hero-cms--editor-preview,[data-settings-hero-editor]';
const candidateSelector=KNOWN+',section[class*="hero"],header[class*="hero"],div[class*="hero"],article[class*="hero"]';
export function isPageHero(node){
  // This reports container also holds navigation and forms. Its lead is the page hero.
  if(!node||node.closest(EXCLUDED)||node.matches('.btp-shell,[data-ags-contained-hero="true"]'))return false;
  if(node.matches(KNOWN))return true;
  // Discover additional page headers without resizing decorative subcomponents.
  const classes=typeof node.className==='string'?node.className.split(/\s+/):[];
  return classes.some(c=>/(?:^|[-_])hero$/.test(c))&&Boolean(node.querySelector('h1'));
}
export default function useDashboardHeroGeometry(){
  useLayoutEffect(()=>{
    let frame=0,stage=null,observedFrame=null;
    const observed=new Set();
    const resize=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    function schedule(){if(!frame)frame=requestAnimationFrame(sync);}
    function sync(){
      frame=0;
      const shell=document.querySelector('#root .app-shell');
      const next=shell?.querySelector('main#bes-main-content > .bqa-content-safe-frame');
      if(!shell||shell.dataset.route==='home'||!next){resize?.disconnect();observed.clear();observedFrame=null;stage=null;return;}
      if(observedFrame!==next){resize?.disconnect();observed.clear();resize?.observe(next);observedFrame=next;}
      stage=next;
      const rect=stage.getBoundingClientRect();
      if(rect.width<=0)return;
      // Dashboard's gd-page / gd-shell / gd-top-grid fill this safe frame.
      // Using its measured content box also respects the Quick Access rail.
      const width=stage.clientWidth;
      if(width<=0)return;
      const main=stage.parentElement;
      const value=width+'px';
      if(main.style.getPropertyValue('--av-dashboard-hero-width')!==value)main.style.setProperty('--av-dashboard-hero-width',value);
      const candidates=[...stage.querySelectorAll(candidateSelector)].filter(isPageHero);
      const selected=candidates.filter(node=>!candidates.some(parent=>parent!==node&&parent.contains(node)));
      const keep=new Set(selected);
      for(const node of candidates){
        if(!keep.has(node)){node.dataset.avSizeExclude='true';delete node.dataset.avDashboardSize;continue;}
        delete node.dataset.avSizeExclude;
        node.dataset.avDashboardSize='true';
        if(!observed.has(node)){resize?.observe(node);observed.add(node);}
      }
      for(const node of observed)if(!keep.has(node)){resize?.unobserve(node);observed.delete(node);}
      for(const node of selected){
        if(!node.getClientRects().length)continue;
        const previous=parseFloat(node.style.getPropertyValue('--av-hero-alignment'))||0;
        const box=node.getBoundingClientRect();
        const correction=previous+rect.left+stage.clientLeft-box.left;
        if(Math.abs(correction-previous)>.5)node.style.setProperty('--av-hero-alignment',correction+'px');
        // Avoid clipping interactive content in exceptional long-title states.
        const overflow=node.scrollHeight>node.clientHeight+2;
        if(overflow)node.dataset.avHeroOverflow='true';else delete node.dataset.avHeroOverflow;
      }
    }
    const mutations=new MutationObserver(records=>{
      if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n instanceof Element&&(n.matches(candidateSelector)||n.matches('main,.bqa-content-safe-frame')||n.querySelector(candidateSelector)))))schedule();
    });
    const shell=document.querySelector('#root');
    if(shell)mutations.observe(shell,{childList:true,subtree:true,attributes:true,attributeFilter:['data-route','data-quick-access-safe-mode']});
    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('bes:appearance-changed',schedule);
    document.fonts?.ready?.then(schedule);
    sync();
    return()=>{mutations.disconnect();resize?.disconnect();if(frame)cancelAnimationFrame(frame);window.removeEventListener('resize',schedule);window.removeEventListener('bes:appearance-changed',schedule);};
  },[]);
}
