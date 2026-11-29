import test from 'node:test';
import assert from 'node:assert/strict';
import { drawLiminalField, fieldRenderBudget } from '../src/experience/field/draw.js';
import { mountLiminalField } from '../src/experience/field/scene.js';

function makeCanvasContext() {
  const operations = { stroke: 0, clear: 0, curves: [] };
  const context = {
    clearRect() { operations.clear++; },
    save() {}, restore() {}, setTransform() {},
    beginPath() {}, moveTo(x, y) { operations.curves.push([x, y]); },
    bezierCurveTo(...values) { operations.curves.push(values); },
    stroke() { operations.stroke++; },
    createLinearGradient() { return { addColorStop() {} }; },
  };
  return { context, operations };
}

function fakeField({ mode = 'home', reduced = false, mobile = false, saveData = false, fail = false, timers = false, slowPaintMs = 0 } = {}) {
  const { context, operations } = makeCanvasContext();
  const canvas = { getContext: () => fail ? null : context, width: 0, height: 0 };
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const narrow = Object.assign(new EventTarget(), { matches: mobile });
  const scheduled = new Map();
  const timeouts = new Map();
  const mutationObservers = new Set();
  let nextId = 0;
  let fakeClock = 0;
  const win = Object.assign(new EventTarget(), {
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 2,
    navigator: { connection: { saveData } },
    requestAnimationFrame(callback) { const id = ++nextId; scheduled.set(id, callback); return id; },
    cancelAnimationFrame(id) { scheduled.delete(id); },
    matchMedia(query) { return query.includes('reduced-motion') ? motion : narrow; },
    IntersectionObserver: class { observe() {} disconnect() {} },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) { this.target = target; this.options = options; mutationObservers.add(this); }
      disconnect() { mutationObservers.delete(this); }
    },
  });
  if (timers) {
    win.setTimeout = callback => { const id = ++nextId; timeouts.set(id, callback); return id; };
    win.clearTimeout = id => timeouts.delete(id);
  }
  if (slowPaintMs) win.performance = { now: () => { fakeClock += slowPaintMs; return fakeClock; } };
  const doc = Object.assign(new EventTarget(), {
    hidden: false, defaultView: win,
    querySelectorAll() { return []; },
  });
  const attrs = new Set();
  const stage = {
    dataset: { fieldMode: mode }, ownerDocument: doc,
    querySelector(selector) { return selector === '[data-liminal-canvas]' ? canvas : null; },
    getBoundingClientRect() { return { width: win.innerWidth, height: win.innerHeight }; },
    hasAttribute(name) { return attrs.has(name); },
    setAttribute(name) {
      attrs.add(name);
      for (const observer of mutationObservers) {
        if (observer.target === stage && observer.options.attributeFilter.includes(name)) {
          queueMicrotask(() => observer.callback([{ attributeName: name }]));
        }
      }
    },
    removeAttribute(name) {
      attrs.delete(name);
      for (const observer of mutationObservers) {
        if (observer.target === stage && observer.options.attributeFilter.includes(name)) {
          queueMicrotask(() => observer.callback([{ attributeName: name }]));
        }
      }
    },
  };
  const frame = now => {
    const callbacks = [...scheduled.values()];
    scheduled.clear();
    for (const callback of callbacks) callback(now);
  };
  const fireTimers = () => {
    const callbacks = [...timeouts.values()];
    timeouts.clear();
    for (const callback of callbacks) callback();
  };
  return { stage, doc, win, motion, narrow, frame, fireTimers, scheduled, timeouts, canvas, operations };
}

test('render budget limits CSS pixel work and frame rates by device class', () => {
  const desktop = fieldRenderBudget({ width: 1920, height: 1080 });
  const phone = fieldRenderBudget({ width: 430, height: 932, mobile: true });
  assert.equal(desktop.maxFramesPerSecond, 30);
  assert.equal(phone.maxFramesPerSecond, 15);
  assert.equal(desktop.preferredFramesPerSecond, 12);
  assert.equal(phone.preferredFramesPerSecond, 8);
  assert.ok(desktop.pixelRatio <= 1.25);
  assert.ok(phone.pixelRatio <= 1);
  assert.ok(1920 * 1080 * desktop.pixelRatio ** 2 <= 480_001);
  assert.ok(430 * 932 * phone.pixelRatio ** 2 <= 220_001);
  assert.ok(desktop.strandsPerSheet > phone.strandsPerSheet);
});

test('original folded-filament geometry is deterministic and finite', () => {
  const a = makeCanvasContext();
  const b = makeCanvasContext();
  const options = { width: 1280, height: 800, time: 1.25, chapter: .68 };
  drawLiminalField(a.context, options);
  drawLiminalField(b.context, options);
  assert.deepEqual(a.operations, b.operations);
  assert.ok(a.operations.stroke >= 120);
  assert.ok(a.operations.curves.flat().every(Number.isFinite));
  const small = makeCanvasContext();
  drawLiminalField(small.context, { ...options, mobile: true });
  assert.ok(small.operations.stroke < a.operations.stroke);
});

test('home canvas schedules bounded frames, pauses on visibility and resumes', () => {
  const ui = fakeField();
  const field = mountLiminalField(ui.stage);
  assert.equal(ui.stage.dataset.fieldRenderer, 'canvas');
  assert.equal(ui.scheduled.size, 1);
  const initial = ui.operations.stroke;
  ui.frame(0);
  ui.frame(40);
  const at40 = ui.operations.stroke;
  ui.frame(90);
  const strokesPerFrame = 3 * (38 + 2);
  assert.equal(at40, initial + strokesPerFrame);
  assert.equal(ui.operations.stroke, at40 + strokesPerFrame);
  ui.doc.hidden = true;
  ui.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(ui.scheduled.size, 0);
  ui.doc.hidden = false;
  ui.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(ui.scheduled.size, 1);
  field.destroy();
  assert.equal(ui.scheduled.size, 0);
});

test('reduced-motion, save-data, archive, pause, and lost contexts never animate', () => {
  for (const config of [
    { reduced: true }, { saveData: true }, { mode: 'archive' }, { mode: 'reading' }, { fail: true },
  ]) {
    const ui = fakeField(config);
    const field = mountLiminalField(ui.stage);
    assert.equal(ui.scheduled.size, 0, JSON.stringify(config));
    if (config.fail) assert.equal(ui.stage.dataset.fieldRenderer, 'svg');
    field.destroy();
  }
  const ui = fakeField();
  ui.stage.setAttribute('data-paused');
  const field = mountLiminalField(ui.stage);
  assert.equal(ui.scheduled.size, 0);
  field.resume();
  assert.equal(ui.scheduled.size, 1);
  field.pause();
  assert.equal(ui.scheduled.size, 0);
  field.destroy();
});

test('attribute-driven pause never paints synchronously and resumes on removal', async () => {
  const ui = fakeField();
  const field = mountLiminalField(ui.stage);
  const paintedBeforePause = ui.operations.stroke;
  ui.stage.setAttribute('data-paused');
  await Promise.resolve(); // MutationObserver microtask checkpoint.
  assert.equal(field.getState().paused, true);
  assert.equal(ui.scheduled.size, 0);
  assert.equal(ui.operations.stroke, paintedBeforePause);
  ui.stage.removeAttribute('data-paused');
  await Promise.resolve();
  assert.equal(field.getState().paused, false);
  assert.equal(ui.scheduled.size, 1);
  field.destroy();
});

test('slow rasterization downgrades density/fps and idle timers yield to page work', () => {
  const ui = fakeField({ timers: true, slowPaintMs: 20 });
  const field = mountLiminalField(ui.stage);
  ui.frame(0);
  assert.ok(field.getState().quality < 1, 'high paint cost lowers strand count');
  assert.ok(field.getState().targetFramesPerSecond < 12, 'high paint cost lowers schedule rate');
  assert.equal(ui.scheduled.size, 0, 'no permanent rAF hot loop');
  assert.equal(ui.timeouts.size, 1, 'one idle timer separates frames');
  const before = ui.operations.stroke;
  ui.fireTimers();
  assert.equal(ui.scheduled.size, 1);
  ui.frame(200);
  assert.ok(ui.operations.stroke > before, 'timer eventually renders real paths');
  field.pause();
  assert.equal(ui.scheduled.size, 0);
  assert.equal(ui.timeouts.size, 0, 'pause cancels pending rendering timer');
  field.destroy();
});
