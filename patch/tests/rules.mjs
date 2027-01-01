// Rule + physics checks for Ezra's Pumpkin Patch. Plain Node, no browser:
//   node patch/tests/rules.mjs
import { Game, ITEMS, MAX_TIER, W, H, LINE_Y, DROP_Y, FULL_SECS, COOLDOWN, HARVEST_PTS, DROP_WEIGHTS } from '../js/game.js';
import { itemPixels, inDisc, S } from '../js/art.js';

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra); } };
const run = (g, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) g.update(1 / 60); };
const put = (g, t, x, y) => g._add(t, x, y);
const bad = (g) => g.bodies.some((b) => !isFinite(b.x) || !isFinite(b.y) || !isFinite(b.vx) || !isFinite(b.vy) || !isFinite(b.a));
const inside = (g) => g.bodies.every((b) => b.x >= b.r - 0.01 && b.x <= W - b.r + 0.01 && b.y <= H - b.r + 0.01);
const maxOverlap = (g) => {
  let m = 0;
  for (let i = 0; i < g.bodies.length; i++) for (let j = i + 1; j < g.bodies.length; j++) {
    const a = g.bodies[i], b = g.bodies[j];
    m = Math.max(m, a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y));
  }
  return m;
};
const maxSpeed = (g) => Math.max(0, ...g.bodies.map((b) => Math.hypot(b.vx, b.vy)));

// --- the grow-chart makes sense
ok(ITEMS.length === 11 && MAX_TIER === 10, 'eleven goodies');
ok(ITEMS.every((it, i) => i === 0 || it.r > ITEMS[i - 1].r), 'each goodie is bigger than the last');
ok(ITEMS.every((it, i) => i === 0 || it.pts > ITEMS[i - 1].pts), 'each goodie scores more than the last');
ok(new Set(ITEMS.map((i) => i.id)).size === ITEMS.length, 'ids are unique');
ok(ITEMS[DROP_WEIGHTS.length - 1].r + DROP_Y > 0 && DROP_Y - ITEMS[DROP_WEIGHTS.length - 1].r >= 0, 'the biggest hand goodie fits above the bed');
ok(ITEMS[MAX_TIER].r * 2 < W, 'the Giant Pumpkin fits in the bed');

// --- art: every goodie has a full round sprite
for (const it of ITEMS) {
  const p = itemPixels(it.id);
  let filled = 0, wrong = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = p[(y * S + x) * 4 + 3]; if (a) filled++; if (!!a !== inDisc(x, y)) wrong++; }
  ok(filled > 180 && wrong === 0, 'sprite is a full disc: ' + it.id);
}
ok(new Set(ITEMS.map((it) => Array.from(itemPixels(it.id)).join(','))).size === ITEMS.length, 'every sprite is different');

// --- a single drop falls and rests on the soil
{
  const g = new Game(null, { seed: 1 });
  const events = [];
  for (const e of ['drop', 'land', 'merge', 'over', 'danger', 'harvest']) g.on(e, (d) => events.push([e, d]));
  const t = g.s.hold, next = g.s.next;
  g.aim(100);
  const b = g.drop();
  ok(b && b.t === t && Math.abs(b.x - 100) < 0.01 && b.y === DROP_Y, 'drop makes the held goodie at the aim spot');
  ok(g.s.hold === next, 'the next goodie moves into your hand');
  ok(g.drop() === null, 'cannot drop again straight away');
  run(g, 2);
  ok(Math.abs(b.y - (H - b.r)) < 0.5, 'it rests on the soil', 'y=' + b.y);
  ok(Math.hypot(b.vx, b.vy) < 8, 'and is still', Math.hypot(b.vx, b.vy));
  ok(events.some(([e]) => e === 'land'), 'a land event fired');
  ok(events.find(([e]) => e === 'land')[1].speed > 300, 'with the falling speed', JSON.stringify(events.find(([e]) => e === 'land')[1]));
  ok(g.canDrop(), 'can drop again after the short wait (' + COOLDOWN + 's)');
  ok(!g.s.over, 'not over');
}

// --- aiming is kept inside the bed
{
  const g = new Game(null, { seed: 2 });
  const r = ITEMS[g.s.hold].r;
  ok(g.aim(-500) >= r && g.aim(9999) <= W - r, 'aim clamps to the walls');
  ok(Math.abs(g.aim(NaN) - W / 2) < 0.01, 'a broken aim goes to the middle');
}

// --- two of the same grow into the next one (every step of the chart)
for (let t = 0; t < MAX_TIER; t++) {
  const g = new Game(null, { seed: 3 });
  const ev = [];
  g.on('merge', (d) => ev.push(d));
  const r = ITEMS[t].r, known = g.s.seen[t + 1];
  put(g, t, W / 2 - r + 1, H - r); put(g, t, W / 2 + r - 1, H - r);
  run(g, 1.5);
  ok(g.bodies.length === 1 && g.bodies[0].t === t + 1, 'two ' + ITEMS[t].name + ' make a ' + ITEMS[t + 1].name, 'bodies=' + g.bodies.map((b) => b.t));
  ok(g.s.score === ITEMS[t + 1].pts, 'and score ' + ITEMS[t + 1].pts, 'score=' + g.s.score);
  ok(ev.length === 1 && ev[0].t === t + 1 && ev[0].first === !known, 'merge event (says if it is the first time)');
  ok(g.s.seen[t + 1], 'the chart remembers it');
  ok(Math.abs(g.bodies[0].r - ITEMS[t + 1].r) < 0.01, 'it puffs up to full size');
  ok(inside(g) && !bad(g), 'it stays inside the bed');
}

// --- different goodies do NOT merge, and don't sink into each other
{
  const g = new Game(null, { seed: 4 });
  put(g, 2, 100, H - 24); put(g, 3, 140, H - 100);
  run(g, 3);
  ok(g.bodies.length === 2, 'different goodies stay separate');
  ok(maxOverlap(g) < 1, 'no sinking in', maxOverlap(g));
  ok(g.s.score === 0, 'no points');
}

// --- two Giant Pumpkins: the big harvest
{
  const g = new Game(null, { seed: 5 });
  let harvest = 0; g.on('harvest', () => harvest++);
  put(g, MAX_TIER, 105, H - 104); put(g, MAX_TIER, 255, H - 250);
  run(g, 3);
  ok(harvest === 1 && g.bodies.length === 0, 'two Giant Pumpkins are harvested');
  ok(g.s.score === HARVEST_PTS && g.s.stats.harvests === 1, 'harvest points');
}

// --- a chain reaction in one go: pea+pea -> blueberry, lands on a blueberry
// -> radish, lands on a radish -> onion
{
  const g = new Game(null, { seed: 6 });
  const ev = [];
  g.on('merge', (d) => ev.push(d.t));
  put(g, 2, 100, H - 24);
  put(g, 1, 100, H - 48 - 18);
  put(g, 0, 100, H - 48 - 36 - 13); put(g, 0, 100, H - 48 - 36 - 13 - 25);
  put(g, 0, 300, H - 13);            // a bystander
  run(g, 4);
  ok(ev.join() === '1,2,3', 'a chain of three merges', 'merges=' + ev.join());
  ok(g.bodies.length === 2 && g.bodies.some((b) => b.t === 3) && g.bodies.some((b) => b.t === 0), 'leaves an onion and the bystander pea', g.bodies.map((b) => b.t).join());
  ok(g.s.score === ITEMS[1].pts + ITEMS[2].pts + ITEMS[3].pts, 'chain points add up');
  ok(!bad(g) && inside(g), 'chain stays sane');
}

// --- a robot plays whole games: nothing explodes, piles settle, games end
let totalScore = 0, topTier = 0, longest = 0;
for (let seed = 10; seed < 40; seed++) {
  const g = new Game(null, { seed });
  let over = null, worstOverlap = 0, worstSpeed = 0, drops = 0, t = 0, sane = true;
  g.on('over', (d) => { over = d; });
  let lastMerge = -99, calmOverlap = 0;
  g.on('merge', () => { lastMerge = t; });
  let r = seed * 7919;
  const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  while (!over && t < 60 * 60 * 20) {
    if (g.canDrop() && t % 40 === 0) { g.aim(rnd() * W); g.drop(); drops++; }
    g.update(1 / 60); t++;
    if (t % 7 === 0) {
      if (bad(g) || !inside(g)) sane = false;
      const o = maxOverlap(g);
      worstOverlap = Math.max(worstOverlap, o);
      if (t - lastMerge > 30) calmOverlap = Math.max(calmOverlap, o);
      worstSpeed = Math.max(worstSpeed, maxSpeed(g));
    }
  }
  ok(sane, 'robot game stays sane, seed ' + seed);
  ok(!!over, 'robot game ends (bed fills), seed ' + seed, 'drops=' + drops);
  ok(worstOverlap < 16, 'a growing goodie only squashes its neighbours for a blink, seed ' + seed, worstOverlap.toFixed(2));
  ok(calmOverlap < 3, 'goodies do not sink into each other, seed ' + seed, calmOverlap.toFixed(2));
  ok(worstSpeed <= 1401, 'speed is capped, seed ' + seed, worstSpeed.toFixed(0));
  ok(drops >= 15, 'a careless game still lasts a while, seed ' + seed, 'drops=' + drops);
  if (over) ok(over.score === g.s.score && g.s.best === g.s.score && over.newBest === (g.s.score > 0), 'best score is kept, seed ' + seed);
  ok(g.drop() === null, 'no drops after the end, seed ' + seed);
  totalScore += g.s.score; topTier = Math.max(topTier, g.s.stats.topTier); longest = Math.max(longest, drops);
}

// --- a settled pile is calm (no jitter)
{
  const g = new Game(null, { seed: 77 });
  for (let i = 0; i < 14; i++) { g.aim(30 + (i * 53) % 300); g.drop(); run(g, 0.7); if (g.s.over) break; }
  run(g, 4);
  ok(maxSpeed(g) < 12, 'a settled pile is calm', maxSpeed(g).toFixed(2));
  const before = g.bodies.map((b) => [b.x, b.y]);
  run(g, 2);
  const drift = Math.max(0, ...g.bodies.map((b, i) => Math.hypot(b.x - before[i][0], b.y - before[i][1])));
  ok(drift < 1.5, 'and it does not creep', drift.toFixed(2));
}

// --- the bed being full ends the round, with a warning first
{
  const g = new Game(null, { seed: 8 });
  const ev = [];
  g.on('danger', (d) => ev.push('danger:' + d.on)); g.on('over', () => ev.push('over'));
  // a tower of different goodies up past the line
  let y = H;
  for (const t of [9, 8, 9, 8]) { y -= ITEMS[t].r; put(g, t, W / 2, y); y -= ITEMS[t].r; }
  ok(y < LINE_Y, 'test tower reaches over the line');
  run(g, 0.3);
  ok(!g.s.over, 'not over at once');
  run(g, FULL_SECS + 0.5);
  ok(g.s.over, 'the bed is full after ' + FULL_SECS + 's over the line');
  ok(ev[0] === 'danger:true' && ev.includes('over'), 'warning came first', ev.join(' '));
  const before = g.bodies.map((b) => b.y).join();
  run(g, 1);
  ok(before === g.bodies.map((b) => b.y).join(), 'everything freezes when the round ends');
}
// --- a goodie still falling through the line area doesn't count
{
  const g = new Game(null, { seed: 9 });
  let over = false; g.on('over', () => { over = true; });
  for (let i = 0; i < 6; i++) { g.aim(40 + i * 55); g.drop(); run(g, 0.6); }
  ok(!over && g.s.danger === 0, 'falling goodies never trip the line');
}
// --- a quick poke over the line that clears is forgiven
{
  const g = new Game(null, { seed: 12 });
  const b = put(g, 5, 100, LINE_Y);          // starts above the line, then falls away
  run(g, 1);
  ok(!g.s.over && b.over === 0, 'falling back below the line resets the timer');
}

// --- save and load
{
  const g = new Game(null, { seed: 21 });
  for (let i = 0; i < 10; i++) { g.aim(20 + i * 33); g.drop(); run(g, 0.8); }
  g.s.sound = false;
  const json = g.serialize();
  const g2 = new Game(JSON.parse(json));
  ok(g2.bodies.length === g.bodies.length && g2.s.score === g.s.score, 'the bed comes back after a reload');
  ok(g2.s.hold === g.s.hold && g2.s.next === g.s.next, 'so do the goodies in hand');
  ok(g2.s.sound === false && g2.s.played === true, 'and the settings');
  ok(JSON.stringify(g2.s.seen) === JSON.stringify(g.s.seen), 'and the grow-chart');
  run(g2, 2);
  ok(!bad(g2) && inside(g2) && maxOverlap(g2) < 2, 'the reloaded pile is stable', maxOverlap(g2).toFixed(2));
  // same seed, same future
  g.aim(180); g2.aim(180);
  ok(g.s.seed === JSON.parse(json).seed, 'seed saved');
  // a finished round comes back as a fresh bed but keeps the best score
  g.s.score = 321; g._finish();
  const g3 = new Game(JSON.parse(g.serialize()));
  ok(g3.bodies.length === 0 && g3.s.score === 0 && g3.s.best === 321 && !g3.s.over, 'a finished round reloads as a fresh bed with the best score kept');
  // junk saves don't break anything
  for (const junk of [null, 5, 'x', {}, { bodies: 'no' }, { bodies: [[99, 'a', null], 7, [2, 1e9, -1e9, NaN]], hold: 44, next: -3, score: -5, best: 'z', seen: 3, stats: null }]) {
    const gj = new Game(junk);
    run(gj, 0.5);
    ok(!bad(gj) && inside(gj) && gj.s.hold >= 0 && gj.s.hold < DROP_WEIGHTS.length && gj.s.score >= 0, 'junk save is survivable: ' + JSON.stringify(junk));
  }
}

// --- play again keeps the best score and the chart
{
  const g = new Game(null, { seed: 30 });
  put(g, 3, 100, H - 30); put(g, 3, 158, H - 30);
  run(g, 1);
  g._finish();
  const best = g.s.best;
  g.reset();
  ok(best > 0 && g.s.best === best && g.s.score === 0 && !g.s.over && g.bodies.length === 0 && g.s.seen[4], 'play again: fresh bed, best score + chart kept');
  ok(g.canDrop() && g.drop(), 'and you can drop at once');
  // starting over in the middle of a round keeps that round's score as the best
  g.s.score = best + 50;
  g.reset();
  ok(g.s.best === best + 50 && g.s.score === 0, 'starting over mid-round still counts for the best score');
}

// --- only the five small goodies ever come to hand; same seed = same game
{
  const g = new Game(null, { seed: 99 }), g2 = new Game(null, { seed: 99 });
  const seen = new Set(), a = [], b = [];
  for (let i = 0; i < 400; i++) { const t = g._pick(); seen.add(t); a.push(t); b.push(g2._pick()); }
  ok(Math.max(...seen) === DROP_WEIGHTS.length - 1 && seen.size === DROP_WEIGHTS.length, 'hand goodies are the five smallest');
  ok(a.join() === b.join(), 'same seed, same goodies');
}

// --- a long frame hiccup doesn't blow anything up
{
  const g = new Game(null, { seed: 50 });
  for (let i = 0; i < 8; i++) { g.aim(40 + i * 40); g.drop(); g.update(5); g.update(0.5); g.update(NaN); g.update(-1); run(g, 0.6); }
  ok(!bad(g) && inside(g), 'big and broken time steps are safe');
}

console.log(`robot games: average score ${(totalScore / 30).toFixed(0)}, biggest goodie reached: ${ITEMS[topTier].name}, longest game ${longest} drops`);
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
