// Trainer: Jeder der 16 Fälle von 2-Look OLL und PLL ist ein echter Fall seines Schritts, und jede gezeigte Zugfolge löst ihn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js');
require('../cases.js');
const C = globalThis.Cube, T = globalThis.Trainer;
const start = c => C.apply(C.fresh(), c.setup);
const top = (cs, k) => cs.filter(q => q.p[1] === 1 && C.kind(q.h) === k), up = q => C.sticker(q, 'U').n[1] === 1;

test('16 Fälle in vier Gruppen: 3, 7, 2, 4', () => {
  assert.equal(T.CASES.length, 16); assert.equal(new Set(T.CASES.map(c => c.id)).size, 16); assert.equal(new Set(T.CASES.map(c => c.name)).size, 16);
  assert.deepEqual(T.GROUPS.map(g => T.CASES.filter(c => c.group === g[0]).length), [3, 7, 2, 4]); });

test('jede Zugfolge löst ihren Fall und lässt die unteren zwei Ebenen ganz', () => {
  for (const c of T.CASES) { assert.ok(c.ok, c.id); assert.deepEqual(c.rejected, [], c.id);
    for (const a of [c.main, ...c.alts]) { const w = C.apply(start(c), a); assert.ok(T.lower(w), c.id + ': untere Ebenen nach ' + a); assert.ok(T.GOAL[c.group](w), c.id + ': Ziel nach ' + a); } } });

test('jeder Fall beginnt dort, wo der Schritt davor aufhört', () => {
  for (const c of T.CASES) { const cs = start(c); assert.ok(T.lower(cs), c.id); assert.ok(!T.GOAL[c.group](cs), c.id + ' ist schon gelöst');
    if (c.group === 'ollC') assert.ok(top(cs, 2).every(up), c.id + ': Kreuz fehlt');
    if (c.group[0] === 'p') assert.ok([...top(cs, 2), ...top(cs, 3)].every(up), c.id + ': oben nicht gelb');
    if (c.group === 'pllE') assert.ok(T.GOAL.pllC(cs), c.id + ': Ecken stehen nicht'); } });

test('OLL: die Fälle einer Gruppe sehen von oben in jeder Lage verschieden aus', () => {
  const pos = []; for (const z of [-1, 0, 1]) for (const x of [-1, 0, 1]) pos.push([x, z]);
  const pic = cs => pos.map(([x, z]) => { const q = cs.find(p => p.p[0] === x && p.p[1] === 1 && p.p[2] === z); return q.f.filter(f => f.k).map(f => f.n.join('') + (f.k === 'U' ? 'Y' : '-')).sort().join('/'); }).join(' ');
  for (const g of ['ollE', 'ollC']) { const seen = new Map();
    for (const c of T.CASES.filter(x => x.group === g)) for (const y of ['', 'y', "y'", 'y2']) { const p = pic(C.apply(start(c), y)); assert.ok(!seen.has(p) || seen.get(p) === c.id, c.id + ' sieht aus wie ' + seen.get(p)); seen.set(p, c.id); } } });

test('Ua und Ub: die vordere Kante gehört nach rechts beziehungsweise nach links', () => {
  for (const [id, k] of [['ua', 'R'], ['ub', 'L']]) { const cs = start(T.CASES.find(c => c.id === id)), q = cs.find(p => p.p[0] === 0 && p.p[1] === 1 && p.p[2] === 1); assert.equal(q.f.find(f => f.n[2] === 1).k, k, id); } });

test('OLL: Zahl der gelben Kanten und Ecken oben passt zum Namen', () => {
  const n = id => { const cs = start(T.CASES.find(c => c.id === id)); return [top(cs, 2).filter(up).length, top(cs, 3).filter(up).length]; };
  assert.equal(n('line')[0], 2); assert.equal(n('angle')[0], 2); assert.equal(n('dot')[0], 0);
  assert.deepEqual(['sune', 'antisune', 'h', 'pi', 'u', 't', 'l'].map(id => n(id)[1]), [1, 1, 0, 0, 2, 2, 2]); });

test('PLL: Scheinwerfer und Balken passen zu den Merkhilfen', () => {
  const side = (cs, k) => { const v = C.VEC[k]; return [-1, 0, 1].map(i => { const q = cs.find(p => p.p[1] === 1 && (v[0] ? p.p[0] === v[0] && p.p[2] === i : p.p[2] === v[2] && p.p[0] === i)); return q.f.find(f => String(f.n) === String(v)).k; }); };
  const count = (id, test) => { const cs = start(T.CASES.find(c => c.id === id)); return 'FRBL'.split('').filter(k => test(side(cs, k))).length; };
  const lights = s => s[0] === s[2], bar = s => s[0] === s[1] && s[1] === s[2];
  assert.equal(count('adj', lights), 1); assert.equal(count('diag', lights), 0);
  assert.equal(count('ua', bar), 1); assert.equal(count('ub', bar), 1); assert.equal(count('hp', bar), 0); assert.equal(count('zp', bar), 0);
  for (const id of ['ua', 'ub', 'hp', 'zp']) assert.equal(count(id, lights), 4, id);
  { const cs = start(T.CASES.find(c => c.id === 'adj')); assert.ok(lights(side(cs, 'L')), 'Scheinwerfer links'); }
  for (const id of ['ua', 'ub']) { const cs = start(T.CASES.find(c => c.id === id)); assert.ok(bar(side(cs, 'B')), id + ': Balken hinten'); } });

test('Haltung: Die gezeigte Lage ist richtig, und es stimmt, welche Drehungen der oberen Ebene auch gehen', () => {
  const want = { line: 2, angle: 1, dot: 4, sune: 1, antisune: 1, h: 2, pi: 1, u: 1, t: 1, l: 1, adj: 1, diag: 4, ua: 1, ub: 1, hp: 4, zp: 2 };
  for (const c of T.CASES) { assert.ok(c.holds[0].ok, c.id); assert.equal(c.holds.filter(h => h.ok).length, want[c.id], c.id);
    for (const h of c.holds) { const w = C.apply(C.apply(start(c), h.u), c.main); assert.equal(T.lower(w) && T.GOAL[c.group](w), h.ok, c.id + ' ' + h.u); } } });

test('Z-Perm: vorn tauscht mit links, hinten mit rechts', () => { const cs = start(T.CASES.find(c => c.id === 'zp'));
  const shows = (x, z, k) => cs.find(p => p.p[0] === x && p.p[1] === 1 && p.p[2] === z).f.find(f => String(f.n) === String(C.VEC[k])).k;
  assert.deepEqual([shows(0, 1, 'F'), shows(-1, 0, 'L'), shows(0, -1, 'B'), shows(1, 0, 'R')], ['L', 'F', 'R', 'B']); });

test('Gliederung: Die Blöcke ergeben zusammen genau den Algorithmus, und benannte Bausteine stimmen', () => {
  const known = { 'Super-Move': "R U R' U'", 'Rechte Bewegung': "U R U' R'", 'Sledgehammer': "R' F R F'", 'Breiter Super-Move': "r U R' U'", 'Breiter Sledgehammer': "r' F R F'" };
  for (const [, id, , , main] of C.LL2) { const [parts, memo] = C.LLP[id]; assert.equal(parts.map(p => p[1]).join(' '), main, id); assert.ok(memo, id);
    for (const [label, mv, b] of parts) { if (!b) continue; const back = / rückwärts$/.test(label), base = known[label.replace(/ rückwärts$/, '')]; assert.ok(base, id + ': ' + label); assert.equal(mv, back ? C.inv(base).join(' ') : base, id + ': ' + label); } } });
