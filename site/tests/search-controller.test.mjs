import test from 'node:test';
import assert from 'node:assert/strict';
import {bootSearch} from '../src/experience/search/controller.js';

// Minimal DOM adapter: exercise the controller's actual event handlers and
// state transitions under deterministic network faults without a browser.
function node(kind='element'){
  return {
    kind,children:[],listeners:new Map(),value:'',options:[],hidden:false,disabled:false,textContent:'',
    addEventListener(name,fn){this.listeners.set(name,fn)},
    emit(name){return this.listeners.get(name)?.({preventDefault(){}})},
    append(...children){
      for(const child of children)this.children.push(...(child.kind==='fragment'?child.children:[child]));
    },
    replaceChildren(...children){this.children=[];this.append(...children)}
  };
}
function deferred(){
  let resolve,reject;
  const promise=new Promise((a,b)=>{resolve=a;reject=b});
  return {promise,resolve,reject};
}
const base='/Research-/v3/';
const row=i=>({url:base+'research/mock-'+i+'/',meta:{title:'研究 '+i}});
function fixture({queryString='',importPublicApi=async()=>{throw Error('Pagefind should not load')},
  fetchOriginalIndex=async()=>{throw Error('archive should not load')}}={}){
  const ids=['search-form','search-term','domain-filter','topic-filter','tag-filter','search-feedback',
    'search-results','search-load-more','search-fallback'];
  const elements=Object.fromEntries(ids.map(id=>[id,node()]));
  const radios=['public','original'].map(value=>({...node(),value,checked:value==='public'}));
  // Mirror the native single-selection semantics when a URL selects original.
  for(const radio of radios){
    let selected=radio.checked;
    Object.defineProperty(radio,'checked',{
      get:()=>selected,set(value){
        selected=value;
        if(value)for(const other of radios)if(other!==radio)other.checked=false;
      }
    });
  }
  const document={
    getElementById:id=>elements[id],querySelectorAll:()=>radios,
    createElement:kind=>node(kind),createDocumentFragment:()=>node('fragment')
  };
  const controller=bootSearch({document,queryString,base,importPublicApi,fetchOriginalIndex});
  const input=elements['search-term'],list=elements['search-results'];
  return {
    ...controller,elements,list,feedback:elements['search-feedback'],fallback:elements['search-fallback'],
    more:elements['search-load-more'],input,
    submit(keyword){input.value=keyword;return elements['search-form'].emit('submit')},
    selectScope(value){const radio=radios.find(r=>r.value===value);radio.checked=true;return radio.emit('change')},
    links(){return list.children.map(li=>li.children[0].href)}
  };
}
test('lazy archive scope is independent, retries failed fetch and caches successful request',async()=>{
  let publicCalls=0,originalCalls=0;
  const f=fixture({
    importPublicApi:async()=>{publicCalls++;throw Error('unexpected Pagefind request')},
    fetchOriginalIndex:async()=>{
      if(++originalCalls===1)return {ok:false};
      return {ok:true,json:async()=>({scope:'archived-original-markdown',documents:[{
        text:'研究內容與證據',title:'歷史研究',publicTitle:'歷史研究',group:'test',topic:'test',
        tags:[],href:row(0).url,file:'research/mock.md',date:'2026-11-29'
      }]})};
    }
  });
  await f.ready;
  assert.equal(publicCalls,0);
  assert.equal(originalCalls,0);
  await f.selectScope('original');
  await f.submit('證據');
  assert.match(f.feedback.textContent,/搜尋發生錯誤/);
  assert.equal(f.fallback.hidden,false);
  await f.submit('證據');
  assert.deepEqual(f.links(),[row(0).url]);
  assert.equal(f.fallback.hidden,true);
  await f.submit('研究');
  assert.equal(originalCalls,2);
  assert.equal(publicCalls,0);
});

test('public API options failure does not retain an uninitialised API',async()=>{
  let attempts=0,searches=0;
  const api={options:async()=>{if(++attempts===1)throw Error('temporary init error')},
    search:async()=>{searches++;return {results:[{data:async()=>row(0)}]}}};
  const f=fixture({importPublicApi:async()=>api});
  await f.submit('研究');
  assert.match(f.feedback.textContent,/搜尋發生錯誤/);
  assert.equal(searches,0);
  await f.submit('研究');
  assert.deepEqual(f.links(),[row(0).url]);
  assert.equal(attempts,2);
  assert.equal(searches,1);
});

test('page append is atomic on fetch/render failure; retry keeps offsets without duplicate links',async()=>{
  let failed=false,malformed=false;
  const api={options:async()=>{},search:async()=>({
    results:Array.from({length:27},(_,i)=>({data:async()=>{
      if(i===9&&!failed){failed=true;throw Error('temporary details error')}
      if(i===10&&!malformed){malformed=true;return null}
      return row(i);
    }}))
  })};
  const f=fixture({importPublicApi:async()=>api});
  await f.submit('研究');
  assert.equal(f.more.hidden,false);
  assert.equal(f.more.disabled,false);
  assert.equal(f.more.textContent,'重試載入研究');
  assert.equal(f.fallback.hidden,false);
  assert.deepEqual(f.links(),[]);
  // The first rejected chunk still invokes all data() functions, so a
  // transient invalid row may have happened alongside the rejected detail.
  await f.more.emit('click');
  assert.equal(f.list.children.length,25);
  assert.equal(f.fallback.hidden,true);
  await f.more.emit('click');
  assert.equal(f.more.hidden,true);
  assert.match(f.feedback.textContent,/已顯示 27 項/);
  assert.deepEqual(f.links(),Array.from({length:27},(_,i)=>row(i).url));
});

test('render failure after earlier rows leaves no partial DOM and retries the full chunk',async()=>{
  let malformed=true;
  const f=fixture({importPublicApi:async()=>({
    options:async()=>{},search:async()=>({results:[{data:async()=>row(0)},{data:async()=>{
      if(malformed){malformed=false;return null}return row(1);
    }}]})
  })});
  await f.submit('研究');
  assert.deepEqual(f.links(),[]);
  assert.equal(f.more.textContent,'重試載入研究');
  await f.more.emit('click');
  assert.deepEqual(f.links(),[row(0).url,row(1).url]);
});

test('scope change clears visible results and invalidates out-of-order pending pages',async()=>{
  const pending=deferred(),started=deferred();
  const f=fixture({importPublicApi:async()=>({
    options:async()=>{},search:async(query)=>({results:[{data:async()=>{
      if(query==='等待'){started.resolve();await pending.promise}
      return row(0);
    }}]})
  })});
  await f.submit('研究');
  assert.equal(f.links().length,1);
  f.input.value='';
  await f.selectScope('original');
  assert.deepEqual(f.links(),[]);
  await f.selectScope('public');
  const old=f.submit('等待');
  await started.promise;
  f.input.value='';
  await f.selectScope('original');
  pending.resolve();
  await old;
  assert.deepEqual(f.links(),[]);
  assert.match(f.feedback.textContent,/歷史原文可能含過期資訊/);
  assert.equal(f.more.hidden,true);
  assert.equal(f.more.disabled,false);
});

test('concurrent public queries share pending initialisation and only newest result is rendered',async()=>{
  const initialising=deferred();
  let imports=0;
  const f=fixture({importPublicApi:()=>{
    imports++;
    return initialising.promise;
  }});
  const first=f.submit('第一批'),latest=f.submit('第二批');
  initialising.resolve({options:async()=>{},search:async query=>({
    results:[{data:async()=>row(query==='第二批'?2:1)}]
  })});
  await Promise.all([first,latest]);
  assert.equal(imports,1);
  assert.deepEqual(f.links(),[row(2).url]);
});
