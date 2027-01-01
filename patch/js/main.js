// Ezra's Pumpkin Patch — the screen: the garden bed (a canvas), the top bar,
// the grow-chart, pop-up cards, sparkles, sound and saving. The rules live in
// game.js; this file only draws them and turns touches into aim + drop.

import { Game, SAVE_KEY, ITEMS, MAX_TIER, W, H, LINE_Y, DROP_Y, FULL_SECS, WARN_SECS, COOLDOWN } from './game.js';
import { itemSprite, itemURL, itemColor, clearSprites, paintBackdrop } from './art.js';
import { Sound } from './sound.js';

// ------------------------------------------------------------------ errors
function showError(msg) {
  const el = document.getElementById('error-overlay');
  if (el) { el.style.display = 'flex'; el.querySelector('.msg').textContent = String(msg); }
}
window.addEventListener('error', (e) => showError(e.message || e.error || 'Unknown error'));
window.addEventListener('unhandledrejection', (e) => showError((e.reason && e.reason.message) || e.reason || 'Promise error'));

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// The picture is a little bigger than the bed: wooden posts each side, soil below.
const WALL = 12, FLOOR = 16, BG = 4;          // BG: one backdrop pixel = 4 game units
const VW = W + WALL * 2, VH = H + FLOOR;

// ------------------------------------------------------------------ state
const sound = new Sound();
let game, canvas, ctx, bg = null;
let scale = 1;                // canvas pixels per game unit
let aimPointer = null;        // the finger (or mouse button) that is aiming right now
let card = null;              // the open pop-up card, if any
let skipSave = false, dirty = false, lastSave = 0, last = 0;
let shownScore = -1, shownBest = -1, shownNext = -1;
const sparks = [], rings = [], floats = [];

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    try { localStorage.setItem(SAVE_KEY + '.broken', localStorage.getItem(SAVE_KEY) || ''); } catch (e2) { /* ignore */ }
    return null;
  }
}
function save() {
  if (skipSave) return;
  dirty = false; lastSave = performance.now();
  try { localStorage.setItem(SAVE_KEY, game.serialize()); } catch (e) { /* storage full or private mode */ }
}

// ------------------------------------------------------------------ layout
// Fit the bed into the space between the top bar and the grow-chart.
function layout() {
  const st = $('stage').getBoundingClientRect();
  const availW = Math.max(120, st.width - 20), availH = Math.max(160, st.height - 20);
  const k = Math.min(availW / VW, availH / VH);
  const cssW = Math.floor(VW * k), cssH = Math.floor(VH * k);
  const field = $('field');
  field.style.width = cssW + 'px'; field.style.height = cssH + 'px';
  // Sharp on retina screens, but never so many pixels that an older iPad slows down.
  let dpr = clamp(window.devicePixelRatio || 1, 1, 3);
  while (dpr > 1 && cssW * cssH * dpr * dpr > 2.4e6) dpr = Math.max(1, dpr - 0.25);
  canvas.width = Math.max(96, Math.round(cssW * dpr));
  canvas.height = Math.max(134, Math.round(cssH * dpr));
  scale = canvas.width / VW;
  // The backdrop is painted tiny and scaled up so its pixels stay chunky.
  const lw = VW / BG, lh = VH / BG;
  const low = document.createElement('canvas'); low.width = lw; low.height = lh;
  paintBackdrop(low.getContext('2d'), lw, lh, WALL / BG, FLOOR / BG);
  bg = document.createElement('canvas'); bg.width = canvas.width; bg.height = canvas.height;
  const bctx = bg.getContext('2d');
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(low, 0, 0, bg.width, bg.height);
  clearSprites();
  draw();
}

// Screen point -> game x. And back (used by the automated checks).
function toWorldX(clientX) {
  const r = canvas.getBoundingClientRect();
  return (clientX - r.left) / (r.width || 1) * VW - WALL;
}
function toClient(x, y) {
  const r = canvas.getBoundingClientRect();
  return [r.left + (x + WALL) / VW * r.width, r.top + y / VH * r.height];
}

// ------------------------------------------------------------------ drawing
function drawItem(t, x, y, r, a = 0, alpha = 1) {
  const it = ITEMS[t];
  const spr = itemSprite(it.id, it.r * 2 * scale);
  ctx.save();
  ctx.translate(x, y);
  if (a) ctx.rotate(a);
  ctx.globalAlpha = alpha;
  // The sprite is already scaled up with crisp pixels; smoothing here only
  // softens the jaggies when a goodie is rolled to an angle.
  ctx.imageSmoothingEnabled = !!a;
  ctx.drawImage(spr, -r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
}

function draw() {
  if (!ctx || !bg) return;
  const s = game.s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bg, 0, 0);
  ctx.setTransform(scale, 0, 0, scale, WALL * scale, 0);      // from here on: game units

  // The "too full" line. It blinks when the pile pokes over it.
  const warn = s.danger >= WARN_SECS && !s.over;
  if (warn || s.over) {
    const k = s.over ? 1 : clamp((s.danger - WARN_SECS) / (FULL_SECS - WARN_SECS), 0, 1);
    ctx.fillStyle = `rgba(255,77,61,${(0.1 + 0.22 * k).toFixed(3)})`;
    ctx.fillRect(0, 0, W, LINE_Y);
  }
  const blink = warn && Math.floor(game.time * 6) % 2 === 0;
  ctx.fillStyle = warn || s.over ? (blink ? '#ffffff' : '#ff4d3d') : 'rgba(255,255,255,.9)';
  for (let x = 4; x < W; x += 16) ctx.fillRect(x, LINE_Y - 2, 8, 4);

  // The goodie in your hand, and a dotted line showing where it will fall.
  if (!s.over) {
    const it = ITEMS[s.hold], ready = s.cooldown <= 0;
    const grow = ready ? 1 : 0.35 + 0.65 * clamp(1 - s.cooldown / COOLDOWN, 0, 1);
    if (ready) {
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      for (let y = DROP_Y + it.r + 8; y < H - 4; y += 16) ctx.fillRect(s.aimX - 2, y, 4, 8);
    }
    drawItem(s.hold, s.aimX, DROP_Y + (ready ? Math.sin(game.time * 4) * 2 : 0), it.r * grow, 0, ready ? 1 : 0.7);
  }

  for (const b of game.bodies) drawItem(b.t, b.x, b.y, b.r, b.a);

  // Pops, sparkles and floating points.
  for (const r of rings) {
    const k = r.life / r.max;
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * k, 0, Math.PI * 2); ctx.stroke();
  }
  for (const p of sparks) {
    ctx.globalAlpha = clamp(1.4 - 1.4 * p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of floats) {
    const k = f.life / f.max;
    ctx.globalAlpha = clamp(2 - 2 * k, 0, 1);
    ctx.font = `900 ${f.size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = '#1e1a24'; ctx.lineJoin = 'round';
    ctx.strokeText(f.text, f.x, f.y - 34 * k);
    ctx.fillStyle = '#fff7e6';
    ctx.fillText(f.text, f.x, f.y - 34 * k);
  }
  ctx.globalAlpha = 1;

  // A gentle how-to for the very first drops.
  if (!s.over && s.stats.drops < 2 && !card) {
    ctx.font = '900 20px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
    ctx.lineWidth = 5; ctx.strokeStyle = '#1e1a24'; ctx.lineJoin = 'round';
    const txt = aimPointer === null ? 'Slide your finger here…' : '…then let go!';
    ctx.strokeText(txt, W / 2, LINE_Y + 44);
    ctx.fillStyle = '#fff7e6';
    ctx.fillText(txt, W / 2, LINE_Y + 44);
  }
}

function tickFx(dt) {
  for (const list of [sparks, rings, floats]) {
    for (let i = list.length - 1; i >= 0; i--) { list[i].life += dt; if (list[i].life >= list[i].max) list.splice(i, 1); }
  }
  for (const p of sparks) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
}
function burst(x, y, color, n, power, size = 7) {
  for (let i = 0; i < n && sparks.length < 260; i++) {
    const a = Math.random() * Math.PI * 2, v = power * (0.4 + Math.random() * 0.8);
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.4, life: 0, max: 0.5 + Math.random() * 0.4, color, size: size * (0.6 + Math.random() * 0.8) });
  }
}

// ------------------------------------------------------------------ top bar + chart
function refreshHud() {
  const s = game.s, best = Math.max(s.best, s.score);
  if (s.score !== shownScore) {
    $('score').textContent = String(s.score);
    if (shownScore >= 0 && s.score > shownScore) { const b = $('box-score'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    shownScore = s.score;
  }
  if (best !== shownBest) { $('best').textContent = String(best); shownBest = best; }
  if (s.next !== shownNext) { $('next-img').src = itemURL(ITEMS[s.next].id, 64); shownNext = s.next; }
}
function renderChart(popTier = -1) {
  const chart = $('chart');
  chart.innerHTML = '';
  const rail = document.createElement('div');
  rail.className = 'rail';
  ITEMS.forEach((it, t) => {
    const d = document.createElement('div');
    d.className = 'it' + (game.s.seen[t] ? '' : ' unseen') + (t === popTier ? ' pop' : '');
    d.dataset.tier = String(t);
    const im = new Image(); im.alt = game.s.seen[t] ? it.name : '?'; im.src = itemURL(it.id, 64); im.draggable = false;
    d.appendChild(im);
    rail.appendChild(d);
  });
  chart.appendChild(rail);
}
function setSoundButton() { $('btn-sound').textContent = game.s.sound ? '🔊' : '🔇'; sound.enabled = game.s.sound; }

let toastTimer = 0;
function toast(text, ms = 1700) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// ------------------------------------------------------------------ pop-up cards
function showCard(opts) {
  card = opts;
  $('card-title').textContent = opts.title || '';
  const im = $('card-img');
  if (opts.img) { im.src = opts.img; im.style.display = 'block'; } else im.style.display = 'none';
  $('card-text').textContent = opts.text || '';
  $('card-score').textContent = opts.score || '';
  const box = $('card-buttons');
  box.innerHTML = '';
  for (const b of opts.buttons) {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    if (b.primary) btn.className = 'primary';
    btn.addEventListener('click', () => { sound.resume(); sound.play('click'); closeCard(); if (b.fn) b.fn(); });
    box.appendChild(btn);
  }
  $('card').classList.remove('hidden');
  aimPointer = null;
}
function closeCard() { card = null; $('card').classList.add('hidden'); last = performance.now(); }

function showWelcome() {
  showCard({
    kind: 'welcome', title: 'Ezra\u2019s Pumpkin Patch', img: itemURL('pumpkin', 96),
    text: 'Slide your finger to aim, then let go to drop. Two of the same grow into something bigger. Can you grow the Giant Pumpkin?',
    buttons: [{ label: 'Play!', primary: true }],
  });
}
function showOver(newBest) {
  let top = 0;
  for (const b of game.bodies) if (b.t > top) top = b.t;
  showCard({
    kind: 'over', title: 'The garden bed is full!', img: itemURL(ITEMS[top].id, 96),
    text: 'Your biggest one was the ' + ITEMS[top].name + '. Nice growing!',
    score: (newBest ? '⭐ New best! ' : 'Score ') + game.s.score + (newBest ? '' : '  ·  Best ' + game.s.best),
    buttons: [{ label: 'Play again', primary: true, fn: newGame }],
  });
}
function askNewGame() {
  if (game.s.over) { newGame(); return; }
  if (!game.bodies.length && !game.s.score) { toast('This bed is already fresh!'); return; }
  showCard({
    kind: 'confirm', title: 'Start a new garden bed?', img: itemURL('pea', 96),
    text: 'This bed will be cleared. Your best score stays.',
    buttons: [{ label: 'Keep playing', primary: true }, { label: 'Yes, start over', fn: newGame }],
  });
}
function newGame() {
  game.reset();
  sparks.length = rings.length = floats.length = 0;
  refreshHud(); save();
}

// ------------------------------------------------------------------ touch, mouse, keys
function aimAt(clientX) { game.aim(toWorldX(clientX)); }
function dropNow() {
  if (card) return;
  if (game.s.over) { showOver(false); return; }
  game.drop();
}
function initInput() {
  const stage = $('stage');
  stage.addEventListener('pointerdown', (e) => {
    if (card) return;
    e.preventDefault();
    sound.resume();
    aimPointer = e.pointerId;             // a new touch always takes over (a lost finger-lift can't get us stuck)
    aimAt(e.clientX);
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
  });
  stage.addEventListener('pointermove', (e) => {
    if (card) return;
    if (e.pointerId === aimPointer || (aimPointer === null && e.pointerType === 'mouse')) aimAt(e.clientX);
  });
  const lift = (e, doDrop) => {
    if (e.pointerId !== aimPointer) return;
    aimPointer = null;
    if (card) return;
    if (doDrop) { aimAt(e.clientX); dropNow(); }
  };
  stage.addEventListener('pointerup', (e) => lift(e, true));
  stage.addEventListener('pointercancel', (e) => lift(e, false));
  stage.addEventListener('lostpointercapture', (e) => { if (e.pointerId === aimPointer) aimPointer = null; });
  window.addEventListener('blur', () => { aimPointer = null; });

  window.addEventListener('keydown', (e) => {
    if (card) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) { const b = document.querySelector('#card-buttons button.primary'); if (b) b.click(); } }
      else if (e.key === 'Escape' && card.kind !== 'over') closeCard();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); game.aim(game.s.aimX - 14); }
    else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); game.aim(game.s.aimX + 14); }
    else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); if (!e.repeat) { sound.resume(); dropNow(); } }
  });

  $('btn-home').addEventListener('click', () => { save(); location.href = '../'; });
  $('btn-sound').addEventListener('click', () => {
    game.s.sound = !game.s.sound; setSoundButton(); sound.resume(); sound.play('click'); save();
  });
  $('btn-new').addEventListener('click', () => { sound.resume(); sound.play('click'); askNewGame(); });

  // No pinch / double-tap zoom on iPad.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 200));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { aimPointer = null; save(); } else last = performance.now(); });
  window.addEventListener('pagehide', save);
  // iPad only lets sound start inside a real gesture (touchend/click, not
  // pointerdown), so keep trying on those until audio is running.
  const unlock = () => {
    sound.resume();
    if (sound.ctx && sound.ctx.state === 'running') for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.removeEventListener(ev, unlock, true);
  };
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, true);
}

// ------------------------------------------------------------------ what the rules tell us
function wireGame() {
  game.on('drop', () => { sound.play('drop'); dirty = true; });
  game.on('land', (d) => sound.play('land', d.speed));
  game.on('merge', (d) => {
    const it = ITEMS[d.t];
    sound.play('merge', d.t);
    rings.push({ x: d.x, y: d.y, r0: it.r * 0.5, r1: it.r * 1.5, life: 0, max: 0.35 });
    burst(d.x, d.y, itemColor(it.id), 6 + d.t * 2, 160 + d.t * 22, 6 + d.t * 0.6);
    floats.push({ x: clamp(d.x, 30, W - 30), y: d.y - it.r * 0.4, text: '+' + d.pts, size: 20 + d.t * 1.6, life: 0, max: 0.9 });
    if (d.first) {
      sound.play('new');
      toast(d.t === MAX_TIER ? '🎃 You grew the Giant Pumpkin!' : 'New! ' + it.name + '!', d.t === MAX_TIER ? 3200 : 1700);
      renderChart(d.t);
      if (d.t === MAX_TIER) for (let i = 0; i < 5; i++) burst(40 + Math.random() * (W - 80), 80 + Math.random() * 200, ['#ffd23f', '#ff7a59', '#8ef06a', '#6fb7ff', '#ff8ad8'][i], 18, 300, 9);
    }
    dirty = true;
  });
  game.on('harvest', (d) => {
    sound.play('harvest');
    toast('🎃🎃 Big harvest! +' + d.pts, 2800);
    for (let i = 0; i < 8; i++) burst(d.x + (Math.random() - 0.5) * 160, d.y + (Math.random() - 0.5) * 120, ['#ffd23f', '#ff7a59', '#8ef06a', '#6fb7ff', '#ff8ad8'][i % 5], 20, 340, 9);
    floats.push({ x: clamp(d.x, 60, W - 60), y: d.y, text: '+' + d.pts, size: 40, life: 0, max: 1.4 });
    dirty = true;
  });
  game.on('danger', (d) => { if (d.on) sound.play('warn'); });
  game.on('over', (d) => {
    sound.play(d.newBest ? 'best' : 'over');
    save();
    setTimeout(() => { if (game.s.over && !card) showOver(d.newBest); }, 900);
  });
  game.on('reset', () => { shownScore = -1; });
}

// ------------------------------------------------------------------ go
function frame(t) {
  const dt = clamp((t - last) / 1000, 0, 0.05);
  last = t;
  if (!card) game.update(dt);
  tickFx(dt);
  refreshHud();
  draw();
  if (dirty && t - lastSave > 1500) save();
  requestAnimationFrame(frame);
}

function init() {
  canvas = $('bed');
  ctx = canvas.getContext('2d');
  game = new Game(loadSave());
  wireGame();
  setSoundButton();
  renderChart();
  refreshHud();
  initInput();
  layout();
  if (!game.s.played && !game.bodies.length) showWelcome();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => { });
  }
  // Ask the browser not to clear the saved game when space runs low.
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch (e) { /* ignore */ }

  // Debug / support handle (also used by the automated checks).
  window.__patch = {
    game, layout, draw, save, toClient, toWorldX,
    noSave() { skipSave = true; },
    card: () => (card ? card.kind : ''),
    closeCard, showOver, newGame,
    view: () => ({ scale, cssW: parseFloat($('field').style.width), cssH: parseFloat($('field').style.height), pxW: canvas.width, pxH: canvas.height }),
    fx: () => ({ sparks: sparks.length, rings: rings.length, floats: floats.length }),
    aiming: () => aimPointer !== null,
  };
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
}

try { init(); } catch (e) { showError(e && e.stack || e); }
