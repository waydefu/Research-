import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { allDocs, graph, BASE } from '../src/lib/catalog.mjs';
import {toTaiwanHant} from '../src/lib/zh-hant-display.mjs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {archivedOriginalIndex} from './preflight.mjs';
import {localizeArchiveDisplay} from './localize-public-display.mjs';

export function verifyOriginalArchive(archived, docs) {
  if (!archived || archived.schemaVersion!==1 || archived.scope!=='archived-original-markdown' ||
      !Array.isArray(archived.documents) || archived.documents.length!==docs.length ||
      Object.keys(archived).length!==3)
    throw new Error('原文搜尋索引格式／覆蓋不完整');
  const expected = JSON.parse(JSON.stringify(localizeArchiveDisplay(archivedOriginalIndex(docs)).archive));
  for (let i=0; i<docs.length; i++) {
    const actual = archived.documents[i];
    if (!isDeepStrictEqual(actual, expected.documents[i]))
      throw new Error('原文搜尋索引資料／顯示欄位不相符：'+docs[i].file);
  }
}

export function verifyResearchGraph(actual, expected = graph()) {
  if (!actual || !isDeepStrictEqual(actual.nodes, expected.nodes) ||
      !isDeepStrictEqual(actual.edges, expected.edges) || Object.keys(actual).length!==2)
    throw new Error('文件圖與來源文件／連結不相符');
}

// Exports are pure validation entry points for fault-injection tests.
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {

  const docs = allDocs();
  let verified = 0;
  for (const d of docs) {
    const page = join('dist', decodeURIComponent(d.href.slice(BASE.length)), 'index.html');
    if (!existsSync(page)) throw new Error('缺少站內文件頁面: ' + d.file + ' -> ' + page);
    const html = readFileSync(page, 'utf8');
    if (!html.includes('data-pagefind-body')) throw new Error('文件未設 Pagefind 索引主體: ' + d.file);
    if (/href\s*=\s*["'][^"']*github\.com\/waydefu\/Research-\//i.test(html)) throw new Error('發現本站 GitHub 連結: ' + d.file);
    if (!html.includes(toTaiwanHant(d.title).replaceAll('&','&amp;'))) console.warn('注意：標題 HTML 轉義可能與來源不同: ' + d.file);
    verified++;
  }
  if (existsSync('dist/governance/THREAT-MODEL/index.html')) throw new Error('排除文件不應有公開頁面');
  if (!existsSync('dist/pagefind/pagefind.js')) throw new Error('Pagefind 全文索引尚未產生');
  const archivedPath='dist/original-search-index.json';
  if (!existsSync(archivedPath)) throw new Error('缺少分離的原文搜尋索引');
  const archived=JSON.parse(readFileSync(archivedPath,'utf8'));
  verifyOriginalArchive(archived, docs);
  const world = JSON.parse(readFileSync('dist/graph.json', 'utf8'));
  verifyResearchGraph(world);
  // The observatory ships one procedural shader module and no 3D model asset.
  // Check the built output, independent of WebGL availability.
  const astroDir='dist/_astro';
  const chunks=existsSync(astroDir)?readdirSync(astroDir).filter(f=>f.endsWith('.js')):[];
  const shaderChunk=chunks.find(f=>{
    const code=readFileSync(astroDir+'/'+f,'utf8');
    return code.includes('#version 300 es')&&code.includes('uPhase')&&code.includes('uTheme');
  });
  if(!shaderChunk)throw new Error('缺少奇點著色器模組：建置產物中找不到 WebGL2 著色器');
  const stray=[];
  const walk=dir=>{for(const e of readdirSync(dir,{withFileTypes:true})){
    const full=dir+'/'+e.name;
    if(e.isDirectory())walk(full);else if(/\.(glb|gltf)$/i.test(e.name))stray.push(full);
  }};
  walk('dist');
  if(stray.length)throw new Error('觀測所不應再含 3D 模型資產：'+stray.join(', '));
  console.log('Observatory verified: shader module '+shaderChunk+', no model assets.');

  console.log('P0 output verification: ' + verified + ' pages, Pagefind bundle present, graph consistent.');
}
