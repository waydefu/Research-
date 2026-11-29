// Verify the single-page-host artifact; no copied legacy V2 application.
import {readdirSync,readFileSync,existsSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {canonicalHome,legacyRedirect,v3HomeRedirect} from './unify-home.mjs';
import {verifyOriginalArchive,verifyResearchGraph} from './postbuild-verify.mjs';
import {allDocs,BASE} from '../src/lib/catalog.mjs';

const assert=(check,msg)=>{if(!check)throw Error('Single Pages artifact invalid: '+msg);};
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const walk=(dir,root=dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  const full=join(dir,e.name);
  if(e.isDirectory())return walk(full,root);
  assert(e.isFile(),'Unexpected non-file asset '+full);
  return [relative(root,full)];
}).sort();

export function verifyPagesRoot(source,publish){
  const rootEntries=readdirSync(publish,{withFileTypes:true});
  const expectedRoot=['.nojekyll','index.html','v2','v3'];
  assert(JSON.stringify(rootEntries.map(e=>e.name).sort())===JSON.stringify(expectedRoot),'unexpected root artifacts');
  for(const entry of rootEntries){
    assert(entry.name==='v2'||entry.name==='v3'?entry.isDirectory():entry.isFile(),'unexpected root entry type: '+entry.name);
  }
  assert(readFileSync(join(publish,'.nojekyll')).length===0,'nojekyll marker must be empty');
  const home=readFileSync(join(publish,'index.html'),'utf8');
  assert(home===canonicalHome(readFileSync(join(source,'index.html'),'utf8')),'canonical root differs from the reviewed built source');
  assert(!home.includes('href="/Research-/v2/"'),'Retired V2 linked from primary home');

  const previous=walk(join(publish,'v2'));
  assert(JSON.stringify(previous)===JSON.stringify(['index.html']),'Unexpected retired V2 application still published: '+previous);
  const redirect=readFileSync(join(publish,'v2/index.html'),'utf8');
  assert(redirect===legacyRedirect,'compatibility redirect differs from generated contract');
  assert(redirect.includes('url=/Research-/v3/library/'),'Old V2 URL must lead to research');
  assert(redirect.includes('noindex,follow'),'Retired route indexed as independent site');
  const v3Redirect=readFileSync(join(publish,'v3/index.html'),'utf8');
  assert(v3Redirect===v3HomeRedirect,'secondary V3 redirect differs from generated contract');
  for(const name of ['app.js','styles.css','reader-links.js','data/research-index.json']){
    assert(!existsSync(join(publish,'v2',name)),'Legacy site artifact still published: '+name);
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const source=resolve(process.cwd(),'dist');
  const publish=resolve(process.cwd(),'pages-dist');
  const v3=join(publish,'v3');
  verifyPagesRoot(source,publish);
  const original=walk(source),copied=walk(v3);
  assert(original.length>70,'Research site artifacts unexpectedly few');
  assert(JSON.stringify(original)===JSON.stringify(copied),'Astro V3 copied incompletely');
  // Only /v3/index.html intentionally differs. It must be the exact noindex
  // compatibility redirect, while all research, scripts and assets remain
  // byte-identical to the verified Astro output.
  for(const path of original){
    if(path==='index.html')continue;
    assert(hash(join(source,path))===hash(join(v3,path)),'Altered research file: '+path);
  }

  for(const path of ['index.html','library/index.html','search/index.html','graph.json','pagefind/pagefind.js','404.html']){
    assert(existsSync(join(v3,path)),'Missing V3 route or asset: '+path);
  }
  const docs=allDocs();
  assert(docs.length>=60,'Original research Markdown removed');
  for(const doc of docs){
    assert(doc.href.startsWith(BASE),'Invalid original research URL: '+doc.file);
    const route=join(v3,decodeURIComponent(doc.href.slice(BASE.length)),'index.html');
    assert(existsSync(route)&&statSync(route).size>100,'Research page missing: '+doc.file);
  }
  assert(!existsSync(join(v3,'governance/THREAT-MODEL/index.html')),'Excluded security source published');
  const graph=JSON.parse(readFileSync(join(v3,'graph.json'),'utf8'));
  verifyResearchGraph(graph);
  verifyOriginalArchive(JSON.parse(readFileSync(join(v3,'original-search-index.json'),'utf8')),docs);
  const v3index=readFileSync(join(v3,'index.html'),'utf8');
  assert(v3index===v3HomeRedirect,'Secondary home redirect differs from the generated contract');
  assert(v3index.includes('noindex,follow')&&v3index.includes('url=/Research-/'),'Secondary home must remain noindex and redirect to the root');
  console.log('Single-site Pages PASS: 1 home, 1 original V3 archive, 1 V2 compatibility redirect, '+docs.length+' source articles, '+original.length+' assets.');
}
