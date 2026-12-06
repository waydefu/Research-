import test from 'node:test';
import assert from 'node:assert/strict';
import {allDocs} from '../src/lib/catalog.mjs';
import {reviewForSource} from '../src/lib/source-review.mjs';
import {visualForDoc,renderResearchArt} from '../src/lib/research-visuals.mjs';

const path='research/2026-11-universal-web-engine/47-dinggao-free-ui-motion-components.md';
const revision='2e40511bdd1ecd35f1777efdffe5926946b95c52';
const upstream='https://github.com/VaneAi888/dinggao-ui/blob/'+revision;
const components=[["01-liquid-dock","motion-liquid-dock"],["02-specular-command","motion-specular-command"],["03-segmented-capsule","motion-segmented-capsule"],["04-damped-dial","motion-damped-dial"],["05-liquid-magnifier","motion-liquid-magnifier"],["06-dynamic-island","motion-dynamic-island"],["07-dual-droplet","motion-dual-droplet"],["08-vernier-scrubber","motion-vernier-scrubber"],["09-fluid-toggle","motion-fluid-toggle"],["10-gyro-resonator","motion-gyro-resonator"],["11-liquid-pill","motion-liquid-pill"],["12-harmonic-wave","motion-harmonic-wave"]];

test('Dinggao intake indexes exactly twelve MIT components with individually pinned sources and workbenches',()=>{
  const doc=allDocs().find(d=>d.file===path);
  assert.ok(doc);
  assert.equal(doc.topic,'創意前端工具與函式庫');
  assert.ok(doc.tags.includes('MIT'));
  const headings=doc.text.match(/^### \d{2}｜/gm)||[];
  assert.equal(headings.length,components.length);
  for(const [folder,slug] of components){
    assert.ok(doc.text.includes(upstream+'/components/'+folder+'/index.html'),folder);
    assert.ok(doc.text.includes(upstream+'/components/'+folder+'/README.md'),folder);
    assert.ok(doc.text.includes('https://dinggao.design/design/'+slug),slug);
  }
  assert.equal(new Set(components.map(([folder])=>folder)).size,12);
  const review=reviewForSource(path);
  assert.equal(review.benchmarkStatus,'NOT_RUN');
  assert.equal(review.externallyVerifiedAllClaims,false);
  assert.ok(review.evidenceUrls.includes(upstream+'/LICENSE'));
  assert.equal(doc.creator.url,'https://github.com/VaneAi888/dinggao-ui');
  assert.deepEqual(doc.demos.map(d=>d.url),['https://dinggao.design/library']);
  assert.equal(visualForDoc(doc).motif,'optical-motion');
  assert.doesNotMatch(renderResearchArt(doc),/<image|https:\/\/(?!www\.w3\.org)/i);
});
