import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,readdirSync,rmSync,symlinkSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {collectLinkedAssets,prepareOutput,archivedOriginalIndex} from '../scripts/preflight.mjs';
import {localizeArchiveDisplay} from '../scripts/localize-public-display.mjs';
import {verifyOriginalArchive,verifyResearchGraph} from '../scripts/postbuild-verify.mjs';
import {canonicalHome,legacyRedirect,v3HomeRedirect,installGeneratedOutputs} from '../scripts/unify-home.mjs';
import {verifyPagesRoot} from '../scripts/verify-pages-bundle.mjs';

const fixture=t=>{
  const dir=mkdtempSync(join(tmpdir(),'research-artifact-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const root=join(dir,'repo');
  mkdirSync(join(root,'site/public'),{recursive:true});
  return {dir,root};
};
const write=(path,text)=>{
  mkdirSync(dirname(path),{recursive:true});
  writeFileSync(path,text,'utf8');
};
const withAstroCss=html=>html.replace('</head>','<link rel="stylesheet" href="/Research-/v3/_astro/index.test.css"></head>');
const doc={
  file:'research/sample.md',href:'/Research-/v3/research/sample/',title:'机器学习',
  publicTitle:'机器学习实践',group:'example',topic:'Example',tags:['AI'],
  sha:'a'.repeat(40),date:'2026-11-01T00:00:00+00:00',text:'# 机器学习\n源代码：`简体中文`'
};
const assetPrefix='/Research-/v3/source-assets/';
const passthrough=(_doc,url)=>({kind:'pass',url});
const fakeArt=(_docs,folder)=>{
  write(join(folder,'current.svg'),'<svg/>');
  return {written:1};
};

test('preflight deduplicates linked local assets and ignores external URL lookalikes',t=>{
  const {root}=fixture(t);
  write(join(root,'research/good.svg'),'<svg/>');
  const text='[local]('+assetPrefix+'research/good.svg)\n[again]('+assetPrefix+'research/good.svg?cache=2)\n[external](https://example.com/source-assets/absent.svg)';
  const assets=collectLinkedAssets([{...doc,text}],root,passthrough);
  assert.deepEqual([...assets.keys()],['research/good.svg']);
});

test('preflight rejects lexical traversal and symlink escape before any copy',t=>{
  const {root,dir}=fixture(t);
  write(join(dir,'outside.svg'),'<svg id="excluded"/>');
  symlinkSync(join(dir,'outside.svg'),join(root,'linked.svg'));
  write(join(root,'ordinary.svg'),'<svg/>');
  symlinkSync(join(root,'ordinary.svg'),join(root,'alias.svg'));
  for(const path of ['%2e%2e/outside.svg','linked.svg','alias.svg']){
    assert.throws(()=>collectLinkedAssets([{...doc,text:'[asset]('+assetPrefix+path+')'}],root,passthrough),/不安全的靜態資產/);
  }
});

test('successful preflight replaces stale generated assets and preserves unmanaged files',t=>{
  const {root}=fixture(t);
  const publicDir=join(root,'site/public');
  write(join(root,'research/good.svg'),'<svg/>');
  write(join(publicDir,'source-assets/stale.svg'),'stale');
  write(join(publicDir,'research-figures/stale.svg'),'stale');
  write(join(publicDir,'immutable.txt'),'keep');
  const docs=[{...doc,text:'[asset]('+assetPrefix+'research/good.svg)'}];
  const result=prepareOutput(docs,root,passthrough,fakeArt);
  assert.deepEqual(result,{assetCount:1,written:1});
  assert.deepEqual(readdirSync(join(publicDir,'source-assets')),['research']);
  assert.equal(readFileSync(join(publicDir,'source-assets/research/good.svg'),'utf8'),'<svg/>');
  assert.deepEqual(readdirSync(join(publicDir,'research-figures')),['current.svg']);
  assert.equal(readFileSync(join(publicDir,'immutable.txt'),'utf8'),'keep');
  assert.deepEqual(JSON.parse(readFileSync(join(publicDir,'original-search-index.json'),'utf8')),archivedOriginalIndex(docs));
});

test('generation failure keeps previous generated outputs and removes staging files',t=>{
  const {root}=fixture(t);
  const publicDir=join(root,'site/public');
  write(join(publicDir,'source-assets/previous.svg'),'old source');
  write(join(publicDir,'research-figures/previous.svg'),'old figure');
  write(join(publicDir,'original-search-index.json'),'previous index');
  assert.throws(()=>prepareOutput([doc],root,passthrough,(_docs,folder)=>{
    write(join(folder,'partial.svg'),'partial');
    throw Error('injected generator failure');
  }),/injected generator failure/);
  assert.equal(readFileSync(join(publicDir,'source-assets/previous.svg'),'utf8'),'old source');
  assert.equal(readFileSync(join(publicDir,'research-figures/previous.svg'),'utf8'),'old figure');
  assert.equal(readFileSync(join(publicDir,'original-search-index.json'),'utf8'),'previous index');
  assert.deepEqual(readdirSync(join(root,'site/.cache')),[]);
});

test('missing staged output is rejected before replacing any previous files',t=>{
  const {root}=fixture(t);
  const publicDir=join(root,'site/public');
  write(join(publicDir,'source-assets/previous.svg'),'old source');
  write(join(publicDir,'research-figures/previous.svg'),'old figure');
  assert.throws(()=>prepareOutput([doc],root,passthrough,()=>({written:1})),/ENOENT/);
  assert.equal(readFileSync(join(publicDir,'source-assets/previous.svg'),'utf8'),'old source');
  assert.equal(readFileSync(join(publicDir,'research-figures/previous.svg'),'utf8'),'old figure');
});

test('installation failure after first move restores the complete previous generation',t=>{
  const {root}=fixture(t);
  const output=join(root,'site/public'),stage=join(root,'stage');
  write(join(output,'source-assets/previous.svg'),'old source');
  write(join(output,'research-figures/previous.svg'),'old figure');
  write(join(stage,'source-assets/new.svg'),'new source');
  write(join(stage,'research-figures/new.svg'),'new figure');
  assert.throws(()=>installGeneratedOutputs(stage,output,[
    ['source-assets','directory'],['research-figures','directory']
  ],(from,to)=>{
    if(from===join(stage,'research-figures'))throw Error('injected rename failure');
    renameSync(from,to);
  }),/injected rename failure/);
  assert.deepEqual(readdirSync(join(output,'source-assets')),['previous.svg']);
  assert.deepEqual(readdirSync(join(output,'research-figures')),['previous.svg']);
  assert.equal(readFileSync(join(output,'source-assets/previous.svg'),'utf8'),'old source');
  assert.equal(readFileSync(join(output,'research-figures/previous.svg'),'utf8'),'old figure');
});

test('archive gate requires exact original and display data, rejecting same-count corruptions',()=>{
  const archive=localizeArchiveDisplay(archivedOriginalIndex([doc])).archive;
  assert.equal(archive.documents[0].text,doc.text);
  assert.match(archive.documents[0].displayText,/`简体中文`/);
  assert.doesNotThrow(()=>verifyOriginalArchive(archive,[doc]));
  for(const [field,value] of Object.entries({
    date:'2026-11-02T00:00:00Z',title:'fake title',publicTitle:'fake public title',
    group:'fake group',topic:'fake topic',tags:[],text:'fake original',
    displayText:'fake display',unexpected:'unexpected content'
  })){
    const corrupted=structuredClone(archive);
    corrupted.documents[0][field]=value;
    assert.throws(()=>verifyOriginalArchive(corrupted,[doc]),/資料／顯示欄位不相符/,field);
  }
  assert.throws(()=>verifyOriginalArchive({...archive,schemaVersion:9},[doc]),/格式／覆蓋不完整/);
  assert.throws(()=>verifyOriginalArchive({...archive,unexpected:'extra'},[doc]),/格式／覆蓋不完整/);
});

test('document graph gate rejects same-count wrong or duplicate nodes and wrong edges',()=>{
  const graph={
    nodes:[{id:'a',title:'A',group:'t',url:'/a/'},{id:'b',title:'B',group:'t',url:'/b/'}],
    edges:[{from:'a',to:'b'}]
  };
  assert.doesNotThrow(()=>verifyResearchGraph(graph,graph));
  assert.throws(()=>verifyResearchGraph({...graph,nodes:[graph.nodes[0],graph.nodes[0]]},graph),/文件圖/);
  assert.throws(()=>verifyResearchGraph({...graph,nodes:[graph.nodes[0],{...graph.nodes[1],id:'THREAT-MODEL.md'}]},graph),/文件圖/);
  assert.throws(()=>verifyResearchGraph({...graph,edges:[{from:'b',to:'a'}]},graph),/文件圖/);
});

test('Pages root gate rejects unplanned files and changed root/redirect content',t=>{
  const {root}=fixture(t);
  const source=join(root,'dist'),publish=join(root,'pages-dist');
  const original=withAstroCss('<!doctype html><html lang="zh-Hant-TW"><head><link rel="canonical" href="https://waydefu.github.io/Research-/"><meta name="robots" content="index,follow"></head><body><main id="main" data-site-home><section id="home"><h1>探索研究資料庫</h1></section><section id="explore"><a href="/Research-/v3/library/">典藏</a><a href="/Research-/v3/search/">搜尋</a></section><section id="featured"><a href="/Research-/v3/research/sample/">實證研究</a></section><section id="method"><p>來源可追溯</p></section></main></body></html>');
  write(join(source,'index.html'),original);
  write(join(publish,'index.html'),canonicalHome(original));
  write(join(publish,'.nojekyll'),'');
  write(join(publish,'v2/index.html'),legacyRedirect);
  write(join(publish,'v3/index.html'),v3HomeRedirect);
  assert.doesNotThrow(()=>verifyPagesRoot(source,publish));
  write(join(publish,'extra.html'),'unexpected');
  assert.throws(()=>verifyPagesRoot(source,publish),/unexpected root artifacts/);
  rmSync(join(publish,'extra.html'));
  write(join(publish,'index.html'),canonicalHome(original)+' ');
  assert.throws(()=>verifyPagesRoot(source,publish),/canonical root differs/);
  write(join(publish,'index.html'),canonicalHome(original));
  write(join(publish,'v2/index.html'),legacyRedirect+' ');
  assert.throws(()=>verifyPagesRoot(source,publish),/redirect differs/);
  write(join(publish,'v2/index.html'),legacyRedirect);
  write(join(publish,'v3/index.html'),v3HomeRedirect.replace('noindex,follow','index,follow'));
  assert.throws(()=>verifyPagesRoot(source,publish),/V3 redirect differs/);
  write(join(publish,'v3/index.html'),v3HomeRedirect);
  rmSync(join(publish,'index.html'));
  write(join(root,'unrelated.html'),canonicalHome(original));
  symlinkSync(join(root,'unrelated.html'),join(publish,'index.html'));
  assert.throws(()=>verifyPagesRoot(source,publish),/unexpected root entry type/);
});

test('canonical Astro homepage requires source-backed entry routes and refuses redirects',()=>{
  const healthy=withAstroCss('<!doctype html><html lang="zh-Hant-TW"><head><link rel="canonical" href="https://waydefu.github.io/Research-/"><meta name="robots" content="index,follow"></head><body><main id="main" data-site-home><section id="home"><h1>研究觀測所</h1></section><section id="explore"><a href="/Research-/v3/library/">典藏</a><a href="/Research-/v3/search/">搜尋</a></section><section id="featured"><a href="/Research-/v3/research/sample/">研究</a></section><section id="method">來源</section></main></body></html>');
  assert.equal(canonicalHome(healthy),healthy,'Home packaging must not rewrite Astro assets or HTML');
  const cases=[
    [healthy.replace('content="index,follow"','content="noindex,follow"'),/indexing policy/],
    [healthy.replace('<link rel="stylesheet" href="/Research-/v3/_astro/index.test.css">',''),/Astro asset pipeline/],
    [healthy.replace('</body>','<img src="data:image/webp;base64,aGVsbG8="></body>'),/Unexpected embedded WebP/],
    [healthy.replace('<main id="main" data-site-home>','<main id="main">'),/semantic main/],
    [healthy.replace('<section id="featured">','<div id="featured">'),/section featured/],
    [healthy.replace('href="/Research-/v3/search/"','href="/Research-/v2/"'),/route search/],
    [healthy.replace('</head>','<meta http-equiv="refresh" content="0;url=/Research-/v3/"></head>'),/must not redirect/],
    [healthy.replace('https://waydefu.github.io/Research-/','https://example.org/Research-/'),/URL missing/]
  ];
  for(const [html,reason] of cases)assert.throws(()=>canonicalHome(html),reason);
});
