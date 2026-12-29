// Würfel-Coach: Trainer für 2-Look OLL und PLL. Erst die 16 Fälle erkennen, dann die Züge aus dem Kopf eingeben.
'use strict';
const TKEY = 'wuerfelcoach.trainer';
const TRN = { tab: 0, groups: new Set(Trainer.GROUPS.map(g => g[0])), stats: {}, three: false, rec: null, mov: null, raf: 0,
  open() { this.render(); }, redraw() { if (this.tab === 0) { this.drawRec(); if (this.rec && this.rec.holdOpts && !$('trHold').hidden) [...$('trHoldOpts').children].forEach((b, i) => drawTop(b.firstChild, this.rec.holdOpts[i].cs, isOll(this.rec.c))); } if (this.tab === 1) this.drawMov(); if (this.tab === 2) this.renderAll(); } };
try { const d = JSON.parse(localStorage.getItem(TKEY) || '{}'); TRN.stats = d.stats || {}; if (Array.isArray(d.groups) && d.groups.length) TRN.groups = new Set(d.groups.filter(g => Trainer.GROUPS.some(x => x[0] === g))); TRN.three = !!d.three; } catch (e) {}
const tsave = () => { try { localStorage.setItem(TKEY, JSON.stringify({ stats: TRN.stats, groups: [...TRN.groups], three: TRN.three })); } catch (e) {} };
const tstat = id => { const s = TRN.stats[id] ||= { rs: 0, rr: 0, rt: 0, ms: 0, mc: 0 }; s.hs ||= 0; s.hr ||= 0; return s; };
const topKey = (cs, oll) => cs.filter(q => q.p[1] === 1).map(q => q.p[0] + ',' + q.p[2] + ':' + q.f.filter(f => f.k).map(f => f.n.join('') + (oll ? f.k === 'U' : f.k)).sort().join('/')).sort().join(' ');
const gname = g => Trainer.GROUPS.find(x => x[0] === g)[1], isOll = c => c.group[0] === 'o';

// ---------- Schema von oben: die obere Seite und rundherum die Seitenfarben der oberen Ebene ----------
function drawTop(cv, cs, oll) { const w = cv.clientWidth; if (!w) return; const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.height = Math.round(w * dpr); const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rr = (x, y, a, b, r, col) => { c.beginPath(); c.roundRect(x, y, a, b, r); c.fillStyle = col; c.fill(); }, u = w / 100, cell = 20, gap = 2.4, o = 50 - (cell * 3 + gap * 2) / 2, bar = 6;
  rr(0, 0, w, w, 12 * u, '#10243a'); const col = k => oll ? (k === 'U' ? HEX.Y : '#44546a') : HEX[STD[k]];
  for (const q of cs) { if (q.p[1] !== 1) continue; const x = o + (q.p[0] + 1) * (cell + gap), y = o + (q.p[2] + 1) * (cell + gap);
    for (const f of q.f) { if (!f.k) continue;
      if (f.n[1] === 1) rr(x * u, y * u, cell * u, cell * u, 3.5 * u, col(f.k));
      else if (f.n[2]) rr(x * u, (f.n[2] < 0 ? o - gap - bar : o + 3 * cell + 3 * gap) * u, cell * u, bar * u, 2 * u, col(f.k));
      else rr((f.n[0] < 0 ? o - gap - bar : o + 3 * cell + 3 * gap) * u, y * u, bar * u, cell * u, 2 * u, col(f.k)); } } }
const caseCube = (c, extra) => C.apply(C.fresh(), c.setup + (extra ? ' ' + extra : ''));
const cubeColor = oll => (q, f) => !f.k ? null : oll ? (q.p[1] === 1 ? (f.k === 'U' ? HEX.Y : '#7d8fa3') : C.kind(q.h) === 1 ? HEX[STD[f.k]] : GREY) : HEX[STD[f.k]];

// ---------- Auswahl: schwache und neue Fälle kommen öfter ----------
function pickCase(kind, last) { const pool = Trainer.CASES.filter(c => TRN.groups.has(c.group)), list = pool.length ? pool : Trainer.CASES;
  const wt = c => { const s = tstat(c.id), seen = kind ? s.ms : s.rs, good = kind ? s.mc : s.rr; return (c.id === last && list.length > 1 ? 0 : 1) * (1 + (seen < 3 ? 2 : 0) + 4 * (seen ? 1 - good / seen : 0)); };
  let r = Math.random() * list.reduce((a, c) => a + wt(c), 0); for (const c of list) { r -= wt(c); if (r <= 0) return c; } return list[list.length - 1]; }

// ---------- 1 Erkennen ----------
TRN.v3 = { yaw: -34, pitch: 38 }; TRN.vm = { yaw: -34, pitch: 34 };
TRN.nextRec = function () { this.v3 = { yaw: -34, pitch: 38 }; const r0 = this.rec, c = pickCase(0, this.rec && this.rec.c.id), rot = ['', 'y', "y'", 'y2'][Math.random() * 4 | 0], auf = ['', 'U', "U'", 'U2'][Math.random() * 4 | 0];
  this.rec = { c, cs: caseCube(c, [isOll(c) ? '' : auf, rot].filter(Boolean).join(' ')), t0: performance.now(), done: false }; $('trRecKick').textContent = gname(c.group); $('trRecMsg').hidden = true; $('trRecNext').hidden = true; $('trHold').hidden = true;
  const box = $('trOpts'); box.textContent = ''; for (const o of Trainer.CASES.filter(x => x.group === c.group)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = o.name; b.onclick = () => this.answer(o, b); box.append(b); }
  this.drawRec(); this.recStat(); if (r0) $('trRec').scrollIntoView({ block: 'nearest' }); };
TRN.drawRec = function () { if (!this.rec) return; const oll = isOll(this.rec.c); $('trSchema').hidden = this.three; $('trCube3').hidden = !this.three; $('trSpinTip').hidden = !this.three; $('trView').textContent = this.three ? 'Als Schema zeigen' : 'Als Würfel zeigen';
  if (this.three) drawCube($('trCube3'), this.rec.cs, { yaw: this.v3.yaw, pitch: this.v3.pitch, zoom: 1.15, color: cubeColor(oll) }); else drawTop($('trSchema'), this.rec.cs, oll); };
TRN.answer = function (o, btn) { const r = this.rec; if (r.done) return; const ok = o.id === r.c.id, ms = performance.now() - r.t0, s = tstat(r.c.id), m = $('trRecMsg'); r.done = true; s.rs++; if (ok) { s.rr++; s.rt += ms; this.streak = (this.streak || 0) + 1; } else this.streak = 0; tsave();
  document.querySelectorAll('#trOpts .opt').forEach(b => { b.disabled = true; if (b.textContent === r.c.name) b.classList.add('yes'); }); if (!ok) btn.classList.add('no');
  m.hidden = false; m.className = 'msg ' + (ok ? 'good' : 'bad'); m.textContent = (ok ? 'Richtig in ' + (ms / 1000).toFixed(1).replace('.', ',') + ' s.' : 'Das ist ' + r.c.name + '.') + (r.c.holds.every(h => h.ok) ? ' ' + r.c.hint : ''); this.recStat();
  r.nameOk = ok; if (this.askHold()) return;
  if (ok) this.timer = setTimeout(() => { if (this.tab === 0 && this.rec === r) this.nextRec(); }, 1100); else $('trRecNext').hidden = false; };
// Zweite Frage: Aus welcher Lage startest du? Gleich aussehende Lagen zählen als eine; sind alle richtig, entfällt die Frage.
TRN.askHold = function () { const r = this.rec, c = r.c, oll = isOll(c), seen = new Map();
  for (const h of c.holds) { const cs = caseCube(c, h.u), k = topKey(cs, oll); if (!seen.has(k)) seen.set(k, { cs, ok: h.ok }); }
  const opts = [...seen.values()]; if (opts.every(o => o.ok)) return false; opts.sort(() => Math.random() - .5);
  const box = $('trHoldOpts'); box.textContent = ''; $('trHoldMsg').hidden = true; $('trHold').hidden = false;
  for (const o of opts) { const b = document.createElement('button'), cv = document.createElement('canvas'); b.type = 'button'; b.setAttribute('aria-label', 'Lage'); b.append(cv); box.append(b); drawTop(cv, o.cs, oll);
    b.onclick = () => { const s = tstat(c.id), m = $('trHoldMsg'); s.hs++; if (o.ok) s.hr++; tsave(); [...box.children].forEach((x, i) => { x.disabled = true; if (opts[i].ok) x.classList.add('yes'); }); if (!o.ok) b.classList.add('no');
      m.hidden = false; m.className = 'msg ' + (o.ok ? 'good' : 'bad'); m.textContent = (o.ok ? 'Genau so. ' : 'So nicht. ') + c.hint;
      if (o.ok && r.nameOk) this.timer = setTimeout(() => { if (this.tab === 0 && this.rec === r) this.nextRec(); }, 1300); else $('trRecNext').hidden = false; }; }
  r.holdOpts = opts; $('trHold').scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' }); return true; };
TRN.recStat = function () { const all = Trainer.CASES.filter(c => TRN.groups.has(c.group)).map(c => tstat(c.id)), n = all.reduce((a, s) => a + s.rs, 0), r = all.reduce((a, s) => a + s.rr, 0), t = all.reduce((a, s) => a + s.rt, 0);
  $('trRecStat').textContent = n ? 'Serie: ' + (this.streak || 0) + ' · Richtig: ' + r + ' von ' + n + (r ? ' · Im Schnitt ' + (t / r / 1000).toFixed(1).replace('.', ',') + ' s' : '') : 'Tippe auf den Namen des Falls. Die Lage wechselt jedes Mal.'; };

// ---------- 2 Züge ----------
const KEYS = ['R', 'U', 'F', 'D', 'L', 'M', 'r', 'f', 'y'];
TRN.nextMov = function (c) { this.vm = { yaw: -34, pitch: 34 }; c = c || pickCase(1, this.mov && this.mov.c.id); const cands = [c.main].concat(c.alts).map(a => C.seq(a));
  this.mov = { c, cs: caseCube(c), cands, live: cands.slice(), done: [], errors: 0, hints: 0, shown: false, anim: null, t0: performance.now(), fin: false };
  $('trMovKick').textContent = gname(c.group); $('trMovName').textContent = c.name; $('trMovHint').textContent = c.hint; $('trMovMsg').hidden = true; this.line(); this.drawMov(); this.movStat(); };
TRN.line = function () { const m = this.mov, box = $('trLine'); box.textContent = ''; for (const x of m.done) { const s = document.createElement('span'); s.className = 'mono'; s.textContent = x; box.append(s); }
  if (!m.fin) { const n = Math.min(...m.live.map(a => a.length)) - m.done.length; for (let i = 0; i < n; i++) { const s = document.createElement('span'); s.className = 'mono todo'; s.textContent = '·'; box.append(s); } } };
TRN.drawMov = function () { const m = this.mov; if (!m) return; const a = m.anim; let turn = null; if (a) { const f = Math.min(1, (performance.now() - a.t0) / 190), e = f * f * (3 - 2 * f), mv = C.parse(a.m); turn = { a: mv.a, ls: mv.ls, ang: mv.q * Math.PI / 2 * e }; }
  drawCube($('trCube'), m.cs, { yaw: this.vm.yaw, pitch: this.vm.pitch, turn, color: cubeColor(isOll(m.c)) }); drawTop($('trSchema2'), m.cs, isOll(m.c)); };
TRN.step = function () { const m = this.mov; this.raf = 0; if (!m || !m.anim) return; if (performance.now() - m.anim.t0 >= 190) { C.turn(m.cs, m.anim.m); m.anim = null; this.drawMov(); if (m.queue && m.queue.length) this.play(m.queue.shift()); return; } this.drawMov(); this.raf = requestAnimationFrame(() => this.step()); };
TRN.play = function (mv) { const m = this.mov; if (m.anim) { (m.queue ||= []).push(mv); return; } if (REDUCED) { C.turn(m.cs, mv); this.drawMov(); return; } m.anim = { m: mv, t0: performance.now() }; if (!this.raf) this.raf = requestAnimationFrame(() => this.step()); };
TRN.enter = function (mv, viaHint) { const m = this.mov; if (!m || m.fin) return; const i = m.done.length, next = m.live.filter(a => a[i] === mv);
  if (!next.length) { m.errors++; const k = $('trKeys'); k.classList.remove('bad'); void k.offsetWidth; k.classList.add('bad'); this.say('bad', mv + ' passt hier nicht. Versuch einen anderen Zug oder hol dir einen Tipp.'); return; }
  m.live = next; m.done.push(mv); this.play(mv); $('trMovMsg').hidden = true;
  if (m.live.some(a => a.length === m.done.length)) { m.fin = true; const s = tstat(m.c.id), clean = !m.errors && !m.hints && !m.shown, sec = ((performance.now() - m.t0) / 1000).toFixed(1).replace('.', ','); s.ms++; if (clean) s.mc++; tsave();
    this.say('good', clean ? 'Fehlerfrei in ' + sec + ' s.' : 'Geschafft, mit ' + [m.errors ? m.errors + (m.errors === 1 ? ' Fehlversuch' : ' Fehlversuchen') : '', m.hints ? m.hints + (m.hints === 1 ? ' Tipp' : ' Tipps') : '', m.shown ? 'aufgedecktem Algorithmus' : ''].filter(Boolean).join(' und ') + '. Gleich nochmals?'); this.movStat(); }
  this.line(); };
TRN.say = function (cls, text) { const m = $('trMovMsg'); m.hidden = false; m.className = 'msg ' + cls; m.textContent = text; };
TRN.movStat = function () { const s = tstat(this.mov.c.id); $('trMovStat').textContent = s.ms ? 'Dieser Fall: ' + s.mc + ' von ' + s.ms + '-mal fehlerfrei.' : 'Gib die Züge aus dem Kopf ein. Der Würfel dreht mit.'; };

// ---------- Alle Fälle ----------
TRN.renderAll = function () { const box = $('trList'); box.textContent = '';
  for (const [g, name, sub] of Trainer.GROUPS) { const h = document.createElement('p'); h.className = 'trhead'; h.textContent = name + ' · ' + sub; box.append(h);
    for (const c of Trainer.CASES.filter(x => x.group === g)) { const b = document.createElement('button'), cv = document.createElement('canvas'), t = document.createElement('span'), s = tstat(c.id); b.type = 'button'; b.className = 'tritem';
      const add = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; t.append(e); };
      add('b', '', c.name); add('code', '', c.main); for (const a of c.alts) add('code', 'alt', 'oder ' + a);
      add('small', '', (s.rs ? 'Erkannt: ' + s.rr + ' von ' + s.rs + (s.rr ? ', ' + (s.rt / s.rr / 1000).toFixed(1).replace('.', ',') + ' s' : '') : 'Noch nicht erkannt') + (s.hs ? ' · Haltung: ' + s.hr + ' von ' + s.hs : '') + ' · ' + (s.ms ? 'Züge fehlerfrei: ' + s.mc + ' von ' + s.ms : 'Züge noch nicht geübt'));
      b.append(cv, t); b.onclick = () => { this.tab = 1; this.render(c); }; box.append(b); drawTop(cv, caseCube(c), isOll(c)); } } };

// ---------- Rahmen ----------
TRN.render = function (forced) { clearTimeout(this.timer); cancelAnimationFrame(this.raf); this.raf = 0; [0, 1, 2].forEach(i => $('trTab' + i).setAttribute('aria-pressed', this.tab === i)); $('trRec').hidden = this.tab !== 0; $('trMov').hidden = this.tab !== 1; $('trAll').hidden = this.tab !== 2; $('trGroups').hidden = this.tab === 2;
  const g = $('trGroups'); g.textContent = ''; for (const [id, name] of Trainer.GROUPS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', this.groups.has(id));
    b.onclick = () => { if (this.groups.has(id)) { if (this.groups.size > 1) this.groups.delete(id); } else this.groups.add(id); tsave(); this.render(); }; g.append(b); }
  if (this.tab === 0) this.nextRec(); if (this.tab === 1) this.nextMov(forced); if (this.tab === 2) this.renderAll(); };
[0, 1, 2].forEach(i => { $('trTab' + i).onclick = () => { TRN.tab = i; TRN.render(); }; });
$('trView').onclick = () => { TRN.three = !TRN.three; tsave(); TRN.drawRec(); };
$('trRecNext').onclick = () => TRN.nextRec();
$('trMovNext').onclick = () => TRN.nextMov();
$('trReset').onclick = () => TRN.nextMov(TRN.mov.c);
$('trHint').onclick = () => { const m = TRN.mov; if (!m || m.fin) return; m.hints++; TRN.enter(m.live[0][m.done.length], true); };
$('trShow').onclick = () => { const m = TRN.mov; if (!m) return; m.shown = true; TRN.say('', m.c.main + (m.c.alts.length ? '   oder   ' + m.c.alts.join('   oder   ') : '')); };
$('trClear').onclick = () => { TRN.stats = {}; tsave(); TRN.renderAll(); };
{ const k = $('trKeys'); for (const suf of ['', "'", '2']) for (const f of KEYS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = f + suf; b.title = moveText(f + suf); b.onclick = () => TRN.enter(f + suf); k.append(b); } }
addEventListener('keydown', e => { if (document.body.dataset.mode !== 'trainer' || TRN.tab !== 1 || e.ctrlKey || e.metaKey || e.altKey) return; const m = TRN.mov; if (!m || m.fin) return;
  if (e.key === "'" || e.key === '2') { const last = m.pend; if (last) { m.pend = null; TRN.enter(last + e.key); e.preventDefault(); } return; }
  const f = KEYS.find(k => k === e.key) || KEYS.find(k => k.toLowerCase() === e.key.toLowerCase() && !/[rf]/i.test(k)); if (!f) return; e.preventDefault();
  // Ein Buchstabe allein zählt erst, wenn kein Strich und keine 2 folgt: kurz warten
  if (m.pend) TRN.enter(m.pend); m.pend = f; clearTimeout(TRN.ktimer); TRN.ktimer = setTimeout(() => { if (TRN.mov === m && m.pend === f) { m.pend = null; TRN.enter(f); } }, 450); });

// Würfel mit dem Finger oder der Maus drehen
for (const [id, key, draw] of [['trCube3', 'v3', () => TRN.drawRec()], ['trCube', 'vm', () => TRN.drawMov()]]) { const cv = $(id); let last = null;
  cv.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.classList.add('grab'); });
  cv.addEventListener('pointermove', e => { if (!last) return; const v = TRN[key], k = 220 / Math.max(160, cv.clientWidth); v.yaw += (e.clientX - last[0]) * k; v.pitch = Math.max(-85, Math.min(85, v.pitch + (e.clientY - last[1]) * k)); last = [e.clientX, e.clientY]; draw(); });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { last = null; cv.classList.remove('grab'); }); }
