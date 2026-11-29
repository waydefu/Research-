import { allDocs, resolveLocal, ROOT, BASE } from '../src/lib/catalog.mjs';
import { mkdirSync, copyFileSync, writeFileSync, mkdtempSync, realpathSync, statSync, rmSync } from 'node:fs';
import { resolve, dirname, join, relative, sep, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { generateResearchArt } from './generate-research-art.mjs';
import { installGeneratedOutputs } from './unify-home.mjs';

const assetPrefix = BASE + 'source-assets/';
const inside = (root, file) => {
  const path = relative(root, file);
  return path !== '' && path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path);
};

export function collectLinkedAssets(docs, repoRoot = ROOT, resolveLink = resolveLocal) {
  const root = realpathSync(repoRoot);
  const assets = new Map();
  for (const d of docs) {
    // Repo-integrity checks own existing links; this checks public site routing.
    const stripped = d.text.replace(/^`{3}[^\n]*\n[\s\S]*?^`{3}\s*$/gm, '');
    for (const m of stripped.matchAll(/!?\[[^\]]*\]\((<?[^\s)]+>?)/g)) {
      const raw = m[1].replace(/^<|>$/g, '');
      if (raw.startsWith('#') || raw.startsWith('//')) continue;
      const target = resolveLink(d, raw);
      // An external URL containing "/source-assets/" is not a local asset.
      if (target.kind !== 'pass' || !target.url?.startsWith(assetPrefix)) continue;
      const path = decodeURIComponent(target.url.slice(assetPrefix.length).split(/[?#]/, 1)[0]);
      const parts = path.split('/');
      const candidate = resolve(root, path);
      if (parts.some(p => !p || p === '.' || p === '..' || p.includes('\\')) || !inside(root, candidate)) {
        throw new Error('不安全的靜態資產路徑：' + path);
      }
      const source = realpathSync(candidate);
      if (source !== candidate || !inside(root, source) || !statSync(source).isFile()) throw new Error('不安全的靜態資產來源：' + path);
      assets.set(path, source);
    }
  }
  return assets;
}

// Archive the source strings verbatim, separately from the public Pagefind index.
export function archivedOriginalIndex(docs) {
  return {
    schemaVersion: 1, scope: 'archived-original-markdown',
    documents: docs.map(d => ({
      file: d.file, href: d.href, title: d.title, publicTitle: d.publicTitle, group: d.group,
      topic: d.topic, tags: d.tags, sha: d.sha, date: d.date, text: d.text
    }))
  };
}

// All managed assets are generated in staging before replacing the previous output.
// Replacing the whole managed directories also removes orphaned generated assets.
// Existing source/public files outside these three ignored paths are not touched.
export function prepareOutput(docs, repoRoot = ROOT, resolveLink = resolveLocal, generateArt = generateResearchArt) {
  if (!docs.length) throw new Error('來源研究庫是空的');
  if (docs.some(d => d.file.endsWith('THREAT-MODEL.md'))) throw new Error('威脅模型不得進入公開內容');
  const assets = collectLinkedAssets(docs, repoRoot, resolveLink);
  const cache = join(repoRoot, 'site', '.cache');
  const publicDir = join(repoRoot, 'site', 'public');
  mkdirSync(cache, { recursive: true });
  const stage = mkdtempSync(join(cache, 'preflight-'));
  try {
    const assetDir = join(stage, 'source-assets');
    mkdirSync(assetDir);
    for (const [path, source] of assets) {
      const dest = join(assetDir, path);
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(source, dest);
    }
    const art = generateArt(docs, join(stage, 'research-figures'));
    writeFileSync(join(stage, 'original-search-index.json'), JSON.stringify(archivedOriginalIndex(docs)) + '\n', 'utf8');
    installGeneratedOutputs(stage, publicDir, [
      ['source-assets', 'directory'],
      ['research-figures', 'directory'],
      ['original-search-index.json', 'file']
    ]);
    return { assetCount: assets.size, written: art.written };
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const docs = allDocs();
  const result = prepareOutput(docs);
  console.log('P0 preflight: ' + docs.length + ' Markdown files, ' + result.assetCount + ' distinct linked asset copies; ' + result.written + ' original article diagrams; all checked.');
}
