// Screen checks for Ezra's Pumpkin Patch: the real page + main.js driven with
// real touch, mouse and key events (see harness.mjs for how to run it).
//   PATCH_TEST_DEPS=/tmp/patch-deps node patch/tests/screen.mjs [folder-for-pictures]
// With a folder, it also saves PNG pictures of the garden bed to look at.
import fs from 'node:fs';
import path from 'node:path';
import { boot } from './harness.mjs';
import { ITEMS, W, H, SAVE_KEY, MAX_TIER } from '../js/game.js';

const OUT = process.argv[2] ? path.resolve(process.argv[2]) : '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const shot = (h, name) => { if (OUT) h.shot(path.join(OUT, name)); };
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL', name, extra); } };
const clean = (h, name) => ok(!h.errorShown() && h.logs.length === 0, name + ': no errors', h.errorShown() + ' ' + h.logs.join('|'));

// A. fits every screen
for (const [name, w, hh, dpr] of [['phone', 390, 690, 3], ['small phone', 320, 420, 2], ['iPad portrait', 820, 1050, 2], ['iPad landscape', 1180, 690, 2], ['phone on its side', 560, 360, 3], ['laptop', 1440, 760, 1], ['tiny', 200, 150, 1]]) {
  const h = await boot({ stageW: w, stageH: hh, dpr });
  const v = h.api.view();
  ok(v.cssW <= Math.max(120, w - 20) + 0.5 && v.cssH <= Math.max(160, hh - 20) + 0.5, name + ': the bed fits the space', JSON.stringify(v));
  ok(Math.abs(v.cssW / v.cssH - 384 / 536) < 0.02, name + ': right shape', (v.cssW / v.cssH).toFixed(3));
  ok(v.pxW >= v.cssW && v.pxW <= v.cssW * 3 + 1 && (dpr === 1 || v.pxW >= v.cssW * 1.5) && v.pxW * v.pxH <= 2.45e6, name + ': sharp on this screen without too many pixels', JSON.stringify(v));
  ok(name === 'tiny' || v.cssW >= 230, name + ': big enough to play', v.cssW);
  h.step(5);
  clean(h, name);
  h.close();
}

// B-N on a phone
{
  const h = await boot({ stageW: 390, stageH: 690 });
  const g = h.game;
  ok(h.api.card() === 'welcome', 'first visit shows the hello card');
  ok(h.text('card-text').includes('let go to drop'), 'hello card explains the game');
  h.tapWorld(100); h.secs(0.2);
  ok(g.bodies.length === 0, 'taps do nothing while a card is open');
  const t0 = g.time; h.secs(0.5);
  ok(g.time === t0, 'the game waits while a card is open');
  h.key('Enter');
  ok(h.api.card() === '', 'Enter presses Play');
  ok(h.doc.getElementById('card').classList.contains('hidden'), 'card is hidden');

  // C. a tap drops right there
  const first = g.s.hold, next = g.s.next;
  h.tapWorld(100);
  ok(g.bodies.length === 1 && g.bodies[0].t === first && Math.abs(g.bodies[0].x - 100) < 1.5, 'a tap drops the goodie under the finger', JSON.stringify(g.bodies.map((b) => [b.t, b.x])));
  ok(g.s.hold === next, 'next one comes to hand');
  // F. a double tap only drops once
  h.tapWorld(200);
  ok(g.bodies.length === 1, 'a fast second tap waits its turn');
  h.secs(1.2);
  ok(g.bodies[0].y > H - 60, 'it fell to the soil');
  // D. slide then let go
  const [x1, y1] = h.api.toClient(60, 300), [x2] = h.api.toClient(250, 300);
  h.pointer('pointerdown', x1, y1);
  ok(h.api.aiming() && Math.abs(g.s.aimX - 60) < 1.5 && g.bodies.length === 1, 'touching aims but does not drop yet');
  for (let i = 1; i <= 8; i++) { h.pointer('pointermove', x1 + (x2 - x1) * i / 8, y1); h.step(1); }
  ok(Math.abs(g.s.aimX - 250) < 1.5, 'sliding moves the aim', g.s.aimX);
  h.pointer('pointerup', x2, y1);
  ok(g.bodies.length === 2 && Math.abs(g.bodies[1].x - 250) < 1.5 && !h.api.aiming(), 'letting go drops where the finger ended');
  h.secs(1);
  // aim is kept inside the walls
  h.tapWorld(-200); h.secs(0.8);
  const bl = g.bodies[g.bodies.length - 1];
  ok(bl.x >= bl.R, 'a tap outside the bed drops against the wall', bl.x);
  // E. a cancelled touch doesn't drop; a lost finger-lift doesn't get us stuck
  const n0 = g.bodies.length;
  h.pointer('pointerdown', x1, y1, 5); h.pointer('pointercancel', x1, y1, 5);
  ok(g.bodies.length === n0 && !h.api.aiming(), 'a cancelled touch drops nothing');
  h.pointer('pointerdown', x1, y1, 6);            // this finger's lift gets lost...
  h.secs(0.5);
  h.pointer('pointerup', x2, y1, 7);              // a lift from some other pointer is ignored
  ok(g.bodies.length === n0, 'a stray lift is ignored');
  h.pointer('pointerdown', x2, y1, 8); h.pointer('pointerup', x2, y1, 8);
  ok(g.bodies.length === n0 + 1, 'a new touch always works, even after a lost lift');
  h.secs(1);
  // mouse hover aims without pressing
  h.pointer('pointermove', x1, y1, 1, 'mouse');
  ok(Math.abs(g.s.aimX - Math.max(60, ITEMS[g.s.hold].r + 0.5)) < 1.5, 'a mouse aims by hovering', g.s.aimX);
  // L. keys
  const ax = g.s.aimX; h.key('ArrowRight'); h.key('ArrowRight');
  ok(Math.abs(g.s.aimX - (ax + 28)) < 0.01, 'arrow keys aim');
  const n1 = g.bodies.length; h.key(' '); h.key(' ', true);
  ok(g.bodies.length === n1 + 1, 'space drops (holding it down does not spam)');
  h.secs(1);

  // G. top bar + chart follow the game
  for (let i = 0; i < 30 && !g.s.over; i++) { h.tapWorld(30 + (i * 97) % 300); h.secs(0.8); }
  ok(g.s.stats.merges > 3, 'merges happened', g.s.stats.merges);
  ok(h.text('score') === String(g.s.score) && g.s.score > 0, 'score shows', h.text('score') + ' vs ' + g.s.score);
  ok(h.text('best') === String(g.s.score), 'best follows the score');
  ok(h.doc.getElementById('next-img').src.startsWith('data:image/png'), 'next goodie picture shows');
  const unseen = h.doc.querySelectorAll('#chart .it.unseen').length, seen = g.s.seen.filter(Boolean).length;
  ok(h.doc.querySelectorAll('#chart .it').length === 11 && unseen === 11 - seen && unseen < 11, 'grow-chart shows what you have found', unseen + '/' + seen);
  ok(/^New! /.test(h.text('toast')), 'a "New!" note popped up', h.text('toast'));
  ok(h.audio.length > 20, 'sounds were played', h.audio.length);
  shot(h, 'play.png');

  // J. it saves by itself
  h.secs(2);
  const st = h.storage();
  ok(!!st[SAVE_KEY] && JSON.parse(st[SAVE_KEY]).bodies.length === g.bodies.length, 'the bed saves by itself');

  // K. sound button
  h.click('btn-sound');
  ok(h.text('btn-sound') === '🔇' && g.s.sound === false && JSON.parse(h.storage()[SAVE_KEY]).sound === false, 'sound button turns sound off (and remembers)');
  const a0 = h.audio.length; h.tapWorld(180); h.secs(1);
  ok(h.audio.length === a0, 'no sounds while off');
  h.click('btn-sound');
  ok(h.text('btn-sound') === '🔊' && g.s.sound === true, 'and back on');

  // I. new game asks first
  const nb = g.bodies.length, sc = g.s.score;
  h.click('btn-new');
  ok(h.api.card() === 'confirm', 'new game asks first');
  ok(h.cardButtons()[0].className === 'primary' && h.cardButtons()[0].textContent === 'Keep playing', 'the big button is the safe one');
  h.cardButtons()[0].click();
  ok(h.api.card() === '' && g.bodies.length === nb && g.s.score === sc, '"Keep playing" keeps everything');
  h.click('btn-new'); h.key('Escape');
  ok(h.api.card() === '' && g.bodies.length === nb, 'Escape also keeps everything');
  h.click('btn-new'); h.cardButtons()[1].click();
  ok(h.api.card() === '' && g.bodies.length === 0 && g.s.score === 0 && g.s.best === sc, '"Yes, start over" clears the bed and keeps the best score');
  h.step(2);
  ok(h.text('score') === '0' && h.text('best') === String(sc), 'top bar shows the fresh bed');
  h.click('btn-new');
  ok(h.api.card() === '' && /fresh/.test(h.text('toast')), 'new game on an empty bed just says so');

  // H. the bed fills up
  let y = H;
  for (const t of [9, 8, 9, 8]) { y -= ITEMS[t].r; g._add(t, W / 2, y); y -= ITEMS[t].r; }
  h.secs(0.9);
  ok(g.s.danger > 0.5 && !g.s.over, 'the line is warning');
  shot(h, 'warn.png');
  h.secs(2.2);
  ok(g.s.over, 'the round ends');
  ok(h.api.card() === '', 'the card waits a moment');
  h.secs(1.1);
  ok(h.api.card() === 'over' && h.text('card-title') === 'The garden bed is full!', 'then the "bed is full" card shows');
  ok(h.text('card-text').includes('Sunflower'), 'it names your biggest goodie', h.text('card-text'));
  ok(h.text('card-score').includes('Best ' + sc), 'and shows score and best', h.text('card-score'));
  shot(h, 'over.png');
  h.key('Escape');
  ok(h.api.card() === 'over', 'Escape does not dismiss the end card');
  h.cardButtons()[0].click();
  ok(h.api.card() === '' && !g.s.over && g.bodies.length === 0, '"Play again" starts a fresh bed');
  h.tapWorld(150); ok(g.bodies.length === 1, 'and you can play straight away');
  h.secs(1);

  // N. home button saves and leaves
  h.tapWorld(220); h.secs(0.2);
  h.click('btn-home');
  ok(JSON.parse(h.storage()[SAVE_KEY]).bodies.length === 2, 'home button saves first');
  ok(h.logs.length === 1 && /navigation/i.test(h.logs[0]), 'and goes to Ezra\'s Blocks', h.logs.join('|'));
  h.logs.length = 0;
  clean(h, 'phone session');

  // J2. reload: everything comes back, no hello card
  const store = h.storage();
  const h2 = await boot({ stageW: 390, stageH: 690, storage: store });
  ok(h2.api.card() === '', 'coming back skips the hello card');
  ok(h2.game.bodies.length === 2 && h2.game.s.best === sc, 'the bed and best score come back', h2.game.bodies.length + ' ' + h2.game.s.best);
  h2.step(3);
  ok(h2.text('best') === String(sc), 'best shows after a reload');
  clean(h2, 'reload');
  h2.close(); h.close();
}

// broken save: starts fresh, keeps a copy
{
  const h = await boot({ storage: { [SAVE_KEY]: '{not json' } });
  ok(h.api.card() === 'welcome' && h.storage()[SAVE_KEY + '.broken'] === '{not json', 'a broken save starts fresh and keeps a copy');
  clean(h, 'broken save'); h.close();
}

// tapping after the round ended (before the card) brings the card up
{
  const h = await boot({}); h.key('Enter');
  const g = h.game;
  g.s.score = 5; g._finish(); h.step(2);
  h.tapWorld(100);
  ok(h.api.card() === 'over' && g.bodies.length === 0, 'a tap on a full bed shows the end card');
  ok(/New best/.test(h.text('card-score')) || /Score 5/.test(h.text('card-score')), 'with the score', h.text('card-score'));
  h.secs(1.2); ok(h.api.card() === 'over', 'still one card');
  clean(h, 'over tap'); h.close();
}

// O. a picture with every goodie, and the Giant Pumpkin moment
{
  const h = await boot({ stageW: 820, stageH: 1050 }); h.key('Enter');
  const g = h.game;
  let x = 0, yy = H;
  const rows = [[10, 9], [8, 7, 6], [5, 4, 3, 2, 1, 0]];
  for (const row of rows) { x = 8; const mr = Math.max(...row.map((t) => ITEMS[t].r)); yy -= mr; for (const t of row) { x += ITEMS[t].r; g._add(t, x, yy); x += ITEMS[t].r + 6; } yy -= mr + 2; }
  h.secs(3);
  shot(h, 'all.png');
  ok(g.bodies.length === 11, 'all eleven sit together without merging', g.bodies.length);
  // grow the Giant Pumpkin from two sunflowers -> toast + confetti
  g.reset(); g.s.seen[MAX_TIER] = false;
  g._add(9, 100, H - 88); g._add(9, 270, H - 88);
  h.step(8);
  ok(g.bodies.length === 1 && g.bodies[0].t === MAX_TIER, 'two Sunflowers grow the Giant Pumpkin');
  ok(/Giant Pumpkin/.test(h.text('toast')), 'with a big cheer', h.text('toast'));
  ok(h.api.fx().sparks > 50 && h.api.fx().floats === 1, 'and confetti', JSON.stringify(h.api.fx()));
  ok(h.doc.querySelector('#chart .it.pop').dataset.tier === String(MAX_TIER), 'the chart pops the new goodie');
  shot(h, 'pumpkin.png');
  h.secs(3);
  ok(h.api.fx().sparks === 0 && h.api.fx().floats === 0 && h.api.fx().rings === 0, 'sparkles clean themselves up');
  // harvest
  g._add(MAX_TIER, 255, H - 300); h.secs(2);
  ok(g.bodies.length === 0 && /Big harvest/.test(h.text('toast')), 'two Giant Pumpkins: big harvest', h.text('toast'));
  clean(h, 'all goodies'); h.close();
}

// P. a robot kid plays three whole games with real touches
for (let k = 0; k < 3; k++) {
  const h = await boot({ stageW: [390, 1180, 320][k], stageH: [690, 690, 420][k] }); h.key('Enter');
  const g = h.game; let drops = 0, r = 12345 + k * 999;
  const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  while (!g.s.over && drops < 700) { h.tapWorld(rnd() * W); drops++; h.secs(0.6); if (h.errorShown()) break; }
  h.secs(1.2);
  ok(g.s.over && h.api.card() === 'over', 'robot game ' + k + ' reaches the end card', 'drops=' + drops);
  ok(h.text('score') === String(g.s.score), 'robot game ' + k + ': score shown');
  if (k === 0) shot(h, 'robot-end.png');
  console.log(`robot ${k}: ${drops} drops, score ${g.s.score}, biggest ${ITEMS[g.s.stats.topTier].name}`);
  h.cardButtons()[0].click(); h.secs(0.5);
  ok(!g.s.over && g.bodies.length === 0 && h.text('score') === '0', 'robot game ' + k + ': play again works');
  clean(h, 'robot game ' + k); h.close();
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
