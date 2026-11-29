import { test, expect } from '@playwright/test';

const HOME = '/Research-/';
const LEGACY_PREVIEW = '/Research-/v3/atlas/sanctum/';
const LEGACY_STYLE = '/Research-/v3/atlas/sanctum/g0-02.css';

// Chromium-emulated candidate frames; these are not approved goldens.
for (const [width, height] of [[320, 852], [393, 852], [768, 900], [1440, 900]]) {
  test(`G0-02 canonical FieldStage scene stays legible at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.goto(HOME);
    await expect(page.locator('#home h1')).toBeVisible();
    const stage = page.locator('[data-liminal-field][data-field-mode="home"]');
    await expect(stage).toHaveCount(1);
    await expect(stage.locator('svg.liminal-field__fallback')).toHaveCount(1);
    await expect(stage.locator('canvas[data-liminal-canvas]')).toHaveCount(1);

    const metrics = await page.evaluate(() => {
      const field = document.querySelector('[data-liminal-field]');
      const canvas = field.querySelector('canvas');
      const title = document.querySelector('#home h1');
      const stageStyle = getComputedStyle(field);
      const svgStyle = getComputedStyle(field.querySelector('svg'));
      const titleStyle = getComputedStyle(title);
      return {
        position: stageStyle.position,
        pointerEvents: stageStyle.pointerEvents,
        stageWidth: field.getBoundingClientRect().width,
        svgOpacity: parseFloat(svgStyle.opacity),
        fontSize: parseFloat(titleStyle.fontSize),
        canvasPixels: canvas.width * canvas.height,
        canvasPixelsMax: innerWidth <= 720 ? 430000 : 1100000,
        renderer: field.dataset.fieldRenderer || 'svg',
        horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(metrics.position).toBe('fixed');
    expect(metrics.pointerEvents).toBe('none');
    expect(metrics.stageWidth).toBeGreaterThan(width - 2);
    expect(metrics.svgOpacity).toBeGreaterThan(0);
    expect(metrics.fontSize).toBeGreaterThanOrEqual(28);
    expect(metrics.canvasPixels).toBeLessThanOrEqual(metrics.canvasPixelsMax + 3000);
    expect(metrics.horizontalOverflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath(`g0-02-${width}-liminal-home.png`), fullPage: true });
  });
}

test('G0-02 original Sanctum remains a distinct historical preview', async ({ page }) => {
  await page.goto(LEGACY_PREVIEW);
  await expect(page.locator(`link[rel="stylesheet"][href="${LEGACY_STYLE}"]`)).toHaveCount(1);
  await expect(page.locator('.world-backdrop')).toBeAttached();
  await expect(page.locator('.hero h1 .zh')).toBeVisible();
  await expect(page.locator('[data-liminal-field]')).toHaveCount(0);
  const art = await page.locator('.world-backdrop').evaluate(element =>
    getComputedStyle(element, '::before').backgroundImage);
  expect(art).toContain('world-desktop.webp');
});

test('G0-02 reduced-motion and no-JS retain SVG art and research navigation', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
    viewport: { width: 393, height: 852 },
  });
  try {
    const page = await context.newPage();
    await page.goto(HOME);
    const stage = page.locator('[data-liminal-field]');
    await expect(stage.locator('svg')).toHaveCount(1);
    await expect(page.locator('#home h1')).toBeVisible();
    await expect(page.locator('#explore a[href="/Research-/v3/library/"]')).not.toHaveCount(0);
    await expect(page.locator('#featured a[href^="/Research-/v3/research/"]')).not.toHaveCount(0);
    const style = await stage.evaluate(el => ({
      opacity: parseFloat(getComputedStyle(el.querySelector('svg')).opacity),
      pointerEvents: getComputedStyle(el).pointerEvents,
      canvasPixels: el.querySelector('canvas').width * el.querySelector('canvas').height,
    }));
    expect(style.opacity).toBeGreaterThan(0);
    expect(style.pointerEvents).toBe('none');
    expect(style.canvasPixels).toBeLessThanOrEqual(1);
  } finally { await context.close(); }
});
