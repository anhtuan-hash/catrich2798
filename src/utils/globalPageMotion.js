let installed = false;
let cleanupTimer = 0;
let lastRoute='',shoji=null;
function revealShoji(host){
  shoji?.remove();const r=host.getBoundingClientRect();const top=Math.max(0,r.top,document.querySelector('.bes-top-chrome')?.getBoundingClientRect().bottom||0),bottom=Math.min(innerHeight,r.bottom),left=Math.max(0,r.left),right=Math.min(innerWidth,r.right);
  if(bottom-top<100||right-left<200||!Element.prototype.animate)return;
  const overlay=document.createElement('div');shoji=overlay;overlay.setAttribute('aria-hidden','true');Object.assign(overlay.style,{position:'fixed',top:top+'px',left:left+'px',width:(right-left)+'px',height:(bottom-top)+'px',zIndex:'180',overflow:'hidden',pointerEvents:'none'});
  for(const direction of [-1,1]){const panel=document.createElement('div');Object.assign(panel.style,{position:'absolute',top:'0',bottom:'0',width:'50%',left:direction<0?'0':'50%',background:'linear-gradient(90deg,#f8f0e4d9,#fff8eeb8)',borderLeft:'1px solid #bfa17d80',borderRight:'1px solid #bfa17d80'});overlay.appendChild(panel);panel.animate([{transform:'translateX(0)',opacity:.76},{transform:'translateX('+direction*103+'%)',opacity:0}],{duration:420,easing:'cubic-bezier(.3,.65,.25,1)',fill:'forwards'});}
  document.body.appendChild(overlay);setTimeout(()=>{overlay.remove();if(shoji===overlay)shoji=null;},450);
}

const PAGE_HOST_SELECTOR = '#bes-main-content, [data-bes-main-content]';

function motionAllowed() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (document.documentElement?.dataset?.motionEnabled !== 'true'||document.documentElement.dataset.avMusicPlaying!=='true') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

function findPageHost() {
  return document.querySelector(PAGE_HOST_SELECTOR);
}

export function replayGlobalPageEntrance() {
  if (!motionAllowed()) return;

  let attempts = 0;
  const mark = () => {
    if (!motionAllowed()) return;
    const host = findPageHost();
    if (!host) {
      if (attempts++ < 12) window.requestAnimationFrame(mark);
      return;
    }

    /* The SPA keeps #bes-main-content mounted between hash routes. Temporarily
       suppress the CSS animation, force style calculation, then expose the
       global animation again so every route change gets a fresh page entrance. */
    host.style.setProperty('animation', 'none', 'important');
    host.removeAttribute('data-global-page-enter');
    void host.offsetWidth;

    window.requestAnimationFrame(() => {
      if (!host.isConnected || !motionAllowed()) {
        host.style.removeProperty('animation');
        return;
      }
      host.dataset.globalPageEnter = 'true';
      host.style.removeProperty('animation');
      void host.offsetWidth;
      window.clearTimeout(cleanupTimer);
      cleanupTimer = window.setTimeout(() => {
        if (host?.isConnected) delete host.dataset.globalPageEnter;
      }, 950);
    });
  };

  window.requestAnimationFrame(() => window.requestAnimationFrame(mark));
}

export function installGlobalPageMotion() {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') return;
  installed = true;

  const observer=new MutationObserver(()=>{if(document.documentElement.dataset.avMusicPlaying!=='true'){shoji?.remove();shoji=null;const host=findPageHost();if(host)delete host.dataset.globalPageEnter;}});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-av-music-playing']});
  const onRouteChange = () => {
    const next=location.hash.split('?')[0];const changed=lastRoute&&next!==lastRoute;lastRoute=next;
    replayGlobalPageEntrance();
    if(changed&&motionAllowed()&&document.documentElement.dataset.motionPage!=='none')requestAnimationFrame(()=>{const host=findPageHost();if(host&&motionAllowed())revealShoji(host);});
  };
  window.addEventListener('hashchange', onRouteChange);
  window.addEventListener('popstate', onRouteChange);
  window.addEventListener('bes-navigation-changed', onRouteChange);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onRouteChange, { once: true });
  } else {
    window.setTimeout(onRouteChange, 0);
  }
}