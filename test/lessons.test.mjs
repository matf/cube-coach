// Lektionen: Jede Karte zeigt einen gültigen Fall, und die gezeigte Zugfolge schliesst den Schritt wirklich ab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js');
require('../lessons.js');
const C = globalThis.Cube, LESSONS = globalThis.LESSONS, COL = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };

for (const [method, lessons] of Object.entries(LESSONS)) test(method + ': alle Karten', () => {
  for (const les of lessons) for (const c of les.cards) {
    const where = method + ' / ' + les.id + ' / ' + c.title, cs = C.apply(C.fresh(), c.setup || '');
    assert.ok(c.kick && c.title && (c.text || c.quiz), where + ': Text fehlt');
    let sol = c.sol ? c.sol.map(g => g[1]).join(' ') : '';
    if (c.auto) { const r = C.solveMethod(cs, method, c.auto, COL); assert.ok(!r.error && r.segments.length, where + ': keine berechnete Lösung'); sol = r.segments.flatMap(s => s.moves).join(' '); }
    for (const p of c.focusAt || []) assert.ok(cs.find(q => q.p.join() === p.join()), where + ': markiertes Teil fehlt');
    if (c.quiz) { assert.equal(c.quiz.opts.filter(o => o.ok).length, 1, where + ': genau eine richtige Antwort'); for (const o of c.quiz.opts) assert.ok(o.ok || o.why, where + ': Begründung fehlt'); assert.ok(c.quiz.q && c.quiz.yes, where); }
    C.apply(cs, sol);
    if (c.check === 'solved') assert.ok(C.solved(cs), where + ': nicht gelöst');
    else if (c.check) { const [m, step] = c.check === 'ycrossC' ? ['anf', 'ycross'] : [method, c.check], r = C.solveMethod(cs, m, step, COL); assert.ok(!r.error && r.segments.length === 0, where + ': Schritt ' + step + ' ist nach der Zugfolge nicht fertig'); }
  }
});

test('Lernwege sind vollständig', () => {
  assert.deepEqual(Object.keys(LESSONS), ['anf', 'schnell', 'cfop', 'cfop2']);
  assert.equal(LESSONS.cfop2.length, 7);
  assert.equal(LESSONS.cfop2.slice(2).flatMap(l => l.cards).filter(c => c.quiz).length, 21, 'alle 21 PLL-Fälle haben eine Karte');
  assert.equal(LESSONS.anf.length, 9); assert.equal(LESSONS.schnell.length, 8); assert.equal(LESSONS.cfop.length, 7);
  // Beginner CFOP: jeder der 16 Fälle der letzten Ebene hat eine Lernkarte und eine Erkennen-Frage, immer mit dem Hauptalgorithmus der Falltabelle
  const cards = LESSONS.cfop.slice(3).flatMap(l => l.cards);
  for (const [, , name, , main] of C.LL2) { const shown = cards.filter(c => c.title === name && !c.quiz), asked = cards.filter(c => c.quiz && c.quiz.opts.some(o => o.ok && o.label === name));
    assert.equal(shown.length, 1, name + ': Lernkarte'); const flat = c => c.sol.map(g => g[1]).join(' '); assert.equal(flat(shown[0]), main, name); assert.ok(shown[0].parts && shown[0].memo, name + ': Gliederung'); assert.equal(asked.length, 1, name + ': Erkennen-Frage'); assert.equal(flat(asked[0]), main, name); }
});
