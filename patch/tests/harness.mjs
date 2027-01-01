// Harness for patch/tests/screen.mjs: runs the real patch/index.html + js/main.js
// in Node with a real DOM (jsdom) and a real 2D canvas (@napi-rs/canvas), with
// hand-stepped time and real pointer/keyboard events. No browser needed.
//
// The game itself has no dependencies and this repo has no node_modules, so
// the two test-only packages are loaded from a folder OUTSIDE the repo:
//   mkdir -p /tmp/patch-deps && npm install --prefix /tmp/patch-deps jsdom @napi-rs/canvas
//   PATCH_TEST_DEPS=/tmp/patch-deps node patch/tests/screen.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const deps = process.env.PATCH_TEST_DEPS;
if (!deps) { console.error('Set PATCH_TEST_DEPS to a folder where jsdom and @napi-rs/canvas are installed (see the top of patch/tests/harness.mjs).'); process.exit(2); }
const require = createRequire(path.join(path.resolve(deps), 'package.json'));
const { JSDOM, VirtualConsole } = require('jsdom');
const { createCanvas } = require('@napi-rs/canvas');

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

let n = 0;
export async function boot({ stageW = 390, stageH = 700, storage = null, dpr = 2 } = {}) {
  const repo = REPO;
  const html = fs.readFileSync(repo + '/patch/index.html', 'utf8').replace(/<script[^>]*><\/script>/, '');
  const logs = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => logs.push('jsdomError: ' + (e.message || e)));
  vc.on('error', (e) => logs.push('error: ' + e));
  const dom = new JSDOM(html, { url: 'https://example.test/minecraft/patch/', pretendToBeVisual: false, virtualConsole: vc });
  const win = dom.window, doc = win.document;
  if (storage) for (const k in storage) win.localStorage.setItem(k, storage[k]);
  let now = 1000; const raf = []; let timers = []; let tid = 1;
  const bed = doc.getElementById('bed');
  const nc = createCanvas(300, 150);
  Object.defineProperty(bed, 'width', { get: () => nc.width, set: (v) => { nc.width = v; } });
  Object.defineProperty(bed, 'height', { get: () => nc.height, set: (v) => { nc.height = v; } });
  bed.getContext = (t) => nc.getContext(t);
  const field = doc.getElementById('field'), stage = doc.getElementById('stage');
  const size = { stageW, stageH };
  const rect = (x, y, w, h) => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, x, y });
  stage.getBoundingClientRect = () => rect(0, 62, size.stageW, size.stageH);
  const fieldRect = () => { const w = parseFloat(field.style.width) || 0, h = parseFloat(field.style.height) || 0; return rect((size.stageW - w) / 2, 62 + (size.stageH - h) / 2, w, h); };
  field.getBoundingClientRect = fieldRect; bed.getBoundingClientRect = fieldRect;
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = (tag, ...a) => (String(tag).toLowerCase() === 'canvas' ? createCanvas(300, 150) : origCreate(tag, ...a));
  win.devicePixelRatio = dpr;
  const audio = [];
  class FakeAudio {
    constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; }
    resume() { return Promise.resolve(); }
    node() { return { connect() {}, start() { audio.push('start'); }, stop() {}, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, Q: { value: 0 }, type: '' }; }
    createGain() { return this.node(); } createOscillator() { return this.node(); } createBiquadFilter() { return this.node(); }
    createBufferSource() { return this.node(); } createBuffer(c, len) { return { getChannelData: () => new Float32Array(len) }; }
  }
  win.AudioContext = FakeAudio;
  const G = globalThis;
  const saved = {};
  const set = (k, v) => { saved[k] = Object.getOwnPropertyDescriptor(G, k); Object.defineProperty(G, k, { value: v, configurable: true, writable: true }); };
  set('window', win); set('document', doc); set('localStorage', win.localStorage); set('location', win.location);
  set('Image', win.Image); set('performance', { now: () => now });
  set('requestAnimationFrame', (cb) => { raf.push(cb); return raf.length; });
  set('setTimeout', (fn, ms) => { timers.push({ id: tid, at: now + (ms || 0), fn }); return tid++; });
  set('clearTimeout', (id) => { timers = timers.filter((t) => t.id !== id); });
  await import('file://' + repo + '/patch/js/main.js?boot=' + (++n));
  const api = win.__patch;
  const h = {
    win, doc, api, logs, audio, size, canvas: nc,
    get game() { return api.game; },
    step(frames = 1, ms = 1000 / 60) {
      for (let i = 0; i < frames; i++) {
        now += ms;
        const due = timers.filter((t) => t.at <= now); timers = timers.filter((t) => t.at > now);
        for (const t of due) t.fn();
        const cbs = raf.splice(0); for (const cb of cbs) cb(now);
      }
    },
    secs(s) { h.step(Math.round(s * 60)); },
    pointer(type, x, y, id = 1, pointerType = 'touch') {
      const e = new win.PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType, isPrimary: true });
      doc.getElementById('stage').dispatchEvent(e); return e;
    },
    tapWorld(x, id = 1) { const [cx, cy] = api.toClient(x, 200); h.pointer('pointerdown', cx, cy, id); h.pointer('pointerup', cx, cy, id); },
    key(key, repeat = false) { win.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, repeat })); },
    click(id) { doc.getElementById(id).click(); },
    cardButtons() { return [...doc.querySelectorAll('#card-buttons button')]; },
    text(id) { return doc.getElementById(id).textContent; },
    shot(path) { fs.writeFileSync(path, nc.toBuffer('image/png')); return path; },
    errorShown() { return doc.getElementById('error-overlay').style.display === 'flex' ? doc.querySelector('#error-overlay .msg').textContent : ''; },
    storage() { const o = {}; for (let i = 0; i < win.localStorage.length; i++) { const k = win.localStorage.key(i); o[k] = win.localStorage.getItem(k); } return o; },
    close() { win.close(); },
  };
  return h;
}
