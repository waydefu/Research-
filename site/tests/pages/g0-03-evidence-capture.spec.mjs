import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';

// Browser-emulated evidence ONLY: not pixel goldens, phone thermals or field CWV.
const viewports = [
  { width: 320, height: 852 }, { width: 393, height: 852 },
  { width: 768, height: 900 }, { width: 1440, height: 900 },
];

for (const { width, height } of viewports) {
  test(`G0-03 evidence: canonical field, native story chapters and links ${width}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.goto('/Research-/');
    await expect(page.locator('[data-liminal-field][data-field-mode="home"]')).toBeAttached();
    await expect(page.locator('#home h1')).toBeVisible();
    await expect(page.locator('#explore')).toBeVisible();

    const chapters = ['#explore', '#featured', '#method'];
    const metrics = await page.evaluate(() => {
      const rect = selector => {
        const box = document.querySelector(selector)?.getBoundingClientRect();
        return box ? {
          top: Math.round(box.top), bottom: Math.round(box.bottom),
          width: Math.round(box.width), height: Math.round(box.height),
        } : null;
      };
      const stage = document.querySelector('[data-liminal-field]');
      return {
        horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
        scenePosition: getComputedStyle(stage).position,
        scenePointerEvents: getComputedStyle(stage).pointerEvents,
        staticArtwork: Boolean(stage.querySelector('svg path')),
        headline: rect('#home h1'),
        chapters: Object.fromEntries(['#explore', '#featured', '#method'].map(k => [k, rect(k)])),
        chapterPhases: [...document.querySelectorAll('[data-field-chapter]')].map(el => el.dataset.fieldChapter),
        archiveLinks: [...document.querySelectorAll('#explore a[href*="/library/"]')].map(a => a.href),
        sourceLinks: [...document.querySelectorAll('#featured a[href*="/research/"]')].map(a => a.href),
      };
    });
    expect(metrics.horizontalOverflow).toBeLessThanOrEqual(1);
    expect(metrics.scenePosition).toBe('fixed');
    expect(metrics.scenePointerEvents).toBe('none');
    expect(metrics.staticArtwork).toBe(true);
    expect(metrics.chapterPhases).toEqual(['hero', 'discovery', 'featured', 'method']);
    expect(metrics.archiveLinks.length).toBeGreaterThan(0);
    expect(metrics.sourceLinks.length).toBeGreaterThan(0);

    const screenshots = [];
    await page.screenshot({ path: testInfo.outputPath(`first-scene-${width}.png`) });
    screenshots.push(`first-scene-${width}.png`);

    for (const [index, chapter] of chapters.entries()) {
      await page.locator(chapter).scrollIntoViewIfNeeded();
      await expect(page.locator(chapter)).toBeVisible();
      const filename = `chapter-${index + 1}-${width}.png`;
      await page.screenshot({ path: testInfo.outputPath(filename) });
      screenshots.push(filename);
    }
    writeFileSync(testInfo.outputPath(`g0-03-evidence-${width}.json`), JSON.stringify({
      schemaVersion: 2,
      kind: 'chromium-browser-emulation',
      approvedGolden: false,
      ownerSignoff: false,
      physicalAndroid: false,
      physicalIOS: false,
      fieldCWV: null,
      gpuFrameMs: null,
      measuredThermals: null,
      ciCheckoutSha: process.env.GITHUB_SHA || 'LOCAL_UNBOUND',
      url: '/Research-/',
      viewport: { width, height },
      screenshots, metrics,
    }, null, 2) + '\n');
  });
}

test('G0-03 source-backed article navigation works without relying on canvas', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/Research-/');
  const archive = page.locator('#explore a[href="/Research-/v3/library/"]').first();
  await expect(archive).toBeVisible();
  await archive.click();
  await expect(page).toHaveURL(/\/Research-\/v3\/library\//);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/Research-/v3/research/2026-11-universal-web-engine/29-rendering-ceiling-benchmark-and-adoption-gates/');
  await expect(page.locator('article[data-pagefind-body]')).not.toBeEmpty();
  await expect(page.locator('.source-review')).toContainText('尚未實測');
});
