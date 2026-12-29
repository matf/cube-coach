// Stabilisierung WC-21 bis WC-27: Logiktests U01 bis U07. Zufall über Coach.rngFrom(SEED) oder feste Werte, Uhr als Zahl.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js'); require('../cases.js'); require('../coachlogic.js'); require('../lessons.js');
const T = globalThis.Trainer, K = globalThis.Coach, SEED = 20261231, D1 = new Date(2027, 0, 4, 10).getTime(), D2 = new Date(2027, 0, 5, 10).getTime();
const mem = () => ({ m: {}, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = String(v); } });
const mixStore = (target, intro) => { const st = K.newStore(); st.path.asked = true; for (const id of intro) st.path.intro[id] = true; K.pathOpen(st, target); st.path.cur.stage = 5; return st; };
const withKnown = (...ids) => { const st = K.newStore(); st.path.asked = true; for (const id of ids) st.path.intro[id] = true; return st; };

test('U01 (WC-22): Stoppuhr und Zeitbudget mit überlappenden Pausengründen', () => {
  const w = K.swNew(0); assert.equal(K.swRead(w, 5000), 5000);
  K.swHold(w, 'manual', 5000); K.swHold(w, 'hidden', 8000); assert.equal(K.swRead(w, 20000), 5000, 'beide Gründe: steht');
  K.swRelease(w, 'hidden', 30000); assert.equal(K.swRead(w, 40000), 5000, 'Tab wieder sichtbar hebt die manuelle Pause nicht auf');
  K.swRelease(w, 'manual', 50000); assert.equal(K.swRead(w, 52000), 7000, 'Überschneidung wird nicht doppelt abgezogen');
  K.swHold(w, 'manual', 52000); K.swHold(w, 'manual', 53000); K.swRelease(w, 'manual', 60000); K.swRelease(w, 'manual', 61000); assert.equal(K.swRead(w, 61000), 8000, 'mehrfaches Pausieren und Fortsetzen zählt einmal');
  K.swHold(w, 'hidden', 62000); K.swHold(w, 'manual', 63000); K.swRelease(w, 'manual', 70000); assert.equal(K.swRead(w, 80000), 9000, 'verdeckt bleibt verdeckt'); K.swRelease(w, 'hidden', 80000); assert.equal(K.swRead(w, 81000), 10000);
  const b = K.budgetNew(2, 0); assert.ok(K.budgetRunning(b)); K.budgetPause(b, 30000); assert.ok(!K.budgetRunning(b)); K.budgetPause(b, 31000, 'away'); K.budgetResume(b, 60000, 'away'); assert.equal(K.budgetLeft(b, 90000), 90000); assert.ok(!K.budgetRunning(b));
  K.budgetResume(b, 100000); assert.equal(K.budgetLeft(b, 160000), 30000); assert.equal(K.budgetLeft(b, 200000), 0, 'Zeitablauf'); assert.equal(K.budgetLeft(b, 9e9), 0);
  // Vorbereitung zählt zum Budget, nicht zur Lösungszeit: Die Lösungsuhr beginnt erst bei «Bereit»
  const day = K.budgetNew(5, 0), solve = K.swNew(40000); assert.equal(K.budgetLeft(day, 55000), 245000); assert.equal(K.swRead(solve, 55000), 15000);
});

test('U02 (WC-24): Planung verbraucht keine offene Aufgabe; erst die Bewertung erledigt sie', () => {
  const st = withKnown('line', 'angle', 'dot'); K.carryAdd(st, { id: 'angle', kind: 'rec' });
  const p1 = K.planSession(st, { now: D1, rng: K.rngFrom(SEED) }); assert.equal(p1.filter(t => t.carry).length, 1); assert.deepEqual([p1[0].id, p1[0].kind, p1[0].why], ['angle', 'rec', 'offen']);
  const s = K.sessNew(p1); K.sessEnd(st, s); assert.equal(st.carry.length, 1, 'ohne Antwort beendet: bleibt offen');
  const box = mem(); K.save(box, st); const back = K.load(box).st; assert.deepEqual(back.carry, [{ id: 'angle', kind: 'rec' }], 'übersteht Neuladen');
  const p2 = K.planSession(back, { now: D1, rng: K.rngFrom(SEED) }); assert.equal(p2.filter(t => t.carry && t.id === 'angle' && t.kind === 'rec').length, 1, 'genau einmal');
  assert.equal(K.budgetPlan(back, 2, { now: D1, rng: K.rngFrom(SEED) }).tasks.filter(t => t.carry).length, 1); assert.equal(K.budgetPlan(back, 5, { now: D1, rng: K.rngFrom(SEED) }).tasks[0].why, 'offen');
  K.carrySettle(back, { id: 'angle', vid: 'angle:std', mode: 'virt', rated: { rec: 'ok' } }); assert.equal(back.carry.length, 0); assert.equal(K.planSession(back, { now: D1, rng: K.rngFrom(SEED) }).filter(t => t.carry).length, 0);
});

test('U03 (WC-24): mehr Einträge als Plätze, Teilbearbeitung, erneute Fehler, getrennte Fähigkeiten, keine Duplikate', () => {
  const st = withKnown(...T.CASES.map(c => c.id)); for (const c of T.CASES) K.carryAdd(st, { id: c.id, kind: 'rec' }); K.carryAdd(st, { id: 'sune', kind: 'exec', vid: 'sune:std', mode: 'phys' }); K.carryAdd(st, { id: 'sune', kind: 'exec', vid: 'sune:std', mode: 'phys' }); K.carryAdd(st, { id: 'sune', kind: 'hold' });
  assert.equal(st.carry.length, 18, 'dieselbe Verpflichtung einmal, verschiedene Fähigkeiten getrennt');
  const plan = K.planSession(st, { now: D1, rng: K.rngFrom(SEED), n: 10 }); assert.equal(plan.length, 10); assert.ok(plan.every(t => t.carry)); assert.equal(st.carry.length, 18, 'zu kleines Budget: nichts geht verloren');
  for (let i = 0; i < 3; i++) { K.planSession(st, { now: D1, rng: K.rngFrom(i) }); K.sessEnd(st, K.sessNew(plan)); } assert.equal(st.carry.length, 18, 'wiederholtes Planen und Beenden erzeugt keine Duplikate');
  // Teilbearbeitung: zwei bewertet, dann Abbruch
  const s = K.sessNew(plan); let t = K.sessNext(s); K.carrySettle(st, { id: t.id, vid: t.id + ':std', mode: 'virt', rated: { rec: 'ok' } }); K.sessAnswer(s, t, 'ok');
  t = K.sessNext(s); K.carrySettle(st, { id: t.id, vid: t.id + ':std', mode: 'virt', rated: { rec: 'wrong' } }); K.sessAnswer(s, t, 'wrong'); K.sessEnd(st, s);
  assert.equal(st.carry.filter(e => e.kind === 'rec').length, 15, 'bewertet heisst erledigt'); assert.ok(st.carry.some(e => e.id === t.id && e.kind === 'rec'), 'der Fehlversuch folgt der Wiederholungsregel und bleibt vorgemerkt'); assert.equal(st.carry.length, 17);
  // Erkennen erledigt keine Ausführung; Modus und Variante müssen passen
  K.carrySettle(st, { id: 'sune', vid: 'sune:std', mode: 'phys', rated: { rec: 'ok' } }); assert.ok(st.carry.some(e => e.id === 'sune' && e.kind === 'exec'));
  K.carrySettle(st, { id: 'sune', vid: 'sune:std', mode: 'virt', rated: { exec: 'ok' } }); assert.ok(st.carry.some(e => e.id === 'sune' && e.kind === 'exec'), 'anderer Modus');
  K.carrySettle(st, { id: 'sune', vid: 'sune:std', mode: 'phys', rated: { exec: 'ok' } }); assert.ok(!st.carry.some(e => e.id === 'sune' && e.kind === 'exec')); assert.ok(st.carry.some(e => e.id === 'sune' && e.kind === 'hold'));
  // Alte Vormerkungen ohne Variante und Modus werden ergänzt, Lernstände bleiben
  const old = K.newStore(); old.prefs.mode = 'phys'; old.carry = [{ id: 'pi', kind: 'full' }, { id: 'pi', kind: 'full' }, { id: 'gibtesnicht', kind: 'rec' }, { id: 'h' }]; K.record(old, K.skillKey('pi', 'rec'), { res: 'ok' }, D1); const box = mem(); box.setItem(K.KEY, JSON.stringify(old));
  const got = K.load(box).st; assert.deepEqual(got.carry, [{ id: 'pi', kind: 'full', vid: 'pi:std', mode: 'phys' }, { id: 'h', kind: 'full', vid: 'h:std', mode: 'phys' }]); assert.equal(got.skills[K.skillKey('pi', 'rec')].n, 1);
});

test('U04 (WC-25): zwei zulässige Fälle wechseln konsequent ab, bis zum Abschluss', () => {
  for (const rng of [() => .99, () => 0, K.rngFrom(SEED)]) { const st = mixStore('antisune', ['sune']), seq = []; let fail = true;
    for (let i = 0; i < 12 && st.path.cur && st.path.cur.id === 'antisune'; i++) { const id = K.mixPick(st, rng); seq.push(id); const ok = !(id === 'antisune' && fail); if (id === 'antisune') fail = false; K.pathPass(st, { id, ok }); }
    for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], seq.join(' ')); assert.ok(st.path.intro.antisune, seq.join(' ')); assert.equal(seq.filter(x => x === 'antisune').length, 3, 'ein Fehlversuch, zwei Erfolge'); }
});

test('U05 (WC-25): ein einziger Fall, mehrere Gruppen, leere Töpfe, drei Fremdaufgaben, Zähler nach Neuladen', () => {
  const one = K.newStore(); K.pathStart(one, false); one.path.cur.stage = 5; for (let i = 0; i < 5; i++) assert.equal(K.mixPick(one, () => .99), 'line', 'terminiert ohne Alternative');
  const st = mixStore('pi', ['sune', 'antisune', 'h', 'line', 'ua', 'zp']), pots = K.mixPots(st); assert.deepEqual(pots.other.sort(), ['line', 'ua', 'zp'], 'vierter Topf: bekannte Fälle anderer Gruppen, auch aus späteren Abschnitten');
  let last = null, foreign = 0; const rng = K.rngFrom(SEED), seen = new Set(); for (let i = 0; i < 300; i++) { const id = K.mixPick(st, rng); assert.notEqual(id, last); seen.add(id); foreign = id === 'pi' ? 0 : foreign + 1; assert.ok(foreign <= 3); last = id; K.pathPass(st, { id, ok: false }); } assert.equal(seen.size, 7);
  // Gewichte nur auf zulässige, belegte Töpfe: Ziel gesperrt (gerade angerechnet), Partner fehlt
  const s2 = mixStore('pi', ['sune', 'line']); K.pathPass(s2, { id: 'pi', ok: true }); const first = r => { let k = 0; return K.mixPick(s2, () => k++ ? 0 : r); }; assert.equal(first(0), 'sune'); assert.equal(first(.56), 'sune'); assert.equal(first(.58), 'line'); assert.equal(first(.99), 'line');
  K.pathPass(s2, { id: 'sune', ok: true }); const box = mem(); K.save(box, s2); const back = K.load(box).st; assert.equal(K.mixState(back).n, 1); assert.equal(K.mixState(back).last, 'sune'); assert.notEqual(K.mixPick(back, () => .5), 'sune');
  K.pathPass(back, { id: 'pi', ok: true }); assert.ok(back.path.intro.pi);
});

test('U06 (WC-26): dieselben Versuchsdaten ergeben überall dieselbe Bewertung', () => {
  const rows = [
    ['Geschafft ohne Fehler oder Hilfe', { exec: { res: 'unsure' } }, { solo: true, streak: false, label: 'slow' }],
    ['Flüssig', { exec: { res: 'ok' } }, { solo: true, streak: true, label: 'clean' }],
    ['virtuell fehlerfrei', { rec: 'ok', hold: 'ok', exec: { res: 'ok' } }, { solo: true, streak: true, label: 'clean' }],
    ['korrigierter Fehlzug', { exec: { res: 'unsure', corrected: true } }, { solo: false, streak: false, label: 'corrected' }],
    ['zusätzliche Hilfe', { exec: { res: 'help', extra: true } }, { solo: false, streak: false, label: 'help' }],
    ['falsche Antwort', { rec: 'wrong', exec: { res: 'ok' } }, { solo: false, streak: false, label: 'wrong' }],
    ['nicht geschafft', { exec: { res: 'wrong' } }, { solo: false, streak: false, label: 'wrong' }],
    ['vorgesehene sichtbare Lernhilfe', { given: true, exec: { res: 'ok' } }, { solo: false, streak: false, label: 'guided', pass: true }],
    ['abgebrochen, unbeantwortet', {}, { solo: false, streak: false, label: 'none', rated: false }],
    ['nur Erkennen richtig', { rec: 'ok' }, { solo: true, streak: true, label: 'clean' }],
    ['Haltung entfällt', { rec: 'ok', exec: { res: 'ok' } }, { solo: true, streak: true, label: 'clean' }]];
  for (const [name, att, want] of rows) { const j = K.judge(att); for (const k of Object.keys(want)) assert.equal(j[k], want[k], name + ': ' + k); assert.equal(j.pass, K.attemptPass(att) && j.rated, name + ': Lernpfad und Zusammenfassung nutzen dieselbe Regel'); }
  // Die Sicherheitsserie folgt derselben Tabelle
  const st = K.newStore(), key = K.skillKey('sune', 'exec', 'sune:std', 'phys'); K.record(st, key, { res: 'unsure' }, D1); assert.equal(st.skills[key].streak, 0); K.record(st, key, { res: 'ok', given: true }, D1); assert.equal(st.skills[key].streak, 0); K.record(st, key, { res: 'ok' }, D1); assert.equal(st.skills[key].streak, 1);
  // Aufgaben zählen einmal, egal wie viele Fähigkeiten sie haben
  const n = K.tally([K.judge({ rec: 'ok', hold: 'ok', exec: { res: 'unsure' } }).label, K.judge({ exec: { res: 'help', extra: true } }).label, K.judge({ exec: { res: 'unsure', corrected: true } }).label, K.judge({}).label, K.judge({ rec: 'wrong' }).label]);
  assert.deepEqual(n, { tasks: 4, solo: 1, slow: 1, help: 2, wrong: 1 }); assert.match(K.tallyText(n), /4 Aufgaben bewertet\. Selbstständig gelöst: 1 \(davon noch unsicher: 1\)\. Mit Hilfe oder korrigiert: 2\. Nicht geschafft: 1\./);
});

test('U07 (WC-27): Wiederholungsversprechen nur bei geplanter Wiederholung; zentrale Fallnamen', () => {
  const slow = { exec: { res: 'unsure' } }; assert.equal(K.verdict(slow, false), 'Richtig gelöst. Der Durchgang zählt.'); assert.equal(K.verdict(slow, true), 'Richtig gelöst. Der Durchgang zählt. Wir wiederholen den Fall heute nochmals.');
  assert.ok(!/nochmals\.$/.test(K.verdict({ exec: { res: 'ok' } }, false))); assert.match(K.verdict({ rec: 'wrong', exec: { res: 'ok' } }, false), /Die Ausführung zählt für sich/);
  // Geplant heisst: in der laufenden Einheit vorgemerkt und es hat noch Platz
  const mk = n => K.sessNew([{ id: 'sune', kind: 'full' }, { id: 'pi', kind: 'full' }, { id: 'h', kind: 'full' }], n); let s = mk(3), t = K.sessNext(s); K.sessAnswer(s, t, 'unsure'); assert.equal(K.sessRepeats(s, t), false, 'kein Platz mehr am Schluss');
  s = mk(4); t = K.sessNext(s); K.sessAnswer(s, t, 'unsure'); assert.equal(K.sessRepeats(s, t), true); s = mk(4); t = K.sessNext(s); K.sessAnswer(s, t, 'wrong'); assert.equal(K.sessRepeats(s, t), true, 'nach zwei anderen Aufgaben'); s = mk(3); t = K.sessNext(s); K.sessAnswer(s, t, 'wrong'); assert.equal(K.sessRepeats(s, t), false, 'Einheit vorher voll');
  s = mk(3); t = K.sessNext(s); K.sessAnswer(s, t, 'ok'); assert.equal(K.sessRepeats(s, t), false); s = mk(1); t = K.sessNext(s); K.sessAnswer(s, t, 'wrong'); assert.equal(K.sessRepeats(s, t), false, 'offen für eine spätere Sitzung reicht nicht');
  // Namen
  assert.equal(K.byId('adj').name, 'Ecken nebeneinander (T-Perm)'); assert.equal(K.byId('diag').name, 'Ecken diagonal (Y-Perm)'); assert.equal(K.byId('t').name, 'T (OLL)');
  const txt = JSON.stringify(globalThis.LESSONS.cfop) + JSON.stringify(globalThis.Cube.LLP); for (const m of txt.match(/«Ecken (nebeneinander|diagonal)[^»]*»/g) || []) assert.match(m, /\((T|Y)-Perm\)»$/, m);
  const full = globalThis.LESSONS.cfop2.map(l => l.title).join(' | '); assert.match(full, /PLL: Zwei Ecken nebeneinander/); assert.ok(!/PLL: [^|]*\(T-Perm\)/.test(full), 'Full-PLL-Gruppen bleiben allgemein');
});
