// Lern-Modus und Startauswahl. Nutzt Würfelmodell, Zeichnen und Übungsmodus aus app.js.
'use strict';
const MODEKEY = 'wuerfelcoach.modus', PROGKEY = 'wuerfelcoach.lernen';
const LMKEY = 'wuerfelcoach.lernmethode';
const L = { method: 'anf', lesson: null, card: 0, answered: false, prog: {}, from: null };
try { const m = localStorage.getItem(LMKEY); if (LESSONS[m]) L.method = m; } catch (e) {}
const isPlain = () => !!(METHODS.find(m => m.id === L.method) || {}).plain, mvLabel = m => m[0] === 'y' || m[0] === 'z' ? (isPlain() ? WORD[m] : m) : isPlain() ? WORD[m] || m : m;
try { L.prog = JSON.parse(localStorage.getItem(PROGKEY) || '{}') || {}; } catch (e) { L.prog = {}; }
const saveProg = () => { try { localStorage.setItem(PROGKEY, JSON.stringify(L.prog)); } catch (e) {} };
const progOf = id => (L.prog[L.method] ||= {})[id] ||= { at: 0, done: false };
const lessons = () => LESSONS[L.method] || [], el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const cardsOf = les => les.cards.concat([{ ph: 3, end: 1 }]);
const mini = (cv, setup, view, lit, zoom) => drawCube(cv, C.apply(C.fresh(), setup || ''), { yaw: view[0], pitch: view[1], zoom: zoom || 1.28, color: litColor(lit || 'all', new Set()) });

function setMode(m, keep) { if (document.body.dataset.mode === 'trainer' && m !== 'trainer') TRN.leave(); document.body.dataset.mode = m; if (m !== 'coach') { L.from = null; closeOwn(); } $('backLesson').hidden = !L.from;
  for (const [id, k] of [['navLearn', 'learn'], ['navCoach', 'coach'], ['navTrainer', 'trainer']]) $(id).setAttribute('aria-pressed', m === k);
  if (m === 'home') renderHome(); if (m === 'learn') renderLearn(); if (m === 'coach') { renderSteps(); draw(); loop(); } if (m === 'trainer') TRN.open();
  if (!keep) scrollTo(0, 0); }
function renderHome() { mini($('homeLearn'), 'F2 R2 B2 L2', [-34, 40], null, 1.02); mini($('homeCoach'), "R U F' L2 D B R' U2 F", [-34, 26], null, 1.02); mini($('homeTrainer'), "R U2 R' U' R U' R'", [-34, 44], 'oll', 1.02); }

// ---------- Farben nach Lernziel ----------
function litColor(lit, focus) { return (q, f) => { if (!f.k) return null; const col = HEX[STD[f.k]], n = C.kind(q.h), h = q.h;
    if (lit === 'all' || focus.has(q.id)) return col; if (lit === 'mid') return n === 1 ? col : GREY; if (lit === 'edges') return n === 2 ? col : GREY; if (lit === 'corners') return n === 3 ? col : GREY;
    if (n === 1) return col; if (lit === 'cross') return n === 2 && h[1] === -1 ? col : GREY; if (lit === 'l1') return h[1] === -1 ? col : GREY; if (lit === 'f2l') return h[1] <= 0 ? col : GREY;
    if (lit === 'oll') return h[1] <= 0 || f.k === 'U' ? col : GREY; return GREY; }; }

// ---------- Lektionsliste ----------
function renderLearn() { $('lessonList').hidden = !!L.lesson; $('lesson').hidden = !L.lesson; if (L.lesson) return renderCard();
  LP.stop(); const tabs = $('learnMethods'); tabs.textContent = '';
  for (const x of METHODS) { const o = el('button'), cv = el('canvas'), t = el('span'), has = !!LESSONS[x.id]; o.type = 'button'; o.disabled = !has; o.onclick = () => { L.method = x.id; try { localStorage.setItem(LMKEY, x.id); } catch (e) {} renderLearn(); }; o.setAttribute('aria-pressed', x.id === L.method); t.append(el('b', '', x.name), el('span', '', has ? x.sub : 'Lernweg folgt.')); o.append(cv, t); tabs.append(o);
    const cs = C.fresh(); if (x.icon) C.apply(cs, x.icon); drawCube(cv, cs, { yaw: x.iconView[0], pitch: x.iconView[1], zoom: 1.05, color: (q, f) => f.k ? HEX[STD[f.k]] : null }); }
  const box = $('path'); box.textContent = ''; let next = true;
  for (const les of lessons()) { const p = progOf(les.id), b = el('button', 'les' + (p.done ? ' done' : '')), n = el('span', 'ltr', les.nr), t = el('span', 'txt'), total = les.cards.length; n.style.background = les.tint;
    t.append(el('b', '', les.title), el('span', '', les.sub)); const st = el('span', 'state', p.done ? '✓ Geschafft' : p.at > 0 ? 'Karte ' + Math.min(p.at + 1, total) + ' von ' + total : next ? 'Hier gehts weiter' : ''); if (!p.done && next) { b.classList.add('next'); next = false; }
    b.append(n, t, st); b.onclick = () => openLesson(les.id); box.append(b); } }
function openLesson(id, at) { L.lesson = id; const les = lessons().find(l => l.id === id), p = progOf(id); L.card = at != null ? at : p.done ? 0 : Math.min(p.at, les.cards.length); L.answered = false; renderLearn(); scrollTo(0, 0); }

// ---------- Kartenspieler: Die Zugfolge läuft in einer Schleife ----------
const LP = { states: [], moves: [], units: [], t: 0, raf: 0, last: 0, yaw: -34, pitch: 26, card: null, focus: new Set(), play: false,
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.card = null; },
  load(card) { this.card = card; const cs = C.apply(C.fresh(), card.setup || ''); let groups = [];
    if (card.auto) { const r = C.solveMethod(cs, L.method, card.auto, STD); for (const s of r.segments || []) { let j = 0; for (const g of s.groups) { groups.push([g.label, s.moves.slice(j, j + g.n)]); j += g.n; } } }
    else for (const [label, mv] of card.sol || []) { const list = C.seq(mv); if (label) groups.push([label, list]); else for (const m of list) groups.push([null, [m]]); }
    this.states = [cs]; this.moves = []; this.units = []; for (const [label, list] of groups) { this.units.push({ i: this.moves.length, n: list.length, label: label || '' }); for (const m of list) { this.moves.push(m); this.states.push(C.turn(C.clone(this.states[this.states.length - 1]), m)); } }
    this.focus = new Set(card.pieces || []); for (const p of card.focusAt || []) { const q = cs.find(c => c.p.join() === p.join()); if (q) this.focus.add(q.id); }
    const v = card.view || [-34, 26]; this.yaw = v[0]; this.pitch = v[1]; this.t = 0; this.loop(); },
  target(u) { const v = (this.card.view || [-34, 26]).slice(); if (u) { const f = new Set(this.moves.slice(u.i, u.i + u.n).map(m => m[0])); if (f.has('L') && !f.has('R')) v[0] = 34; else if (f.has('B')) v[0] = -124; else if (f.has('R') || f.has('F')) v[0] = -34; if (f.has('D') && !f.has('U')) v[1] = -24; else if (f.has('z')) v[1] = 26; } return v; },
  frame() { const card = this.card, per = HL + TR, GAP = .25, playing = this.play && this.units.length > 0; let st = this.states[0], turn = null, hint = null, arrow = null, after = false, cur = -1, m = '';
    if (playing) { const total = this.units.reduce((a, u) => a + u.n * per + GAP, 0) + HOLD + .4; let t = REDUCED ? 0 : this.t % total;
      for (let k = 0; k < this.units.length && cur < 0; k++) { const u = this.units[k], len = u.n * per + GAP; if (t < len) { cur = k; const j = Math.min(u.n - 1, Math.floor(t / per)), lt = t - j * per, mv = C.parse(m = this.moves[u.i + j]); st = this.states[u.i + j];
          if (lt < HL) { hint = { a: mv.a, ls: mv.ls, k: Math.sin(Math.PI * lt / HL) * .6 + .4 }; arrow = { m, alpha: 1 }; } else if (lt < per) { const f = Math.min(1, (lt - HL) / TR), e = f * f * (3 - 2 * f); turn = { a: mv.a, ls: mv.ls, ang: mv.q * Math.PI / 2 * e }; hint = { a: mv.a, ls: mv.ls, k: .4 * (1 - e) }; arrow = { m, alpha: Math.max(0, 1 - f * 1.6) }; } else st = this.states[u.i + j + 1]; }
        else t -= len; }
      if (cur < 0) { st = this.states[this.states.length - 1]; after = true; } }
    else if (card.quiz && card.quiz.showArrow && this.moves.length) arrow = { m: this.moves[0], alpha: 1 };
    return { st, turn, hint, arrow, after, cur, m }; },
  draw() { if (!this.card) return; const f = this.frame(), card = this.card, foc = this.focus;
    drawCube($('lcube'), f.st, { yaw: this.yaw, pitch: this.pitch, turn: f.turn, hint: f.hint, arrow: f.arrow, color: litColor(card.lit || 'all', foc), glow: foc.size && foc.size < 5 ? q => foc.has(q.id) : null });
    $('lafter').hidden = !f.after; const now = $('lnow'); now.textContent = ''; const u = this.units[f.cur];
    if (u) { if (u.label) now.append(el('em', '', u.label)); const rot = f.m[0] === 'y' || f.m[0] === 'z'; if (!isPlain()) now.append(el('span', '', f.m)); now.append(rot || !isPlain() ? moveText(f.m) : WORD[f.m] || moveText(f.m)); }
    document.querySelectorAll('#lchips span').forEach((c, k) => c.classList.toggle('cur', k === f.cur)); return f; },
  tick(ts) { this.raf = 0; if (!this.card) return; const dt = Math.max(0, Math.min(.05, (ts - this.last) / 1000)); this.last = ts; if (this.play) this.t += dt;
    const f = this.frame(), spin = this.card.spin && !(this.play && this.units.length), tv = spin ? [this.yaw + dt * 32, this.pitch] : this.target(this.units[f.cur]); if (!spin) this.yaw -= 360 * Math.round((this.yaw - tv[0]) / 360); this.yaw += (tv[0] - this.yaw) * (spin ? 1 : Math.min(1, dt * 6)); this.pitch += (tv[1] - this.pitch) * Math.min(1, dt * 6);
    this.draw(); const moving = Math.abs(tv[0] - this.yaw) > .3 || Math.abs(tv[1] - this.pitch) > .3; if (!REDUCED && ((this.play && this.units.length) || spin || moving)) this.loop(); },
  loop() { if (!this.raf && !document.hidden && this.card && document.body.dataset.mode === 'learn') { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } this.draw(); } };
document.addEventListener('visibilitychange', () => LP.loop());

// ---------- Eine Karte ----------
const PHASES = ['Verstehen', 'Fälle üben', 'Am Würfel üben'];
function renderCard() { const les = lessons().find(l => l.id === L.lesson), cards = cardsOf(les), card = cards[L.card], p = progOf(les.id); p.at = Math.max(p.at, L.card); if (card.end) p.done = true; saveProg();
  $('lesTitle').textContent = (/^[1-9]/.test(les.nr) ? 'Schritt ' + les.nr + ': ' : '') + les.title;
  const ph = $('phases'); ph.textContent = ''; PHASES.forEach((name, i) => { const b = el('button', '', (i + 1) + ' ' + name); b.type = 'button'; b.setAttribute('aria-pressed', card.ph === i + 1); const at = cards.findIndex(c => c.ph === i + 1); b.disabled = at < 0; b.onclick = () => openLesson(les.id, at); ph.append(b); });
  const dots = $('dots'); dots.textContent = ''; cards.forEach((c, i) => dots.append(el('i', i === L.card ? 'cur' : i < L.card ? 'done' : '')));
  const end = !!card.end; $('lview').hidden = end; $('lchips').hidden = end; $('lquiz').hidden = !card.quiz; $('lend').hidden = !end; $('lkick').textContent = end ? 'Praxis' : card.kick || ''; $('lprev').disabled = L.card === 0;
  if (end) { LP.stop(); $('lparts').hidden = $('lmemo').hidden = true; const i = lessons().indexOf(les), nxt = lessons()[i + 1]; $('lhead').textContent = les.coach ? 'Jetzt am Würfel' : les.title + ' geschafft'; $('ltext').textContent = les.coach ? 'Nimm deinen Würfel und mach diesen Schritt selbst. Zum Mitdrehen zeigt dir die App einen Zufallswürfel und löst diesen Schritt Zug für Zug.' : 'Das war die Vorbereitung. Jetzt geht es mit dem ersten Schritt los.';
    $('toDemo').hidden = !les.coach; $('toDemo').onclick = () => openCoach(les); { const g = L.method === 'cfop' && { oll1: 'ollE', oll2: 'ollC', pll1: 'pllC', pll2: 'pllE' }[les.id]; $('toTrainer').hidden = !g; $('toTrainer').onclick = () => { setMode('trainer'); TRN.openFree(Trainer.CASES.filter(c => c.group === g).map(c => c.id)); }; }
    $('lnext').textContent = nxt ? 'Nächste Lektion ▶' : 'Zur Übersicht'; $('lnext').disabled = false; $('lnext').onclick = () => nxt ? openLesson(nxt.id, 0) : closeLesson(); $('lskip').hidden = true; return; }
  $('lhead').textContent = card.title; L.answered = !card.quiz; LP.play = !card.quiz; LP.load(card);
  const chips = $('lchips'); chips.textContent = ''; for (const u of LP.units) chips.append(el('span', u.label ? 'grp' : isPlain() ? '' : 'mono', u.label || mvLabel(LP.moves[u.i]))); chips.hidden = !!card.quiz || !LP.units.length;
  const lp = $('lparts'), lm = $('lmemo'), showParts = () => { lp.textContent = ''; lp.hidden = lm.hidden = !card.parts; if (card.parts) { lp.append(partsStrip(card.parts)); lm.textContent = card.memo || ''; lm.hidden = !card.memo; } }; lp.hidden = lm.hidden = true; if (!card.quiz) showParts();
  $('ltext').textContent = card.quiz ? card.quiz.q : card.text; $('lnext').textContent = 'Weiter ▶'; $('lnext').onclick = () => { L.card++; renderCard(); $('lesson').scrollIntoView({ block: 'start' }); };
  const fb = $('lfb'); fb.hidden = true; const box = $('lopts'); box.textContent = '';
  const reveal = (text, cls) => { L.answered = true; showParts(); fb.hidden = false; fb.className = 'msg ' + cls; fb.textContent = text; LP.play = true; LP.t = 0; chips.hidden = !LP.units.length; $('lnext').disabled = false; $('lskip').hidden = true; box.querySelectorAll('button').forEach(b => b.disabled = true); LP.loop(); };
  if (card.quiz) for (const o of card.quiz.opts) { const b = el('button', 'opt', o.label); b.type = 'button'; b.onclick = () => { if (o.ok) { b.classList.add('yes'); reveal(card.quiz.yes, 'good'); } else { b.classList.add('no'); b.disabled = true; fb.hidden = false; fb.className = 'msg bad'; fb.textContent = o.why + ' Versuch es nochmals.'; } }; box.append(b); }
  $('lnext').disabled = !L.answered; $('lskip').hidden = !card.quiz; $('lskip').onclick = () => { box.querySelectorAll('button').forEach((b, i) => card.quiz.opts[i].ok && b.classList.add('yes')); reveal(card.quiz.yes, ''); }; }
function closeLesson() { L.lesson = null; renderLearn(); scrollTo(0, 0); }
function openCoach(les) { S.method = L.method; S.step = les.coach; try { localStorage.setItem(LSKEY, S.method); } catch (e) {}
  setOwn(false); S.map = demoCube(Date.now() % 100000 + 1); L.from = les.id; setMode('coach'); rebuild(); $('h-loes').scrollIntoView({ block: 'start' }); }
$('lprev').onclick = () => { if (L.card > 0) { L.card--; renderCard(); } };
$('lback').onclick = closeLesson;
$('backLesson').onclick = () => { const id = L.from; setMode('learn', true); openLesson(id, cardsOf(lessons().find(l => l.id === id)).length - 1); };
$('navLearn').onclick = () => setMode('learn'); $('navCoach').onclick = () => setMode('coach'); $('goLearn').onclick = () => setMode('learn'); $('goCoach').onclick = () => setMode('coach'); $('navTrainer').onclick = () => setMode('trainer'); $('goTrainer').onclick = () => setMode('trainer'); $('homeLink').onclick = () => setMode('home');
addEventListener('resize', () => { const m = document.body.dataset.mode; if (m === 'trainer') TRN.redraw(); if (m === 'home') renderHome(); if (m === 'learn') { if (L.lesson) LP.draw(); else renderLearn(); } });

// ---------- Start ----------
start(); setMode('home');
if (document.fonts) document.fonts.ready.then(() => { const m = document.body.dataset.mode; if (m === 'home') renderHome(); if (m === 'learn') { if (L.lesson) LP.draw(); else renderLearn(); } });
