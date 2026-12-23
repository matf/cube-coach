// Löser: zufällig verdrehte Würfel werden mit jeder Methode Schritt für Schritt gelöst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js');
const C = globalThis.Cube, COL = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };
const ORDER = { anf: ['daisy', 'cross2', 'corners', 'middle', 'ycross', 'edges', 'place', 'twist'], schnell: ['crossfast', 'corners', 'middle', 'ycross', 'edges', 'place', 'twist'], cfop: ['cross', 'f2l', 'oll', 'pll'], cfop2: ['cross', 'f2l', 'oll', 'pll'] };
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

test('PLL: 21 verschiedene Fälle decken alle 288 Stellungen der letzten Ebene ab, die Hinweise passen zum Bild', () => {
  const sig = cs => cs.filter(q => q.p[1] === 1).map(q => q.id + '@' + q.p.join() + ':' + q.f.filter(f => f.k).map(f => f.k + f.n.join('')).join('/')).sort().join(' ');
  const SIDES = { vorn: [[0, 0, 1], [[-1, 1, 1], [0, 1, 1], [1, 1, 1]]], rechts: [[1, 0, 0], [[1, 1, 1], [1, 1, 0], [1, 1, -1]]], hinten: [[0, 0, -1], [[1, 1, -1], [0, 1, -1], [-1, 1, -1]]], links: [[-1, 0, 0], [[-1, 1, -1], [-1, 1, 0], [-1, 1, 1]]] };
  const states = new Map(); assert.equal(C.PLL.length, 21);
  for (const [name, a, hint] of C.PLL) {
    const cs = C.apply(C.fresh(), C.inv(a)), d = C.dirs(cs);
    assert.ok(cs.filter(q => q.p[1] <= 0).every(q => C.pieceOk(q, d)) && !C.solved(cs), name + ' verändert nur die obere Ebene');
    const pats = Object.entries(SIDES).map(([k, [n, ps]]) => { const [x, y, z] = ps.map(p => cs.find(q => q.p.join() === p.join()).f.find(f => f.k && f.n.join() === n.join()).k); return [k, x === y && y === z ? 'bar' : x === z ? 'lights' : x === y || y === z ? 'block' : '']; });
    assert.equal(/Balken/.test(hint), pats.some(p => p[1] === 'bar'), name + ': Balken');
    if (/Keine Scheinwerfer/.test(hint)) assert.ok(pats.every(p => p[1] !== 'lights' && p[1] !== 'bar'), name + ': keine Scheinwerfer');
    for (const m of hint.matchAll(/Scheinwerfer (links|rechts|vorn|hinten)/g)) assert.equal(pats.find(p => p[0] === m[1])[1], 'lights', name + ': Scheinwerfer ' + m[1]);
    for (const u of ['', 'U', "U'", 'U2']) for (const v of ['', 'U', "U'", 'U2']) { const s = sig(C.apply(C.fresh(), [u, C.inv(a).join(' '), v].filter(Boolean).join(' '))); assert.ok(!states.has(s) || states.get(s) === name, name + ' gleicht ' + states.get(s)); states.set(s, name); }
    const r = C.solveMethod(cs, 'cfop2', 'pll', COL); assert.equal(r.segments[0].title, name); assert.ok(C.solved(r.end));
  }
  assert.equal(states.size, 284);
});
