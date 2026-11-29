import { test, expect } from '@playwright/test';
import { getDoc } from '../../src/lib/catalog.mjs';

const BASE='/Research-/v3/';
const DOC=BASE+'research/2026-11-universal-web-engine/19-v3-astro-research-cinema-architecture-and-roadmap/';
const REVIEW=BASE+'research/2026-10-retrospective/03-agent-skills-and-governance/';
const INTERACTIVE=BASE+'research/2026-11-universal-web-engine/17-arctic-waters-threejs-creative-workflow/';
const SOURCE=getDoc('research','2026-11-universal-web-engine/19-v3-astro-research-cinema-architecture-and-roadmap');

test('reader prioritizes editorial text and retains the exact source record, visuals and provenance',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto(DOC);
  const parts=await page.evaluate(()=>{
    const article=document.querySelector('.document');
    const children=[...article.children];
    const index=selector=>children.findIndex(child=>child.matches(selector));
    const prose=article.querySelector('.public-article-section p');
    return {
      guide:index('.public-article'),original:index('.original-record'),
      materials:index('.reader-materials'),related:index('.related'),
      articleWidth:article.getBoundingClientRect().width,
      proseWidth:prose.getBoundingClientRect().width,
      overflow:document.documentElement.scrollWidth-innerWidth
    };
  });
  expect(parts.guide).toBeGreaterThan(-1);
  expect(parts.original).toBeGreaterThan(parts.guide);
  expect(parts.materials).toBeGreaterThan(parts.original);
  expect(parts.related).toBeGreaterThan(parts.materials);
  expect(parts.articleWidth).toBeGreaterThan(900);
  expect(parts.proseWidth).toBeLessThan(900);
  expect(parts.overflow).toBeLessThanOrEqual(1);
  await expect(page.locator('.provenance .sha')).toHaveText(SOURCE.sha);
  await expect(page.locator('.article-research-art img')).toHaveAttribute('alt',/.+/);
  const original=page.locator('.original-record');
  await expect(original).toHaveCount(1);
  await original.locator('summary').click();
  await expect(original.locator('.article-content')).toBeVisible();
  await expect(original.locator('.table-scroll').first()).toHaveAttribute('tabindex','0');
});

test('source audit remains prominently accessible before research text',async({page})=>{
  await page.goto(REVIEW);
  await expect(page.locator('.source-review')).toBeVisible();
  await expect(page.locator('.source-review')).toContainText('採用前核對');
  await expect(page.locator('.provenance .sha')).toHaveText(/^[0-9a-f]{40}$/);
  const sequence=await page.evaluate(()=>{
    const article=document.querySelector('.document');
    return [...article.children].map(el=>el.className);
  });
  expect(sequence.indexOf('source-review')).toBeLessThan(sequence.indexOf('original-divider'));
});

for (const width of [360,393]) {
  test(`mobile native TOC and manuscript stay functional without JavaScript at ${width}px`,async({browser})=>{
    const context=await browser.newContext({javaScriptEnabled:false,viewport:{width,height:780}});
    const page=await context.newPage();
    try {
      await page.goto(DOC);
      // The preserved original Markdown can also contain an h1 inside its
      // collapsed source record; target the public article heading explicitly.
      await expect(page.locator('.document-title h1')).toBeVisible();
      await expect(page.locator('.reader-mobile-toc')).toBeVisible();
      const toc=page.locator('.reader-mobile-toc');
      await toc.locator('summary').click();
      await expect(toc).toHaveAttribute('open','');
      const chapter=toc.locator('a[href^="#public-section-"]').first();
      await expect(chapter).toBeVisible();
      const anchor=await chapter.getAttribute('href');
      await chapter.click();
      expect(new URL(page.url()).hash).toBe(anchor);
      await expect(page.locator(anchor)).toBeVisible();
      const original=page.locator('.original-record');
      await original.locator('summary').click();
      await expect(original.locator('.article-content')).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    } finally {await context.close();}
  });
}

test('external interactive works load only after activation, then unload on collapse',async({page})=>{
  await page.goto(INTERACTIVE);
  const button=page.locator('.demo-load').first();
  await expect(button).toBeVisible();
  const panel=page.locator('#'+await button.getAttribute('aria-controls'));
  const iframe=panel.locator('iframe');
  await expect(panel).toBeHidden();
  await expect(iframe).not.toHaveAttribute('src',/.+/);
  await button.click();
  await expect(panel).toBeVisible();
  await expect(iframe).toHaveAttribute('src',/^https:\/\//);
  await button.click();
  await expect(panel).toBeHidden();
  await expect(iframe).not.toHaveAttribute('src',/.+/);
});
