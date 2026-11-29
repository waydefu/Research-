import test from 'node:test';
import assert from 'node:assert/strict';
import {createSingularity} from '../src/experience/observatory/singularity.js';

// These tests execute the real scene and renderer with a deterministic DOM,
// frame clock and WebGL API. They prove scheduling/resource behaviour, not GPU
// driver performance or visual quality.
function fakeGL({failCompile,failLink=false}={}){
  let serial=0;
  const created=[],deleted=[],programs=[],releasedPrograms=[],draws=[];
  const gl={
    VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,
    TRIANGLES:5,
    createShader(type){const handle={type,id:++serial};created.push(handle);return handle;},
    shaderSource(){},compileShader(){},
    getShaderParameter(shader){return shader.type!==failCompile;},
    getShaderInfoLog(){return 'injected compile failure';},
    deleteShader(shader){deleted.push(shader);},
    createProgram(){const program={id:++serial};programs.push(program);return program;},
    attachShader(){},detachShader(){},linkProgram(){},
    getProgramParameter(){return !failLink;},
    getProgramInfoLog(){return 'injected link failure';},
    deleteProgram(program){releasedPrograms.push(program);},
    useProgram(){},getUniformLocation(_program,name){return name;},
    viewport(){},uniform2f(){},uniform1f(){},uniform1i(){},
    drawArrays(...args){draws.push(args);},
    created,deleted,programs,releasedPrograms,draws,
  };
  return gl;
}

for(const options of [{failCompile:1},{failCompile:2},{failLink:true}]){
  test('failed renderer setup releases every allocated shader and program '+JSON.stringify(options),()=>{
    const gl=fakeGL(options);
    const canvas={getContext:()=>gl};
    assert.throws(()=>createSingularity(canvas),/failed/i);
    assert.deepEqual(new Set(gl.deleted),new Set(gl.created));
    assert.deepEqual(gl.releasedPrograms,gl.programs);
  });
}

test('successful renderer releases compiled shader handles and disposes its program once',()=>{
  const gl=fakeGL();
  const renderer=createSingularity({getContext:()=>gl},{tier:'medium'});
  assert.deepEqual(gl.deleted,gl.created);
  assert.equal(renderer.resize(200,300),true);
  assert.equal(renderer.resize(200,300),false);
  renderer.draw();
  assert.equal(gl.draws.length,1);
  renderer.dispose();
  renderer.dispose();
  assert.deepEqual(gl.releasedPrograms,gl.programs);
});

let fixtureCount=0;
async function fixture(t,{reduce=false,mobile=false,query='',webgl=true}={}){
  const gl=fakeGL(),events=new EventTarget();
  const settings=Object.assign(new EventTarget(),{matches:reduce});
  const pending=new Map();
  const contextRequests=[];
  let id=0,now=0,intersection,resizeObserver;
  const bounds={width:1000,height:800,top:80,left:0};
  class Element extends EventTarget{
    constructor(dataset={}){
      super();this.children=[];this.dataset=dataset;this.attrs=new Map();
      this.hidden=false;this.textContent='';this.parent=null;
    }
    setAttribute(name,value){this.attrs.set(name,value);}
    getAttribute(name){return this.attrs.get(name);}
    querySelectorAll(){return [];}
    getBoundingClientRect(){return bounds;}
    replaceChildren(...nodes){this.children=nodes;nodes.forEach(node=>{node.parent=this;});}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this);}
    click(){this.dispatchEvent(new Event('click'));}
  }
  const ids=['scene','fx-root','status','controls','motion','quality','reset','menu','mobile-nav'];
  const elements=Object.fromEntries(ids.map(key=>['obs-'+key,new Element()]));
  const themes=['aurum','ember','nebula'].map(theme=>new Element({theme}));
  const mockDocument=Object.assign(new EventTarget(),{
    hidden:false,
    getElementById:id=>elements[id],
    querySelectorAll:()=>themes,
    createElement(tag){
      assert.equal(tag,'canvas');
      const canvas=new Element();
      canvas.getContext=(kind)=>{contextRequests.push(canvas);assert.equal(kind,'webgl2');return webgl?gl:null;};
      return canvas;
    }
  });
  const globals={
    document:mockDocument,
    location:{search:query},
    innerHeight:800,
    devicePixelRatio:1,
    matchMedia:media=>media.includes('prefers-reduced-motion')?settings:{matches:mobile},
    requestAnimationFrame:callback=>{pending.set(++id,callback);return id;},
    cancelAnimationFrame:callbackId=>pending.delete(callbackId),
    addEventListener:events.addEventListener.bind(events),
    IntersectionObserver:class{
      constructor(callback){this.callback=callback;intersection=this;}
      observe(){} disconnect(){this.disconnected=true;}
    },
    ResizeObserver:class{
      constructor(callback){this.callback=callback;resizeObserver=this;}
      observe(){} disconnect(){this.disconnected=true;}
    },
  };
  for(const [key,value] of Object.entries(globals)){
    const saved=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
    t.after(()=>{if(saved)Object.defineProperty(globalThis,key,saved);else delete globalThis[key];});
  }
  const get=key=>elements['obs-'+key];
  const {bootObservatory}=await import('../src/experience/observatory/scene.js?fixture='+ ++fixtureCount);
  bootObservatory();
  const until=async condition=>{
    for(let n=0;n<100&&!condition();n++)await new Promise(resolve=>setImmediate(resolve));
    assert.ok(condition(),'async renderer state never reached');
  };
  return {
    get,gl,pending,settings,themes,contextRequests,bounds,document:mockDocument,
    intersect(active){intersection.callback([{isIntersecting:active}]);},
    resize(){resizeObserver.callback();},
    observers:()=>[intersection,resizeObserver],
    until,
    async start(){this.intersect(true);await until(()=>get('scene').dataset.renderer==='shader');},
    step(dt=1000/60){now+=dt;const callbacks=[...pending.values()];pending.clear();callbacks.forEach(cb=>cb(now));},
    pageEvent(type,persisted){const event=Object.assign(new Event(type),{persisted});events.dispatchEvent(event);},
    get canvas(){return get('fx-root').children[0];}
  };
}

test('reduced-motion is a single settled frame; control/resize repaint once and then stay idle',async t=>{
  const f=await fixture(t,{reduce:true});
  await f.start();
  assert.equal(f.get('scene').dataset.phase,'0.86');
  assert.equal(f.gl.draws.length,1);
  assert.equal(f.contextRequests.length,1,'no separate WebGL probe canvas');
  assert.equal(f.pending.size,0,'reduced-motion must not request a recurring callback');
  f.themes[1].click();assert.equal(f.pending.size,1);
  f.step();assert.equal(f.gl.draws.length,2);assert.equal(f.pending.size,0);
  f.get('quality').click();f.step();
  assert.equal(f.get('scene').dataset.quality,'low');
  assert.equal(f.gl.draws.length,3);assert.equal(f.pending.size,0);
  f.resize();assert.equal(f.pending.size,0,'unchanged size does not repaint');
  f.bounds.width=900;f.resize();f.step();
  assert.equal(f.gl.draws.length,4);assert.equal(f.pending.size,0);
  const previousWidth=f.canvas.width;
  f.intersect(false);f.bounds.width=800;f.resize();
  assert.equal(f.canvas.width,previousWidth,'resize offscreen must not allocate a new drawing buffer');
  assert.equal(f.pending.size,0);
  f.intersect(true);f.step();
  assert.notEqual(f.canvas.width,previousWidth,'the foreground refresh updates the drawing buffer');
  assert.equal(f.gl.draws.length,5);assert.equal(f.pending.size,0);
});

test('paused animation freezes its phase and time; explicit play/visibility and bfcache resume safely',async t=>{
  const f=await fixture(t);
  await f.start();
  for(let i=0;i<5;i++)f.step();
  assert.equal(f.pending.size,1);
  f.get('motion').click();
  const count=f.gl.draws.length,phase=f.get('scene').dataset.phase;
  assert.equal(f.pending.size,0);
  f.step();f.step();
  assert.equal(f.gl.draws.length,count);
  assert.equal(f.get('scene').dataset.phase,phase);
  f.get('motion').click();assert.equal(f.pending.size,1);
  f.step();assert.ok(f.gl.draws.length>count);
  f.document.hidden=true;f.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.pending.size,0);
  f.document.hidden=false;f.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.pending.size,1);
  const originalCanvas=f.canvas;
  f.pageEvent('pagehide',true);
  assert.equal(f.pending.size,0);
  assert.equal(f.canvas,originalCanvas);
  assert.ok(f.observers().every(observer=>!observer.disconnected));
  f.pageEvent('pageshow',true);
  assert.equal(f.pending.size,1);
  assert.equal(f.canvas,originalCanvas);
  f.pageEvent('pagehide',false);
  assert.equal(f.pending.size,0);
  assert.equal(f.canvas,undefined);
  assert.ok(f.observers().every(observer=>observer.disconnected));
  assert.deepEqual(f.gl.releasedPrograms,f.gl.programs);
  f.pageEvent('pageshow',true);
  assert.equal(f.pending.size,0,'disposed document must never resume');
});

test('context loss stops rendering and restore recreates resources on the same canvas',async t=>{
  const f=await fixture(t,{query:'?phase=1&q=low&theme=nebula'});
  await f.start();
  f.get('motion').click();
  const canvas=f.canvas;
  const event=new Event('webglcontextlost',{cancelable:true});
  canvas.dispatchEvent(event);
  assert.equal(event.defaultPrevented,true);
  assert.equal(f.pending.size,0);
  assert.equal(f.get('scene').dataset.renderer,'poster');
  assert.equal(f.get('controls').hidden,true);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  await f.until(()=>f.get('scene').dataset.renderer==='shader');
  assert.equal(f.canvas,canvas);
  assert.deepEqual(f.contextRequests,[canvas,canvas]);
  assert.equal(f.gl.programs.length,2);
  assert.equal(f.get('controls').hidden,false);
  assert.equal(f.get('scene').dataset.theme,'nebula');
  assert.equal(f.get('scene').dataset.quality,'low');
  assert.equal(f.get('motion').getAttribute('aria-pressed'),'true');
  assert.equal(f.pending.size,0,'restore respects a user pause');
});

test('context recovery while offscreen waits for intersection and retains reduced-motion',async t=>{
  const f=await fixture(t,{reduce:true});
  await f.start();
  const canvas=f.canvas;
  canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));
  f.intersect(false);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(f.gl.programs.length,1);
  assert.equal(f.get('scene').dataset.renderer,'poster');
  assert.equal(f.pending.size,0);
  await f.start();
  assert.equal(f.canvas,canvas);
  assert.equal(f.gl.programs.length,2);
  assert.equal(f.get('scene').dataset.phase,'0.86');
  assert.equal(f.pending.size,0);
});

test('replay is an explicit opt-in to motion even under reduced motion, and pause stops it',async t=>{
  const f=await fixture(t,{reduce:true});
  await f.start();
  f.get('reset').click();
  assert.equal(f.pending.size,1);
  assert.equal(f.get('motion').getAttribute('aria-pressed'),'false');
  f.step();
  f.get('motion').click();
  assert.equal(f.pending.size,0);
  assert.equal(f.get('motion').getAttribute('aria-pressed'),'true');
});

test('slow raw intervals trigger downgrade; a normal 60 Hz mobile clock retains medium tier',async t=>{
  const f=await fixture(t,{mobile:true});
  await f.start();
  for(let i=0;i<160;i++)f.step();
  assert.equal(f.get('scene').dataset.quality,'medium');
  assert.ok(f.gl.draws.length>100,'45 Hz target should not degrade into 30 Hz pacing');
  for(let i=0;i<7;i++)f.step(200);
  assert.equal(f.get('scene').dataset.quality,'low','catastrophic raw stalls cause downgrade');
});

test('a pending lazy import does not allocate offscreen and can render after intersection returns',async t=>{
  const f=await fixture(t);
  f.intersect(true);f.intersect(false);
  await new Promise(resolve=>setImmediate(resolve));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.contextRequests.length,0);
  await f.start();
  assert.equal(f.contextRequests.length,1);
});

test('system reduced-motion change stops interpolation and renders exactly one settled frame',async t=>{
  const f=await fixture(t);
  await f.start();
  f.step();f.step();
  const count=f.gl.draws.length;
  f.settings.matches=true;f.settings.dispatchEvent(new Event('change'));
  assert.equal(f.pending.size,1);f.step();
  assert.equal(f.gl.draws.length,count+1);
  assert.equal(f.get('scene').dataset.phase,'0.86');
  assert.equal(f.pending.size,0);
});

test('missing WebGL falls back to poster without repeatedly allocating a context',async t=>{
  const f=await fixture(t,{webgl:false});
  f.intersect(true);
  await f.until(()=>f.get('scene').dataset.renderer==='poster'&&f.contextRequests.length===1);
  assert.equal(f.get('controls').hidden,true);
  assert.equal(f.pending.size,0);
  f.intersect(false);f.intersect(true);
  assert.equal(f.contextRequests.length,1);
});
