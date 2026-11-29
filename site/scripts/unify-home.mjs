// Assemble exactly one public research website. No archived V2 application.
import {cp,mkdir,readFile,writeFile,rm,mkdtemp} from 'node:fs/promises';
import {mkdtempSync,lstatSync,renameSync,rmSync} from 'node:fs';
import {resolve,join,dirname,basename} from 'node:path';
import {pathToFileURL} from 'node:url';

// The inputs are staged on the destination filesystem. Complete all generation
// first; restore the previous generation if a synchronous installation fails.
// This is not a crash-atomic transaction across multiple filesystem entries.
export function installGeneratedOutputs(stage,output,entries,move=renameSync){
  if(!lstatSync(output).isDirectory())throw Error('Generated output parent must be a real directory: '+output);
  for(const [name,type] of entries){
    if(!name||basename(name)!==name||name==='.'||name==='..')throw Error('Invalid generated output name: '+name);
    const item=lstatSync(join(stage,name));
    if(type==='directory'?!item.isDirectory():!item.isFile())throw Error('Invalid staged output type: '+name);
  }
  const backup=mkdtempSync(join(dirname(stage),'previous-'));
  const touched=[];
  let retainBackup=false;
  try{
    for(const [name] of entries){
      const target=join(output,name),previous=join(backup,name);
      const item={target,previous,saved:false,installed:false};
      touched.push(item);
      try{
        move(target,previous);
        item.saved=true;
      }catch(error){
        if(error.code!=='ENOENT')throw error;
      }
      move(join(stage,name),target);
      item.installed=true;
    }
  }catch(error){
    const failed=[];
    for(const item of touched.reverse()){
      try{
        if(item.installed)rmSync(item.target,{recursive:true,force:true});
        if(item.saved)move(item.previous,item.target);
      }catch(rollbackError){
        failed.push(rollbackError);
      }
    }
    if(failed.length){
      retainBackup=true;
      throw new AggregateError([error,...failed],'Failed to install generated output; rollback incomplete; backup retained at '+backup);
    }
    throw error;
  }finally{
    if(!retainBackup)rmSync(backup,{recursive:true,force:true});
  }
}

export function canonicalHome(html){
  // Astro now creates the canonical homepage, including its own versioned
  // style and script bundles. Keep the built HTML byte-for-byte: rewriting
  // relative asset paths here would silently fork the reviewed application.
  if(!/<html\b[^>]*\blang=["']zh-Hant-TW["']/i.test(html))
    throw Error('Canonical homepage language contract missing');
  if(!/<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']https:\/\/waydefu\.github\.io\/Research-\/["']/i.test(html))
    throw Error('Canonical homepage URL missing');
  if(!/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["']index,follow["']/i.test(html))
    throw Error('Canonical homepage indexing policy missing');
  if(!/<link\b(?=[^>]*\brel=["']stylesheet["'])(?=[^>]*\bhref=["']\/Research-\/v3\/_astro\/[^"']+\.css["'])[^>]*>/i.test(html))
    throw Error('Canonical homepage lost the Astro asset pipeline');
  if(/data:image\/webp;base64,/i.test(html))
    throw Error('Unexpected embedded WebP in canonical homepage');
  if(/<meta\b[^>]*\bhttp-equiv=["']refresh["']/i.test(html))
    throw Error('Canonical homepage must not redirect');
  if(!/<main\b[^>]*\bid=["']main["']/i.test(html) || !/<main\b[^>]*\bdata-site-home\b/i.test(html))
    throw Error('Canonical homepage semantic main missing');
  if((html.match(/<h1\b/gi)||[]).length!==1)
    throw Error('Canonical homepage must have exactly one main heading');
  for(const section of ['home','explore','featured','method']){
    if(!new RegExp(`<section\\b[^>]*\\bid=["']${section}["']`,'i').test(html))
      throw Error('Canonical homepage missing section '+section);
  }
  for(const route of ['library/','search/','research/']){
    if(!html.includes('href="/Research-/v3/'+route))
      throw Error('Canonical homepage missing working route '+route);
  }
  if(/href\s*=\s*["'][^"']*github\.com\/waydefu\/Research-\//i.test(html))
    throw Error('Canonical homepage must use local research routes');
  return html;
}

// The historical V3 landing URL still points to the single canonical root.
// All source-backed article, archive, and search routes remain at /v3/.
export const v3HomeRedirect=`<!doctype html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow">
<meta http-equiv="refresh" content="0;url=/Research-/">
<link rel="canonical" href="https://waydefu.github.io/Research-/">
<title>研究觀測所｜前往首頁</title></head><body><main>
<h1>研究觀測所已整合為單一首頁</h1>
<p><a href="/Research-/">前往正式首頁</a></p>
<p><a href="/Research-/v3/library/">瀏覽完整研究典藏</a></p>
</main></body></html>`;

export const legacyRedirect=`<!doctype html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow">
<meta http-equiv="refresh" content="0;url=/Research-/v3/library/">
<link rel="canonical" href="https://waydefu.github.io/Research-/v3/library/">
<title>研究館已整合</title></head><body><main>
<h1>研究網站已整合為單一版本</h1>
<p>舊版展示已停止維護，所有研究文章請使用正式研究館。</p>
<a href="/Research-/v3/library/">前往研究館</a>
</main></body></html>`;

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const source=resolve(process.cwd(),'dist');
  const output=resolve(process.cwd(),'pages-dist');
  const home=canonicalHome(await readFile(join(source,'index.html'),'utf8'));

  const cache=resolve('.cache');
  await mkdir(cache,{recursive:true});
  const stage=await mkdtemp(join(cache,'pages-'));
  try{
    const prepared=join(stage,'pages-dist');
    await mkdir(prepared);
    await cp(source,join(prepared,'v3'),{recursive:true});
    await writeFile(join(prepared,'index.html'),home,'utf8');
    await writeFile(join(prepared,'v3/index.html'),v3HomeRedirect,'utf8');
    await writeFile(join(prepared,'.nojekyll'),'','utf8');

    // Only a permanent navigation fallback remains at the old external address.
    await mkdir(join(prepared,'v2'),{recursive:true});
    await writeFile(join(prepared,'v2/index.html'),legacyRedirect,'utf8');
    installGeneratedOutputs(stage,dirname(output),[[basename(output),'directory']]);
  }finally{
    await rm(stage,{recursive:true,force:true});
  }
  console.log('One website: /Research-/ + /v3/ research, /v2/ compatibility redirect only; output '+output);
}
