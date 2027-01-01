// Ezra's Pumpkin Patch — the rules. No DOM in here: just the garden bed, the
// round goodies, a small home-made physics step, merging and the score. The
// screen (main.js) listens with game.on(type, fn) and draws what happens.
//
// Units: the bed is W x H "game units" (y grows downward, the soil is at y = H).

export const SAVE_KEY = 'ezrapatch.save.v1';

export const W = 360, H = 520;   // inside of the garden bed
export const LINE_Y = 92;        // the "too full" line
export const DROP_Y = 46;        // where the goodie you're holding hangs
export const GRAVITY = 1500;
export const FULL_SECS = 2.5;    // how long the pile may poke over the line before the bed is full
export const WARN_SECS = 0.5;    // ...and when the line starts to blink
export const COOLDOWN = 0.45;    // a short breath between drops
export const HARVEST_PTS = 150;  // two Giant Pumpkins together

// The grow-chart. `pts` is what you score for GROWING that goodie.
export const ITEMS = [
  { id: 'pea', name: 'Pea', r: 13, pts: 0 },
  { id: 'blueberry', name: 'Blueberry', r: 18, pts: 2 },
  { id: 'radish', name: 'Radish', r: 24, pts: 4 },
  { id: 'onion', name: 'Onion', r: 30, pts: 8 },
  { id: 'tomato', name: 'Tomato', r: 37, pts: 12 },
  { id: 'potato', name: 'Potato', r: 45, pts: 18 },
  { id: 'beet', name: 'Beet', r: 54, pts: 26 },
  { id: 'cabbage', name: 'Cabbage', r: 64, pts: 36 },
  { id: 'cauliflower', name: 'Cauliflower', r: 75, pts: 48 },
  { id: 'sunflower', name: 'Sunflower', r: 88, pts: 62 },
  { id: 'pumpkin', name: 'Giant Pumpkin', r: 104, pts: 80 },
];
export const MAX_TIER = ITEMS.length - 1;
// Only the five smallest ever drop from your hand; small ones come most often.
export const DROP_WEIGHTS = [5, 5, 4, 3, 2];

const STEP = 1 / 60, SUB = 4, ITER = 3;
const GROW_SECS = 0.14;          // a freshly grown goodie puffs up over this long
const MAX_SPEED = 1400;
const AIR = 0.9992, FRICTION = 0.06, FLOOR_FRICTION = 0.035;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);

export class Game {
  constructor(saved, opts = {}) {
    this.handlers = {};
    this.bodies = [];
    this.nextId = 1;
    this.acc = 0;
    this.time = 0;
    this.s = {
      v: 1, score: 0, best: 0, over: false,
      hold: 0, next: 0, aimX: W / 2, cooldown: 0,
      seed: (opts.seed !== undefined ? opts.seed : Math.floor(Math.random() * 0x7fffffff)) >>> 0,
      seen: ITEMS.map(() => false),
      stats: { games: 0, drops: 0, merges: 0, harvests: 0, topTier: 0 },
      sound: true, played: false,
      danger: 0,
    };
    this.s.hold = this._pick(); this.s.next = this._pick();
    this.s.seen[this.s.hold] = true;
    if (saved) this._load(saved);
  }

  on(type, fn) { (this.handlers[type] || (this.handlers[type] = [])).push(fn); }
  emit(type, data) { for (const fn of this.handlers[type] || []) fn(data || {}); }

  // Small seeded random (so tests can replay a game exactly).
  rand() {
    let s = (this.s.seed = (this.s.seed + 0x6d2b79f5) >>> 0);
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  _pick() {
    const total = DROP_WEIGHTS.reduce((a, b) => a + b, 0);
    let r = this.rand() * total;
    for (let i = 0; i < DROP_WEIGHTS.length; i++) { r -= DROP_WEIGHTS[i]; if (r < 0) return i; }
    return 0;
  }

  // ------------------------------------------------------------ player moves
  aim(x) {
    const r = ITEMS[this.s.hold].r;
    this.s.aimX = clamp(num(x, W / 2), r + 0.5, W - r - 0.5);
    return this.s.aimX;
  }
  canDrop() { return !this.s.over && this.s.cooldown <= 0; }
  drop() {
    if (!this.canDrop()) return null;
    const t = this.s.hold;
    this.aim(this.s.aimX);
    const b = this._add(t, this.s.aimX, DROP_Y, { fresh: true });
    this.s.cooldown = COOLDOWN;
    this.s.hold = this.s.next;
    this.s.next = this._pick();
    this.s.seen[this.s.hold] = true;
    this.s.stats.drops++;
    this.s.played = true;
    this.aim(this.s.aimX);       // the new goodie may be wider: keep it inside the bed
    this.emit('drop', { t, x: b.x, y: b.y });
    return b;
  }
  // A brand-new round. Best score, the grow-chart and settings are kept.
  reset() {
    this.bodies = [];
    this.acc = 0;
    if (this.s.score > this.s.best) this.s.best = this.s.score;   // starting over mid-round still counts
    Object.assign(this.s, { score: 0, over: false, cooldown: 0, danger: 0, aimX: W / 2 });
    this.s.hold = this._pick(); this.s.next = this._pick();
    this.s.seen[this.s.hold] = true;
    this.s.stats.games++;
    this.emit('reset');
  }

  _add(t, x, y, extra = {}) {
    const R = ITEMS[t].r;
    const b = {
      id: this.nextId++, t, x, y, px: x, py: y, vx: 0, vy: 0, a: 0, w: 0,
      r: R, R, m: R * R, age: 0, over: 0, sp: 0, fresh: false, dead: false, touch: false, floor: false,
    };
    Object.assign(b, extra);
    this.bodies.push(b);
    return b;
  }

  // ------------------------------------------------------------ time
  update(dt) {
    dt = clamp(num(dt), 0, 0.1);
    this.time += dt;
    if (this.s.over) return;
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < 6) { this.acc -= STEP; this._tick(); n++; if (this.s.over) break; }
    if (n === 6) this.acc = 0;   // a long hiccup: don't try to catch up forever
  }

  _tick() {
    if (this.s.cooldown > 0) this.s.cooldown = Math.max(0, this.s.cooldown - STEP);
    const h = STEP / SUB;
    for (let i = 0; i < SUB; i++) this._sub(h);
    // Is the pile poking over the line?
    let worst = 0;
    for (const b of this.bodies) {
      b.age += STEP;
      if (!b.fresh && b.r >= b.R && b.y - b.r < LINE_Y) b.over += STEP; else b.over = 0;
      if (b.over > worst) worst = b.over;
    }
    const was = this.s.danger;
    this.s.danger = worst;
    if ((worst >= WARN_SECS) !== (was >= WARN_SECS)) this.emit('danger', { on: worst >= WARN_SECS });
    if (worst >= FULL_SECS) this._finish();
  }

  _finish() {
    this.s.over = true;
    const newBest = this.s.score > this.s.best;
    if (newBest) this.s.best = this.s.score;
    this.emit('over', { score: this.s.score, best: this.s.best, newBest });
  }

  // One small physics step: move everything, then push overlapping goodies
  // apart (heavier ones move less), then work out the speeds from how far
  // each one really moved. Simple, and it stacks without jitter.
  _sub(h) {
    const bs = this.bodies;
    for (const b of bs) {
      b.px = b.x; b.py = b.y;
      b.vy += GRAVITY * h;
      b.sp = Math.hypot(b.vx, b.vy);          // speed before anything is bumped (for the landing sound)
      b.x += b.vx * h; b.y += b.vy * h;
      if (b.r < b.R) b.r = Math.min(b.R, b.r + (b.R * 0.45 / GROW_SECS) * h);
      b.touch = false; b.floor = false;
    }
    const contacts = [];
    let merges = null;
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i < bs.length; i++) {
        const a = bs[i];
        if (a.dead) continue;
        for (let j = i + 1; j < bs.length; j++) {
          const b = bs[j];
          if (b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;
          if (a.t === b.t) {                 // two of the same: they grow into one!
            a.dead = b.dead = true;
            (merges || (merges = [])).push([a, b]);
            break;
          }
          const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d;
          const wa = 1 / a.m, wb = 1 / b.m, k = (rr - d) / (wa + wb);
          a.x -= nx * k * wa; a.y -= ny * k * wa;
          b.x += nx * k * wb; b.y += ny * k * wb;
          a.touch = b.touch = true;
          if (it === 0) contacts.push(a, b, nx, ny);
        }
      }
      for (const b of bs) {
        if (b.x < b.r) b.x = b.r; else if (b.x > W - b.r) b.x = W - b.r;
        if (b.y > H - b.r) { b.y = H - b.r; b.floor = true; b.touch = true; }
      }
    }
    for (const b of bs) {
      b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h;
    }
    // A little friction where goodies rub, and they roll as they slide.
    for (let c = 0; c < contacts.length; c += 4) {
      const a = contacts[c], b = contacts[c + 1], nx = contacts[c + 2], ny = contacts[c + 3];
      const tx = -ny, ty = nx;
      const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
      const wa = 1 / a.m, wb = 1 / b.m, j = vt * FRICTION / (wa + wb);
      a.vx += tx * j * wa; a.vy += ty * j * wa;
      b.vx -= tx * j * wb; b.vy -= ty * j * wb;
      a.w += (vt / a.r - a.w) * 0.08;
      b.w += (vt / b.r - b.w) * 0.08;
    }
    for (const b of bs) {
      if (b.floor) { b.vx *= 1 - FLOOR_FRICTION; b.w += (b.vx / b.r - b.w) * 0.25; }
      else if (!b.touch) b.w *= 0.995;
      b.vx *= AIR; b.vy *= AIR;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
      b.a += b.w * h;
      if (b.fresh && b.touch) {
        b.fresh = false;
        this.emit('land', { t: b.t, x: b.x, y: b.y, speed: b.sp });
      }
    }
    if (merges) {
      for (const [a, b] of merges) this._merge(a, b);
      this.bodies = this.bodies.filter((b) => !b.dead);
    }
  }

  _merge(a, b) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, t = a.t;
    this.s.stats.merges++;
    if (t >= MAX_TIER) {           // two Giant Pumpkins: a big harvest, and room to grow again
      this.s.score += HARVEST_PTS;
      this.s.stats.harvests++;
      this.emit('harvest', { x, y, pts: HARVEST_PTS });
      return;
    }
    const nt = t + 1, R = ITEMS[nt].r;
    const nb = this._add(nt, clamp(x, R * 0.55, W - R * 0.55), Math.min(y, H - R * 0.55), {
      vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, a: (a.a + b.a) / 2, r: R * 0.55,
    });
    nb.px = nb.x; nb.py = nb.y;
    const first = !this.s.seen[nt];
    this.s.seen[nt] = true;
    if (nt > this.s.stats.topTier) this.s.stats.topTier = nt;
    this.s.score += ITEMS[nt].pts;
    this.emit('merge', { t: nt, x: nb.x, y: nb.y, pts: ITEMS[nt].pts, first });
  }

  // ------------------------------------------------------------ saving
  serialize() {
    const s = this.s;
    return JSON.stringify({
      v: 1, score: s.score, best: Math.max(s.best, s.score), over: s.over, hold: s.hold, next: s.next, seed: s.seed,
      seen: s.seen, stats: s.stats, sound: s.sound, played: s.played,
      bodies: this.bodies.map((b) => [b.t, Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, Math.round(b.a * 100) / 100]),
    });
  }
  _load(o) {
    if (!o || typeof o !== 'object') return;
    const s = this.s;
    const tier = (v, max) => clamp(Math.floor(num(v)), 0, max);
    s.score = Math.max(0, Math.floor(num(o.score)));
    s.best = Math.max(0, Math.floor(num(o.best)));
    s.hold = tier(o.hold, DROP_WEIGHTS.length - 1);
    s.next = tier(o.next, DROP_WEIGHTS.length - 1);
    if (typeof o.seed === 'number') s.seed = o.seed >>> 0;
    if (Array.isArray(o.seen)) s.seen = ITEMS.map((_, i) => !!o.seen[i]);
    s.seen[s.hold] = true;
    if (o.stats && typeof o.stats === 'object') for (const k in s.stats) s.stats[k] = Math.max(0, Math.floor(num(o.stats[k])));
    s.sound = o.sound !== false;
    s.played = !!o.played;
    if (Array.isArray(o.bodies)) {
      for (const row of o.bodies.slice(0, 400)) {
        if (!Array.isArray(row)) continue;
        const t = tier(row[0], MAX_TIER), R = ITEMS[t].r;
        this._add(t, clamp(num(row[1], W / 2), R, W - R), clamp(num(row[2], H - R), -H, H - R), { a: num(row[3]) });
      }
    }
    // A finished round is not brought back: coming back starts a fresh bed.
    if (o.over) { this.bodies = []; s.score = 0; }
  }
}
