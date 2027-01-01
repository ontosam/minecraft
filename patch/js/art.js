// Procedural 16px pixel art for Ezra's Pumpkin Patch.
// Every garden goodie is a round 16x16 sprite painted in code (no image
// files), in the same chunky style as Ezra's Blocks and Ezra's Mine. All of it
// is our own art. The painters are pure (they just return pixels), so the
// icon script can use them from Node too.

export const S = 16;

function shade(hex, f) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return [c((hex >> 16) & 255), c((hex >> 8) & 255), c(hex & 255)];
}
function mix(hex, to, t) {
  const a = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255], b = [(to >> 16) & 255, (to >> 8) & 255, to & 255];
  return (Math.round(a[0] + (b[0] - a[0]) * t) << 16) | (Math.round(a[1] + (b[1] - a[1]) * t) << 8) | Math.round(a[2] + (b[2] - a[2]) * t);
}

// Is pixel (x, y) inside the round sprite?
export function inDisc(x, y) {
  if (x < 0 || y < 0 || x >= S || y >= S) return false;
  const dx = x - 7.5, dy = y - 7.5;
  return dx * dx + dy * dy <= 64;
}
const at = (x, y, list) => list.some(([px, py]) => px === x && py === y);
// A curved line from top to bottom of the ball (like the ribs on a pumpkin).
const rib = (dx, dy, k) => Math.abs(Math.abs(dx) - k * Math.sqrt(Math.max(0, 66 - dy * dy))) < 0.5;

// Each painter answers "what colour is pixel (x, y)?" for one goodie. dx/dy are
// measured from the middle, d is the distance from the middle.
const PAINTERS = {
  pea(x, y, dx, dy, d) {
    if (d < 6.4 && d > 5.2 && dx > 1 && dy > -3) return 0x5cae3a;      // a soft crease
    return 0x86d94f;
  },
  blueberry(x, y) {
    if (at(x, y, [[7, 2], [8, 2], [7, 3], [8, 3]])) return 0x27387f;   // the little crown
    if (at(x, y, [[6, 1], [9, 1], [5, 3], [10, 3], [6, 4], [9, 4]])) return 0x3650b8;
    return 0x5474e6;
  },
  radish(x, y) {
    if (at(x, y, [[6, 0], [9, 0], [6, 1], [7, 1], [8, 1], [9, 1], [7, 2], [8, 2]])) return 0x4fae3c;  // leaves
    if (y >= 12) return 0xfdf1f4;                                       // white tip
    if (y === 11) return (x % 2) ? 0xfdf1f4 : 0xf49dbb;
    if (y === 10) return 0xf49dbb;
    return 0xe3457e;
  },
  onion(x, y, dx, dy) {
    if (y <= 1 && (x === 7 || x === 8)) return 0x9a6a2a;                // dry tip
    if (y === 15) return 0xfff6d8;                                      // root end
    if (rib(dx, dy, 0.38) || rib(dx, dy, 0.8)) return 0xd9a24a;         // papery stripes
    return 0xf6e3a1;
  },
  tomato(x, y) {
    if (y === 0 && (x === 7 || x === 8)) return 0x2d6e2a;               // stem
    if (at(x, y, [[7, 1], [8, 1], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [4, 3], [7, 3], [8, 3], [11, 3], [7, 4], [8, 4]])) return 0x3f9b3a;
    return 0xe5392f;
  },
  potato(x, y) {
    if (at(x, y, [[4, 6], [10, 4], [11, 9], [6, 11], [8, 7], [12, 6], [3, 9]])) return 0x7a5428;   // potato eyes
    if (at(x, y, [[5, 6], [11, 4], [12, 9], [7, 11], [9, 7]])) return 0xd9b47c;
    return 0xb98a52;
  },
  beet(x, y, dx, dy, d) {
    if (y <= 1 && (x === 7 || x === 8 || x === 6 || x === 9)) return 0x4fae3c;     // leaf stubs
    if (y === 2 && (x === 7 || x === 8)) return 0xd4497f;
    if (y >= 14 && (x === 7 || x === 8)) return 0xd4497f;                          // root tail
    if ((d >= 2.4 && d < 3.4) || (d >= 5 && d < 5.9)) return 0xc04e8c;             // rings
    return 0x9c2a6a;
  },
  cabbage(x, y, dx, dy, d) {
    if ((x === 7 || x === 8) && y >= 4 && y <= 12) return 0xdcf5bb;                // the middle vein
    const side = Math.abs(dx) - 0.5;
    if (side > 0 && y >= 3 && y <= 11 && Math.abs((y - 3) - (6 - side) * 1.2) < 0.7) return 0xcdeea6;   // side veins
    if (d > 6.1) return 0x74bb4e;                                                  // outer leaves
    if (d > 4.6 && d < 5.4 && dy > -2) return 0x86c95c;
    return 0xa4dc72;
  },
  cauliflower(x, y, dx, dy, d) {
    if (dy > 2.2 && d > 5.4) return ((x + y) % 3 === 0) ? 0x4c9a39 : 0x62b64a;      // a cup of leaves
    if (dy > 4.2) return 0x62b64a;
    const bx = (x + (Math.floor(y / 3) % 2) * 2) % 4, by = y % 3;
    if (bx === 3 || by === 2) return 0xdcd2ae;                                     // bumpy florets
    return 0xf8f3df;
  },
  sunflower(x, y, dx, dy, d) {
    if (d < 4.3) return ((x + y) % 2) ? 0x5e3a1c : 0x7a5130;                       // seeds
    if (d < 5) return 0x8a5a2e;
    const seg = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 12 + 0.5) % 2;
    return seg ? 0xffdc4a : 0xec9a10;                                              // petals
  },
  pumpkin(x, y, dx, dy) {
    if (y <= 2 && (x === 7 || x === 8)) return 0x5d7f2c;                           // stem
    if (y === 1 && x === 9) return 0x5d7f2c;
    if (y === 3 && x >= 6 && x <= 9) return 0xb85f12;
    if (rib(dx, dy, 0.3) || rib(dx, dy, 0.68)) return 0xc25e10;                    // ribs
    return 0xf2902a;
  },
};

const PIXELS = {};
// 16x16 RGBA pixels for one goodie (see game.js ITEMS for the ids).
// Normally a round sprite with a dark outline (used for the home-screen icon).
// With full = true the whole square is painted and nothing is outlined: the
// game cuts its own smooth circle out of that (see itemSprite), so a goodie
// still looks round when it is big or rolled to an angle.
export function itemPixels(id, full = false) {
  const key = id + (full ? '+full' : '');
  if (PIXELS[key]) return PIXELS[key];
  const paint = PAINTERS[id] || PAINTERS.pea;
  const out = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (!full && !inDisc(x, y)) continue;
    const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy);
    let hex = paint(x, y, dx, dy, d);
    // Light comes from the top-left, in a few flat bands (pixel-art shading).
    const light = (-dx - dy) / 10.6;
    let f = light > 0.5 ? 1.13 : light > -0.15 ? 1 : light > -0.6 ? 0.88 : 0.77;
    const edge = !inDisc(x - 1, y) || !inDisc(x + 1, y) || !inDisc(x, y - 1) || !inDisc(x, y + 1);
    if (edge && !full) f *= 0.6;                                                   // dark outline
    if ((x === 4 && y === 4) || (x === 5 && y === 4) || (x === 4 && y === 5)) { hex = mix(hex, 0xffffff, 0.55); f = 1; }   // shine
    const [r, g, b] = shade(hex, f);
    const i = (y * S + x) * 4;
    out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
  }
  PIXELS[key] = out;
  return out;
}

// The main colour of a goodie (for sparkles), as a CSS colour.
export function itemColor(id) {
  const p = itemPixels(id, true), i = (9 * S + 6) * 4;
  return `rgb(${p[i]},${p[i + 1]},${p[i + 2]})`;
}

// ---------------------------------------------------------------- browser side
const CANVAS = {}, SPRITES = {}, URLS = {};
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// The raw 16x16 canvas for a goodie (the whole square painted, no outline).
export function itemCanvas(id) {
  if (CANVAS[id]) return CANVAS[id];
  const c = makeCanvas(S, S), ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  img.data.set(itemPixels(id, true));
  ctx.putImageData(img, 0, 0);
  return (CANVAS[id] = c);
}

// A ready-to-draw sprite (px by px): the chunky 16px painting scaled up with
// crisp pixels, cut into a smooth circle, with a dark rim drawn around it.
export function itemSprite(id, px) {
  px = Math.max(8, Math.round(px));
  const key = id + '@' + px;
  if (SPRITES[key]) return SPRITES[key];
  const c = makeCanvas(px, px), ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(itemCanvas(id), 0, 0, px, px);
  const rim = Math.max(1.5, px / 18);
  ctx.globalCompositeOperation = 'destination-in';       // keep only what is inside the circle
  ctx.beginPath(); ctx.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(30,20,30,.5)';
  ctx.lineWidth = rim;
  ctx.beginPath(); ctx.arc(px / 2, px / 2, px / 2 - rim / 2, 0, Math.PI * 2); ctx.stroke();
  return (SPRITES[key] = c);
}
export function clearSprites() { for (const k in SPRITES) delete SPRITES[k]; }

// A data URL for plain <img> tags (the "next" box and the grow-chart).
export function itemURL(id, px = 64) {
  const key = id + '@' + px;
  if (!URLS[key]) URLS[key] = itemSprite(id, px).toDataURL('image/png');
  return URLS[key];
}

// The garden-bed backdrop, painted small (1 pixel = 4 game units) and scaled up
// so it stays chunky. ctx only needs fillRect, so tests can fake it.
//   lw x lh = size in backdrop pixels; wall/floor = thickness in backdrop pixels.
export function paintBackdrop(ctx, lw, lh, wall, floor) {
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  // sky, in flat bands
  const bands = ['#8fd0ff', '#9fd8ff', '#b2e1ff', '#c6eaff', '#d9f2ff'];
  const bh = Math.ceil((lh - floor) / bands.length);
  bands.forEach((c, i) => R(0, i * bh, lw, bh, c));
  // pixel clouds
  const cloud = (x, y) => { R(x + 2, y, 8, 2, '#ffffff'); R(x, y + 2, 13, 3, '#ffffff'); R(x + 1, y + 5, 10, 1, '#eaf6ff'); };
  cloud(12, 8); cloud(58, 15); cloud(30, 38);
  // soft far hills behind the pile
  const top = lh - floor;
  for (let x = 0; x < lw; x++) {
    const h1 = Math.round(16 + 7 * Math.sin(x / 13) + 4 * Math.sin(x / 5.5 + 1));
    const h2 = Math.round(9 + 5 * Math.sin(x / 9 + 2.2));
    R(x, top - h1, 1, h1, '#a9dd8c');
    R(x, top - h2, 1, h2, '#8fcf73');
  }
  // the soil floor with a grassy lip
  R(0, top, lw, floor, '#7a5230');
  R(0, top, lw, 1, '#6cc04a');
  for (let x = 0; x < lw; x += 3) R(x, top + 1, 1, 1, '#58a83c');
  for (let x = 1; x < lw; x += 5) R(x, top + 2 + (x % 2), 1, 1, '#5e3d22');
  // wooden posts left and right
  for (const x0 of [0, lw - wall]) {
    R(x0, 0, wall, lh, '#b27a45');
    R(x0, 0, 1, lh, '#d9a46a');
    R(x0 + wall - 1, 0, 1, lh, '#6e4524');
    for (let y = 10; y < lh; y += 22) { R(x0, y, wall, 1, '#6e4524'); R(x0 + 1, y + 2, 1, 1, '#4a2f18'); }
  }
}
