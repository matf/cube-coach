// Folgeauftrag WC-13 bis WC-20: Bewertung, Mischrunde, Zeitbudget, Serien. Zufall über Coach.rngFrom(SEED), Uhr als Zahl.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js'); require('../cases.js'); require('../coachlogic.js');
const C = globalThis.Cube, T = globalThis.Trainer, K = globalThis.Coach, SEED = 20261230;
const at = (d, h = 10) => new Date(2027, 0, d, h).getTime(), D1 = at(4), D2 = at(5);
const PASS = { phys: { geschafft: { res: 'unsure' }, fluessig: { res: 'ok' }, hilfe: { res: 'help', extra: true }, nicht: { res: 'wrong' } }, virt: { sauber: { res: 'ok' }, korrigiert: { res: 'unsure', corrected: true }, tipp: { res: 'help', extra: true } } };
// Ein Lernstand, in dem bestimmte Fälle eingeführt sind und einer gerade in Stufe 5 steht
const mixStore = (target, intro, skipped = []) => { const st = K.newStore(); st.path.asked = true; for (const id of intro) st.path.intro[id] = true; for (const id of skipped) st.path.skipped[id] = true; K.pathOpen(st, target); st.path.cur.stage = 5; return st; };

test('WC-13: Lerndurchgang und langfristige Sicherheit werden getrennt bewertet', () => {
  assert.equal(K.attemptPass({ exec: PASS.phys.geschafft }), true, 'Geschafft, langsam und selbstständig'); assert.equal(K.attemptPass({ exec: PASS.phys.fluessig }), true);
  assert.equal(K.attemptPass({ exec: PASS.phys.hilfe }), false); assert.equal(K.attemptPass({ exec: PASS.phys.nicht }), false);
  assert.equal(K.attemptPass({ exec: PASS.virt.sauber }), true); assert.equal(K.attemptPass({ exec: PASS.virt.korrigiert }), false, 'korrigierter Fehlzug zählt nicht'); assert.equal(K.attemptPass({ exec: PASS.virt.tipp }), false);
  assert.equal(K.attemptPass({ exec: { res: 'unsure', extra: true } }), false, 'zusätzliche Lösung aufgedeckt');
  // Kombinierte Aufgabe: alle verlangten Teile müssen stimmen; entfallende Haltung ist neutral
  assert.equal(K.attemptPass({ rec: 'wrong', hold: 'ok', exec: PASS.phys.fluessig }), false); assert.equal(K.attemptWhy({ rec: 'wrong', exec: PASS.phys.fluessig }), 'rec');
  assert.equal(K.attemptPass({ rec: 'ok', exec: PASS.virt.sauber }), true); assert.equal(K.attemptPass({ rec: 'ok', hold: 'wrong', exec: PASS.virt.sauber }), false); assert.equal(K.attemptPass({ rec: 'ok', hold: 'help', exec: PASS.virt.sauber }), false);
  assert.equal(K.attemptWhy({ exec: PASS.virt.korrigiert }), 'corrected'); assert.equal(K.attemptWhy({ exec: PASS.phys.hilfe }), 'help'); assert.equal(K.attemptWhy({ exec: PASS.phys.geschafft }), '');
  // Zwei «Geschafft» ohne Vorgabe erfüllen zwei freie Abrufe, machen aber nicht «Sicher»
  const st = K.newStore(); K.pathStart(st, true); const c = st.path.cur, B = K.variant('sune:std').parts.length, key = K.skillKey('sune', 'exec', 'sune:std', 'phys'); c.stage = 3; c.level = B + 1;
  for (const d of [D1, D2]) { K.record(st, key, { res: 'unsure' }, d); K.pathPass(st, { id: 'sune', ok: K.attemptPass({ exec: PASS.phys.geschafft }) }); }
  assert.equal(st.path.cur.stage, 4); assert.notEqual(K.statusOf(st.skills[key]), 'sicher'); assert.equal(st.skills[key].streak, 0);
  // Falsch erkannt, flüssig ausgeführt: Die Ausführung bekommt ihren Erfolg, der Durchgang zählt nicht
  const s2 = K.newStore(); K.pathStart(s2, true); s2.path.cur.stage = 4; K.record(s2, K.skillKey('sune', 'rec'), { res: 'wrong', chose: 'antisune' }, D1); K.record(s2, key, { res: 'ok' }, D1);
  K.pathPass(s2, { id: 'sune', ok: K.attemptPass({ rec: 'wrong', exec: PASS.phys.fluessig }) }); assert.equal(s2.path.cur.pass, 0); assert.equal(s2.skills[key].streak, 1);
  // Ablesen (sichtbare Vorgabe) erhöht die Sicherheitsserie nicht
  const s3 = K.newStore(); K.record(s3, key, { res: 'ok', given: true }, D1); assert.equal(s3.skills[key].streak, 0); assert.equal(s3.skills[key].ok, 1);
});

test('WC-14: Stufe 5 schliesst nur mit Erfolgen im Zielfall ab', () => {
  const st = mixStore('antisune', ['sune']), t = () => st.path.cur.t;
  K.pathPass(st, { id: 'sune', ok: true }); K.pathPass(st, { id: 'sune', ok: true }); assert.equal(K.mixState(st).n, 0, 'zweimal Sune richtig: 0 von 2'); assert.equal(st.path.cur.id, 'antisune');
  K.pathPass(st, { id: 'antisune', ok: true }); assert.equal(t().n, 1); K.pathPass(st, { id: 'sune', ok: true }); K.pathPass(st, { id: 'antisune', ok: false }); assert.equal(t().n, 1, 'Antisune mit Hilfe: bleibt 1 von 2');
  // Neuladen: kein Verlust, keine Doppelzählung
  const box = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = v; } }; K.save(box, st); const back = K.load(box).st; assert.equal(K.mixState(back).n, 1); assert.equal(back.path.cur.stage, 5);
  K.pathPass(back, { id: 'sune', ok: true }); K.pathPass(back, { id: 'antisune', ok: true }); assert.ok(back.path.intro.antisune, 'weitere selbstständige Antisune schliesst ab'); assert.notEqual(back.path.cur.id, 'antisune');
  // Zwischen zwei angerechneten Zielversuchen liegt mindestens eine andere Aufgabe
  const s2 = mixStore('antisune', ['sune']); K.pathPass(s2, { id: 'antisune', ok: true }); K.pathPass(s2, { id: 'antisune', ok: true }); assert.equal(K.mixState(s2).n, 1);
  // Variantenwechsel: Nachweis beginnt neu
  s2.prefs.variant.antisune = 'antisune:left'; assert.equal(K.mixState(s2).n, 0); assert.equal(K.mixState(s2).vid, 'antisune:left');
  // Erster Fall ohne anderen bekannten Fall: nach Stufe 4 eingeführt, Mischrunde als ausgelassen vermerkt
  const s3 = K.newStore(); K.pathStart(s3, false); s3.path.cur.stage = 4; K.pathPass(s3, true); K.pathPass(s3, true); assert.ok(s3.path.intro.line && s3.path.noMix.line); assert.equal(s3.path.cur.id, 'angle');
  const s4 = mixStore('antisune', ['sune']); s4.path.cur.stage = 4; s4.path.cur.pass = 1; K.pathPass(s4, true); assert.equal(s4.path.cur.stage, 5); assert.ok(!s4.path.noMix.antisune);
  // Alter Stand einer laufenden Stufe 5 ohne Zielzähler: beginnt bei null, Abgeschlossenes bleibt
  const old = mixStore('pi', ['sune', 'antisune', 'h']); old.path.cur.pass = 1; delete old.path.cur.t; assert.equal(K.mixState(old).n, 0); assert.ok(old.path.intro.h);
  // Fremdfall in früheren Stufen verändert die laufende Einführung nicht
  const s5 = K.newStore(); K.pathStart(s5, true); s5.path.cur.stage = 4; K.pathPass(s5, { id: 'line', ok: true }); assert.equal(s5.path.cur.pass, 0);
});

test('WC-16: Mischrunde mit vier Töpfen, Beispiel Pi', () => {
  const st = mixStore('pi', ['sune', 'antisune', 'h'], ['line', 'angle', 'dot']), pots = K.mixPots(st);
  assert.deepEqual(pots, { target: ['pi'], partner: ['h'], step: ['sune', 'antisune'], other: ['line', 'angle', 'dot'] });
  const all = Object.values(pots).flat(); assert.equal(new Set(all).size, all.length, 'jeder Fall in höchstens einem Topf');
  // Auswahlgrenzen: erste Zufallszahl wählt den Topf (40 / 25 / 20 / 15)
  const pick = r => { const s = mixStore('pi', ['sune', 'antisune', 'h'], ['line', 'angle', 'dot']); let i = 0; return K.mixPick(s, () => i++ ? 0 : r); };
  assert.equal(pick(0), 'pi'); assert.equal(pick(.399), 'pi'); assert.equal(pick(.4), 'h'); assert.equal(pick(.649), 'h'); assert.equal(pick(.65), 'sune'); assert.equal(pick(.849), 'sune'); assert.equal(pick(.851), 'line'); assert.equal(pick(.999), 'line');
  // Lange Runde: nur bekannte Fälle, keine direkte Wiederholung, spätestens nach drei Fremdaufgaben der Zielfall, ein Kreuzfall kommt vor
  const rng = K.rngFrom(SEED), seen = {}; let last = null, foreign = 0; st.path.cur.t = null;
  for (let i = 0; i < 400; i++) { const id = K.mixPick(st, rng); assert.ok(all.includes(id)); assert.notEqual(id, last, 'keine direkte Wiederholung'); seen[id] = (seen[id] || 0) + 1; foreign = id === 'pi' ? 0 : foreign + 1; assert.ok(foreign <= K.CFG.mixForeignMax); last = id; K.pathPass(st, { id, ok: false }); }
  assert.equal(Object.keys(seen).length, 7); assert.ok(seen.pi > seen.h && seen.h > seen.line, JSON.stringify(seen)); assert.ok(seen.line + seen.angle + seen.dot > 0);
  // Nach einem angerechneten Zielversuch folgt zuerst eine andere Aufgabe (WC-14 hat Vorrang)
  const s2 = mixStore('pi', ['h']); K.pathPass(s2, { id: 'pi', ok: true }); for (let i = 0; i < 20; i++) assert.equal(K.mixPick(s2, K.rngFrom(i)), 'h');
  // Leere Töpfe: Gewicht verteilt sich; fehlender Partner; bekannter Fall aus einer anderen Gruppe
  const s3 = mixStore('pi', [], ['line']); assert.deepEqual(K.mixPots(s3).partner, []); const got = new Set(); for (let i = 0; i < 60; i++) { const id = K.mixPick(s3, K.rngFrom(i)); got.add(id); K.pathPass(s3, { id, ok: false }); } assert.deepEqual([...got].sort(), ['line', 'pi']);
  // Erster Lernfall: Die Auswahl terminiert und zeigt nur den Zielfall
  const s4 = K.newStore(); K.pathStart(s4, false); s4.path.cur.stage = 5; for (let i = 0; i < 10; i++) assert.equal(K.mixPick(s4, K.rngFrom(i)), 'line');
  // Bevorzugt unsichere Fälle innerhalb eines Topfs
  const s5 = mixStore('pi', ['sune', 'antisune', 'h']); for (const d of [D1, D2]) for (let i = 0; i < 3; i++) for (const sk of K.caseSkills(s5, 'sune')) K.record(s5, sk.key, { res: 'ok' }, d); assert.equal(K.caseStatus(s5, 'sune'), 'sicher');
  let a = 0, b = 0; for (let i = 0; i < 300; i++) { s5.path.cur.t = null; let k = 0; const r = K.rngFrom(i), id = K.mixPick(s5, () => k++ ? r() : .9); if (id === 'sune') a++; if (id === 'antisune') b++; } assert.ok(b > a * 2, a + ' / ' + b);
  // Realistischer Zustand für den tatsächlich gewählten Fall, auch aus einer früheren Gruppe
  for (const id of ['line', 'h', 'pi']) assert.equal(K.classify(K.generate(K.GROUP_OF[id], K.rngFrom(SEED), id).cs).id, id);
});

test('WC-15: Hilfen am eigenen Würfel schrittweise ausblenden, nach Blockzahl der aktiven Variante', () => {
  const walk = vid => { const st = K.newStore(); st.path.asked = true; const id = vid.split(':')[0]; st.prefs.variant[id] = vid; K.pathOpen(st, id); const c = st.path.cur, parts = K.variant(vid).parts, B = parts.length, views = []; c.stage = 3;
    while (st.path.cur.stage === 3 && views.length < 20) { const v = K.recallView(parts, c.level); views.push(v.full ? 'frei' : B - v.hiddenFrom); K.pathPass(st, { id, ok: true }); } return { views, B, st }; };
  const sune = walk('sune:std'); assert.deepEqual(sune.views, [0, 1, 2, 3, 'frei', 'frei'], 'voll, 1, 2, 3 Blöcke verdeckt, dann zwei freie Abrufe'); assert.equal(sune.st.path.cur.stage, 4);
  assert.deepEqual(walk('diag:std').views, [0, 1, 2, 3, 4, 'frei', 'frei']); assert.deepEqual(walk('dot:combo').views, [0, 1, 2, 3, 4, 5, 6, 'frei', 'frei']); assert.deepEqual(walk('t:std').views, [0, 1, 2, 'frei', 'frei']);
  // Fehler oder Zusatzhilfe: Die Stufe bleibt; der Stand überlebt das Neuladen
  const st = K.newStore(); K.pathStart(st, true); st.path.cur.stage = 3; K.pathPass(st, true); K.pathPass(st, { id: 'sune', ok: K.attemptPass({ exec: { res: 'help', extra: true } }) }); assert.equal(st.path.cur.level, 1);
  const box = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = v; } }; K.save(box, st); assert.equal(K.load(box).st.path.cur.level, 1);
  assert.equal(K.recallView(K.variant('sune:std').parts, 4).slots, false, 'freier Abruf: keine Platzhalter');
});

test('WC-17: gebräuchliche Namen der PLL-Eckenfälle, zentral, IDs unverändert', () => {
  assert.equal(K.byId('adj').name, 'Ecken nebeneinander (T-Perm)'); assert.equal(K.byId('diag').name, 'Ecken diagonal (Y-Perm)'); assert.notEqual(K.byId('t').name, 'T-Perm'); assert.match(K.byId('t').name, /OLL/);
  assert.equal(new Set(T.CASES.map(c => c.name)).size, 16); assert.deepEqual(T.CASES.map(c => c.id).slice(10, 12), ['adj', 'diag']);
  const old = { stats: { adj: { rs: 2, rr: 1 } } }, st = K.migrate(K.newStore(), old); assert.equal(st.skills[K.skillKey('adj', 'rec')].n, 2, 'alte Daten bleiben zugeordnet');
});

test('WC-19: Zeitbudget mit steuerbarer Uhr und Inhalt der vier Einheiten', () => {
  const b = K.budgetNew(2, 1000); assert.equal(K.budgetLeft(b, 1000), 120000); assert.equal(K.budgetLeft(b, 31000), 90000);
  K.budgetPause(b, 31000); assert.equal(K.budgetLeft(b, 999000), 90000, 'Pause und Hintergrund zählen nicht'); K.budgetPause(b, 999000); K.budgetResume(b, 1000000); assert.equal(K.budgetLeft(b, 1030000), 60000);
  K.budgetResume(b, 1040000); assert.equal(K.budgetLeft(b, 1090000), 0); assert.equal(K.budgetLeft(b, 9e9), 0);
  const empty = K.newStore(); for (const m of K.CFG.budgets) assert.deepEqual(K.budgetPlan(empty, m, { now: D1, rng: K.rngFrom(SEED) }), { lesson: true, tasks: [], thenLesson: false }, 'ohne bekannte Fälle: erster Lernfall');
  const st = K.newStore(); K.pathStart(st, true); st.path.intro.sune = true; st.path.cur = K.pathFrom(st, 0); K.record(st, K.skillKey('sune', 'hold'), { res: 'wrong' }, D1);
  const p2 = K.budgetPlan(st, 2, { now: D2, rng: K.rngFrom(SEED) }); assert.ok(p2.tasks.length > 10 && p2.tasks.every(t => t.kind === 'rec' && K.known(st).includes(t.id)));
  const p5 = K.budgetPlan(st, 5, { now: D2, rng: K.rngFrom(SEED) }); assert.equal(p5.tasks[0].id, 'sune'); assert.equal(p5.tasks[0].kind, 'hold'); assert.equal(p5.tasks[0].why, 'fällig'); assert.ok(p5.tasks.every(t => ['rec', 'hold', 'exec'].includes(t.kind)));
  const p10 = K.budgetPlan(st, 10, { now: D2, rng: K.rngFrom(SEED) }); assert.ok(p10.tasks.length > 10 && !p10.thenLesson);
  const p15 = K.budgetPlan(st, 15, { now: D2, rng: K.rngFrom(SEED) }); assert.equal(p15.thenLesson, true); assert.equal(st.path.cur.id, 'antisune');
  const done = K.newStore(); for (const c of T.CASES) done.path.intro[c.id] = true; done.path.cur = null; const pd = K.budgetPlan(done, 15, { now: D1, rng: K.rngFrom(SEED) }); assert.equal(pd.thenLesson, false); assert.ok(pd.tasks.length > p15.tasks.length, 'alles eingeführt: längste Einheit zur Wiederholung');
  assert.deepEqual(K.budgetPlan(st, 10, { now: D2, rng: K.rngFrom(SEED) }), p10, 'reproduzierbar');
});

test('WC-20: Serie am Würfel: genau n bestätigte Lösungen, Doppeltippen, Fehler, kein Erfolg für andere Fähigkeiten', () => {
  let now = 10000; const d = K.drillNew('sune:std', 5, 'fade', now), st = K.newStore(), tap = a => { now += 1000; return K.drillAct(d, a, now); };
  assert.equal(d.phase, 'prep'); assert.equal(K.drillAct(d, 'next', now), false, 'vor dem Aufbauen keine Lösung'); let builds = 0;
  while (d.phase !== 'done') { assert.ok(tap('built')); builds++; assert.equal(K.drillAct(d, 'next', now + 50), false, 'Doppeltippen wird verworfen'); assert.ok(tap('next')); K.drillCount(st, d); assert.equal(K.drillAct(d, 'built', now + 100), false, 'Doppeltippen überspringt keine Vorbereitung'); }
  assert.equal(d.count, 5); assert.equal(builds, 5, 'die fünfte Lösung verlangt keine weitere Vorbereitung'); assert.equal(st.drills['sune:std'], 5); assert.equal(tap('next'), false); assert.equal(tap('built'), false);
  assert.equal(Object.keys(st.skills).length, 0, 'keine fiktiven Erfolge'); assert.equal(K.caseStatus(st, 'sune'), 'neu');
  const e = K.drillNew('sune:std', 5, 'visible', 0); K.drillAct(e, 'built', 1000); assert.ok(K.drillAct(e, 'fail', 2000)); assert.equal(e.count, 0); assert.equal(e.phase, 'prep'); assert.equal(e.failed, true); assert.equal(e.fails, 1);
  // Hilfen: sichtbar, schrittweise, ohne Vorgabe
  const B = 3, lv = (help, count, n) => K.drillLevel(Object.assign(K.drillNew('sune:std', n, help, 0), { count })); assert.equal(lv('visible', 4, 5), 0); assert.equal(lv('none', 0, 5), B + 1);
  assert.deepEqual([0, 1, 2, 3, 4].map(c => lv('fade', c, 5)), [0, 1, 2, 3, 4]); assert.equal(lv('fade', 0, 20), 0); assert.equal(lv('fade', 19, 20), B + 1); assert.deepEqual(K.CFG.drillCounts, [5, 10, 20]);
});
