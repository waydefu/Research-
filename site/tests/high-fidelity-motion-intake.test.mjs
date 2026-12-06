import test from 'node:test';
import assert from 'node:assert/strict';
import {allDocs} from '../src/lib/catalog.mjs';
import {reviewForSource} from '../src/lib/source-review.mjs';
import {visualForDoc,renderResearchArt} from '../src/lib/research-visuals.mjs';

const path='research/2026-11-universal-web-engine/48-high-fidelity-ui-motion-landscape.md';
const candidates=[
  ['ApexPhase','https://www.apexphase.io/components/'],
  ['Canvas UI','https://canvasui.dev/components'],
  ['Atelier UI','https://www.atelier-ui.com/en/catalog/components'],
  ['AnimatedWebs','https://animatedwebs.com/ui'],
  ['Meshh','https://www.meshh.dev/'],
  ['Shaders','https://shaders.com/'],
  ['Animshelf','https://www.animshelf.dev/'],
  ['Shadercn','https://shadercn.com/']
];
const crossRefs=['https://shaders.paper.design/','https://tympanus.net/codrops/hub/','https://www.unicorn.studio/templates'];
const licensePaths=[
  'https://github.com/whatisjery/atelier-ui/blob/f7071e425863e9a7acecb0e44f3ae688ceca9f2a/LICENSE.md',
  'https://github.com/shader-effects-inc/shaders/blob/2ec1d92664475defd215d264ad9a2b66e91e0853/LICENSE',
  'https://github.com/paper-design/shaders/blob/0b37965274993bdc37217cdb70bbbed6360a3b40/LICENSE'
];

test('high fidelity motion intake retains eight distinct candidates and three cross references, not a single creator',()=>{
  const doc=allDocs().find(d=>d.file===path);
  assert.ok(doc);
  assert.equal(doc.topic,'創意前端工具與函式庫');
  assert.equal(doc.creator,null);
  assert.deepEqual(doc.demos.map(d=>d.url),candidates.map(([,url])=>url));
  const headings=doc.text.match(/^### \d+\. /gm)||[];
  assert.equal(headings.length,candidates.length);
  const review=reviewForSource(path);
  assert.equal(review.externallyVerifiedAllClaims,false);
  assert.equal(review.benchmarkStatus,'NOT_RUN');
  for(const [name,url] of candidates){
    assert.ok(doc.tags.includes(name),name);
    assert.ok(doc.text.includes(url),url);
    assert.ok(review.evidenceUrls.includes(url),url);
  }
  for(const url of [...crossRefs,...licensePaths]){
    assert.ok(doc.text.includes(url),url);
    assert.ok(review.evidenceUrls.includes(url),url);
  }
  assert.match(doc.text,/Commons Clause/);
  assert.match(doc.text,/完整原始碼受 Pro 限制/);
  assert.match(doc.text,/不匯入|未匯入/);
  assert.equal(visualForDoc(doc).motif,'shader-layers');
  assert.doesNotMatch(renderResearchArt(doc),/<image|https:\/\/(?!www\.w3\.org)/i);
});
