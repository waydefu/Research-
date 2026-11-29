import { test, expect } from '@playwright/test';
import { fieldRenderBudget } from '../../src/experience/field/draw.js';

const ROOT = '/Research-/';

async function countStrokes(page) {
  return page.evaluate(() => window.__liminalTestStrokeCount || 0);
}

async function expectCanvasReady(page) {
  // A constantly redrawn canvas can make Playwright's locator.waitForSelector
  // protocol intermittently stall on CI Chromium. Read the DOM directly;
  // readiness is still asserted, not assumed or bypassed.
  await expect.poll(() => page.evaluate(() => {
    const stage = document.querySelector('[data-liminal-field]');
    return Boolean(stage && stage.dataset.fieldMode === 'home'
      && stage.dataset.fieldRenderer === 'canvas'
      && stage.querySelector('canvas[data-liminal-canvas]')?.width > 1);
  }), { message: 'the real Canvas field must initialize before measuring it' }).toBe(true);
}

async function installStrokeProbe(page) {
  await page.addInitScript(() => {
    window.__liminalTestStrokeCount = 0;
    window.__liminalTestContext = null;
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args) {
      const context = originalGetContext.apply(this, args);
      if (args[0] === '2d' && this.hasAttribute('data-liminal-canvas')) {
        window.__liminalTestContext = context;
      }
      return context;
    };
    const original = CanvasRenderingContext2D.prototype.stroke;
    CanvasRenderingContext2D.prototype.stroke = function (...args) {
      // Capture the target context once on getContext(). One identity check per
      // real stroke replaces thousands of live DOM selector queries per second.
      if (this === window.__liminalTestContext) window.__liminalTestStrokeCount++;
      return original.apply(this, args);
    };
  });
}

for (const { width, height, mobile } of [
  { width: 1440, height: 900, mobile: false },
  { width: 393, height: 852, mobile: true },
]) {
  const budget = fieldRenderBudget({ width, height, mobile });
  const frameCap = budget.maxFramesPerSecond;
  const strokesPerFrame = 3 * (budget.strandsPerSheet + 2);
  test(`Liminal Field active canvas rendering is capped at ${frameCap}fps (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await installStrokeProbe(page);
    await page.goto(ROOT);
    await expectCanvasReady(page);
    await expect.poll(() => countStrokes(page)).toBeGreaterThan(0);

    const start = await countStrokes(page);
    const intervalMs = 700;
    await page.waitForTimeout(intervalMs);
    const drawn = await countStrokes(page) - start;
    // Budget check counts draw calls, not inferred physical GPU performance.
    // Allow two repaint margins for resize/async test scheduling.
    const allowed = Math.ceil(intervalMs / 1000 * frameCap + 3) * strokesPerFrame;
    expect(drawn, `Canvas stroke budget exceeded ${frameCap}fps cap`).toBeLessThanOrEqual(allowed);
    expect(drawn).toBeGreaterThan(0);
  });
}

test('Liminal Field stops drawing when paused, hidden or reduced-motion is enabled', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await installStrokeProbe(page);
  await page.goto(ROOT);
  await expectCanvasReady(page);
  await expect.poll(() => countStrokes(page)).toBeGreaterThan(0);

  // The stage was already asserted above. Direct page.evaluate avoids a second
  // Playwright locator waitForSelector protocol round-trip during live canvas.
  await page.evaluate(() => document.querySelector('[data-liminal-field]').setAttribute('data-paused', ''));
  await page.waitForTimeout(100);
  const pausedAt = await countStrokes(page);
  await page.waitForTimeout(220);
  expect(await countStrokes(page)).toBe(pausedAt);

  await page.evaluate(() => document.querySelector('[data-liminal-field]').removeAttribute('data-paused'));
  await expect.poll(() => countStrokes(page)).toBeGreaterThan(pausedAt);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(100);
  const hiddenAt = await countStrokes(page);
  await page.waitForTimeout(220);
  expect(await countStrokes(page)).toBe(hiddenAt);

  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => countStrokes(page)).toBeGreaterThan(hiddenAt);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  const reducedAt = await countStrokes(page);
  await page.waitForTimeout(220);
  expect(await countStrokes(page)).toBe(reducedAt);
});

test('chapter transition is decorative and never captures scroll or focus', async ({ page }) => {
  await page.goto(ROOT);
  await expect(page.locator('[data-field-chapter]')).toHaveCount(4);
  for (const chapter of ['hero', 'discovery', 'featured', 'method']) {
    const section = page.locator(`[data-field-chapter="${chapter}"]`);
    await section.scrollIntoViewIfNeeded();
    await expect(section).toBeVisible();
  }
  const state = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    pointerEvents: getComputedStyle(document.querySelector('[data-liminal-field]')).pointerEvents,
    snap: getComputedStyle(document.documentElement).scrollSnapType,
  }));
  expect(state.overflow).toBeLessThanOrEqual(1);
  expect(state.pointerEvents).toBe('none');
  expect(state.snap).toBe('none');
});
