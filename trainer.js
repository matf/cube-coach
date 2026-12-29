// Würfel-Coach: Trainer für 2-Look OLL und PLL. Oberfläche zu coachlogic.js: Geführt lernen, Freies Training, Alle Fälle, Prüfungen.
'use strict';
const K = Coach;
const TRN = { tab: 0, st: null, locked: false, run: null, task: null, timers: new Set(), raf: 0, view: { yaw: -34, pitch: 38 }, fig: null, rng: K.rngFrom(Date.now() & 0x7fffffff), keys: null, pend: null };
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (label, cls, fn) => { const b = mk('button', cls || 'btn', label); b.type = 'button'; b.onclick = fn; return b; };
const row = (...kids) => { const r = mk('div', 'row'); r.append(...kids.filter(Boolean)); return r; };
const later = (fn, ms) => { const id = setTimeout(() => { TRN.timers.delete(id); fn(); }, ms); TRN.timers.add(id); return id; };
const persist = () => { const ok = K.save(localStorage, TRN.st); if (!ok) TRN.locked = true; $('trLocked').hidden = !TRN.locked; };
const isOll = id => K.GROUP_OF[id][0] === 'o', gname = g => Trainer.GROUPS.find(x => x[0] === g)[1], cname = id => K.byId(id).name;
const secs = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
const WORST = ['ok', 'unsure', 'help', 'wrong'], worse = (a, b) => WORST.indexOf(b) > WORST.indexOf(a || 'ok') ? b : (a || 'ok');
const TURN_LABEL = { U: 'U: oben im Uhrzeigersinn', "U'": "U': oben gegen den Uhrzeigersinn", U2: 'U2: oben eine halbe Drehung' };

// Sichtbare Zeit: Pausen und Zeit im Hintergrund zählen nicht
const WATCH = { acc: 0, t0: 0, on: false, start() { this.acc = 0; this.on = true; this.t0 = performance.now(); }, stop() { if (!this.on) return this.acc; this.on = false; return this.acc += document.hidden ? 0 : performance.now() - this.t0; } };
document.addEventListener('visibilitychange', () => { if (!WATCH.on) return; if (document.hidden) WATCH.acc += performance.now() - WATCH.t0; else WATCH.t0 = performance.now(); });

// ---------- Schema von oben: obere Seite, rundherum die Seitenfarben; unten steht, wo vorn ist ----------
function drawTop(cv, cs, oll, o) { o = o || {}; const w = cv.clientWidth; if (!w) return; const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.height = Math.round(w * dpr); const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const u = w / 100, cell = 19, gap = 2.3, o0 = 48 - (cell * 3 + gap * 2) / 2, bar = 6, marks = o.marks, col = k => oll ? (k === 'U' ? HEX.Y : '#44546a') : HEX[STD[k]];
  const rr = (x, y, a, b, r, fill, on) => { c.beginPath(); c.roundRect(x * u, y * u, a * u, b * u, r * u); c.globalAlpha = marks && !on ? .28 : 1; c.fillStyle = fill; c.fill(); c.globalAlpha = 1; if (marks && on) { c.lineWidth = 1.6 * u; c.strokeStyle = '#fff'; c.stroke(); } };
  c.beginPath(); c.roundRect(0, 0, w, w, 12 * u); c.fillStyle = '#10243a'; c.fill();
  for (const q of cs) { if (q.p[1] !== 1) continue; const x = o0 + (q.p[0] + 1) * (cell + gap), y = o0 + (q.p[2] + 1) * (cell + gap);
    for (const f of q.f) { if (!f.k) continue; const on = marks && marks.has(q.p[0] + ',' + q.p[2] + ':' + f.n.join(','));
      if (f.n[1] === 1) rr(x, y, cell, cell, 3.5, col(f.k), on); else if (f.n[2]) rr(x, f.n[2] < 0 ? o0 - gap - bar : o0 + 3 * cell + 3 * gap, cell, bar, 2, col(f.k), on); else rr(f.n[0] < 0 ? o0 - gap - bar : o0 + 3 * cell + 3 * gap, y, bar, cell, 2, col(f.k), on); } }
  if (!o.plain) { c.fillStyle = '#ffffffcc'; c.font = '600 ' + 6.2 * u + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('▼ vorn', 50 * u, 97 * u); } }
const cubeColor = oll => (q, f) => !f.k ? null : oll ? (q.p[1] === 1 ? (f.k === 'U' ? HEX.Y : '#7d8fa3') : C.kind(q.h) === 1 ? HEX[STD[f.k]] : GREY) : HEX[STD[f.k]];

// ---------- Figur: Schema oder 3D-Würfel. Ziehen dreht nur die Ansicht, nie den Würfel selbst. ----------
function showFig(cs, oll, o) { TRN.fig = Object.assign({ cs, oll }, o); drawFig(); }
function drawFig() { const f = TRN.fig; if (!f || $('trTask').hidden) return; const three = TRN.st.prefs.three; $('trSchema').hidden = three; $('trCubeBox').hidden = !three; $('trView').textContent = three ? 'Als Schema zeigen' : 'Als Würfel zeigen'; $('trViewReset').hidden = !three;
  if (three) drawCube($('trCube'), f.cs, { yaw: TRN.view.yaw, pitch: TRN.view.pitch, zoom: .98, turn: f.turn, color: cubeColor(f.oll) }); else drawTop($('trSchema'), f.cs, f.oll, { marks: f.marks }); }

// ---------- Gegliederte Folge mit Verdecken (Stufe 3) und Markierung des aktuellen Zugs ----------
function strip(parts, o) { o = o || {}; const box = mk('div', 'parts'); let i = 0;
  parts.forEach(([label, mv, b], bi) => { const list = C.seq(mv), hidden = o.hiddenFrom != null && bi >= o.hiddenFrom, p = mk('span', 'part' + (b && !hidden ? ' block' + partKind(label) : '') + (o.curBlock === bi ? ' cur' : '')), r = mk('span', 'pm'); let open = false;
    for (const m of list) { const done = o.done != null && i < o.done, show = done || (!hidden && !o.blind) || (o.reveal != null && i < o.reveal), s = mk('code', show ? (o.curMove === i ? 'cur' : '') : 'todo', show ? m : '·'); if (!show) open = true; r.append(s); i++; }
    p.append(r); if (label && !open) p.append(mk('small', '', label)); box.append(p); }); return box; }
const NOTATION = "R, U, F, D, L: diese Seite im Uhrzeigersinn, wenn du auf sie schaust. Strich ('): zurückdrehen. 2: halbe Drehung. r = Rw: rechte und mittlere Ebene zusammen. f = Fw: vordere und mittlere Ebene zusammen. M: nur die mittlere Ebene, in dieselbe Richtung wie L.";
const notation = () => { const d = mk('details', 'legend'); d.append(mk('summary', '', 'Notation'), mk('p', '', NOTATION)); return d; };

// ---------- Wiedergabe (WC-03): Abspielen, Pause, Einzelschritt, Block oder ganze Folge wiederholen, drei Tempi ----------
const PL = { on: false, moves: [], states: [], bounds: [], i: 0, t0: 0, playing: false, loop: 'all', from: 0, to: 0, box: null, parts: null, phys: false,
  load(cs, parts, box, phys) { this.stop(); this.parts = parts; this.moves = C.seq(parts.map(p => p[1]).join(' ')); this.states = [C.clone(cs)]; for (const m of this.moves) this.states.push(C.turn(C.clone(this.states.at(-1)), m));
    this.bounds = []; let n = 0; for (const p of parts) { const l = C.seq(p[1]).length; this.bounds.push([n, n + l]); n += l; } this.i = 0; this.from = 0; this.to = this.moves.length; this.loop = 'all'; this.box = box; this.phys = phys; this.on = true; this.ui(); this.show(); },
  block() { return Math.max(0, this.bounds.findIndex(b => this.i < b[1])); },
  dur() { return 620 / (TRN.st.prefs.speed || 1); },
  show(turn) { showFig(this.states[this.i], TRN.fig.oll, { turn }); },
  ui() { const b = this.box; if (!b) return; const od = b.querySelector('details'); if (od) this.legend = od.open; b.textContent = ''; const bi = this.block(), end = this.i >= this.to;
    b.append(strip(this.parts, { curBlock: end ? -1 : bi, curMove: end ? -1 : this.i }));
    b.append(mk('p', 'plnow', end ? 'Abschnitt fertig.' : 'Block ' + (bi + 1) + ' von ' + this.bounds.length + (this.parts[bi][0] ? ' (' + this.parts[bi][0] + ')' : '') + ' · Zug ' + this.moves[this.i] + ': ' + moveText(this.moves[this.i])));
    b.append(row(btn(this.playing ? '⏸ Pause' : '▶ Abspielen', 'btn main', () => this.playing ? this.pause() : this.play()), btn('Einzelschritt', 'btn', () => { this.pause(); this.step(); }), btn('Block wiederholen', 'btn', () => this.repeat('block')), btn('Ganze Folge wiederholen', 'btn', () => this.repeat('all'))));
    const sp = mk('div', 'row speeds'); sp.setAttribute('role', 'group'); sp.setAttribute('aria-label', 'Tempo'); for (const [name, v] of K.CFG.speeds) { const x = btn(name, 'btn small', () => { TRN.st.prefs.speed = v; persist(); this.ui(); }); x.setAttribute('aria-pressed', (TRN.st.prefs.speed || 1) === v); sp.append(x); } b.append(sp);
    if (this.phys && this.i > this.from) b.append(mk('p', 'muted', 'Am eigenen Würfel vor dem Wiederholen zurückdrehen: ' + C.inv(this.moves.slice(this.from, this.i).join(' ')).join(' ')));
    const nd = notation(); nd.open = !!this.legend; b.append(nd); },
  repeat(kind) { this.pause(); if (kind === 'block') { let bi = this.loop === 'block' && this.i >= this.to ? this.bounds.findIndex(b => b[0] === this.from) : this.bounds.findIndex(b => this.i >= b[0] && this.i < b[1]); if (bi < 0) bi = this.bounds.length - 1; [this.from, this.to] = this.bounds[bi]; } else { this.from = 0; this.to = this.moves.length; } this.loop = kind; this.i = this.from; this.show(); this.play(); },
  play() { if (this.i >= this.to) this.i = this.from; this.playing = true; this.t0 = performance.now(); this.ui(); this.tick(); },
  pause() { this.playing = false; cancelAnimationFrame(TRN.raf); TRN.raf = 0; if (this.on) { this.show(); this.ui(); } },
  step() { if (this.i >= this.to) this.i = this.from; else this.i++; this.show(); this.ui(); },
  tick() { if (!this.playing || !this.on) return; const f = (performance.now() - this.t0) / this.dur();
    if (f >= 1) { this.i++; this.t0 = performance.now(); this.show(); this.ui(); if (this.i >= this.to) { this.playing = false; this.ui(); return; } }
    else if (!REDUCED) { const mv = C.parse(this.moves[this.i]), e = f * f * (3 - 2 * f); this.show({ a: mv.a, ls: mv.ls, ang: mv.q * Math.PI / 2 * e }); }
    TRN.raf = requestAnimationFrame(() => this.tick()); },
  stop() { this.on = false; this.playing = false; this.box = null; cancelAnimationFrame(TRN.raf); TRN.raf = 0; } };

// ---------- Aufgabe: ein Würfelzustand für Erkennen, Haltung und Ausführen (WC-06) ----------
// o: { id, src, kind: full|rec|hold|exec, named, mixed, real, stage, level, options, onDone }
function newTask(o) { const st = TRN.st, v = K.chosenVariant(st, o.id), g = K.GROUP_OF[o.id]; let cs, prep = null;
  if (o.real) { const gen = K.generate(g, TRN.rng, o.id); cs = gen.cs; }
  else { const holds = K.holdsOf(v), k = o.lage != null ? o.lage : o.kind === 'exec' ? K.pickOf(TRN.rng, holds) : Math.floor(TRN.rng() * 4), iso = K.isolated(v, k); cs = iso.cs; prep = K.prepOf(v); o = Object.assign({}, o, { lage: k }); }
  return Object.assign({ kind: 'full', src: 'free' }, o, { v, group: g, cs0: C.clone(cs), cs: C.clone(cs), prep0: prep, res: {}, worst: null, turned: 0, phase: '', mode: st.prefs.mode }); }
function startTask(t) { stopAll(); TRN.task = t; $('trHome').hidden = true; $('trTask').hidden = false; TRN.view = { yaw: -34, pitch: 38 };
  t.phase = t.stage === 1 ? 'understand' : t.stage === 2 ? 'follow' : t.kind === 'hold' || (t.kind === 'full' && t.named) ? 'hold' : t.kind === 'exec' ? 'exec' : 'rec'; renderTask(); $('trTask').scrollIntoView({ block: 'nearest' }); }
const restartTask = () => { const t = TRN.task; t.cs = C.clone(t.cs0); t.turned = 0; t.x = null; startTask(t); };
function mark(t, kind, res, extra) { if (t.res[kind]) return; t.res[kind] = res; t.worst = worse(t.worst, res); const key = kind === 'exec' ? K.skillKey(t.id, 'exec', t.v.id, t.mode) : K.skillKey(t.id, kind); K.record(TRN.st, key, Object.assign({ res }, extra), Date.now()); persist(); }
function head(t, sub) { const p = $('trPanel'); p.textContent = ''; if (t.head) p.append(mk('p', 'kick', t.head)); else p.append(mk('p', 'kick', t.mixed && !t.res.rec && t.kind !== 'hold' && t.kind !== 'exec' ? 'Letzte Ebene' : gname(t.group))); if (sub) p.append(mk('h3', '', sub)); return p; }
function renderTask() { const t = TRN.task; PL.stop(); ({ understand: rUnderstand, follow: rFollow, rec: rRec, hold: rHold, exec: rExec, done: rDone })[t.phase](t); }
function finishTask(t) { t.phase = 'done'; renderTask(); }
function rDone(t) { const p = head(t, t.named || t.res.rec ? cname(t.id) : 'Fertig'); showFig(t.cs, isOll(t.id));
  const txt = { ok: 'Ohne Hilfe gelöst.', unsure: 'Gelöst, aber noch nicht sicher.', help: 'Mit Hilfe gelöst.', wrong: 'Noch nicht geschafft.' }[t.worst || 'ok']; p.append(mk('p', 'msg ' + (t.worst === 'wrong' ? 'bad' : 'good'), txt));
  p.append(row(btn(t.src === 'free' || t.src === 'direct' ? 'Nächster Fall ▶' : 'Weiter ▶', 'btn main big', () => t.onDone(t)), btn('Denselben Fall nochmals', 'btn', restartTask), btn('Zur Übersicht', 'btn', () => closeTask())));
  if (TRN.st.prefs.auto && t.src === 'free' && t.worst === 'ok') later(() => { if (TRN.task === t && t.phase === 'done') t.onDone(t); }, 1200); }

// Stufe 1: Merkmal und Ziel verstehen
function rUnderstand(t) { const feats = K.features(t.cs, t.group), after = C.apply(C.clone(t.cs), t.v.alg); t.x = t.x || { i: 0 }; const x = t.x, p = head(t, cname(t.id)), n = feats.length, oll = isOll(t.id);
  if (t.lead) p.append(mk('p', 'memo lead', t.lead));
  if (x.i < n) { showFig(t.cs, oll, { marks: new Set(feats[x.i].marks) }); p.append(mk('p', 'ltext', feats[x.i].text), mk('p', 'muted', 'Merkmal ' + (x.i + 1) + ' von ' + n + '. Die übrigen Aufkleber sind abgedunkelt.')); p.append(row(btn('Weiter ▶', 'btn main big', () => { x.i++; renderTask(); }))); }
  else if (x.i === n) { showFig(t.cs, oll); p.append(mk('p', 'ltext', t.v.hint), mk('p', 'muted', 'So sieht der Fall vorher aus.')); p.append(row(btn('Nachher zeigen ▶', 'btn main big', () => { x.i++; renderTask(); }), btn('◀ Merkmale nochmals', 'btn', () => { x.i = 0; renderTask(); }))); }
  else { showFig(after, oll); p.append(mk('p', 'ltext', 'Das Ziel: ' + { ollE: 'Alle vier Kanten zeigen Gelb nach oben.', ollC: 'Die ganze Oberseite ist gelb.', pllC: 'Alle Ecken stehen richtig zueinander: jede Seite hat Scheinwerfer.', pllE: 'Die letzte Ebene ist gelöst.' }[t.group]), strip(t.v.parts), mk('p', 'memo', t.v.memo)); p.append(row(btn('Verstanden ▶', 'btn main big', () => t.onDone(t)), btn('◀ Vorher', 'btn', () => { x.i = n; renderTask(); }))); }
  p.append(row(btn('Zur Übersicht', 'btn', () => closeTask()))); }

// Stufe 2: Mitdrehen mit Wiedergabe
function rFollow(t) { const p = head(t, cname(t.id) + ': Mitdrehen'), phys = t.mode === 'phys'; showFig(t.cs, isOll(t.id));
  p.append(mk('p', 'ltext', t.v.hint)); if (phys) p.append(mk('p', 'msg', 'Mein Würfel: Dreh am gelösten Würfel zuerst ' + prepText(t) + '. Dann liegt dieser Fall vor dir. Dreh danach Zug für Zug mit.'));
  p.append(mk('p', 'memo', t.v.memo)); const box = mk('div', 'player'); p.append(box); PL.load(t.cs, t.v.parts, box, phys);
  p.append(row(btn('Durchgang geschafft ▶', 'btn main big', () => { t.worst = 'ok'; t.onDone(t); }), btn('Zur Übersicht', 'btn', () => closeTask()))); }

// Erkennen
function rRec(t) { if (t.res.rec) { t.phase = t.kind === 'rec' ? 'done' : 'hold'; return renderTask(); } const opts = t.options || Trainer.CASES.filter(c => c.group === t.group).map(c => c.id), p = head(t, 'Welcher Fall ist das?'), oll = isOll(t.id); showFig(t.cs, oll);
  const box = mk('div', 'opts tropts'), fb = mk('p', 'msg'); fb.hidden = true; const next = mk('div'); p.append(box, fb, next); WATCH.start();
  for (const id of opts) { const b = btn(cname(id), 'opt', () => { if (t.res.rec) return; next.textContent = ''; const ms = WATCH.stop(), ok = id === t.id; mark(t, 'rec', ok ? 'ok' : 'wrong', { ms, chose: ok ? '' : id });
      box.querySelectorAll('button').forEach(x => { x.disabled = true; if (x.dataset.id === t.id) x.classList.add('yes'); }); if (!ok) b.classList.add('no');
      const feats = K.features(t.cs, t.group); fb.hidden = false; fb.className = 'msg ' + (ok ? 'good' : 'bad'); fb.textContent = (ok ? 'Richtig in ' + secs(ms) + '. ' : 'Das ist ' + cname(t.id) + '. ' + feats.map(f => f.text).join(' ') + ' ') + t.v.hint;
      if (!ok) showFig(t.cs, oll, { marks: new Set(feats.flatMap(f => f.marks)) });
      const go = () => { t.phase = t.kind === 'rec' ? 'done' : 'hold'; if (t.kind === 'rec') return t.onDone(t); renderTask(); };
      const pair = !ok && K.pairOf(t.id, id), offer = pair && t.src !== 'compare' && K.confusionDue(TRN.st, pair);
      if (offer) { K.confusionSeen(TRN.st, pair); persist(); next.append(mk('p', 'msg', 'Du hast ' + cname(pair[0]) + ' und ' + cname(pair[1]) + ' mehrmals verwechselt. Willst du die beiden kurz nebeneinander vergleichen?'), row(btn('Vergleichen', 'btn main', () => startCompare(pair, () => { TRN.task = t; $('trHome').hidden = true; $('trTask').hidden = false; go(); })), btn('Überspringen', 'btn', () => { next.textContent = ''; after(); }))); }
      else after();
      function after() { if (t.kind === 'rec') next.append(row(btn('Weiter ▶', 'btn main big', go), btn('Zur Übersicht', 'btn', () => closeTask())));
        else if (t.src === 'free') next.append(row(btn('Diesen Fall üben', 'btn main big', go), btn('Nächster Fall ▶', 'btn', () => t.onDone(t, true)), btn('Zur Übersicht', 'btn', () => closeTask())));
        else next.append(row(btn('Weiter: ausrichten und lösen ▶', 'btn main big', go), btn('Zur Übersicht', 'btn', () => closeTask())));
        if (TRN.st.prefs.auto && t.src === 'free' && ok && t.kind === 'rec') later(go, 1000); } }); b.dataset.id = id; box.append(b); }
  p.append(mk('p', 'muted', 'Die Zeit läuft bis zu deiner ersten Antwort.')); if (!t.res.rec) next.append(row(btn('Zur Übersicht', 'btn', () => closeTask()))); }

// Haltung: obere Ebene logisch drehen, dann «So starten»
function rHold(t) { const valid = K.validTurns(t.cs, t.v), oll = isOll(t.id); if (valid.length === 4) { t.phase = t.kind === 'hold' ? 'done' : 'exec'; if (t.kind === 'hold') return t.onDone(t); return renderTask(); }
  const p = head(t, cname(t.id) + ': Wie halten?'); showFig(t.cs, oll); t.x = t.x && t.x.hold ? t.x : { hold: 1, tried: false };
  p.append(mk('p', 'ltext', 'Dreh die obere Ebene, bis du loslegen kannst. Dann tippe «So starten». Am 3D-Würfel ziehen ändert nur die Ansicht.'));
  const fb = mk('p', 'msg'); fb.hidden = true; const turn = u => { C.apply(t.cs, u); t.turned = (t.turned + K.UQ.indexOf(u)) % 4; showFig(t.cs, oll); pics(); };
  const check = () => { const ok = K.validTurns(t.cs, t.v).includes(0); mark(t, 'hold', ok ? 'ok' : 'wrong'); fb.hidden = false; fb.className = 'msg ' + (ok ? 'good' : 'bad');
    if (ok) { fb.textContent = 'Genau so. ' + t.v.hint; acts.textContent = ''; pbox.querySelectorAll('button').forEach(x => { x.disabled = true; }); plabel.hidden = true; acts.append(row(btn(t.kind === 'hold' ? 'Weiter ▶' : 'Weiter: lösen ▶', 'btn main big', () => { t.phase = t.kind === 'hold' ? 'done' : 'exec'; t.kind === 'hold' ? t.onDone(t) : renderTask(); }))); }
    else { fb.textContent = 'So passt der Algorithmus nicht. ' + K.holdWhy(t.cs, t.v); showFig(t.cs, oll, { marks: new Set(K.features(t.cs, t.group).flatMap(f => f.marks)) }); } };
  const acts = mk('div'), tb = mk('div', 'row turns'); tb.setAttribute('role', 'group'); tb.setAttribute('aria-label', 'Obere Ebene drehen'); for (const u of ['U', "U'", 'U2']) { const b = btn(u, 'btn key', () => turn(u)); b.setAttribute('aria-label', TURN_LABEL[u]); b.title = TURN_LABEL[u]; tb.append(b); }
  acts.append(tb, row(btn('So starten', 'btn main big', check)));
  const pbox = mk('div', 'trhold'), plabel = mk('p', 'muted', 'Oder tippe direkt auf die richtige Lage:');
  function pics() { pbox.textContent = ''; const seen = new Map(); for (let k = 0; k < 4; k++) { const w = K.rot(t.cs, k), key = K.topStickers(w).map(s => s.key + (oll ? s.f.k === 'U' : s.f.k)).sort().join(); if (!seen.has(key)) seen.set(key, k); }
    for (const k of seen.values()) { const b = mk('button'), cv = mk('canvas'); b.type = 'button'; b.setAttribute('aria-label', k ? 'Lage nach ' + TURN_LABEL[K.UQ[k]] : 'Lage wie jetzt'); b.append(cv); b.onclick = () => { if (k) turn(K.UQ[k]); check(); }; pbox.append(b); drawTop(cv, K.rot(t.cs, k), oll, { plain: false }); } }
  p.append(acts, fb, plabel, pbox, row(btn('Richtig hinlegen lassen', 'btn', () => { const v = K.validTurns(t.cs, t.v); mark(t, 'hold', 'help'); if (v[0]) turn(K.UQ[v[0]]); check(); }), btn('Neustart', 'btn', restartTask), btn('Zur Übersicht', 'btn', () => closeTask()))); pics(); }

// Vorbereitung am eigenen Würfel: führt vom gelösten Würfel genau zum gezeigten Zustand
function preps(t) { if (t.prep0 != null) return [[t.prep0, K.UQ[(t.lage + t.turned) % 4]].filter(Boolean).join(' ')]; return K.prepsFor(t.x && t.x.start ? t.x.start : t.cs); }
const prepText = t => { const l = preps(t); return l[(t.prepIx || 0) % l.length] || ''; };

// Ausführen: virtuell eingeben oder am eigenen Würfel drehen
function rExec(t) { const valid = K.validTurns(t.cs, t.v); if (!valid.includes(0)) { C.apply(t.cs, K.UQ[valid[0]]); t.turned = (t.turned + valid[0]) % 4; }
  t.x = t.x && t.x.exec ? t.x : { exec: 1, start: C.clone(t.cs), cs: C.clone(t.cs), done: [], errors: 0, tips: 0, shown: false, ready: false, t0: 0, fin: false }; (t.mode === 'phys' ? rPhys : rVirt)(t); }
function execResult(t) { const x = t.x; return x.shown || x.tips ? 'help' : x.errors ? 'unsure' : 'ok'; }
function rVirt(t) { const x = t.x, alg = C.seq(t.v.alg), parts = t.v.parts, oll = isOll(t.id), named = t.named || t.res.rec || !t.mixed, p = head(t, named ? cname(t.id) + ': Züge' : 'Löse diesen Fall'); showFig(x.cs, oll);
  const rv = t.stage === 3 ? K.recallView(parts, t.level || 0) : t.stage === 2 ? { hiddenFrom: parts.length, slots: true } : { hiddenFrom: 0, slots: !t.mixed };
  if (named) p.append(mk('p', 'ltext', t.v.hint)); const line = mk('div', 'trline'), fb = mk('p', 'msg'), tip = mk('p', 'msg'); fb.hidden = tip.hidden = true;
  const draw = () => { line.textContent = ''; if (x.shown || x.fin) line.append(strip(parts), mk('p', 'memo', t.v.memo)); else if (rv.slots) line.append(strip(parts, { hiddenFrom: rv.hiddenFrom, done: x.done.length, reveal: x.rev })); else line.append(mk('p', 'entered', x.done.length ? x.done.join(' ') : 'Noch kein Zug eingegeben.')); };
  const enter = mv => { if (x.fin) return; if (alg[x.done.length] !== mv) { x.errors++; kp.classList.remove('bad'); void kp.offsetWidth; kp.classList.add('bad'); fb.hidden = false; fb.className = 'msg bad'; fb.textContent = mv + ' passt hier nicht: ' + moveText(mv) + '. Der Würfel bleibt, wie er ist. Versuch es nochmals oder hol dir einen Tipp.'; return; }
    fb.hidden = true; const from = C.clone(x.cs); x.done.push(mv); C.turn(x.cs, mv); animate(from, mv, x.cs, oll); if (x.done.length === alg.length) { x.fin = true; const res = execResult(t); mark(t, 'exec', res, { help: x.tips + (x.shown ? 1 : 0) }); t.cs = C.clone(x.cs); later(() => { if (TRN.task === t) finishTask(t); }, REDUCED ? 300 : 700); } draw(); };
  TRN.keys = enter; const fams = t.mixed ? 'RUFDLMrf'.split('') : 'RUFDLMrf'.split('').filter(f => f === 'U' || alg.some(m => m[0] === f)), kp = keypad(fams, enter);
  const bi = () => { let n = 0; for (let i = 0; i < parts.length; i++) { n += C.seq(parts[i][1]).length; if (n > x.done.length) return i; } return parts.length - 1; };
  p.append(line, kp, fb, tip, row(btn('Tipp', 'btn', () => { const i = bi(), b = parts[i], start = parts.slice(0, i).reduce((a, q) => a + C.seq(q[1]).length, 0); x.tips++; tip.hidden = false; tip.className = 'msg';
      if (x.tips % 2 === 1) tip.textContent = b[0] ? 'Der nächste Block heisst: ' + b[0] + '.' : 'Merke: ' + t.v.memo; else { tip.textContent = 'Die nächsten Züge: ' + alg.slice(x.done.length, start + C.seq(b[1]).length).join(' ') + '. Gib sie selbst ein.'; } }),
    btn('Lösung zeigen', 'btn', () => { x.shown = true; draw(); }), btn('Von vorn', 'btn', () => { x.cs = C.clone(x.start); x.done = []; showFig(x.cs, oll); draw(); }), btn('Zur Übersicht', 'btn', () => closeTask())), notation()); draw(); }
function keypad(fams, enter) { const k = mk('div', 'keys'); k.setAttribute('role', 'group'); k.setAttribute('aria-label', 'Züge eingeben'); k.style.setProperty('--n', fams.length); for (const suf of ['', "'", '2']) for (const f of fams) { const b = btn(f + suf, '', () => enter(f + suf)); b.title = moveText(f + suf); b.setAttribute('aria-label', f + suf + ': ' + moveText(f + suf)); k.append(b); } return k; }
function animate(from, mv, to, oll) { cancelAnimationFrame(TRN.raf); if (REDUCED || !TRN.st.prefs.three) return showFig(to, oll); const t0 = performance.now(), p = C.parse(mv), task = TRN.task, run = TRN.run;
  const f = () => { if (TRN.task !== task || TRN.run !== run) return; const k = Math.min(1, (performance.now() - t0) / 170); if (k >= 1) return showFig(to, oll); showFig(from, oll, { turn: { a: p.a, ls: p.ls, ang: p.q * Math.PI / 2 * k * k * (3 - 2 * k) } }); TRN.raf = requestAnimationFrame(f); }; f(); }
function rPhys(t) { const x = t.x, oll = isOll(t.id), named = t.named || t.res.rec || !t.mixed, p = head(t, named ? cname(t.id) + ': am eigenen Würfel' : 'Löse diesen Fall am eigenen Würfel'); showFig(x.start, oll);
  if (!x.ready) { p.append(mk('p', 'ltext', 'Ausgangshaltung: Gelb oben, Grün vorn. Dreh am gelösten Würfel:'), mk('p', 'prep', prepText(t)), mk('p', 'muted', 'Kontrollbild: So muss dein Würfel von oben aussehen.' + (x.again ? ' Die Folge gilt nur ab dem gelösten Würfel: Löse ihn zuerst, sonst entsteht ein anderer Fall.' : '')));
    p.append(row(btn('Bereit', 'btn main big', () => { x.ready = true; x.t0 = performance.now(); renderTask(); }), preps(t).length > 1 ? btn('Andere Vorbereitung', 'btn', () => { t.prepIx = (t.prepIx || 0) + 1; renderTask(); }) : null, btn('Zur Übersicht', 'btn', () => closeTask())), notation()); return; }
  if (named) p.append(mk('p', 'ltext', t.v.hint)); const clock = mk('p', 'clock'); if (TRN.st.prefs.timer) { p.append(clock); const tick = () => { if (TRN.task !== t || !t.x || t.x !== x || x.fin) return; clock.textContent = secs(performance.now() - x.t0); later(tick, 100); }; tick(); }
  const sol = mk('div', 'player'); p.append(sol); if (x.shown) PL.load(x.start, t.v.parts, sol, true);
  p.append(mk('p', 'ltext', 'Wie ging es?')); const rate = mk('div', 'row rate'); for (const [label, res] of [['Nicht geschafft', 'wrong'], ['Mit Hilfe', 'help'], ['Geschafft', 'unsure'], ['Flüssig', 'ok']]) { const b = btn(label, 'btn', () => { x.fin = true; mark(t, 'exec', res, { ms: performance.now() - x.t0, help: x.shown ? 1 : 0 }); t.cs = C.apply(C.clone(x.start), t.v.alg); finishTask(t); }); if (x.shown && (res === 'unsure' || res === 'ok')) b.disabled = true; rate.append(b); }
  p.append(rate, mk('p', 'muted', 'Selbstauskunft: Die App sieht deinen Würfel nicht und übernimmt deine Einschätzung.' + (x.shown ? ' Nach gezeigter Lösung zählt der Versuch höchstens als «Mit Hilfe».' : '')));
  p.append(row(x.shown ? null : btn('Lösung zeigen', 'btn', () => { x.shown = true; renderTask(); }), btn('Vorbereitung wiederholen', 'btn', () => { x.ready = false; x.again = true; renderTask(); }), btn('Zur Übersicht', 'btn', () => closeTask())), mk('p', 'muted', 'Verdreht? Mit «Vorbereitung wiederholen» baust du die Aufgabe ohne Wertung neu auf.')); }

// ---------- Vergleich zweier Fälle (WC-09) ----------
function startCompare(pair, back) { stopAll(); TRN.task = null; $('trTask').hidden = true; const home = $('trHome'); home.hidden = false; home.textContent = ''; const marks = new Set(K.diffMarks(pair[0], pair[1]));
  home.append(mk('h3', '', 'Vergleich: ' + cname(pair[0]) + ' und ' + cname(pair[1])), mk('p', 'ltext', 'Beide Fälle in ihrer Startlage. Hell sind nur die Aufkleber, in denen sie sich unterscheiden.')); const g = mk('div', 'cmp');
  for (const id of pair) { const c = mk('div', 'cmpitem'), cv = mk('canvas'); c.append(cv, mk('b', '', cname(id)), mk('p', '', K.chosenVariant(TRN.st, id).hint)); g.append(c); later(() => drawTop(cv, K.startOf(K.chosenVariant(TRN.st, id)), isOll(id), { marks }), 0); } home.append(g);
  const order = []; for (let i = 0; i < K.CFG.confusion.tasks; i++) order.push(pair[i < 2 ? i : Math.floor(TRN.rng() * 2)]); order.sort(() => TRN.rng() - .5); if (!order.includes(pair[0])) order[0] = pair[0]; if (!order.includes(pair[1])) order[1] = pair[1];
  let i = 0, right = 0; const next = () => { if (i >= order.length) { stopAll(); TRN.task = null; $('trTask').hidden = true; home.hidden = false; home.textContent = ''; home.append(mk('h3', '', 'Vergleich fertig'), mk('p', 'msg good', right + ' von ' + order.length + ' richtig erkannt.'), row(btn('Weiter ▶', 'btn main big', back))); K.confusionSeen(TRN.st, pair); persist(); return; }
    const id = order[i++]; startTask(newTask({ id, src: 'compare', kind: 'rec', options: pair, head: 'Vergleich ' + i + ' von ' + order.length, onDone: t => { if (t.res.rec === 'ok') right++; next(); } })); };
  home.append(row(btn('Los: ' + order.length + ' Aufgaben ▶', 'btn main big', next), btn('Überspringen', 'btn', back))); }

// ---------- Prüfung (WC-11): Schritt, Fall, Haltung und Algorithmus selbst wählen ----------
function startExam(type, back) { stopAll(); const cs = K.examNew(type, TRN.rng), e = { type, back, start: C.clone(cs), cs, stepStart: C.clone(cs), moves: [], fails: 0, tips: 0, log: [], mode: TRN.st.prefs.mode, ready: false, prepIx: 0, shown: false }; TRN.run = e; TRN.task = null; $('trHome').hidden = true; $('trTask').hidden = false; rExam(e); }
function rExam(e) { const p = $('trPanel'), X = K.EXAMS[e.type]; p.textContent = ''; p.append(mk('p', 'kick', 'Prüfung'), mk('h3', '', X.name)); showFig(e.mode === 'phys' ? e.start : e.cs, false); if (e.note) { p.append(mk('p', 'msg good', e.note)); e.note = ''; }
  const fb = mk('p', 'msg'); fb.hidden = true; const quit = btn('Abbrechen', 'btn', () => e.back());
  if (e.mode === 'phys') { if (!e.ready) { const ps = K.prepsFor(e.start); p.append(mk('p', 'ltext', 'Ausgangshaltung: Gelb oben, Grün vorn. Dreh am gelösten Würfel:'), mk('p', 'prep', ps[e.prepIx % ps.length]), mk('p', 'muted', 'Kontrollbild: So muss dein Würfel von oben aussehen. Die Folge gilt nur ab dem gelösten Würfel.'), row(btn('Bereit', 'btn main big', () => { e.ready = true; rExam(e); }), ps.length > 1 ? btn('Andere Vorbereitung', 'btn', () => { e.prepIx++; rExam(e); }) : null, quit)); return; }
    const target = e.type === 'oll' ? (() => { const w = C.clone(e.start); for (const s of K.solveLL(w)) { if (s.step[0] !== 'o') break; C.apply(w, s.moves); } return w; })() : C.fresh();
    p.append(mk('p', 'ltext', 'Löse jetzt am eigenen Würfel: ' + (e.type === 'oll' ? 'bis oben alles gelb ist.' : 'bis der Würfel gelöst ist.') + ' Entscheide selbst über Schritt, Fall, Haltung und Algorithmus.')); if (e.shown) { showFig(target, false); p.append(mk('p', 'muted', 'Erwarteter Zustand zum Vergleich.' + (e.type === 'oll' ? ' Die Seitenfarben dürfen abweichen.' : ''))); }
    const rate = mk('div', 'row rate'); for (const [label, res] of [['Nicht geschafft', 'wrong'], ['Mit Hilfe', 'help'], ['Geschafft', 'unsure'], ['Flüssig', 'ok']]) rate.append(btn(label, 'btn', () => examEnd(e, res !== 'wrong' && res !== 'help', res)));
    p.append(rate, mk('p', 'muted', 'Selbsteinschätzung: Die App sieht deinen Würfel nicht.'), row(btn(e.shown ? 'Ausgangslage zeigen' : 'Erwarteten Zustand zeigen', 'btn', () => { e.shown = !e.shown; rExam(e); }), btn('Neu vorbereiten', 'btn', () => { e.ready = false; e.shown = false; rExam(e); }), quit)); return; }
  p.append(mk('p', 'ltext', 'Gib deine Züge ein und tippe nach jedem Schritt auf «Prüfen». Hier zählt nur das Ergebnis am Würfel, nicht die genaue Zugfolge. Im Training zum Auswendiglernen zählt dagegen die genaue Folge.'));
  const line = mk('p', 'entered', e.moves.length ? e.moves.join(' ') : 'Noch kein Zug eingegeben.'); const enter = mv => { const from = C.clone(e.cs); e.moves.push(mv); C.turn(e.cs, mv); line.textContent = e.moves.join(' '); animate(from, mv, e.cs, false); fb.hidden = true; }; TRN.keys = enter;
  const check = () => { if (!e.moves.length) { fb.hidden = false; fb.className = 'msg'; fb.textContent = 'Gib zuerst Züge ein.'; return; } const r = K.examCheck(e.stepStart, e.cs, e.type); fb.hidden = false;
    if (!r.ok) { e.fails++; if (!e.first) e.first = r.step; const info = K.classify(e.stepStart); fb.className = 'msg bad'; fb.textContent = r.why + ' Erster Fehler bei: ' + K.STEP_NAME[e.first] + '.'; acts.textContent = ''; acts.append(row(btn('Diesen Schritt wiederholen', 'btn main', () => { e.cs = C.clone(e.stepStart); e.moves = []; rExam(e); }), info && info.id ? btn('Fall gezielt üben: ' + cname(info.id), 'btn', () => directStart(info.id, () => e.back())) : null)); return; }
    e.log.push(r.step); e.stepStart = C.clone(e.cs); e.moves = []; if (r.done) return examEnd(e, !e.fails && !e.tips, e.fails || e.tips ? 'help' : 'ok');
    e.note = 'Schritt geschafft: ' + K.STEP_NAME[r.step] + '.' + (r.skipped.length ? ' Übersprungen, weil schon fertig: ' + r.skipped.map(x => K.STEP_NAME[x]).join(', ') + '.' : '') + ' Weiter mit dem nächsten Schritt.'; rExam(e); };
  const acts = mk('div'); p.append(line, keypad('RUFDLMrf'.split(''), enter), fb, acts, row(btn('Prüfen', 'btn main big', check), btn('Rückgängig', 'btn', () => { const m = e.moves.pop(); if (m) { C.apply(e.cs, C.inv(m).join(' ')); rExam(e); } }), btn('Schritt neu', 'btn', () => { e.cs = C.clone(e.stepStart); e.moves = []; rExam(e); }),
    btn('Tipp', 'btn', () => { e.tips++; const info = K.classify(e.stepStart); fb.hidden = false; fb.className = 'msg'; fb.textContent = 'Jetzt nötig: ' + K.STEP_NAME[info.step] + (info.id ? ', Fall ' + cname(info.id) + '. ' + K.chosenVariant(TRN.st, info.id).hint : info.step === 'auf' ? '. Nur noch die obere Ebene drehen.' : '.'); }), quit), notation()); }
function examEnd(e, clean, res) { stopAll(); const p = $('trPanel'); p.textContent = ''; showFig(e.mode === 'phys' ? e.start : e.cs, false); if (clean) { K.examPassed(TRN.st, e.type); persist(); }
  p.append(mk('p', 'kick', 'Prüfung'), mk('h3', '', K.EXAMS[e.type].name), mk('p', 'msg ' + (clean ? 'good' : res === 'wrong' ? 'bad' : ''), clean ? 'Bestanden: fehlerfrei und ohne Hilfe.' + (e.mode === 'phys' ? ' (Selbsteinschätzung)' : '') : e.first ? 'Geschafft, aber nicht fehlerfrei. Erster Fehler bei: ' + K.STEP_NAME[e.first] + '.' : res === 'wrong' ? 'Noch nicht geschafft.' : 'Geschafft, aber mit Hilfe. Für die Zwischenprüfung braucht es einen Durchlauf ohne Hilfe.'));
  if (e.log.length) p.append(mk('p', 'muted', 'Deine Schritte: ' + e.log.map(s => K.STEP_NAME[s]).join(' → ') + '.')); p.append(row(btn('Nochmals ▶', 'btn main', () => startExam(e.type, e.back)), btn('Zur Übersicht', 'btn', () => e.back()))); }

// ---------- Abläufe: freies Training, Direktstart, Lektion, Tagestraining ----------
function stopAll() { PL.stop(); for (const id of TRN.timers) clearTimeout(id); TRN.timers.clear(); cancelAnimationFrame(TRN.raf); TRN.raf = 0; TRN.keys = null; TRN.pend = null; WATCH.on = false; }
function closeTask() { stopAll(); TRN.task = null; TRN.run = null; $('trTask').hidden = true; $('trHome').hidden = false; renderTr(); scrollTo(0, 0); }
function pickFree(pool, last) { const st = TRN.st, list = pool.length > 1 ? pool.filter(id => id !== last) : pool, wt = id => { const s = st.skills[K.skillKey(id, 'rec')]; return 1 + (!s || s.n < 3 ? 2 : 0) + 4 * (s && s.n ? 1 - s.ok / s.n : 0); }; let r = TRN.rng() * list.reduce((a, id) => a + wt(id), 0); for (const id of list) { r -= wt(id); if (r <= 0) return id; } return list[list.length - 1]; }
function startFree(pool) { pool = pool || K.selected(TRN.st); if (!pool.length) return; const next = last => startTask(newTask({ id: pickFree(pool, last), src: 'free', onDone: t => next(t.id) })); TRN.run = { free: pool }; next(null); }
// Direktstart aus «Alle Fälle»: Die gespeicherte Auswahl bleibt, wie sie ist
function directStart(id, back) { TRN.run = { direct: id }; const go = () => startTask(newTask({ id, src: 'direct', kind: 'full', named: true, head: 'Direktstart', onDone: (t, skip) => go() })); go(); }
function startLesson() { const st = TRN.st, c = st.path.cur; if (!c) return closeTask(); if (c.exam) return startExam(c.exam, closeTask); const sec = K.PATH.find(s => s.id === c.sec), others = K.known(st).filter(id => id !== c.id && K.GROUP_OF[id] === K.GROUP_OF[c.id]);
  const id = c.stage === 5 && others.length && TRN.rng() < .5 ? K.pickOf(TRN.rng, others) : c.id, head = sec.title + ' · Stufe ' + c.stage + ' von 5: ' + K.STAGES[c.stage]; TRN.run = { lesson: c.id };
  const o = { id, src: 'lesson', stage: c.stage, level: c.level, head, lead: sec.q, named: c.stage < 4, mixed: c.stage === 5, real: c.stage === 5, kind: c.stage === 3 ? 'exec' : 'full', lage: c.stage <= 2 ? 0 : null,
    onDone: t => { const clean = (t.worst || 'ok') === 'ok', before = JSON.stringify(st.path.cur); K.pathPass(st, clean); persist(); lessonBreak(t, clean, before); } }; startTask(newTask(o)); }
function lessonBreak(t, clean, before) { stopAll(); const st = TRN.st, c = st.path.cur, p = $('trPanel'), was = JSON.parse(before); p.textContent = ''; p.append(mk('p', 'kick', 'Geführt lernen'));
  const same = c && c.id === was.id; p.append(mk('h3', '', same ? cname(c.id) + ': Stufe ' + c.stage + ' von 5, ' + K.STAGES[c.stage] : cname(was.id) + ' ist eingeführt'));
  p.append(mk('p', 'msg ' + (clean ? 'good' : ''), clean ? (same && c.stage === was.stage ? 'Sauber. Noch ein Durchgang auf dieser Stufe.' + (c.stage === 3 ? ' Jetzt ist ein Block mehr verdeckt.' : '') : same ? 'Stufe geschafft. Weiter mit: ' + K.STAGES[c.stage] + '.' : 'Alle fünf Stufen geschafft. Der Fall kommt jetzt im Tagestraining vor.') : 'Das zählt noch nicht als Durchgang ohne Hilfe. Versuch es gleich nochmals.'));
  if (!same && c) p.append(mk('p', 'ltext', c.exam ? 'Als Nächstes: ' + K.PATH.find(s => s.id === c.sec).title + '.' : 'Nächster neuer Fall: ' + cname(c.id) + '.'));
  p.append(row(c ? btn(same ? 'Weiter ▶' : c.exam ? 'Zur Prüfung ▶' : 'Nächsten Fall lernen ▶', 'btn main big', startLesson) : null, btn('Zur Übersicht', 'btn', () => closeTask()))); }
function startSession() { const st = TRN.st, tasks = K.planSession(st, { now: Date.now(), rng: TRN.rng }); if (!tasks.length) return; const s = K.sessNew(tasks); TRN.run = { sess: s }; persist();
  const next = () => { const t = K.sessNext(s); if (!t) return sessionEnd(s); startTask(newTask({ id: t.id, src: 'session', kind: t.kind === 'hold' ? 'hold' : 'full', named: t.kind === 'hold', mixed: t.kind !== 'hold', real: t.kind !== 'hold', head: 'Tagestraining · Aufgabe ' + s.served + ' von ' + s.max + (t.why === 'fällig' ? ' · fällige Wiederholung' : t.why === 'nochmals' ? ' · nochmals' : ''), onDone: x => { K.sessAnswer(s, t, x.worst || 'ok'); next(); } })); }; next(); }
function sessionEnd(s) { stopAll(); const st = TRN.st, r = K.sessEnd(st, s); persist(); TRN.task = null; $('trTask').hidden = true; const home = $('trHome'); home.hidden = false; home.textContent = '';
  home.append(mk('h3', '', 'Tagestraining fertig'), mk('p', 'msg good', r.ok + ' von ' + r.n + ' Aufgaben ohne Hilfe gelöst.'), mk('p', 'ltext', r.weak.length ? 'Noch unsicher: ' + r.weak.map(cname).join(', ') + '. Diese Fälle kommen in der nächsten Einheit zuerst.' : 'Alles sauber. ' + (st.path.cur ? 'Zeit für einen neuen Fall.' : 'Wiederhol morgen wieder.')));
  home.append(row(btn('Weitere Runde ▶', 'btn main', startSession), st.path.cur ? btn(st.path.cur.exam ? 'Zur Prüfung' : 'Neuen Fall lernen: ' + cname(st.path.cur.id), 'btn', startLesson) : null, btn('Zur Übersicht', 'btn', () => closeTask()))); }

// ---------- Übersichten ----------
const badge = s => mk('span', 'badge ' + s, K.STATUS[s]);
function renderTr() { const home = $('trHome'); home.textContent = ''; [0, 1, 2].forEach(i => $('trTab' + i).setAttribute('aria-pressed', TRN.tab === i)); $('trLocked').hidden = !TRN.locked; [homeGuide, homeFree, homeAll][TRN.tab](home); }
const modeToggle = () => { const st = TRN.st, g = mk('div', 'row modesel'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Würfel'); for (const [m, label] of [['virt', 'Virtueller Würfel'], ['phys', 'Mein Würfel']]) { const b = btn(label, 'btn small', () => { st.prefs.mode = m; persist(); renderTr(); }); b.setAttribute('aria-pressed', st.prefs.mode === m); g.append(b); } return g; };
function homeGuide(home) { const st = TRN.st, P = st.path;
  if (!P.asked) { home.append(mk('h3', '', 'Geführt lernen'), mk('p', 'ltext', 'Der Coach schlägt dir vor, was als Nächstes dran ist: immer nur ein neuer Algorithmus, in fünf Stufen von «Verstehen» bis «Mischen». Voraussetzung: Die ersten zwei Ebenen sind gelöst.'), mk('p', 'ltext', 'Kannst du das gelbe Kreuz schon (Linie, Winkel, Punkt)?'),
      row(btn('Ja, das kann ich', 'btn main', () => { K.pathStart(st, true); persist(); renderTr(); }), btn('Nein, von vorn beginnen', 'btn', () => { K.pathStart(st, false); persist(); renderTr(); }))); return; }
  const ag = K.agenda(st, Date.now()), c = P.cur, kn = K.known(st), today = mk('div', 'today'); home.append(mk('h3', '', 'Heute'), today);
  today.append(mk('p', '', 'Fällige Wiederholungen: ' + ag.due.length + (st.carry.length ? ' · offen aus der letzten Einheit: ' + st.carry.length : '')), mk('p', '', 'Unsicherste Fähigkeit: ' + (ag.worst ? cname(ag.worst.id) + ', ' + ag.worst.label : 'noch keine')), mk('p', '', 'Neuer Fall: ' + (c ? (c.exam ? K.PATH.find(s => s.id === c.sec).title : cname(c.id) + ' (Stufe ' + c.stage + ' von 5: ' + K.STAGES[c.stage] + ')') : 'keiner mehr, alles eingeführt')));
  if (st.day.date === K.dayOf(Date.now())) today.append(mk('p', 'muted', 'Heute beantwortet: ' + st.day.n + ', davon richtig: ' + st.day.ok + '.'));
  const s1 = btn('Tagestraining starten (' + K.CFG.session + ' Aufgaben)', 'btn main big', startSession); s1.disabled = !kn.length; home.append(modeToggle(), row(c ? btn(c.exam ? 'Zur Prüfung ▶' : (c.stage > 1 || c.pass || c.level ? 'Fortsetzen: ' : 'Neuen Fall lernen: ') + cname(c.id) + ' ▶', kn.length && ag.due.length ? 'btn big' : 'btn main big', startLesson) : null, s1, c && c.id ? btn('Kenne ich schon', 'btn', () => { K.pathSkip(st); persist(); renderTr(); }) : null));
  if (!kn.length) home.append(mk('p', 'muted', 'Das Tagestraining beginnt, sobald der erste Fall eingeführt ist.')); else if (c && c.id) home.append(mk('p', 'muted', '«Kenne ich schon» überspringt den Fall ohne Erfolge. Er wird im Tagestraining überprüft.'));
  home.append(mk('h3', '', 'Dein Lernpfad')); for (const s of K.PATH) { const d = mk('div', 'psec' + (c && c.sec === s.id ? ' cur' : '')), top = mk('div', 'phead'); top.append(mk('b', '', s.title), btn('Hier beginnen', 'btn small', () => { K.pathBegin(st, s.id); persist(); renderTr(); })); d.append(top, mk('p', 'muted', s.q));
    if (s.cases) { const r = mk('div', 'pcases'); for (const id of s.cases) { const stat = P.intro[id] ? K.caseStatus(st, id) : P.skipped[id] ? 'skip' : c && c.id === id ? 'now' : 'neu', b = btn('', 'pcase', () => { if (!(c && c.id === id)) K.pathOpen(st, id); persist(); startLesson(); }); b.append(mk('span', '', cname(id)), stat === 'skip' ? mk('span', 'badge', 'Übersprungen, wird überprüft') : stat === 'now' ? mk('span', 'badge arbeit', 'Stufe ' + c.stage + ' von 5') : badge(stat)); b.title = 'Lektion öffnen'; r.append(b); } d.append(r); }
    else d.append(mk('p', '', P.exams[s.exam] ? 'Bestanden.' : 'Noch offen.'), row(btn(K.EXAMS[s.exam].name + ' starten', 'btn small', () => startExam(s.exam, closeTask)))); home.append(d); } }
function homeFree(home) { const st = TRN.st, sel = K.selected(st); home.append(mk('h3', '', 'Freies Training'), mk('p', 'ltext', 'Wähle Gruppen und einzelne Fälle. Du erkennst den Fall und kannst ihn danach am selben Würfel ausrichten und lösen.'));
  const g = mk('div', 'trgroups'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Gruppen'); for (const [id, name] of Trainer.GROUPS) { const b = btn(name, '', () => { const i = st.sel.groups.indexOf(id); if (i < 0) st.sel.groups.push(id); else st.sel.groups.splice(i, 1); persist(); renderTr(); }); b.setAttribute('aria-pressed', st.sel.groups.includes(id)); g.append(b); }
  const cs = mk('div', 'trgroups cases'); cs.setAttribute('role', 'group'); cs.setAttribute('aria-label', 'Einzelne Fälle'); for (const c of Trainer.CASES) { const inG = st.sel.groups.includes(c.group), b = btn(c.name, '', () => { const i = st.sel.cases.indexOf(c.id); if (i < 0) st.sel.cases.push(c.id); else st.sel.cases.splice(i, 1); persist(); renderTr(); }); b.setAttribute('aria-pressed', inG || st.sel.cases.includes(c.id)); b.disabled = inG; if (inG) b.title = 'Über die Gruppe gewählt'; cs.append(b); }
  home.append(mk('p', 'kick', 'Gruppen'), g, mk('p', 'kick', 'Einzelne Fälle'), cs, modeToggle());
  const opt = (key, label) => { const l = mk('label', 'check'), i = mk('input'); i.type = 'checkbox'; i.checked = !!st.prefs[key]; i.onchange = () => { st.prefs[key] = i.checked; persist(); }; l.append(i, mk('span', '', label)); return l; };
  home.append(opt('auto', 'Schnelltraining: nach einer richtigen Antwort automatisch weiter'), opt('timer', 'Zeit messen bei «Mein Würfel» (startet erst nach der Vorbereitung)'));
  const go = btn(sel.length === 1 ? 'Start: ' + cname(sel[0]) + ' ▶' : 'Start: ' + sel.length + ' Fälle ▶', 'btn main big', () => startFree()); go.disabled = !sel.length; home.append(row(go)); if (!sel.length) home.append(mk('p', 'msg', 'Wähle mindestens eine Gruppe oder einen Fall.'));
  home.append(mk('h3', '', 'Prüfungen'), mk('p', 'ltext', 'Realistische Würfel mit gelösten zwei Ebenen. Du entscheidest selbst über Schritt, Fall, Haltung und Algorithmus.'), row(...Object.keys(K.EXAMS).map(t => btn(K.EXAMS[t].name, 'btn', () => startExam(t, closeTask))))); }
function homeAll(home) { const st = TRN.st, box = mk('div', 'trlist'); home.append(mk('p', 'ltext', 'Alle 16 Fälle zum Nachschlagen. «Üben» startet genau diesen Fall, ohne deine Auswahl im freien Training zu ändern.'), box);
  for (const [g, name, sub] of Trainer.GROUPS) { box.append(mk('p', 'trhead', name + ' · ' + sub));
    for (const c of Trainer.CASES.filter(x => x.group === g)) { const v = K.chosenVariant(st, c.id), vs = K.variants(c.id), it = mk('div', 'tritem'), cv = mk('canvas'), t = mk('span'); t.append(mk('b', '', c.name), badge(K.caseStatus(st, c.id)));
      if (vs.length > 1) { const l = mk('label', 'varsel'), s = mk('select'); for (const x of vs) { const o = mk('option', '', x.name); o.value = x.id; o.selected = x.id === v.id; s.append(o); } s.onchange = () => { st.prefs.variant[c.id] = s.value; persist(); renderTr(); }; l.append(mk('span', '', 'Variante: '), s); t.append(l); }
      t.append(strip(v.parts), mk('p', 'memo', v.memo), mk('small', '', v.hint), mk('small', '', K.caseSkills(st, c.id).map(s => s.label + ': ' + K.STATUS[s.status]).join(' · ')));
      t.append(row(btn('Üben ▶', 'btn small', () => directStart(c.id)))); it.append(cv, t); box.append(it); later(() => drawTop(cv, K.startOf(v), isOll(c.id), { plain: true }), 0); } }
  const reset = mk('div', 'row'); const ask = () => { reset.textContent = ''; reset.append(mk('span', 'msg bad', 'Wirklich den ganzen Fortschritt des Trainers löschen?'), btn('Ja, löschen', 'btn', () => { const keep = st.prefs, sel = st.sel; TRN.st = K.newStore(); TRN.st.migrated = true; TRN.st.prefs = Object.assign(TRN.st.prefs, { three: keep.three, mode: keep.mode }); TRN.st.sel = sel; persist(); renderTr(); }), btn('Abbrechen', 'btn', () => renderTr())); };
  reset.append(btn('Fortschritt zurücksetzen', 'btn small', ask)); home.append(reset); }

// ---------- Rahmen ----------
TRN.open = function () { if (!this.st) { const l = K.load(localStorage); this.st = l.st; this.locked = l.locked; }
  if (this.task) { $('trHome').hidden = true; $('trTask').hidden = false; renderTask(); } else if (this.run && this.run.type) { $('trHome').hidden = true; $('trTask').hidden = false; rExam(this.run); } else if (!$('trHome').childElementCount || !$('trTask').hidden) closeTask(); else $('trLocked').hidden = !this.locked; };
TRN.leave = function () { stopAll(); };
TRN.redraw = function () { if (!this.st || document.body.dataset.mode !== 'trainer') return; if ($('trTask').hidden) { if (this.tab === 2) renderTr(); } else drawFig(); };
TRN.openFree = pool => { TRN.open(); TRN.tab = 1; startFree(pool); };
[0, 1, 2].forEach(i => { $('trTab' + i).onclick = () => { TRN.tab = i; closeTask(); }; });
$('trView').onclick = () => { TRN.st.prefs.three = !TRN.st.prefs.three; persist(); drawFig(); };
$('trViewReset').onclick = () => { TRN.view = { yaw: -34, pitch: 38 }; drawFig(); };
{ const cv = $('trCube'); let last = null; cv.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.classList.add('grab'); });
  cv.addEventListener('pointermove', e => { if (!last) return; const k = 220 / Math.max(160, cv.clientWidth); TRN.view.yaw += (e.clientX - last[0]) * k; TRN.view.pitch = Math.max(-85, Math.min(85, TRN.view.pitch + (e.clientY - last[1]) * k)); last = [e.clientX, e.clientY]; drawFig(); });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { last = null; cv.classList.remove('grab'); }); }
addEventListener('keydown', e => { if (document.body.dataset.mode !== 'trainer' || !TRN.keys || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const F = 'RUFDLMrf'.split('');
  if (e.key === "'" || e.key === '2') { const p = TRN.pend; if (p) { TRN.pend = null; TRN.keys(p + e.key); e.preventDefault(); } return; }
  const f = F.find(k => k === e.key) || F.find(k => k.toLowerCase() === e.key.toLowerCase() && !/[rf]/i.test(k)); if (!f) return; e.preventDefault(); const keys = TRN.keys;
  if (TRN.pend) keys(TRN.pend); TRN.pend = f; later(() => { if (TRN.keys === keys && TRN.pend === f) { TRN.pend = null; keys(f); } }, 450); });
