import test from 'node:test';
import assert from 'node:assert/strict';
import { allDocs, getDoc, resolveLocal, backlinks, graph, domainDocs, linksFrom, findDocBySource, ROOT } from '../src/lib/catalog.mjs';
import { join } from 'node:path';

test('collects source docs without copying them', () => {
  const docs = allDocs();
  assert.ok(docs.length >= 60, 'Expected real repository markdown');
  assert.equal(new Set(docs.map(d => d.file)).size, docs.length);
  assert.ok(!docs.some(d => d.file.endsWith('THREAT-MODEL.md')));
  assert.ok(docs.every(d => d.title && d.href.startsWith('/Research-/v3/')));
});
test('all generated URLs identify a unique document', () => {
  const docs = allDocs();
  assert.equal(new Set(docs.map(d => d.href)).size, docs.length);
  for (const d of docs) {
    assert.equal(getDoc(d.collection, d.id), d);
    assert.ok(domainDocs(d.group).includes(d));
  }
});
test('relative source markdown resolves to internal route', () => {
  const doc = allDocs().find(d => /\/README\.md$/.test(d.file));
  assert.ok(doc);
  assert.equal(resolveLocal(doc, '#section').url, '#section');
  assert.equal(resolveLocal(doc, 'https://example.com/').url, 'https://example.com/');
  const result = resolveLocal(doc, './README.md');
  assert.equal(result.url, doc.href);
  assert.equal(resolveLocal(doc, '/'+doc.file.replace('README', '%52EADME')).url, doc.href);
  assert.equal(resolveLocal(doc, './README.md?q=x?y#one#two').url, doc.href+'?q=x?y#one#two');
  assert.equal(resolveLocal(doc, '?section=1').url, doc.href+'?section=1');
  assert.throws(() => resolveLocal(doc, '/%2E%2E/escape.md'), /越出 Repo/);
});
test('excluded governance content is never published', () => {
  const g = allDocs().find(d => d.collection === 'governance');
  assert.ok(g);
  const x = resolveLocal(g, 'THREAT-MODEL.md');
  assert.equal(x.kind, 'plain');
  assert.equal(resolveLocal(g, '/docs/governance/%54HREAT-MODEL.md').kind, 'plain');
  assert.equal(graph().nodes.length, allDocs().length);
  assert.ok(!graph().nodes.some(n => n.id.endsWith('/THREAT-MODEL.md')));
});
test('backlinks only point to real entries', () => {
  const docs = allDocs();
  for (const doc of docs) assert.ok(backlinks(doc).every(b => docs.includes(b)));
});

test('source lookup accepts exact source paths without needing content fallback', () => {
  for (const doc of allDocs()) {
    assert.equal(findDocBySource({path:doc.file}), doc);
    assert.equal(findDocBySource({path:join(ROOT,doc.file)}), doc);
  }
});

test('graph and backlinks use unique source relationships and deterministic order', () => {
  const docs = allDocs(), first = graph();
  assert.deepEqual(graph(),first);
  assert.equal(new Set(first.edges.map(e=>JSON.stringify(e))).size,first.edges.length);
  const known=new Set(docs.map(d=>d.file));
  for(const e of first.edges) assert.ok(known.has(e.from)&&known.has(e.to));
  for (const doc of docs) {
    assert.deepEqual(linksFrom(doc),first.edges.filter(e=>e.from===doc.file).map(e=>e.to));
    assert.deepEqual(backlinks(doc),docs.filter(d=>d!==doc&&first.edges.some(e=>e.from===d.file&&e.to===doc.file)));
  }
  const source = docs.find(d=>d.collection==='research');
  const target = docs.find(d=>d.collection==='research'&&d!==source);
  const link='/'+target.file;
  const synthetic={...source,text:'[First]('+link+')\n[Second]('+link+'#section)\n[Query]('+link+'?foo=bar)\n```\n[Code](/'+docs.find(d=>d!==source&&d!==target).file+')\n```'};
  assert.deepEqual(linksFrom(synthetic),[target.file]);
});

test('mutating returned arrays cannot alter the shared catalog and link index', () => {
  const docs=allDocs(),doc=docs.find(d=>backlinks(d).length>0),count=docs.length;
  const original=backlinks(doc);
  const domain=domainDocs(doc.group);
  allDocs().pop();
  domainDocs(doc.group).pop();
  backlinks(doc).pop();
  assert.equal(allDocs().length,count);
  assert.deepEqual(domainDocs(doc.group),domain);
  assert.deepEqual(backlinks(doc),original);
});

test('GitHub Ruleset and PR links for this repo are plain text, not outgoing links', () => {
  const doc = allDocs().find(d => d.collection === 'governance');
  assert.equal(resolveLocal(doc, 'https://github.com/waydefu/Research-/rules/26319641').kind, 'plain');
  assert.equal(resolveLocal(doc, 'https://github.com/waydefu/Research-/pull/19').kind, 'plain');
  assert.equal(resolveLocal(doc, 'https://github.com/other/repo').kind, 'pass');
});
