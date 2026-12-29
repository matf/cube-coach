// Würfel-Coach: Lernlogik für den Trainer, ohne DOM. Varianten, Aufgaben, Fortschritt je Fähigkeit, Planung, Lernpfad, Prüfungen.
(function (root) {
  'use strict';
  const C = root.Cube, T = root.Trainer;
  // Startwerte für Lernschwellen, Gewichte und Intervalle. Nach Nutzertests hier anpassen.
  const CFG = { session: 10, sureStreak: 3, sureDays: 2, hist: 20, stagePasses: 2, recallClean: 2, requeue: { wrong: 2, help: 5 }, intervals: [1, 3, 7, 14],
    mix: { current: .4, unsure: .4, sure: .2 }, mixTarget: 2, mixPots: { target: .4, partner: .25, step: .2, other: .15 }, mixForeignMax: 3, mixUnsure: 3, budgets: [2, 5, 10, 15], budgetTasks: { 2: 40, 5: 30, 10: 30, 15: 14 }, tapGuard: 400, drillCounts: [5, 10, 20], confusion: { window: 10, hits: 3, tasks: 5 }, genTries: 80, speeds: [['Langsam', .5], ['Normal', 1], ['Schnell', 2]] };
  const UQ = ['', 'U', 'U2', "U'"], SM = "R U R' U'";
  const rot = (cs, k) => { const w = C.clone(cs); k = ((k % 4) + 4) % 4; return k ? C.apply(w, UQ[k]) : w; };
  const byId = id => T.CASES.find(c => c.id === id), GROUP_OF = {}; for (const c of T.CASES) GROUP_OF[c.id] = c.group;
  const works = (cs, group, alg) => { const w = C.apply(C.clone(cs), alg); return T.lower(w) && T.GOAL[group](w); };
  const stateKey = cs => cs.map(q => q.id + ':' + q.p.join('') + ':' + q.f.filter(f => f.k).map(f => f.k + f.n.join('')).join('.')).sort().join('|');

  // ---------- Varianten (WC-12): stabile ID, Zugfolge, Blöcke, Merkhilfe, Haltung ----------
  const ALT = {
    ua: [{ id: 'ua:ru', name: 'Nur R und U', alg: "R U' R U R U R U' R' U' R2", parts: [[null, "R U' R U"], [null, "R U R U'"], [null, "R' U' R2"]], memo: "Nur die rechte Hand: R und U wechseln sich ab. Am Schluss R' U' R2.", hint: 'Hinten ein fertiger Balken. Die vordere Kante gehört nach rechts.' }],
    ub: [{ id: 'ub:ru', name: 'Nur R und U', alg: "R2 U R U R' U' R' U' R' U R'", parts: [[null, 'R2 U R U'], [null, "R' U' R' U'"], [null, "R' U R'"]], memo: 'Ua rückwärts: Beginnt mit R2 und endet mit R\'.', hint: 'Hinten ein fertiger Balken. Die vordere Kante gehört nach links.' }],
    antisune: [{ id: 'antisune:left', name: 'Gespiegelt mit links', alg: "L' U' L U' L' U2 L", parts: [[null, "L' U' L"], [null, "U'"], [null, "L' U2 L"]], memo: 'Sune mit der linken Hand: Die linke Seite geht hoch, runter, hoch, runter.', hint: 'Eine gelbe Ecke, vorn rechts. Vorn links zeigt Gelb zu dir.' }],
    dot: [{ id: 'dot:combo', name: 'Linie und breiter Winkel', alg: "F R U R' U' F' f R U R' U' f'", parts: [[null, 'F'], ['Super-Move', SM, 1], [null, "F'"], [null, 'f'], ['Super-Move', SM, 1], [null, "f'"]], memo: 'Zweimal dasselbe: Rahmen, Super-Move, Rahmen. Beim zweiten Mal ist der Rahmen ein kleines f.', hint: 'Keine Kante zeigt Gelb nach oben. Die Haltung ist egal.' }] };
  const variants = id => { const c = byId(id); return [{ id: id + ':std', caseId: id, name: 'Standard', alg: c.main, parts: C.LLP[id][0], memo: C.LLP[id][1], hint: c.hint }].concat((ALT[id] || []).map(v => Object.assign({ caseId: id }, v))); };
  const variant = vid => variants(vid.split(':')[0]).find(v => v.id === vid) || variants(vid.split(':')[0])[0];
  const prepOf = v => C.inv(v.alg).join(' ');                       // Vorbereitung ab gelöstem Würfel: die Umkehrfolge
  const startOf = v => C.apply(C.fresh(), prepOf(v));               // Ausgangslage der Variante
  // In welchen der vier U-Lagen (ab der Ausgangslage der Variante) die Variante das Etappenziel erreicht
  const holdsOf = v => [0, 1, 2, 3].filter(k => works(rot(startOf(v), k), GROUP_OF[v.caseId], v.alg));

  // ---------- Zustand lesen (WC-10): Schritt und Fall aus dem tatsächlichen Würfel ----------
  const STEPS = ['ollE', 'ollC', 'pllC', 'pllE', 'auf', 'done'], STEP_NAME = { ollE: 'OLL 1: gelbes Kreuz', ollC: 'OLL 2: Ecken drehen', pllC: 'PLL 1: Ecken tauschen', pllE: 'PLL 2: Kanten tauschen', auf: 'Obere Ebene ausrichten', done: 'Gelöst' };
  function stepOf(cs) { if (!T.lower(cs)) return null; if (!T.GOAL.ollE(cs)) return 'ollE'; if (!T.GOAL.ollC(cs)) return 'ollC'; if (!T.GOAL.pllC(cs)) return 'pllC'; if (!T.GOAL.pllE(cs)) return 'pllE'; return C.solved(cs) ? 'done' : 'auf'; }
  // Fall und gültige Drehungen der oberen Ebene, aus denen der Standardalgorithmus passt
  function classify(cs) { const step = stepOf(cs); if (!step) return null; if (step === 'done') return { step }; if (step === 'auf') return { step, turns: [1, 2, 3].filter(k => C.solved(rot(cs, k))) };
    for (const c of T.CASES) if (c.group === step) { const turns = [0, 1, 2, 3].filter(k => works(rot(cs, k), step, c.main)); if (turns.length) return { step, id: c.id, turns }; } return { step }; }
  // Gültige Drehungen für eine bestimmte Variante am aktuellen Würfel
  const validTurns = (cs, v) => [0, 1, 2, 3].filter(k => works(rot(cs, k), GROUP_OF[v.caseId], v.alg));

  // ---------- Zufall und Uhr (injizierbar) ----------
  const rngFrom = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pickOf = (rng, list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const dayOf = now => { const d = new Date(now); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const addDays = (day, n) => { const [y, m, d] = day.split('-').map(Number), x = new Date(y, m - 1, d + n, 12); return dayOf(x.getTime()); };

  // ---------- Aufgaben erzeugen (WC-10) ----------
  // Einzelfall: Umkehrfolge der Variante, danach die obere Ebene in eine von vier Lagen gedreht
  function isolated(v, k) { const prep = [prepOf(v), UQ[((k % 4) + 4) % 4]].filter(Boolean).join(' '); return { cs: C.apply(C.fresh(), prep), prep, caseId: v.caseId }; }
  // Realistisch: beliebige letzte Ebene über gelösten zwei Ebenen
  function randomLL(rng) { const cs = C.fresh(), n = 5 + Math.floor(rng() * 5); for (let i = 0; i < n; i++) { C.apply(cs, pickOf(rng, T.CASES).main); const u = pickOf(rng, UQ); if (u) C.apply(cs, u); } return cs; }
  function solveLL(cs0) { const cs = C.clone(cs0), out = []; for (let i = 0; i < 6; i++) { const c = classify(cs); if (!c) return null; if (c.step === 'done') return out; let mv; if (c.step === 'auf') mv = UQ[c.turns[0]]; else { if (!c.id) return null; mv = [UQ[c.turns[0]], byId(c.id).main].filter(Boolean).join(' '); } out.push({ step: c.step, id: c.id, moves: mv }); C.apply(cs, mv); } return null; }
  // Geprüfte Vorbereitungen: Folgen, die vom gelösten Würfel genau zum gezeigten Zustand führen
  function prepsFor(cs) { const out = [], want = stateKey(cs);
    for (const k of [0, 1, 3]) { const sol = solveLL(rot(cs, k)); if (!sol) continue; const seq = C.inv(sol.map(s => s.moves).join(' ')).concat(k ? C.inv(UQ[k]) : []).join(' '); if (seq && stateKey(C.apply(C.fresh(), seq)) === want && !out.includes(seq)) out.push(seq); } return out; }
  // Zustand für einen Schritt (oder einen bestimmten Fall). Versuche begrenzt; sonst ein geprüftes Beispiel desselben Falls.
  function generate(want, rng, caseId) { const steps = Array.isArray(want) ? want : [want];
    for (let i = 0; i < CFG.genTries; i++) { const cs = steps.includes('auf') && steps.length === 1 ? rot(C.fresh(), 1 + Math.floor(rng() * 3)) : randomLL(rng), c = classify(cs); if (c && steps.includes(c.step) && (c.step === 'auf' || c.id) && (!caseId || c.id === caseId)) return { cs, info: c, fallback: false }; }
    const pool = T.CASES.filter(c => caseId ? c.id === caseId : steps.includes(c.group)), pick = pool.length ? pickOf(rng, pool) : null;
    const cs = pick ? isolated(variants(pick.id)[0], Math.floor(rng() * 4)).cs : rot(C.fresh(), 1); return { cs, info: classify(cs), fallback: true }; }

  // ---------- Prüfungen (WC-11): nach «Prüfen» zählt der Zustand, nicht die Zugfolge ----------
  const EXAMS = { oll: { name: 'OLL-Prüfung', start: ['ollE', 'ollC'], goal: 2 }, pll: { name: 'PLL-Prüfung', start: ['pllC', 'pllE'], goal: 5 }, ll: { name: 'Ganze letzte Ebene', start: ['ollE', 'ollC', 'pllC', 'pllE'], goal: 5 } };
  const examNew = (type, rng) => generate([pickOf(rng, EXAMS[type].start)], rng).cs;
  function examCheck(before, after, type) { const a = stepOf(before), b = stepOf(after);
    if (!b) return { ok: false, step: a, why: 'Die unteren zwei Ebenen sind nicht mehr ganz.' };
    const ia = STEPS.indexOf(a), ib = STEPS.indexOf(b); if (ib <= ia) return { ok: false, step: a, why: 'Der Schritt «' + STEP_NAME[a] + '» ist noch nicht geschafft.' };
    return { ok: true, step: a, now: b, done: ib >= EXAMS[type].goal, skipped: STEPS.slice(ia + 1, ib).filter(s => s !== 'auf' || ib === 5) }; }

  // ---------- Merkmale am Würfel (WC-05 Stufe 1, WC-06, WC-09) ----------
  // Ein Aufkleber der oberen Ebene: Platz (x,z) und Richtung
  const sk = (q, f) => q.p[0] + ',' + q.p[2] + ':' + f.n.join(',');
  const topStickers = cs => { const out = []; for (const q of cs) if (q.p[1] === 1) for (const f of q.f) if (f.k) out.push({ key: sk(q, f), q, f, up: f.n[1] === 1, kind: C.kind(q.h) }); return out; };
  const sideOf = f => f.n[2] > 0 ? 'F' : f.n[2] < 0 ? 'B' : f.n[0] > 0 ? 'R' : f.n[0] < 0 ? 'L' : 'U';
  function features(cs, group) { const st = topStickers(cs), yel = s => s.f.k === 'U', out = [];
    if (group === 'ollE') { const m = st.filter(s => s.kind === 2 && s.up && yel(s)); out.push({ text: m.length ? 'So viele Kanten zeigen Gelb nach oben: ' + m.length + '. Schau, wie sie liegen.' : 'Keine Kante zeigt Gelb nach oben.', marks: m.map(s => s.key) }); }
    if (group === 'ollC') { const up = st.filter(s => s.kind === 3 && s.up && yel(s)), side = st.filter(s => s.kind === 3 && !s.up && yel(s));
      out.push({ text: 'Gelbe Ecken oben: ' + up.length + '.', marks: up.map(s => s.key) }); if (side.length) out.push({ text: 'Hierhin zeigt Gelb an den Seiten.', marks: side.map(s => s.key) }); }
    if (group === 'pllC' || group === 'pllE') { const by = {}; for (const s of st) if (!s.up) (by[sideOf(s.f)] ||= []).push(s);
      const lights = [], bars = []; for (const k of 'FRBL') { const l = by[k] || [], cor = l.filter(s => s.kind === 3), ed = l.find(s => s.kind === 2); if (cor.length === 2 && cor[0].f.k === cor[1].f.k) { if (ed && ed.f.k === cor[0].f.k) bars.push(l); else lights.push(cor); } }
      if (group === 'pllC') out.push({ text: lights.length + bars.length ? 'Scheinwerfer: Die zwei Ecken dieser Seite haben dieselbe Farbe.' : 'Keine Seite hat Scheinwerfer.', marks: lights.concat(bars).flat().map(s => s.key) });
      else { out.push({ text: bars.length ? 'Fertiger Balken: drei gleiche Farben.' : 'Kein Balken: Jede Seite hat Scheinwerfer und eine fremde Kante.', marks: bars.flat().map(s => s.key) });
        const ed = st.filter(s => s.kind === 2 && !s.up && !bars.flat().includes(s)); out.push({ text: 'Diese Kanten stehen noch falsch. Schau, zu welcher Seite ihre Farbe passt.', marks: ed.map(s => s.key) }); } }
    return out; }
  // Erklärung nach einer falschen Haltung: am richtig gehaltenen Würfel gelesen
  function holdWhy(cs, v) { const ok = validTurns(cs, v); if (!ok.length) return v.hint; const w = rot(cs, ok[0]), g = GROUP_OF[v.caseId];
    if (v.caseId === 'ua' || v.caseId === 'ub') { const st = topStickers(w), front = st.find(s => s.kind === 2 && sideOf(s.f) === 'F'), col = side => { const s = st.find(x => x.kind === 3 && sideOf(x.f) === side); return s && s.f.k; };
      if (front && col('R') === front.f.k) return 'Der fertige Balken gehört nach hinten. Die vordere Kante hat die Farbe der rechten Ecken. Sie muss nach rechts.'; if (front && col('L') === front.f.k) return 'Der fertige Balken gehört nach hinten. Die vordere Kante hat die Farbe der linken Ecken. Sie muss nach links.'; }
    return v.hint + (g ? '' : ''); }
  // Unterschiede zweier Fälle in ihrer Ausgangslage: nur diese Aufkleber werden im Vergleich markiert
  function diffMarks(idA, idB) { const pic = id => { const m = {}; for (const s of topStickers(startOf(variants(id)[0]))) m[s.key] = GROUP_OF[id][0] === 'o' ? (s.f.k === 'U' ? 'Y' : '-') : s.f.k; return m; }, a = pic(idA), b = pic(idB); return Object.keys(a).filter(k => a[k] !== b[k]); }

  // ---------- Fortschritt je Fähigkeit (WC-07) ----------
  const VERSION = 2, KEY = 'wuerfelcoach.coach', LEGACY = 'wuerfelcoach.trainer';
  const newStore = () => ({ v: VERSION, seq: 0, sel: { groups: T.GROUPS.map(g => g[0]), cases: [] }, prefs: { three: false, mode: 'virt', speed: 1, timer: false, auto: false, variant: {} }, skills: {}, day: { date: '', n: 0, ok: 0 }, path: { asked: false, cur: null, intro: {}, skipped: {}, stage: {}, exams: {}, noMix: {} }, carry: [], conf: {}, drills: {}, migrated: false });
  const skillKey = (caseId, kind, vid, mode) => kind === 'exec' ? [caseId, 'exec', vid || caseId + ':std', mode || 'virt'].join('|') : caseId + '|' + kind;
  const blank = () => ({ hist: [], n: 0, ok: 0, helped: 0, ms: 0, msN: 0, streak: 0, days: [], shaky: false, ivl: -1, due: '', okDay: '' });
  // Ergebnis: ok (ohne Hilfe, sicher), unsure (richtig, aber unsicher), help (mit Hilfe), wrong
  function record(st, key, a, now) { if (a.given && a.res === 'ok') a = Object.assign({}, a, { res: 'unsure' });   // Ablesen erhöht die langfristige Sicherheit nicht
    const s = st.skills[key] ||= blank(), day = dayOf(now), good = a.res === 'ok';
    s.hist.push({ t: now, seq: ++st.seq, res: a.res, help: a.help || 0, ms: a.ms || 0, chose: a.chose || '' }); if (s.hist.length > CFG.hist) s.hist.splice(0, s.hist.length - CFG.hist);
    s.n++; if (a.res !== 'wrong') s.ok++; if (a.res === 'help') s.helped++; if (a.ms && a.res !== 'wrong') { s.ms += a.ms; s.msN++; }
    if (good) { s.streak++; if (!s.days.includes(day)) s.days.push(day); if (s.okDay !== day) { s.ivl = Math.min(s.ivl + 1, CFG.intervals.length - 1); s.okDay = day; } s.due = addDays(day, CFG.intervals[Math.max(0, s.ivl)]); if (s.streak >= CFG.sureStreak && s.days.length >= CFG.sureDays) s.shaky = false; }
    else { s.streak = 0; s.days = []; s.ivl = -1; s.okDay = ''; s.due = day; if (a.res === 'wrong') s.shaky = true; }
    if (st.day.date !== day) st.day = { date: day, n: 0, ok: 0 }; st.day.n++; if (a.res !== 'wrong') st.day.ok++; return s; }
  const STATUS = { neu: 'Neu', arbeit: 'In Arbeit', unsicher: 'Unsicher', sicher: 'Sicher', na: 'Entfällt' };
  const statusOf = s => !s || !s.n ? 'neu' : s.streak >= CFG.sureStreak && s.days.length >= CFG.sureDays ? 'sicher' : s.shaky ? 'unsicher' : 'arbeit';
  const chosenVariant = (st, id) => variant(st.prefs.variant[id] || id + ':std');
  // Die Fähigkeiten eines Falls im gewählten Modus. Haltung entfällt, wenn jede Lage passt.
  function caseSkills(st, id, mode) { const v = chosenVariant(st, id), m = mode || st.prefs.mode, noHold = holdsOf(v).length === 4;
    return [['rec', 'Erkennen', skillKey(id, 'rec')], ['hold', 'Haltung', noHold ? null : skillKey(id, 'hold')], ['exec', 'Ausführen', skillKey(id, 'exec', v.id, m)]].map(([kind, label, key]) => ({ kind, label, key, status: key ? statusOf(st.skills[key]) : 'na' })); }
  function caseStatus(st, id, mode) { const s = caseSkills(st, id, mode).filter(x => x.status !== 'na').map(x => x.status); return s.every(x => x === 'sicher') ? 'sicher' : s.every(x => x === 'neu') ? 'neu' : s.includes('unsicher') ? 'unsicher' : 'arbeit'; }
  // Alte Daten übernehmen: Zähler ohne erfundene Zeitstempel. Wiederholbar: Ein zweiter Lauf ändert nichts.
  function migrate(st, old) { if (st.migrated || !old) return st; const stats = old.stats || {};
    for (const id of Object.keys(stats)) { if (!byId(id)) continue; const o = stats[id], put = (key, n, ok, ms) => { if (!n) return; const s = st.skills[key] ||= blank(); s.n += n; s.ok += ok; if (ms) { s.ms += ms; s.msN += ok; } };
      put(skillKey(id, 'rec'), o.rs | 0, o.rr | 0, o.rt || 0); put(skillKey(id, 'hold'), o.hs | 0, o.hr | 0, 0); put(skillKey(id, 'exec', id + ':std', 'virt'), o.ms | 0, o.mc | 0, 0); }
    if (Array.isArray(old.groups)) { const g = old.groups.filter(x => T.GROUPS.some(y => y[0] === x)); if (g.length) st.sel.groups = g; } if (typeof old.three === 'boolean') st.prefs.three = old.three;
    st.migrated = true; return st; }
  function load(storage) { let st = newStore(), locked = false; try { const raw = storage.getItem(KEY); if (raw) { const d = JSON.parse(raw); if (d && d.v === VERSION) st = Object.assign(st, d, { prefs: Object.assign(st.prefs, d.prefs), path: Object.assign(st.path, d.path), sel: Object.assign(st.sel, d.sel) }); }
      if (!st.migrated) { const old = storage.getItem(LEGACY); migrate(st, old ? JSON.parse(old) : {}); st.migrated = true; } carryNorm(st); } catch (e) { locked = true; } return { st, locked }; }
  const save = (storage, st) => { try { storage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };
  // Auswahl im freien Training: Gruppen und einzelne Fälle zusammen
  const selected = st => T.CASES.filter(c => st.sel.groups.includes(c.group) || st.sel.cases.includes(c.id)).map(c => c.id);

  const PAIRS = [['sune', 'antisune'], ['h', 'pi'], ['u', 't'], ['adj', 'diag'], ['ua', 'ub'], ['hp', 'zp']];
  // ---------- Lernpfad (WC-04, WC-05) ----------
  const PATH = [
    { id: 'ollE', title: 'OLL-Kanten', cases: ['line', 'angle', 'dot'], q: 'Wie viele gelbe Kanten zeigen nach oben und wie liegen sie?' },
    { id: 'ollC1', title: 'OLL-Ecken: eine gelbe Ecke', cases: ['sune', 'antisune'], q: 'Wohin zeigen die seitlichen gelben Sticker bei einer gelben Ecke oben?' },
    { id: 'ollC0', title: 'OLL-Ecken: keine gelbe Ecke', cases: ['h', 'pi'], q: 'Gibt es bei null gelben Ecken oben ein oder zwei seitliche Paare?' },
    { id: 'ollC2', title: 'OLL-Ecken: zwei gelbe Ecken', cases: ['u', 't', 'l'], q: 'Liegen die zwei gelben Ecken diagonal oder nebeneinander? Wohin zeigen die übrigen gelben Sticker?' },
    { id: 'xOLL', title: 'Zwischenprüfung: ganzes 2-Look OLL', exam: 'oll', q: 'Wann ist die Oberseite vollständig gelb?' },
    { id: 'pllC', title: 'PLL-Ecken', cases: ['adj', 'diag'], q: 'Auf wie vielen Seiten haben beide Ecksticker dieselbe Farbe?' },
    { id: 'pllE1', title: 'PLL-Kanten: mit Balken', cases: ['ua', 'ub'], q: 'Wenn der fertige Balken hinten liegt, wohin gehört die vordere Kante?' },
    { id: 'pllE2', title: 'PLL-Kanten: ohne Balken', cases: ['hp', 'zp'], q: 'Tauschen gegenüberliegende oder benachbarte Kanten?' },
    { id: 'xPLL', title: 'Zwischenprüfung: ganzes 2-Look PLL', exam: 'pll', q: 'Wann fehlt nur noch eine Drehung der oberen Ebene?' },
    { id: 'xLL', title: 'Abschluss: gesamte letzte Ebene', exam: 'll', q: 'Welcher Schritt ist jetzt nötig?' }];
  const STAGES = ['', 'Verstehen', 'Mitdrehen', 'Erinnern', 'Ausrichten', 'Mischen'];
  const ORDER = PATH.flatMap(s => s.cases ? s.cases.map(id => ({ sec: s.id, id })) : [{ sec: s.id, exam: s.exam }]);
  const known = st => T.CASES.map(c => c.id).filter(id => st.path.intro[id] || st.path.skipped[id]);
  const stepCur = (sec, o) => o.exam ? { sec, exam: o.exam } : { sec, id: o.id, stage: 1, pass: 0, level: 0 };
  // Nächster offener Punkt des Pfads ab einer Stelle
  function pathFrom(st, i) { for (let j = i; j < ORDER.length; j++) { const o = ORDER[j]; if (o.exam ? !st.path.exams[o.exam] : !(st.path.intro[o.id] || st.path.skipped[o.id])) return stepCur(o.sec, o); } return null; }
  function pathStart(st, knowsCross) { st.path.asked = true; if (knowsCross) for (const id of PATH[0].cases) if (!st.path.intro[id]) st.path.skipped[id] = true; st.path.cur = pathFrom(st, 0); return st.path.cur; }
  // «Hier beginnen»: Alles davor gilt als bekannt und wird später überprüft. Es entstehen keine Erfolge.
  function pathBegin(st, secId) { st.path.asked = true; const at = ORDER.findIndex(o => o.sec === secId); for (const o of ORDER.slice(0, at)) if (o.id && !st.path.intro[o.id]) st.path.skipped[o.id] = true; const o = ORDER[at]; st.path.cur = stepCur(o.sec, o); return st.path.cur; }
  function pathSkip(st) { const c = st.path.cur; if (!c || !c.id) return c; st.path.skipped[c.id] = true; st.path.cur = pathFrom(st, 0); return st.path.cur; }
  function pathOpen(st, id) { const o = ORDER.find(x => x.id === id); st.path.cur = stepCur(o.sec, o); return st.path.cur; }
  // Stufe 3: Wie viel von der Folge ist verdeckt? level 0 alles sichtbar, 1..B die letzten Blöcke als Platzhalter, B+1 nur noch das Fallbild.
  function recallView(parts, level) { const B = parts.length, hidden = Math.min(level, B); return { hiddenFrom: B - hidden, slots: level <= B, full: level > B }; }
  // ---------- Bewertung eines Durchgangs (WC-13): Lernfortschritt getrennt von der langfristigen Sicherheit ----------
  // a: { rec, hold, exec: { res, corrected, extra } }. Langsam und selbstständig («Geschafft») zählt; korrigierter Fehlzug, Hilfe und Fehler zählen nicht.
  function attemptPass(a) { if (a.rec === 'wrong' || a.hold === 'wrong' || a.hold === 'help') return false; const e = a.exec; if (!e) return true; return !e.extra && !e.corrected && (e.res === 'ok' || e.res === 'unsure'); }
  const attemptWhy = a => a.rec === 'wrong' ? 'rec' : a.hold === 'wrong' || a.hold === 'help' ? 'hold' : !a.exec ? '' : a.exec.res === 'wrong' ? 'wrong' : a.exec.extra || a.exec.res === 'help' ? 'help' : a.exec.corrected ? 'corrected' : '';
  // Gemeinsame fachliche Bewertung für Lernpfad, Tages- und Kurztraining, Einzelrückmeldung und Zusammenfassung (WC-26).
  // pass: zählt für die Lernstufe. solo: selbstständiger Erfolg (ohne vorgesehene sichtbare Hilfe). streak: darf die Sicherheitsserie erhöhen.
  function judge(a) { a = a || {}; if (!(a.rec || a.hold || a.exec)) return { rated: false, pass: false, solo: false, streak: false, label: 'none' };
    const pass = attemptPass(a), why = attemptWhy(a), e = a.exec, slow = !!(e && e.res === 'unsure' && !e.corrected && !e.extra), solo = pass && !a.given;
    return { rated: true, pass, solo, streak: solo && !slow, label: !pass ? (why === 'corrected' ? 'corrected' : why === 'help' ? 'help' : 'wrong') : a.given ? 'guided' : slow ? 'slow' : 'clean' }; }
  const WHY = { rec: 'Der Fall war nicht richtig erkannt.', hold: 'Die Haltung stimmte nicht auf Anhieb.', wrong: 'Noch nicht geschafft.', help: 'Mit Hilfe gelöst. Das zählt noch nicht: Versuch es nochmals mit weniger Hilfe.', corrected: 'Ein Zug war falsch und wurde korrigiert. Das zählt als korrigierter Versuch.' };
  // Rückmeldung zu einem Versuch (WC-27). again: nur wenn heute tatsächlich eine Wiederholung eingeplant ist.
  function verdict(a, again) { a = a || {}; const why = attemptWhy(a), e = a.exec, tail = again ? ' Wir wiederholen den Fall heute nochmals.' : '';
    if (!why) return (e && e.res === 'unsure' ? 'Richtig gelöst. Der Durchgang zählt.' : e ? 'Sauber gelöst. Der Durchgang zählt.' : 'Richtig.') + tail;
    return WHY[why] + (why === 'rec' && e && attemptPass({ exec: e }) ? ' Die Ausführung zählt für sich, der Durchgang aber nicht.' : why === 'rec' || why === 'hold' ? ' Der Durchgang zählt nicht.' : '') + tail; }
  // Zusammenfassung einer Einheit: Aufgaben zählen einmal, unabhängig von der Zahl ihrer Fähigkeiten
  function tally(labels) { const n = { tasks: 0, solo: 0, slow: 0, help: 0, wrong: 0 }; for (const l of labels) { if (l === 'none') continue; n.tasks++; if (l === 'clean' || l === 'slow') n.solo++; if (l === 'slow') n.slow++; if (l === 'help' || l === 'corrected' || l === 'guided') n.help++; if (l === 'wrong') n.wrong++; } return n; }
  const tallyText = n => n.tasks + (n.tasks === 1 ? ' Aufgabe' : ' Aufgaben') + ' bewertet. Selbstständig gelöst: ' + n.solo + (n.slow ? ' (davon noch unsicher: ' + n.slow + ')' : '') + '. Mit Hilfe oder korrigiert: ' + n.help + '. Nicht geschafft: ' + n.wrong + '.';
  // Zielzähler der Mischrunde (WC-14): gehört zur laufenden Einführung und zur gewählten Variante
  function mixState(st) { const c = st.path.cur; if (!c || !c.id) return null; const vid = chosenVariant(st, c.id).id; if (!c.t || c.t.vid !== vid) c.t = { vid, n: 0, gap: true, foreign: 0, last: '' }; return c.t; }
  const mixOthers = st => known(st).filter(id => id !== st.path.cur.id);
  // Ein Durchgang ist vorbei. att: { id, ok } mit der tatsächlich geübten Fall-ID; true/false steht für den Zielfall.
  function pathPass(st, att) { const c = st.path.cur; if (!c || !c.id) return c; if (typeof att === 'boolean') att = { id: c.id, ok: att }; const B = chosenVariant(st, c.id).parts.length, ok = att.ok;
    const done = () => { st.path.intro[c.id] = true; delete st.path.skipped[c.id]; st.path.stage[c.id] = 5; st.path.cur = pathFrom(st, 0); };
    const up = () => { c.stage++; c.pass = 0; if (c.stage === 5) { if (!mixOthers(st).length) { st.path.noMix[c.id] = true; done(); } else mixState(st); } };
    if (c.stage === 5) { const t = mixState(st); if (att.id !== c.id) { t.gap = true; t.foreign++; t.last = att.id; } else { t.foreign = 0; t.last = c.id; if (ok && (t.gap || !mixOthers(st).length)) { t.n++; t.gap = false; } if (t.n >= CFG.mixTarget) done(); } return st.path.cur; }
    if (att.id !== c.id) return c;
    if (c.stage === 1) up();
    else if (c.stage === 3) { if (ok) { if (c.level <= B) c.level++; else c.pass++; } if (c.level > B && c.pass >= CFG.recallClean) up(); }
    else if (ok) { c.pass++; if (c.pass >= CFG.stagePasses) up(); }
    return st.path.cur; }
  // Auswahl für die Mischrunde (WC-16): vier Töpfe; leere Töpfe geben ihr Gewicht proportional ab
  function mixPots(st) { const c = st.path.cur, kn = mixOthers(st), g = GROUP_OF[c.id], pair = PAIRS.find(p => p.includes(c.id)), partner = pair ? pair.find(x => x !== c.id) : null;
    return { target: [c.id], partner: kn.filter(id => id === partner), step: kn.filter(id => id !== partner && GROUP_OF[id] === g), other: kn.filter(id => id !== partner && GROUP_OF[id] !== g) }; }
  function mixPick(st, rng) { const c = st.path.cur, t = mixState(st), pots = mixPots(st), others = mixOthers(st); if (!others.length || t.foreign >= CFG.mixForeignMax) return c.id;
    const banned = id => (id === c.id && !t.gap) || id === t.last, list = Object.keys(pots).map(k => [k, pots[k].filter(id => !banned(id))]).filter(p => p[1].length);
    if (!list.length) { const alt = others.filter(id => id !== t.last); return alt.length ? pickOf(rng, alt) : t.last === c.id && others.length ? pickOf(rng, others) : c.id; } const total = list.reduce((a, p) => a + CFG.mixPots[p[0]], 0); let r = rng() * total, pot = list[list.length - 1]; for (const p of list) { r -= CFG.mixPots[p[0]]; if (r < 0) { pot = p; break; } }
    const w = id => caseStatus(st, id) === 'sicher' ? 1 : CFG.mixUnsure, sum = pot[1].reduce((a, id) => a + w(id), 0); let q = rng() * sum; for (const id of pot[1]) { q -= w(id); if (q < 0) return id; } return pot[1][pot[1].length - 1]; }
  const examPassed = (st, type) => { st.path.exams[type] = true; const c = st.path.cur; if (c && c.exam === type) st.path.cur = pathFrom(st, 0); };

  // ---------- Planung (WC-08) ----------
  // Fällige und unsichere Fähigkeiten der eingeführten Fälle
  function agenda(st, now) { const day = dayOf(now), due = [], unsure = [], sure = [];
    for (const id of known(st)) { const sks = caseSkills(st, id).filter(s => s.status !== 'na'); for (const s of sks) { const r = st.skills[s.key]; if (r && r.due && r.due <= day && r.n) due.push({ id, kind: s.kind }); }
      const stat = caseStatus(st, id); (stat === 'sicher' ? sure : unsure).push(id); }
    // Unsicherste Fähigkeit: tiefste Trefferquote bei mindestens einem Versuch, sonst die erste unsichere
    let worst = null; for (const id of known(st)) for (const s of caseSkills(st, id)) { const r = s.key && st.skills[s.key]; if (!r || !r.n || s.status === 'sicher') continue; const q = r.ok / r.n - (s.status === 'unsicher' ? 1 : 0); if (!worst || q < worst.q) worst = { id, kind: s.kind, label: s.label, q }; }
    return { due, unsure, sure, worst, next: st.path.cur }; }
  // Aufgabenart für einen Fall: Ist nur die Haltung unsicher, gezielt eine Haltungsaufgabe
  function taskKind(st, id) { const sks = caseSkills(st, id).filter(s => s.status !== 'na'), bad = sks.filter(s => s.status === 'unsicher'); return bad.length === 1 && bad[0].kind === 'hold' ? 'hold' : 'full'; }
  function planSession(st, o) { const now = o.now, rng = o.rng, n = o.n || CFG.session, ag = agenda(st, now), tasks = [], seen = new Set();
    const add = (id, kind, why) => { if (tasks.length >= n) return false; tasks.push({ id, kind: kind || taskKind(st, id), why }); seen.add(id); return true; };
    carryNorm(st); for (const t of st.carry) { if (tasks.length >= n) break; tasks.push({ id: t.id, kind: t.kind, why: 'offen', carry: true }); seen.add(t.id); }   // Planen verbraucht nichts: erledigt ist erst nach der Bewertung
    for (const d of ag.due) if (!seen.has(d.id)) add(d.id, d.kind === 'hold' ? 'hold' : 'full', 'fällig');
    const cur = ag.next && ag.next.id && known(st).includes(ag.next.id) ? [ag.next.id] : [], cats = [['current', cur], ['unsure', ag.unsure], ['sure', ag.sure]].filter(c => c[1].length), total = cats.reduce((a, c) => a + CFG.mix[c[0]], 0);
    let guard = 0; while (tasks.length < n && cats.length && guard++ < 200) { let r = rng() * total, cat = cats[cats.length - 1]; for (const c of cats) { r -= CFG.mix[c[0]]; if (r <= 0) { cat = c; break; } }
      const pool = cat[1], last = tasks.length ? tasks[tasks.length - 1].id : null, opts = pool.filter(id => id !== last), all = cats.flatMap(c => c[1]); add(pickOf(rng, opts.length ? opts : all.filter(id => id !== last).length ? all.filter(id => id !== last) : pool), null, cat[0]); }
    return tasks; }
  // Ablauf einer Einheit: Wiederholungen nach zwei beziehungsweise fünf anderen Aufgaben, Unsicheres am Schluss
  const sessNew = (tasks, n) => ({ q: tasks.slice(), later: [], served: 0, max: n || CFG.session, results: [], cur: null });
  function sessNext(s) { if (s.served >= s.max) return null; let i = s.later.findIndex(l => l.after <= s.served); if (i < 0 && !s.q.length && s.later.length) i = s.later.reduce((b, l, j) => l.after < s.later[b].after ? j : b, 0);
    const t = i >= 0 ? s.later.splice(i, 1)[0].task : s.q.shift(); if (!t) return null; s.served++; s.cur = t; return t; }
  function sessAnswer(s, task, res) { s.results.push({ id: task.id, kind: task.kind, res }); const again = Object.assign({}, task, { why: 'nochmals' });
    if (res === 'wrong') s.later.push({ task: again, after: s.served + CFG.requeue.wrong }); else if (res === 'help') s.later.push({ task: again, after: s.served + CFG.requeue.help }); else if (res === 'unsure') s.later.push({ task: again, after: Infinity }); }
  // Ist für diese Aufgabe in der laufenden Einheit noch eine Wiederholung eingeplant und hat sie Platz?
  function sessRepeats(s, task) { const c = { q: s.q.slice(), later: s.later.map(l => ({ task: l.task, after: l.after })), served: s.served, max: s.max, results: [], cur: null }; let t; while ((t = sessNext(c))) if (t.why === 'nochmals' && t.id === task.id && t.kind === task.kind) return true; return false; }
  // Offene Wiederholungen (WC-24): Fall und Fähigkeit, bei Ausführungen auch Variante und Modus
  const carryKey = e => [e.id, e.kind, e.vid || '', e.mode || ''].join('|');
  function carryNorm(st) { const seen = new Set(), out = []; for (const e of st.carry || []) { if (!e || !byId(e.id)) continue; const kind = ['rec', 'hold', 'exec', 'full'].includes(e.kind) ? e.kind : 'full', o = { id: e.id, kind };
      if (kind === 'exec' || kind === 'full') { o.vid = e.vid || chosenVariant(st, e.id).id; o.mode = e.mode || st.prefs.mode; } const k = carryKey(o); if (!seen.has(k)) { seen.add(k); out.push(o); } } st.carry = out; return out; }
  function carryAdd(st, t) { st.carry = (st.carry || []).concat([{ id: t.id, kind: t.kind, vid: t.vid, mode: t.mode }]); return carryNorm(st); }
  // Nach einer tatsächlichen Bewertung: t = { id, vid, mode, rated: { rec, hold, exec } }. Eine Erkennungsfrage erledigt keine offene Ausführung.
  function carrySettle(st, t) { const r = t.rated || {}, fits = e => (!e.vid || e.vid === t.vid) && (!e.mode || e.mode === t.mode); carryNorm(st);
    st.carry = st.carry.filter(e => !(e.id === t.id && (e.kind === 'rec' ? !!r.rec : e.kind === 'hold' ? !!r.hold : e.kind === 'exec' ? !!r.exec && fits(e) : !!r.rec && !!r.exec && fits(e)))); return st.carry; }
  // Am Ende: Vorgemerktes ohne Platz kommt in die nächste Einheit. Ungespielte Zufallsaufgaben nicht.
  function sessEnd(st, s) { for (const l of s.later) carryAdd(st, { id: l.task.id, kind: l.task.kind === 'full' || !l.task.kind ? 'full' : l.task.kind }); s.later = []; const n = s.results.length, ok = s.results.filter(r => r.res === 'ok').length; return { n, ok, weak: [...new Set(s.results.filter(r => r.res !== 'ok').map(r => r.id))] }; }

  // ---------- Verwechslungen (WC-09) ----------
  const pairOf = (a, b) => PAIRS.find(p => p.includes(a) && p.includes(b) && a !== b);
  // Drei Verwechslungen in den letzten zehn Erkennungsfragen zu diesem Paar, und mindestens eine neue seit dem letzten Angebot
  function confusionDue(st, pair) { const key = pair.join('+'), rows = []; for (const id of pair) for (const h of (st.skills[skillKey(id, 'rec')] || { hist: [] }).hist) rows.push({ seq: h.seq, mixed: h.res === 'wrong' && pair.includes(h.chose) && h.chose !== id });
    rows.sort((a, b) => a.seq - b.seq); const last = rows.slice(-CFG.confusion.window), hits = last.filter(r => r.mixed), since = (st.conf[key] || 0); return hits.length >= CFG.confusion.hits && hits.some(r => r.seq > since); }
  const confusionSeen = (st, pair) => { st.conf[pair.join('+')] = st.seq; };

  // ---------- Kurztraining nach Zeit (WC-19): aktive Zeit, Uhr wird übergeben ----------
  // Stoppuhr für aktive Zeit. Mehrere Pausengründe (manuell, Seite verdeckt, anderer Bereich) überlappen, ohne doppelt zu zählen.
  const swNew = now => ({ acc: 0, t0: now, holds: [] });
  const swHold = (w, reason, now) => { if (w.holds.includes(reason)) return; if (!w.holds.length) w.acc += Math.max(0, now - w.t0); w.holds.push(reason); };
  const swRelease = (w, reason, now) => { const i = w.holds.indexOf(reason); if (i < 0) return; w.holds.splice(i, 1); if (!w.holds.length) w.t0 = now; };
  const swRead = (w, now) => w.acc + (w.holds.length ? 0 : Math.max(0, now - w.t0));
  const budgetNew = (min, now) => ({ min, ms: min * 60000, sw: swNew(now) });
  const budgetPause = (b, now, reason) => swHold(b.sw, reason || 'manual', now);
  const budgetResume = (b, now, reason) => swRelease(b.sw, reason || 'manual', now);
  const budgetLeft = (b, now) => Math.max(0, b.ms - swRead(b.sw, now));
  const budgetRunning = b => !b.sw.holds.length;
  // Inhalt je Zeitbudget. Ohne bekannte Fälle führt jede Einheit zum ersten Lernfall.
  function budgetPlan(st, min, o) { const kn = known(st), n = CFG.budgetTasks[min] || CFG.session, rng = o.rng; if (!kn.length) return { lesson: true, tasks: [], thenLesson: false };
    const cycle = make => { const out = []; let last = null, guard = 0; while (out.length < n && guard++ < 500) { const t = make(last); if (!t) break; if (t.id === last && kn.length > 1) continue; out.push(t); last = t.id; } return out; };
    carryNorm(st); const open = kinds => st.carry.filter(e => kinds.includes(e.kind)).map(e => ({ id: e.id, kind: e.kind, why: 'offen', carry: true }));
    if (min <= 2) { const w = id => statusOf(st.skills[skillKey(id, 'rec')]) === 'sicher' ? 1 : CFG.mixUnsure; return { tasks: open(['rec']).concat(cycle(() => { let r = rng() * kn.reduce((a, id) => a + w(id), 0); for (const id of kn) { r -= w(id); if (r < 0) return { id, kind: 'rec', why: 'erkennen' }; } return { id: kn[0], kind: 'rec' }; })).slice(0, n), thenLesson: false }; }
    if (min <= 5) { const day = dayOf(o.now), list = []; for (const id of kn) for (const s of caseSkills(st, id)) { if (s.status === 'na') continue; const r = st.skills[s.key], due = r && r.n && r.due && r.due <= day; if (due || s.status === 'unsicher' || s.status === 'arbeit') list.push({ id, kind: s.kind, why: due ? 'fällig' : 'unsicher' }); }
      if (list.length) { let i = 0; const order = list.slice().sort((a, b) => (a.why === 'fällig' ? 0 : 1) - (b.why === 'fällig' ? 0 : 1)); return { tasks: open(['rec', 'hold', 'exec', 'full']).concat(order, cycle(() => order[i++ % order.length])).slice(0, n), thenLesson: false }; } }
    const all = T.CASES.every(c => st.path.intro[c.id]); return { tasks: planSession(st, { now: o.now, rng, n: min >= 15 && all ? CFG.budgetTasks[10] + CFG.budgetTasks[15] : n }), thenLesson: min >= 15 && !!(st.path.cur && st.path.cur.id) }; }

  // ---------- Serien am eigenen Würfel (WC-20): Übungsvolumen, keine Erfolge für Erkennen oder Haltung ----------
  const drillNew = (vid, n, help, now) => ({ vid, n, help, count: 0, fails: 0, phase: 'prep', failed: false, at: now - CFG.tapGuard });
  // built: Würfel ist aufgebaut. next: Lösung bestätigt. fail: Fehler, neu aufbauen. Ein zweiter Tipp direkt danach wird verworfen.
  function drillAct(d, action, now) { if (now - d.at < CFG.tapGuard) return false; if (action === 'built' && d.phase === 'prep') { d.phase = 'solve'; d.failed = false; } else if (action === 'next' && d.phase === 'solve') { d.count++; d.phase = d.count >= d.n ? 'done' : 'prep'; } else if (action === 'fail' && d.phase === 'solve') { d.fails++; d.phase = 'prep'; d.failed = true; } else return false; d.at = now; return true; }
  const drillLevel = d => { const B = variant(d.vid).parts.length; return d.help === 'visible' ? 0 : d.help === 'none' ? B + 1 : Math.min(B + 1, Math.floor(d.count * (B + 2) / d.n)); };
  const drillCount = (st, d) => { st.drills[d.vid] = (st.drills[d.vid] || 0) + 1; };

  root.Coach = { CFG, UQ, rot, byId, GROUP_OF, works, stateKey, variants, variant, prepOf, startOf, holdsOf, STEPS, STEP_NAME, stepOf, classify, validTurns, rngFrom, pickOf, dayOf, addDays, isolated, randomLL, solveLL, prepsFor, generate,
    EXAMS, examNew, examCheck, features, holdWhy, diffMarks, topStickers, KEY, LEGACY, newStore, skillKey, record, STATUS, statusOf, chosenVariant, caseSkills, caseStatus, migrate, load, save, selected,
    PATH, STAGES, ORDER, known, pathStart, pathBegin, pathSkip, pathOpen, pathFrom, recallView, pathPass, examPassed, attemptPass, attemptWhy, judge, verdict, tally, tallyText, swNew, swHold, swRelease, swRead, budgetRunning, carryKey, carryNorm, carryAdd, carrySettle, sessRepeats, mixState, mixOthers, mixPots, mixPick, budgetNew, budgetPause, budgetResume, budgetLeft, budgetPlan, drillNew, drillAct, drillLevel, drillCount, agenda, taskKind, planSession, sessNew, sessNext, sessAnswer, sessEnd, PAIRS, pairOf, confusionDue, confusionSeen };
})(typeof window !== 'undefined' ? window : globalThis);
