// Observatory scene: a procedural singularity drawn by one WebGL2 fragment shader.
// No 3D model, no texture, no third-party runtime. The shader module is imported only
// once the scene scrolls into view, so the first screen stays light.

const clamp=(min,n,max)=>Math.max(min,Math.min(n,max));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const isMobile=()=>matchMedia('(max-width: 700px)').matches;

const TIER_ORDER=['high','medium','low'];
const TIER_FPS={high:60,medium:45,low:24};
const STATIC_PHASE=.86;
const REPLAY_MS=3400;

export function bootObservatory(){
  const stage=document.getElementById('obs-scene');
  const mount=document.getElementById('obs-fx-root');
  const status=document.getElementById('obs-status');
  const controls=document.getElementById('obs-controls');
  const motion=document.getElementById('obs-motion');
  const quality=document.getElementById('obs-quality');
  const reset=document.getElementById('obs-reset');
  const themeButtons=[...document.querySelectorAll('#obs-themes [data-theme]')];
  const menu=document.getElementById('obs-menu');
  const mobileNav=document.getElementById('obs-mobile-nav');
  if(!stage||!mount||!status)return;

  const listeners=new AbortController();
  const signal=listeners.signal;
  menu?.addEventListener('click',()=>{
    const open=menu.getAttribute('aria-expanded')!=='true';
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open?'收合網站選單':'展開網站選單');
    mobileNav.hidden=!open;
  },{signal});
  mobileNav?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{
    mobileNav.hidden=true;menu?.setAttribute('aria-expanded','false');
    menu?.setAttribute('aria-label','展開網站選單');
  },{signal}));

  const params=new URLSearchParams(location.search);
  if(params.get('poster')==='1'){
    stage.dataset.renderer='poster';
    status.textContent='退化模式：已強制使用原創美術背景；研究與搜尋仍可閱讀。';
    return;
  }
  const fixedPhase=params.has('phase')?clamp(0,parseFloat(params.get('phase'))||0,1):null;
  const forcedTier=['low','medium','high'].includes(params.get('q'))?params.get('q'):null;
  const startTheme=['aurum','ember','nebula'].includes(params.get('theme'))?params.get('theme'):'aurum';

  let fx=null,canvas=null;
  let frame=0,active=false,initialized=false,loading=false,failed=false;
  let contextLost=false,suspended=false,disposed=false,generation=0;
  let dirty=false,paused=reduced.matches,eco=false;
  let tier=forcedTier||(isMobile()?'medium':'high');
  let time=0,lastNow=null,nextDrawAt=0,phase=0,frames=0,replayStart=null;
  let pointerX=0,pointerY=0,targetX=0,targetY=0;
  let slowFrames=0,slowSum=0;
  let currentTheme=startTheme;

  const visible=()=>active&&!document.hidden&&!contextLost&&!suspended&&!disposed;
  const resetTiming=()=>{lastNow=null;nextDrawAt=0;slowFrames=0;slowSum=0;};
  const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;resetTiming();};
  const schedule=()=>{
    if(!visible()){stop();return;}
    if(fx&&!frame&&(!paused||dirty))frame=requestAnimationFrame(loop);
  };
  const invalidate=()=>{dirty=true;schedule();};

  const scrollPhase=()=>{
    const rect=stage.getBoundingClientRect();
    const vh=innerHeight||1;
    return clamp(0,(vh*.92-rect.top)/(vh*.80),1);
  };
  const targetPhase=now=>{
    if(replayStart!==null){
      const k=clamp(0,(now-replayStart)/REPLAY_MS,1);
      if(k>=1)replayStart=null;
      return 1-Math.pow(1-k,3);
    }
    if(fixedPhase!==null)return fixedPhase;
    if(reduced.matches)return STATIC_PHASE;
    return scrollPhase();
  };

  const resize=()=>{
    if(!fx)return;
    const rect=stage.getBoundingClientRect();
    if(fx.resize(Math.max(1,rect.width),Math.max(1,rect.height),devicePixelRatio||1))dirty=true;
  };
  const paint=()=>{
    if(!fx||contextLost)return;
    fx.draw({time,phase,pointerX,pointerY});
    dirty=false;
    frames++;
    stage.dataset.frames=String(frames);
    stage.dataset.phase=phase.toFixed(2);
  };
  const applyTier=name=>{
    tier=name;
    fx?.setTier(name);
    stage.dataset.quality=name;
    resetTiming();
    resize();
    invalidate();
  };
  // Compare real intervals against the current tier's budget. Use raw intervals
  // (not the clamped simulation timestep) so severe stalls remain detectable.
  const adapt=rawDt=>{
    if(paused||tier==='low'||forcedTier)return;
    slowFrames++;slowSum+=rawDt;
    const average=slowSum/slowFrames;
    const catastrophic=slowFrames>=6&&average>140;
    const sustained=slowFrames>=40&&average>1.5*1000/TIER_FPS[tier];
    if(catastrophic||sustained){
      applyTier(TIER_ORDER[TIER_ORDER.indexOf(tier)+1]);
      status.textContent='裝置運算力有限，已自動降低畫質以維持流暢；研究內容不受影響。';
    }else if(slowFrames>=40){slowFrames=0;slowSum=0;}
  };

  function loop(now){
    frame=0;
    if(!visible()||!fx)return;
    if(paused){
      if(dirty)paint();
      return; // A static scene has no recurring callback or animation interpolation.
    }
    const gap=1000/TIER_FPS[tier];
    if(lastNow!==null&&now+1.5<nextDrawAt){schedule();return;}
    const rawDt=lastNow===null?gap:now-lastNow;
    const sample=lastNow!==null;
    const dt=Math.min(rawDt,120);
    // Use a pacing deadline instead of requiring a full interval after each draw.
    // This avoids turning a 45 Hz target into 30 Hz on a healthy 60 Hz display.
    nextDrawAt=lastNow===null||now-nextDrawAt>gap?now+gap:nextDrawAt+gap;
    lastNow=now;
    time+=dt/1000;
    phase+=(targetPhase(now)-phase)*(1-Math.exp(-dt/240));
    pointerX+=(targetX-pointerX)*(1-Math.exp(-dt/180));
    pointerY+=(targetY-pointerY)*(1-Math.exp(-dt/180));
    paint();
    if(sample)adapt(rawDt);
    schedule();
  }

  const disposeRenderer=()=>{
    try{fx?.dispose();}catch{}
    fx=null;
  };
  const release=()=>{
    generation++;
    loading=false;
    stop();
    disposeRenderer();
    if(canvas){canvas.remove();canvas=null;}
    mount.replaceChildren();
    stage.dataset.renderer='poster';
    if(controls)controls.hidden=true;
  };
  const fail=reason=>{
    failed=true;release();
    status.textContent='裝置未能執行即時繪製，已回到靜態觀測所美術；所有研究入口仍可使用。';
    console.warn('[observatory] optional renderer unavailable:',reason);
  };

  const makeCanvas=()=>{
    const node=document.createElement('canvas');
    node.setAttribute('aria-hidden','true');
    node.addEventListener('webglcontextlost',event=>{
      if(canvas!==node||disposed)return;
      event.preventDefault();contextLost=true;stop();
      // All GPU objects from the lost context are invalid.
      fx=null;
      stage.dataset.renderer='poster';
      if(controls)controls.hidden=true;
      status.textContent='圖形上下文已中斷，正在使用靜態美術；研究功能不受影響。';
    },{signal});
    node.addEventListener('webglcontextrestored',()=>{
      if(canvas!==node||disposed||!contextLost)return;
      // Recreate GPU resources on the same restored context, retaining user settings.
      contextLost=false;failed=false;
      init();
    },{signal});
    return node;
  };
  const init=async()=>{
    if(fx||failed||loading||!visible())return;
    const current=++generation;
    loading=true;
    try{
      status.textContent='正在載入奇點著色器；研究館和靜態美術不受影響。';
      const module=await import('./singularity.js');
      if(current!==generation||!visible())return; // Do not create a context offscreen or after disposal.
      if(!canvas)canvas=makeCanvas();
      // A separate probe canvas would allocate a second WebGL context.
      fx=module.createSingularity(canvas,{theme:currentTheme,tier});
      mount.replaceChildren(canvas);
      resize();
      if(!initialized){
        phase=paused?targetPhase(performance.now()):0;
        initialized=true;
      }
      paint();
      stage.dataset.renderer='shader';
      stage.dataset.theme=currentTheme;
      stage.dataset.quality=tier;
      if(controls)controls.hidden=false;
      motion.textContent=paused?'播放動態':'暫停動態';
      motion.setAttribute('aria-pressed',String(paused));
      status.textContent='即時繪製中：由單一著色器畫出的奇點，沒有 3D 模型與外部素材。畫質會依裝置自動調整；真機效能尚未量測。';
      schedule();
    }catch(error){
      if(current===generation)fail(error?.message||'Renderer initialization failed');
    }finally{
      if(current===generation)loading=false;
    }
  };
  const refresh=()=>{if(visible()){init();resize();}schedule();};

  const observer=new IntersectionObserver(entries=>{
    active=entries.some(entry=>entry.isIntersecting);
    refresh();
  },{rootMargin:'120px 0px 120px 0px',threshold:0});
  observer.observe(stage);

  motion?.addEventListener('click',()=>{
    paused=!paused;
    if(paused)replayStart=null;
    motion.textContent=paused?'播放動態':'暫停動態';
    motion.setAttribute('aria-pressed',String(paused));
    stop();
    schedule();
  },{signal});
  quality?.addEventListener('click',()=>{
    eco=!eco;
    quality.textContent='節能畫質：'+(eco?'開':'關');
    quality.setAttribute('aria-pressed',String(eco));
    applyTier(eco?'low':(forcedTier||(isMobile()?'medium':'high')));
  },{signal});
  reset?.addEventListener('click',()=>{
    replayStart=performance.now();time=0;phase=0;
    targetX=targetY=pointerX=pointerY=0;
    paused=false;
    motion.textContent='暫停動態';motion.setAttribute('aria-pressed','false');
    stop();schedule();
  },{signal});
  themeButtons.forEach(button=>button.addEventListener('click',()=>{
    const name=button.dataset.theme;
    currentTheme=name;
    fx?.setTheme(name);
    stage.dataset.theme=name;
    themeButtons.forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
    invalidate();
  },{signal}));
  themeButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.theme===currentTheme)));

  mount.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||reduced.matches||paused)return;
    const rect=stage.getBoundingClientRect();
    targetX=clamp(-1,(event.clientX-rect.left)/rect.width*2-1,1);
    targetY=clamp(-1,-((event.clientY-rect.top)/rect.height*2-1),1);
  },{passive:true,signal});
  mount.addEventListener('pointerleave',()=>{targetX=0;targetY=0;},{signal});

  const resizeObserver=new ResizeObserver(()=>{if(visible()){resize();schedule();}});
  resizeObserver.observe(stage);
  // visibilitychange is dispatched on document, not the window.
  document.addEventListener('visibilitychange',refresh,{signal});
  reduced.addEventListener?.('change',()=>{
    if(reduced.matches){
      paused=true;replayStart=null;
      phase=fixedPhase??STATIC_PHASE;
      pointerX=pointerY=targetX=targetY=0;
      motion.textContent='播放動態';motion.setAttribute('aria-pressed','true');
      stop();invalidate();
    }
    schedule();
  },{signal});
  addEventListener('pagehide',event=>{
    if(event.persisted){suspended=true;stop();return;}
    disposed=true;
    observer.disconnect();resizeObserver.disconnect();listeners.abort();release();
  },{signal});
  addEventListener('pageshow',event=>{
    if(event.persisted){suspended=false;refresh();}
  },{signal});
}
