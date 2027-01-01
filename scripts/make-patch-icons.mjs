// Generates the home-screen icons for Ezra's Pumpkin Patch (patch/icons/*.png)
// from the game's own procedural pixel art — the Giant Pumpkin in the garden
// with a few smaller goodies.
//   node scripts/make-patch-icons.mjs
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { itemPixels, S } from '../patch/js/art.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'patch', 'icons');
fs.mkdirSync(OUT, { recursive: true });

// The scene is painted on a tiny 32x32 grid and scaled up, so it stays chunky.
const N = 32;
function scene() {
  const px = new Uint8ClampedArray(N * N * 3);
  const set = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= N || y >= N) return; const i = (y * N + x) * 3; px[i] = r; px[i + 1] = g; px[i + 2] = b; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (y >= 27) set(x, y, ...(y === 27 ? [108, 192, 74] : (x * 7 + y * 3) % 5 === 0 ? [94, 61, 34] : [122, 82, 48]));   // grass lip + soil
    else { const k = Math.floor(y / 7); set(x, y, 143 + k * 18, 208 + k * 9, 255); }                                    // sky bands
  }
  // a pixel cloud
  for (const [x, y, w] of [[4, 4, 6], [3, 5, 9], [4, 6, 7]]) for (let i = 0; i < w; i++) set(x + i, y, 255, 255, 255);
  const stamp = (id, ox, oy, every = 1) => {
    const p = itemPixels(id);
    for (let y = 0; y < S; y += every) for (let x = 0; x < S; x += every) {
      const i = (y * S + x) * 4;
      if (p[i + 3]) set(ox + x / every, oy + y / every, p[i], p[i + 1], p[i + 2]);
    }
  };
  stamp('tomato', 1, 19, 2);        // small goodies (half size)…
  stamp('blueberry', 23, 19, 2);
  stamp('pumpkin', 8, 9);           // …and the Giant Pumpkin in the middle
  return px;
}

function render(size) {
  const src = scene(), out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = Math.min(N - 1, Math.floor(x / size * N)), sy = Math.min(N - 1, Math.floor(y / size * N));
    const i = (y * size + x) * 4, j = (sy * N + sx) * 3;
    out[i] = src[j]; out[i + 1] = src[j + 1]; out[i + 2] = src[j + 2]; out[i + 3] = 255;
  }
  return out;
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) { raw[y * (1 + size * 4)] = 0; rgba.copy(raw, y * (1 + size * 4) + 1, y * size * 4, (y + 1) * size * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  fs.writeFileSync(path.join(OUT, name), png(size, render(size)));
  console.log('wrote', name);
}
