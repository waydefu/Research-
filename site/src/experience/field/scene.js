import { drawLiminalField, fieldRenderBudget } from './draw.js';

const CHAPTERS = Object.freeze({ hero: 0, discovery: .3, featured: .68, method: 1 });

/**
 * Progressive enhancement only: HTML content and the SVG field need no JS.
 * The returned handle makes pause/resume testable and lets a future UI control
 * opt out without a dependency on the scene's internal state.
 */
export function mountLiminalField(stage) {
  if (!stage || stage.dataset.liminalMounted === 'true') return null;
  stage.dataset.liminalMounted = 'true';
  const doc = stage.ownerDocument;
  const win = doc.defaultView;
  const canvas = stage.querySelector('[data-liminal-canvas]');
  const mode = stage.dataset.fieldMode || 'home';

  // Archive and long-form reading pages are intentionally CSS/SVG-only.
  if (mode !== 'home' || !win || !canvas) {
    return { pause() {}, resume() {}, destroy() { delete stage.dataset.liminalMounted; } };
  }

  let ctx;
  try { ctx = canvas.getContext('2d', { alpha: true, desynchronized: true }); }
  catch { /* Browser/device has no usable 2D context. */ }
  if (!ctx) {
    stage.dataset.fieldRenderer = 'svg';
    return { pause() {}, resume() {}, destroy() { delete stage.dataset.liminalMounted; } };
  }

  const media = query => typeof win.matchMedia === 'function' ? win.matchMedia(query) : null;
  const reduceMotion = media('(prefers-reduced-motion: reduce)');
  const compact = media('(max-width: 720px), (pointer: coarse)');
  const forcedColors = media('(forced-colors: active)');
  const lowData = Boolean(win.navigator?.connection?.saveData);
  const littleMemory = Boolean(win.navigator?.deviceMemory && win.navigator.deviceMemory <= 2);
  const passive = { passive: true };
  const state = {
    width: 1, height: 1, mobile: Boolean(compact?.matches), ratio: 1,
    chapter: 0, targetChapter: 0, seconds: 0,
    running: false, paused: stage.hasAttribute('data-paused'), failed: false,
    lastDrawn: null, raf: null, timer: null,
    targetFramesPerSecond: compact?.matches ? 8 : 12,
    quality: 1, lastPaintMs: 0, slowPaints: 0,
  };
  const stop = () => {
    state.running = false;
    if (state.raf !== null) win.cancelAnimationFrame(state.raf);
    if (state.timer !== null && typeof win.clearTimeout === 'function') win.clearTimeout(state.timer);
    state.raf = null;
    state.timer = null;
    state.lastDrawn = null;
  };
  const canRun = () => !doc.hidden && !state.paused && !state.failed
    && !reduceMotion?.matches && !forcedColors?.matches && !lowData && !littleMemory
    && typeof win.requestAnimationFrame === 'function';

  const paint = () => {
    const start = win.performance?.now?.() ?? Date.now();
    try {
      drawLiminalField(ctx, {
        width: state.width, height: state.height,
        time: state.seconds, chapter: state.chapter,
        mobile: state.mobile, quality: state.quality,
      });
      state.lastPaintMs = Math.max(0, (win.performance?.now?.() ?? Date.now()) - start);
      const slowThreshold = state.mobile ? 10 : 14;
      state.slowPaints = state.lastPaintMs > slowThreshold ? state.slowPaints + 1 : 0;
      if (state.slowPaints >= 2) {
        // Browser software rasterization can be far slower than CSS/SVG. Keep
        // pointer, keyboard and page-script tasks responsive under that load.
        state.quality = Math.max(.4, state.quality * .75);
        state.targetFramesPerSecond = Math.max(state.mobile ? 5 : 6, Math.floor(state.targetFramesPerSecond * .75));
        state.slowPaints = 0;
      }
    } catch {
      // Canvas failures must never take the article or navigation down.
      stop();
      state.failed = true;
      canvas.hidden = true;
      stage.dataset.fieldRenderer = 'svg';
    }
  };

  const scheduleNext = () => {
    if (!state.running) return;
    if (typeof win.setTimeout === 'function') {
      // A real idle interval, not 60 rAF callbacks that merely skip drawing.
      // Timer is canceled on visibility/pause/pagehide alongside rAF.
      state.timer = win.setTimeout(() => {
        state.timer = null;
        if (state.running) state.raf = win.requestAnimationFrame(tick);
      }, 1000 / state.targetFramesPerSecond);
    } else {
      state.raf = win.requestAnimationFrame(tick);
    }
  };

  const tick = now => {
    state.raf = null;
    if (!state.running) return;
    const budget = fieldRenderBudget({ width: state.width, height: state.height, mobile: state.mobile });
    const frameInterval = 1000 / Math.min(budget.maxFramesPerSecond, state.targetFramesPerSecond);
    if (state.lastDrawn === null || now - state.lastDrawn >= frameInterval - 1) {
      const elapsed = state.lastDrawn === null ? 0 : Math.min(100, Math.max(0, now - state.lastDrawn));
      state.seconds += elapsed / 1000;
      state.chapter += (state.targetChapter - state.chapter) * Math.min(1, elapsed / 450);
      paint();
      state.lastDrawn = now;
    }
    scheduleNext();
  };

  const sync = () => {
    if (!canRun()) {
      // Keep the last complete frame. Pausing/reducing motion must not trigger
      // an extra synchronous Canvas pass while Chromium is under load.
      stop();
      return;
    }
    if (state.running) return;
    state.running = true;
    state.raf = win.requestAnimationFrame(tick);
  };

  const resize = () => {
    const bounds = stage.getBoundingClientRect();
    state.width = Math.max(1, Math.round(bounds.width || win.innerWidth || 1));
    state.height = Math.max(1, Math.round(bounds.height || win.innerHeight || 1));
    state.mobile = Boolean(compact?.matches) || state.width < 721;
    const budget = fieldRenderBudget({ width: state.width, height: state.height, mobile: state.mobile });
    state.targetFramesPerSecond = Math.min(state.targetFramesPerSecond, budget.preferredFramesPerSecond);
    state.ratio = Math.min(win.devicePixelRatio || 1, budget.pixelRatio);
    const bitmapWidth = Math.max(1, Math.round(state.width * state.ratio));
    const bitmapHeight = Math.max(1, Math.round(state.height * state.ratio));
    if (canvas.width !== bitmapWidth) canvas.width = bitmapWidth;
    if (canvas.height !== bitmapHeight) canvas.height = bitmapHeight;
    try { ctx.setTransform(state.ratio, 0, 0, state.ratio, 0, 0); }
    catch {
      state.failed = true;
      stop();
      canvas.hidden = true;
      stage.dataset.fieldRenderer = 'svg';
      return;
    }
    if (!doc.hidden && !state.paused) paint();
  };

  const onVisibility = () => sync();
  const onPause = () => { state.paused = true; sync(); };
  const onResume = () => { state.paused = false; sync(); };
  const onPageHide = () => stop();
  const onResize = () => { resize(); sync(); };

  const listenMedia = (mql, callback) => {
    if (!mql) return () => {};
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', callback);
      return () => mql.removeEventListener('change', callback);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(callback);
      return () => mql.removeListener(callback);
    }
    return () => {};
  };

  const stopMediaMotion = listenMedia(reduceMotion, sync);
  const stopMediaSize = listenMedia(compact, onResize);
  const stopMediaColors = listenMedia(forcedColors, sync);
  doc.addEventListener('visibilitychange', onVisibility);
  doc.addEventListener('liminal:pause', onPause);
  doc.addEventListener('liminal:resume', onResume);
  win.addEventListener('pagehide', onPageHide);
  win.addEventListener('pageshow', onVisibility);
  win.addEventListener('resize', onResize, passive);

  // Chapters only adjust a continuous visual field; scrolling stays native.
  const chapterNodes = Array.from(doc.querySelectorAll('[data-field-chapter]'));
  const visibleChapters = new Map();
  const observer = typeof win.IntersectionObserver === 'function' && chapterNodes.length
    ? new win.IntersectionObserver(entries => {
      for (const entry of entries) {
        visibleChapters.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0);
      }
      const active = [...visibleChapters].sort((a, b) => b[1] - a[1])[0];
      if (active && active[1] > 0) {
        state.targetChapter = CHAPTERS[active[0].dataset.fieldChapter] ?? 0;
      }
    }, { rootMargin: '-12% 0px -48% 0px', threshold: [0, .15, .35, .6] })
    : null;
  for (const section of chapterNodes) observer?.observe(section);

  const attrObserver = typeof win.MutationObserver === 'function'
    ? new win.MutationObserver(() => {
      state.paused = stage.hasAttribute('data-paused');
      sync();
    })
    : null;
  attrObserver?.observe(stage, { attributes: true, attributeFilter: ['data-paused'] });

  resize();
  sync();
  if (!state.failed) stage.dataset.fieldRenderer = 'canvas';

  return {
    pause: onPause,
    resume: onResume,
    getState: () => ({ ...state }),
    destroy() {
      stop();
      observer?.disconnect();
      attrObserver?.disconnect();
      stopMediaMotion();
      stopMediaSize();
      stopMediaColors();
      doc.removeEventListener('visibilitychange', onVisibility);
      doc.removeEventListener('liminal:pause', onPause);
      doc.removeEventListener('liminal:resume', onResume);
      win.removeEventListener('pagehide', onPageHide);
      win.removeEventListener('pageshow', onVisibility);
      win.removeEventListener('resize', onResize, passive);
      delete stage.dataset.liminalMounted;
      delete stage.dataset.fieldRenderer;
    },
  };
}

export function bootLiminalFields(doc = document) {
  return Array.from(doc.querySelectorAll('[data-liminal-field]'), mountLiminalField).filter(Boolean);
}
