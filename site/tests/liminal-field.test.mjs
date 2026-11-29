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

function fakeField({ mode = 'home', reduced = false, mobile = false, saveData = false, fail = false } = {}) {
  const { context, operations } = makeCanvasContext();
  const canvas = { getContext: () => fail ? null : context, width: 0, height: 0 };
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const narrow = Object.assign(new EventTarget(), { matches: mobile });
  const scheduled = new Map();
  const mutationObservers = new Set();
  let nextId = 0;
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
  return { stage, doc, win, motion, narrow, frame, scheduled, canvas, operations };
}

test('render budget limits CSS pixel work and frame rates by device class', () => {
  const desktop = fieldRenderBudget({ width: 1920, height: 1080 });
  const phone = fieldRenderBudget({ width: 430, height: 932, mobile: true });
  assert.equal(desktop.maxFramesPerSecond, 30);
  assert.equal(phone.maxFramesPerSecond, 15);
  assert.ok(desktop.pixelRatio <= 1.5);
  assert.ok(phone.pixelRatio <= 1);
  assert.ok(1920 * 1080 * desktop.pixelRatio ** 2 <= 1_100_001);
  assert.ok(430 * 932 * phone.pixelRatio ** 2 <= 430_001);
  assert.ok(desktop.strandsPerSheet > phone.strandsPerSheet);
});

test('original folded-filament geometry is deterministic and finite', () => {
  const a = makeCanvasContext();
  const b = makeCanvasContext();
  const options = { width: 1280, height: 800, time: 1.25, chapter: .68 };
  drawLiminalField(a.context, options);
  drawLiminalField(b.context, options);
  assert.deepEqual(a.operations, b.operations);
  assert.ok(a.operations.stroke > 250);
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
  ui.frame(16);
  const at16 = ui.operations.stroke;
  ui.frame(33);
  assert.equal(at16, initial + 3 * 82 + 12);
  assert.equal(ui.operations.stroke, at16 + 3 * 82 + 12);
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
