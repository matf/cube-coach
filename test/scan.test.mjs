// Fotos: Aus 54 Farbproben mit unterschiedlicher Beleuchtung und Rauschen entsteht wieder derselbe Würfel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js');
require('../scan.js');
const C = globalThis.Cube, Scan = globalThis.Scan, COL = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };
const RGB = { W: [232, 232, 225], Y: [235, 205, 40], G: [40, 160, 85], B: [35, 90, 205], R: [205, 45, 50], O: [240, 125, 35] };
const rng = seed => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const view = cs => { const m = C.cubeToStickers(cs, COL), out = []; for (const f of ['top', 'left', 'right']) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const [p, n] = C.VIEW[f](r, c); out.push(m[C.skey(p, n)]); } return out; };

test('60 Würfel in beliebiger Haltung werden aus verrauschten Farbproben richtig gelesen', () => {
  const rnd = rng(42), ROT = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => (a + ' ' + b).trim()));
  for (let i = 0; i < 60; i++) {
    const cs = C.apply(C.fresh(), Array.from({ length: 25 }, () => C.ALL18[rnd() * 18 | 0])), want = C.cubeToStickers(cs, COL);
    const a = C.apply(C.clone(cs), ROT[rnd() * 24 | 0]), b = C.apply(C.clone(a), 'z2 y');
    // obere Seite hell, linke mittel, rechte dunkel; dazu Rauschen pro Feld
    const shot = letters => letters.map((k, j) => { const light = [1, .8, .62][Math.floor(j / 9)] * (.94 + rnd() * .12); return RGB[k].map(v => Math.max(0, Math.min(255, v * light + (rnd() - .5) * 16))); });
    const { letters } = Scan.classify(shot(view(a)), shot(view(b))), got = C.scanToStickersAuto(Scan.toScan(letters));
    assert.deepEqual(got, want, 'Würfel ' + i);
    assert.deepEqual(C.stickersToCube(got).errors, []);
  }
});

// Echte Messwerte: ein stickerloser Würfel, zwei Handyfotos von schräg oben, 27 Farbproben pro Foto, dazu die richtigen Farben
const REAL = {"a": [[142, 240, 105], [230, 232, 232], [228, 231, 231], [214, 217, 217], [211, 212, 209], [230, 233, 232], [224, 227, 226], [217, 220, 221], [210, 69, 82], [114, 173, 92], [83, 122, 140], [172, 170, 167], [103, 131, 143], [119, 173, 86], [119, 187, 88], [197, 140, 120], [201, 110, 73], [195, 115, 68], [83, 135, 59], [136, 72, 78], [137, 78, 83], [154, 74, 37], [125, 50, 47], [146, 103, 105], [69, 113, 41], [119, 99, 39], [148, 103, 91]], "b": [[243, 235, 141], [191, 252, 178], [117, 184, 212], [237, 226, 111], [239, 230, 108], [146, 197, 221], [102, 168, 195], [153, 245, 125], [221, 119, 129], [172, 174, 171], [167, 76, 81], [202, 183, 75], [201, 186, 93], [215, 122, 84], [182, 73, 81], [208, 141, 113], [217, 123, 86], [176, 77, 86], [47, 89, 104], [168, 94, 69], [155, 138, 73], [146, 129, 42], [46, 87, 92], [72, 99, 108], [139, 120, 39], [63, 112, 45], [54, 83, 87]], "truth": "GWWWWWWWRGBWBGGOOOGRRORRGYOYGBYYBBGRWRYYOROORBOYYBBYGB"};
const valid = letters => { try { return C.stickersToCube(C.scanToStickersAuto(Scan.toScan(letters))).errors.length === 0; } catch (e) { return false; } };

test('Echte Handyfotos: alle 54 Felder stimmen und ergeben einen gültigen Würfel', () => {
  const res = Scan.classify(REAL.a, REAL.b);
  assert.equal(res.letters.join(''), REAL.truth);
  assert.ok(valid(res.letters));
});

test('Echte Handyfotos mit zusätzlichem Rauschen: fast immer richtig, selten falsch und trotzdem gültig', () => {
  const rnd = rng(5), N = 150; let direct = 0, right = 0, wrong = 0;
  for (let t = 0; t < N; t++) {
    const noise = l => l.map(c => c.map(v => Math.max(0, Math.min(255, v * (1 + (rnd() - .5) * .06) + (rnd() - .5) * 8))));
    const res = Scan.classify(noise(REAL.a), noise(REAL.b)); if (res.letters.join('') === REAL.truth) direct++;
    const fix = Scan.repair(res, valid); if (fix && fix.letters.join('') === REAL.truth) right++; else if (fix) wrong++;
  }
  assert.ok(direct >= N * .65, 'direkt richtig: ' + direct);
  assert.ok(right >= N * .9, 'nach Korrektur richtig: ' + right);
  assert.ok(wrong <= N * .08, 'gültig, aber falsch: ' + wrong);
});

test('Zwei vertauschte Felder werden von selbst korrigiert', () => {
  const cs = C.apply(C.fresh(), "R U F' L2 D B R' U2 F"), b = C.apply(C.clone(cs), 'z2 y'), shot = letters => letters.map(k => RGB[k]);
  const res = Scan.classify(shot(view(cs)), shot(view(b))); assert.ok(valid(res.letters));
  const i = res.letters.findIndex((l, n) => l === 'R' && !res.fixed.includes(n)), j = res.letters.findIndex((l, n) => l === 'O' && !res.fixed.includes(n)), good = res.letters.slice();
  res.letters[i] = 'O'; res.letters[j] = 'R'; assert.ok(!valid(res.letters));
  const fix = Scan.repair(res, valid); assert.deepEqual(fix.letters, good); assert.deepEqual(fix.changed.sort(), [i, j].sort());
});

test('Messpunkte liegen in den drei Seiten', () => {
  const h = Scan.defaultHandles(1), pts = Scan.points(h);
  assert.equal(pts.length, 27);
  assert.ok(pts.slice(0, 9).every(p => p[1] < h.c[1]), 'obere Seite liegt über dem mittleren Punkt');
  assert.ok(pts.slice(9, 18).every(p => p[0] < h.c[0]) && pts.slice(18).every(p => p[0] > h.c[0]), 'linke Seite links, rechte Seite rechts');
  assert.ok(h.tr[0] - h.tl[0] > h.br[0] - h.bl[0], 'von oben gesehen ist die obere Seite breiter als der Boden');
  for (const k of Scan.KEYS) assert.ok(h[k].every(v => v > .05 && v < .95), 'Punkt ' + k + ' liegt im Bild');
  const f = Scan.warp([[0, 0], [2, 0], [0, 2], [2, 2]]); assert.deepEqual(f(.5, .5), [1, 1]);
});
