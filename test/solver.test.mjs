// Löser: zufällig verdrehte Würfel werden mit jeder Methode Schritt für Schritt gelöst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js');
const C = globalThis.Cube, COL = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };
const ORDER = { anf: ['daisy', 'cross2', 'corners', 'middle', 'ycross', 'edges', 'place', 'twist'], schnell: ['crossfast', 'corners', 'middle', 'ycross', 'edges', 'place', 'twist'], cfop: ['cross', 'f2l', 'oll', 'pll'] };
const rng = seed => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const state = cs => JSON.stringify(cs.map(c => [c.id, c.p, c.f.map(f => f.n)]));

for (const [method, steps] of Object.entries(ORDER)) test(method + ': 60 Würfel werden gelöst', () => {
  const rnd = rng(method.length * 97 + 11);
  for (let i = 0; i < 60; i++) {
    let cs = C.apply(C.fresh(), Array.from({ length: 25 }, () => C.ALL18[rnd() * 18 | 0]));
    for (const step of steps) {
      const r = C.solveMethod(cs, method, step, COL);
      assert.equal(r.error, undefined, method + ' ' + step + ': ' + r.error);
      const replay = C.clone(cs);
      for (const s of r.segments) {
        C.apply(replay, s.moves);
        assert.ok(s.title && s.facts, 'Abschnitt ohne Text in ' + step);
        if (s.groups) assert.equal(s.groups.reduce((a, g) => a + g.n, 0), s.moves.length);
      }
      assert.equal(state(replay), state(r.end), 'Die Züge führen nicht zum gemeldeten Endzustand: ' + step);
      cs = r.end;
    }
    assert.ok(C.solved(cs), method + ': Würfel ' + i + ' ist nicht gelöst');
  }
});

test('Sticker hin und zurück, ungültige Würfel werden erkannt', () => {
  const cs = C.apply(C.fresh(), "R U F' L2 D B R' U2 F"), map = C.cubeToStickers(cs, COL);
  assert.equal(Object.keys(map).length, 54);
  assert.deepEqual(C.stickersToCube(map).errors, []);
  const keys = Object.keys(map), a = keys.find(k => map[k] === 'W' && !k.startsWith('0,-1,0')), b = keys.find(k => map[k] === 'G' && !k.startsWith('0,0,1'));
  const bad = { ...map, [a]: 'G', [b]: 'W' };
  assert.ok(C.stickersToCube(bad).errors.length > 0);
});
