import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=relative=>readFileSync(new URL('../'+relative,import.meta.url),'utf8');

test('archive prioritizes the accessible 125-document index before domain and topic exploration',()=>{
  const page=source('src/pages/library/index.astro');
  const index=page.indexOf('id="all-research"');
  const domains=page.indexOf('id="library"');
  const topics=page.indexOf('class="library library-topics');
  assert.ok(index>0&&domains>index&&topics>domains);
  assert.match(page,/<ol class="document-list research-results" id="library-results">/);
  assert.match(page,/<details class="topic-exhibit"/);
  assert.match(page,/<ol class="topic-articles">/);
  assert.match(page,/data-search=/);
  assert.match(page,/data-tags=/);
});

test('archive filters preserve shareable q/domain/topic/tag links and browser navigation',()=>{
  const page=source('src/pages/library/index.astro');
  for(const field of ['keyword','domain','topic','tag'])assert.match(page,new RegExp('id="library-'+field+'"'));
  assert.match(page,/const fields=\[\['q',keyword\],\['domain',domain\],\['topic',topic\],\['tag',tag\]\]/);
  assert.match(page,/history\.replaceState/);
  assert.match(page,/window\.addEventListener\('popstate',readUrl\)/);
  assert.match(page,/<button id="library-clear" type="reset"/);
});

test('search retains the two independent result scopes and static no-script navigation',()=>{
  const page=source('src/pages/search.astro');
  assert.match(page,/name="search-scope" value="public"/);
  assert.match(page,/name="search-scope" value="original"/);
  assert.match(page,/未重新查證/);
  assert.match(page,/id="search-form"/);
  assert.match(page,/id="search-results"/);
  assert.match(page,/id="search-fallback"/);
  assert.match(page,/bootSearch\(/);
  assert.match(page,/docs\.map\(d=><li><a href=\{d\.href\}>/);
});

test('domain topics remain real anchor sections with full article links',()=>{
  const page=source('src/pages/domains/[domain].astro');
  assert.match(page,/class="domain-topic-nav"/);
  assert.match(page,/href=\{'#subject-'\+i\}/);
  assert.match(page,/class="domain-topic" id=\{'subject-'\+i\}/);
  assert.match(page,/entries\.map\(\(d,j\)=><li><a href=\{d\.href\}>/);
});

test('atlas labels its concepts as historical studies without claiming the WebGL preview uses Three.js',()=>{
  const page=source('src/pages/atlas/index.astro');
  assert.match(page,/DESIGN CASE STUDIES/);
  assert.match(page,/純 WebGL2/);
  assert.doesNotMatch(page,/Three\.js/);
  assert.match(page,/atlas-option-image/);
  assert.match(page,/atlas\/typography\//);
  assert.match(page,/atlas\/evidence\//);
});
