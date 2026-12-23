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
    const letters = Scan.classify(shot(view(a)), shot(view(b))), got = C.scanToStickersAuto(Scan.toScan(letters));
    assert.deepEqual(got, want, 'Würfel ' + i);
    assert.deepEqual(C.stickersToCube(got).errors, []);
  }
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
