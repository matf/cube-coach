// Lernlogik des Trainers: Varianten, erzeugte Aufgaben, Prüfungen, Fortschritt, Planung, Lernpfad, Verwechslungen.
// Zufall ist überall über einen Startwert reproduzierbar (Coach.rngFrom(SEED)); die Uhr wird als Zahl übergeben.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../core.js'); require('../cases.js'); require('../coachlogic.js');
const C = globalThis.Cube, T = globalThis.Trainer, K = globalThis.Coach, SEED = 20261229;
const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).getTime(), D1 = at(2027, 1, 4), D2 = at(2027, 1, 5), D3 = at(2027, 1, 6);
const mem = init => { const m = Object.assign({}, init); return { getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, m }; };
const allVariants = T.CASES.flatMap(c => K.variants(c.id));

test('WC-02/WC-12: jede Variante: Umkehrfolge bereitet vor, die Folge löst wieder; Blöcke ergeben die Folge', () => {
  assert.equal(K.prepOf(K.variant('sune:std')), "R U2 R' U' R U' R'");
  assert.equal(allVariants.length, 20); assert.equal(new Set(allVariants.map(v => v.id)).size, 20);
  for (const v of allVariants) { const cs = C.apply(C.fresh(), K.prepOf(v)); assert.ok(!C.solved(cs), v.id); assert.ok(C.solved(C.apply(cs, v.alg)), v.id + ': Rundlauf');
    assert.equal(v.parts.map(p => p[1]).join(' '), v.alg, v.id + ': Blöcke'); assert.ok(v.memo && v.hint && v.name, v.id); }
});

test('WC-06/WC-12: vier U-Lagen je Variante, gültige Mehrfachlösungen, Fallidentität', () => {
  const want = { line: 2, angle: 1, dot: 4, sune: 1, antisune: 1, h: 2, pi: 1, u: 1, t: 1, l: 1, adj: 1, diag: 4, ua: 1, ub: 1, hp: 4, zp: 2 };
  for (const v of allVariants) { const holds = K.holdsOf(v); assert.ok(holds.includes(0), v.id + ': Ausgangslage passt'); assert.equal(holds.length, want[v.caseId], v.id);
    for (let k = 0; k < 4; k++) { const task = K.isolated(v, k), info = K.classify(task.cs); assert.equal(info.id, v.caseId, v.id + ' Lage ' + k + ': derselbe Fall');
      assert.equal(K.stateKey(C.apply(C.fresh(), task.prep)), K.stateKey(task.cs), v.id + ': Vorbereitung führt zum gezeigten Zustand');
      const turns = K.validTurns(task.cs, v); assert.equal(turns.length, holds.length, v.id); for (const t of turns) assert.ok(K.works(K.rot(task.cs, t), K.GROUP_OF[v.caseId], v.alg), v.id); } }
  // Die linke Antisune passt nicht aus der Lage der Hauptvariante, wohl aber aus ihrer eigenen
  const left = K.variant('antisune:left'), std = K.variant('antisune:std'); assert.ok(!K.works(K.startOf(std), 'ollC', left.alg)); assert.ok(K.works(K.startOf(left), 'ollC', left.alg));
});

test('WC-10: erzeugte Zustände je Schritt sind gültig, verschieden und haben geprüfte Vorbereitungen', () => {
  const rng = K.rngFrom(SEED);
  for (const step of ['ollE', 'ollC', 'pllC', 'pllE', 'auf']) { const keys = new Set(); for (let i = 0; i < 25; i++) { const g = K.generate(step, rng); assert.equal(K.stepOf(g.cs), step); assert.ok(T.lower(g.cs)); keys.add(K.stateKey(g.cs));
      const preps = K.prepsFor(g.cs); assert.ok(preps.length >= 2, step + ': mehrere Vorbereitungen'); for (const p of preps) assert.equal(K.stateKey(C.apply(C.fresh(), p)), K.stateKey(g.cs)); }
    assert.ok(keys.size > (step === 'auf' ? 2 : 10), step + ': verschiedene Zustände'); }
  // OLL 1: gleiches Kantenbild, verschiedene Ecken
  const pics = new Set(); for (let i = 0; i < 40; i++) { const g = K.generate('ollE', rng, 'line'); pics.add(K.topStickers(g.cs).filter(s => s.kind === 3).map(s => s.key + (s.f.k === 'U')).sort().join()); } assert.ok(pics.size >= 4);
  // PLL 1: nach der richtigen Folge bleibt mindestens einmal ein Kantenfall
  for (const id of ['adj', 'diag']) { let left = 0; for (let i = 0; i < 30; i++) { const g = K.generate('pllC', rng, id), w = C.apply(K.rot(g.cs, g.info.turns[0]), K.byId(id).main); assert.ok(T.lower(w)); if (K.stepOf(w) === 'pllE') left++; } assert.ok(left > 0, id); }
  // Jeder Fall lässt sich gezielt erzeugen; der Fall wird aus dem Zustand gelesen
  for (const c of T.CASES) { const g = K.generate(c.group, rng, c.id); assert.equal(g.info.id, c.id); assert.equal(K.classify(g.cs).id, c.id); }
  // Mit einem Zufall, der nie passt, greift das geprüfte Beispiel
  const g = K.generate('pllE', () => 0, 'zp'); assert.equal(K.classify(g.cs).id, 'zp');
});

test('WC-11: Prüfung bewertet den Zustand, erkennt übersprungene Schritte, AUF und den ersten Fehler', () => {
  const sune = K.startOf(K.variant('sune:std'));                       // gelbes Kreuz liegt: Einstieg direkt bei OLL 2
  assert.equal(K.stepOf(sune), 'ollC'); const r1 = K.examCheck(sune, C.apply(C.clone(sune), K.byId('sune').main), 'oll'); assert.ok(r1.ok && r1.done);
  const ua = K.startOf(K.variant('ua:std')); assert.equal(K.stepOf(ua), 'pllE');   // Oberseite gelb, Ecken stimmen: OLL und PLL 1 entfallen
  const r2 = K.examCheck(ua, C.apply(C.clone(ua), K.byId('ua').main), 'll'); assert.ok(r2.ok && r2.done);
  const auf = K.rot(C.fresh(), 1); assert.equal(K.stepOf(auf), 'auf'); assert.ok(K.examCheck(auf, K.rot(auf, 3), 'll').done); assert.ok(!K.examCheck(auf, K.rot(auf, 1), 'll').ok);
  // Eine andere Folge als die gelernte zählt, wenn der Zustand stimmt
  const alt = K.variant('ua:ru'); assert.ok(K.examCheck(ua, C.apply(C.clone(ua), alt.alg), 'pll').ok);
  // Fehler: untere Ebenen kaputt, oder Schritt nicht geschafft
  const bad = K.examCheck(sune, C.apply(C.clone(sune), 'R U'), 'oll'); assert.ok(!bad.ok); assert.equal(bad.step, 'ollC');
  assert.ok(!K.examCheck(sune, C.apply(C.clone(sune), 'U'), 'oll').ok);
  // Ganze letzte Ebene: Schritt für Schritt bis gelöst, mit weitergeführtem Zustand
  const rng = K.rngFrom(SEED); for (let i = 0; i < 40; i++) { let cs = K.examNew('ll', rng), n = 0; for (const s of K.solveLL(cs)) { const nx = C.apply(C.clone(cs), s.moves), r = K.examCheck(cs, nx, 'll'); assert.ok(r.ok, 'Schritt ' + s.step); cs = nx; n++; } assert.ok(C.solved(cs)); assert.ok(n >= 1); }
  for (let i = 0; i < 20; i++) assert.ok(['ollE', 'ollC'].includes(K.stepOf(K.examNew('oll', rng))));
});

test('WC-07: Status je Fähigkeit, Sicher erst nach drei Treffern an zwei Tagen, Fehler macht unsicher', () => {
  const st = K.newStore(), key = K.skillKey('sune', 'rec'); assert.equal(K.statusOf(st.skills[key]), 'neu');
  K.record(st, key, { res: 'ok', ms: 900 }, D1); K.record(st, key, { res: 'ok' }, D1); K.record(st, key, { res: 'ok' }, D1 + 5000); assert.equal(K.statusOf(st.skills[key]), 'arbeit', 'nur ein Kalendertag');
  K.record(st, key, { res: 'ok' }, D2); assert.equal(K.statusOf(st.skills[key]), 'sicher');
  K.record(st, key, { res: 'wrong', chose: 'antisune' }, D2); assert.equal(K.statusOf(st.skills[key]), 'unsicher'); assert.equal(st.skills[key].hist.at(-1).chose, 'antisune');
  K.record(st, key, { res: 'help' }, D2); assert.equal(st.skills[key].streak, 0);
  for (let i = 0; i < 30; i++) K.record(st, key, { res: 'ok' }, D3); assert.equal(st.skills[key].hist.length, K.CFG.hist); assert.equal(st.skills[key].n, 36, 'langfristige Summe bleibt');
  // Fall: sicher erst, wenn alle anwendbaren Fähigkeiten im Modus sicher sind; Haltung entfällt, wo jede Lage passt
  assert.equal(K.caseSkills(st, 'dot').find(s => s.kind === 'hold').status, 'na'); assert.equal(K.caseSkills(st, 'sune').find(s => s.kind === 'hold').status, 'neu');
  assert.notEqual(K.caseStatus(st, 'sune'), 'sicher'); assert.equal(K.caseStatus(st, 'pi'), 'neu');
  // Variante und Eingabemodus getrennt
  assert.notEqual(K.skillKey('ua', 'exec', 'ua:std', 'virt'), K.skillKey('ua', 'exec', 'ua:ru', 'virt')); assert.notEqual(K.skillKey('ua', 'exec', 'ua:std', 'virt'), K.skillKey('ua', 'exec', 'ua:std', 'phys'));
  // Tageswerte getrennt von der Summe
  assert.equal(st.day.date, K.dayOf(D3)); assert.equal(st.day.n, 30);
});

test('WC-08: Tagesintervalle 1, 3, 7, 14; mehrere Treffer am selben Tag erhöhen nur einmal; Fehler startet neu', () => {
  const st = K.newStore(), key = K.skillKey('sune', 'rec'), day = n => at(2027, 2, 1 + n);
  K.record(st, key, { res: 'ok' }, day(0)); assert.equal(st.skills[key].due, K.dayOf(day(1)));
  K.record(st, key, { res: 'ok' }, day(0)); K.record(st, key, { res: 'ok' }, day(0)); assert.equal(st.skills[key].due, K.dayOf(day(1)), 'gleicher Tag zählt einmal');
  K.record(st, key, { res: 'ok' }, day(1)); assert.equal(st.skills[key].due, K.dayOf(day(4)));
  K.record(st, key, { res: 'ok' }, day(4)); assert.equal(st.skills[key].due, K.dayOf(day(11)));
  K.record(st, key, { res: 'ok' }, day(11)); assert.equal(st.skills[key].due, K.dayOf(day(25)));
  K.record(st, key, { res: 'ok' }, day(25)); assert.equal(st.skills[key].due, K.dayOf(day(39)), 'bleibt bei 14 Tagen');
  K.record(st, key, { res: 'wrong' }, day(39)); assert.equal(st.skills[key].due, K.dayOf(day(39))); K.record(st, key, { res: 'ok' }, day(39)); assert.equal(st.skills[key].due, K.dayOf(day(40)), 'Intervall beginnt neu');
  // Fälligkeit am lokalen Kalendertag: kurz vor und nach Mitternacht
  assert.notEqual(K.dayOf(at(2027, 3, 1, 23)), K.dayOf(at(2027, 3, 2, 0))); assert.equal(K.addDays('2027-02-27', 3), '2027-03-02');
});

test('WC-08: Planung: Fälliges zuerst, Gewichte verteilen sich um, ein Kandidat blockiert nie, Haltungsaufgabe gezielt', () => {
  const st = K.newStore(); K.pathStart(st, true); assert.deepEqual(K.planSession(st, { now: D1, rng: K.rngFrom(SEED) }).map(t => t.id).filter(id => !['line', 'angle', 'dot'].includes(id)), []);
  const one = K.newStore(); one.path.intro.sune = true; const p1 = K.planSession(one, { now: D1, rng: K.rngFrom(SEED) }); assert.equal(p1.length, 10); assert.ok(p1.every(t => t.id === 'sune'));
  const st2 = K.newStore(); for (const id of ['sune', 'antisune', 'h']) st2.path.intro[id] = true; K.record(st2, K.skillKey('h', 'rec'), { res: 'ok' }, D1);
  const p2 = K.planSession(st2, { now: D3, rng: K.rngFrom(SEED) }); assert.equal(p2[0].id, 'h'); assert.equal(p2[0].why, 'fällig'); assert.equal(p2.length, 10); assert.ok(p2.every(t => ['sune', 'antisune', 'h'].includes(t.id)), 'nur eingeführte Fälle');
  for (let i = 1; i < p2.length; i++) assert.notEqual(p2[i].id, p2[i - 1].id, 'nicht zweimal derselbe hintereinander');
  assert.deepEqual(K.planSession(st2, { now: D3, rng: K.rngFrom(SEED) }), p2, 'gleicher Startwert, gleicher Plan');
  // Nur die Haltung ist unsicher
  const st3 = K.newStore(); st3.path.intro.sune = true; for (const d of [D1, D2]) for (let i = 0; i < 3; i++) { K.record(st3, K.skillKey('sune', 'rec'), { res: 'ok' }, d); K.record(st3, K.skillKey('sune', 'exec', 'sune:std', 'virt'), { res: 'ok' }, d); }
  K.record(st3, K.skillKey('sune', 'hold'), { res: 'wrong' }, D2); assert.equal(K.taskKind(st3, 'sune'), 'hold');
  // Leere Auswahl und Einzelauswahl im freien Training
  const st4 = K.newStore(); st4.sel = { groups: [], cases: ['sune', 'antisune'] }; assert.deepEqual(K.selected(st4), ['sune', 'antisune']); st4.sel.cases = []; assert.deepEqual(K.selected(st4), []);
});

test('WC-08: Ablauf: Falsches nach zwei, Geholfenes nach fünf Aufgaben, Unsicheres am Schluss, Rest wird übertragen', () => {
  const ids = T.CASES.slice(0, 10).map(c => c.id), L = id => 'abcdefghij'[ids.indexOf(id)], tasks = ids.map(id => ({ id, kind: 'full' })), s = K.sessNew(tasks, 10), order = [];
  let t = K.sessNext(s); order.push(L(t.id)); K.sessAnswer(s, t, 'wrong');                 // a falsch
  t = K.sessNext(s); order.push(L(t.id)); K.sessAnswer(s, t, 'help');                        // b mit Hilfe
  t = K.sessNext(s); order.push(L(t.id)); K.sessAnswer(s, t, 'unsure');                      // c unsicher
  while ((t = K.sessNext(s))) { order.push(L(t.id)); K.sessAnswer(s, t, 'ok'); }
  assert.equal(order.join(''), 'abcadefbgh', 'a nach zwei anderen, b nach fünf anderen'); assert.equal(order.length, 10);
  const st = K.newStore(), end = K.sessEnd(st, s); assert.deepEqual(st.carry.map(e => e.id + '/' + e.kind), [ids[2] + '/full'], 'kein Platz mehr: nächste Einheit'); assert.equal(end.n, 10);
  const next = K.newStore(); next.carry = st.carry.slice(); next.path.intro[ids[2]] = true; assert.equal(K.planSession(next, { now: D1, rng: K.rngFrom(1) })[0].why, 'offen');
  // Zu wenige Zwischenaufgaben: frühere Wiederholung statt Stillstand
  const s2 = K.sessNew([{ id: 'sune', kind: 'full' }], 4); t = K.sessNext(s2); K.sessAnswer(s2, t, 'wrong'); t = K.sessNext(s2); assert.equal(t.id, 'sune'); K.sessAnswer(s2, t, 'ok'); assert.equal(K.sessNext(s2), null);
  // Doppelte Wertung: jede Antwort steht genau einmal im Ergebnis
  assert.equal(s.results.length, 10);
});

test('WC-09: Vergleich nach drei Verwechslungen in zehn Fragen, beide Richtungen, neues Angebot nur nach neuem Fehler', () => {
  const st = K.newStore(), pair = K.pairOf('ua', 'ub'), rec = (id, chose) => K.record(st, K.skillKey(id, 'rec'), chose ? { res: 'wrong', chose } : { res: 'ok' }, D1);
  assert.deepEqual(pair, ['ua', 'ub']); assert.equal(K.pairOf('ua', 'hp'), undefined);
  rec('ua', 'ub'); rec('ub', 'ua'); assert.ok(!K.confusionDue(st, pair)); rec('ua', 'hp'); assert.ok(!K.confusionDue(st, pair), 'andere Verwechslung zählt nicht'); rec('ua', 'ub'); assert.ok(K.confusionDue(st, pair));
  K.confusionSeen(st, pair); assert.ok(!K.confusionDue(st, pair), 'ohne neuen Fehler kein neues Angebot'); rec('ub', 'ua'); assert.ok(K.confusionDue(st, pair));
  K.confusionSeen(st, pair); for (let i = 0; i < 10; i++) rec('ua'); rec('ub', 'ua'); assert.ok(!K.confusionDue(st, pair), 'ausserhalb des Fensters von zehn Fragen');
  for (const [a, b] of K.PAIRS) assert.ok(K.diffMarks(a, b).length > 0, a + '/' + b + ': Unterschiede zum Markieren');
});

test('WC-04/WC-05: Lernpfad: Einstieg, Überspringen ohne Erfolge, fünf Stufen, Fortsetzen', () => {
  const st = K.newStore(); assert.equal(st.path.asked, false); let cur = K.pathStart(st, true); assert.equal(cur.id, 'sune'); assert.equal(cur.stage, 1);
  assert.deepEqual(K.known(st), ['line', 'angle', 'dot']); assert.equal(Object.keys(st.skills).length, 0, 'Überspringen erfindet keine Erfolge'); assert.ok(!K.known(st).includes('sune'), 'neuer Fall erst nach Einführung');
  K.pathPass(st, true); assert.equal(st.path.cur.stage, 2); K.pathPass(st, true); K.pathPass(st, false); assert.equal(st.path.cur.stage, 2, 'nur saubere Durchgänge zählen'); K.pathPass(st, true); assert.equal(st.path.cur.stage, 3);
  // Stufe 3 bei Sune: drei Blöcke, einer nach dem anderen von hinten verdeckt, dann nur noch das Fallbild
  const parts = K.variant('sune:std').parts; assert.deepEqual(parts.map(p => p[1]), ["R U R'", 'U', "R U2 R'"]);
  assert.deepEqual(K.recallView(parts, 0), { hiddenFrom: 3, slots: true, full: false }); assert.equal(K.recallView(parts, 1).hiddenFrom, 2); assert.equal(K.recallView(parts, 3).hiddenFrom, 0); assert.deepEqual(K.recallView(parts, 4), { hiddenFrom: 0, slots: false, full: true });
  assert.equal(K.recallView(K.variant('diag:std').parts, 4).slots, true, 'längere Folge: vier Blöcke'); assert.equal(K.recallView(K.variant('diag:std').parts, 5).full, true);
  for (let i = 0; i < 4; i++) K.pathPass(st, true); assert.equal(st.path.cur.level, 4); assert.equal(st.path.cur.stage, 3); K.pathPass(st, true); K.pathPass(st, true); assert.equal(st.path.cur.stage, 4, 'zwei vollständige Abrufe ohne Hilfe');
  // Fortsetzen nach Neuladen: Abschnitt, Fall, Stufe und Würfelmodus
  st.prefs.mode = 'phys'; const box = mem(); K.save(box, st); const back = K.load(box).st; assert.deepEqual(back.path.cur, st.path.cur); assert.equal(back.prefs.mode, 'phys'); assert.equal(back.path.cur.sec, 'ollC1');
  K.pathPass(st, true); K.pathPass(st, true); assert.equal(st.path.cur.stage, 5); K.pathPass(st, true); K.pathPass(st, { id: 'line', ok: true }); K.pathPass(st, true); assert.equal(st.path.cur.id, 'antisune'); assert.ok(st.path.intro.sune);
  // Allererste Einführung ohne zweiten bekannten Fall: Stufe 5 entfällt
  const fresh = K.newStore(); K.pathStart(fresh, false); assert.equal(fresh.path.cur.id, 'line'); K.pathPass(fresh, true); K.pathPass(fresh, true); K.pathPass(fresh, true); for (let i = 0; i < 6; i++) K.pathPass(fresh, true); K.pathPass(fresh, true); K.pathPass(fresh, true); assert.equal(fresh.path.cur.id, 'angle');
  // «Hier beginnen», «Kenne ich schon», Lektion erneut öffnen, Prüfungen
  const b = K.newStore(); assert.equal(K.pathBegin(b, 'pllE1').id, 'ua'); assert.ok(b.path.skipped.adj && !b.path.skipped.ua); assert.equal(K.pathSkip(b).exam, 'oll'); assert.ok(b.path.skipped.ua); assert.equal(Object.keys(b.skills).length, 0);
  K.examPassed(b, 'oll'); assert.equal(b.path.cur.id, 'ub'); assert.equal(K.pathOpen(b, 'sune').stage, 1);
  assert.deepEqual(K.PATH.flatMap(s => s.cases || []), T.CASES.map(c => c.id), 'Pfad deckt alle 16 Fälle in der Reihenfolge der Falltabelle');
});

test('WC-07: Migration der alten Trainerdaten, wiederholbar, ohne erfundene Zeitstempel; gesperrter Speicher', () => {
  const old = { stats: { sune: { rs: 5, rr: 4, rt: 6000, ms: 3, mc: 2, hs: 2, hr: 1 }, fremd: { rs: 9 } }, groups: ['ollC', 'pllE'], three: true }, box = mem({ 'wuerfelcoach.trainer': JSON.stringify(old) });
  const a = K.load(box); assert.equal(a.locked, false); const r = a.st.skills[K.skillKey('sune', 'rec')]; assert.equal(r.n, 5); assert.equal(r.ok, 4); assert.equal(r.hist.length, 0, 'keine erfundenen Zeitstempel'); assert.equal(r.due, '');
  assert.equal(a.st.skills[K.skillKey('sune', 'exec', 'sune:std', 'virt')].n, 3); assert.equal(a.st.skills[K.skillKey('sune', 'hold')].ok, 1); assert.deepEqual(a.st.sel.groups, ['ollC', 'pllE']); assert.equal(a.st.prefs.three, true); assert.ok(!a.st.skills['fremd|rec']);
  K.save(box, a.st); const again = K.load(box); assert.equal(again.st.skills[K.skillKey('sune', 'rec')].n, 5, 'zweiter Lauf zählt nicht doppelt'); assert.ok(box.m['wuerfelcoach.trainer'], 'alte Daten bleiben liegen');
  K.migrate(again.st, old); assert.equal(again.st.skills[K.skillKey('sune', 'rec')].n, 5);
  const locked = K.load({ getItem() { throw new Error('gesperrt'); }, setItem() { throw new Error('gesperrt'); } }); assert.equal(locked.locked, true); assert.ok(locked.st.sel.groups.length); assert.equal(K.save({ setItem() { throw new Error('x'); } }, locked.st), false);
});

test('WC-05/WC-06: Merkmale am Würfel und Erklärung der Haltung', () => {
  const f = K.features(K.startOf(K.variant('sune:std')), 'ollC'); assert.equal(f[0].marks.length, 1); assert.equal(f[1].marks.length, 3);
  assert.equal(K.features(K.startOf(K.variant('adj:std')), 'pllC')[0].marks.length, 2); assert.equal(K.features(K.startOf(K.variant('diag:std')), 'pllC')[0].marks.length, 0);
  assert.equal(K.features(K.startOf(K.variant('ua:std')), 'pllE')[0].marks.length, 3);
  for (let k = 0; k < 4; k++) { assert.match(K.holdWhy(K.isolated(K.variant('ua:std'), k).cs, K.variant('ua:std')), /Farbe der rechten Ecken\. Sie muss nach rechts\./); assert.match(K.holdWhy(K.isolated(K.variant('ub:std'), k).cs, K.variant('ub:std')), /linken Ecken\. Sie muss nach links\./); }
});
