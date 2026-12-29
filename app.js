// Würfel-Coach: Methoden, Zeichnen des Würfels und der Übungsmodus (ein Zufallswürfel, Zug für Zug gelöst).
'use strict';
const C = window.Cube, $ = id => document.getElementById(id);
const HEX = { W: '#f8f7f2', Y: '#f6d21c', G: '#1fa85a', B: '#2360d8', R: '#d93036', O: '#f5821f', '?': '#9db3c2' };
const STD = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };
// Methoden: weitere lassen sich hier eintragen (Schritte + Löser in core.js)
const mkSteps = list => list.map(([id, letter, tint, name, title, lit, keep]) => ({ id, letter, tint, name, title, lit: lit || 'focus', keep: !!keep }));
const METHODS = [
  { id: 'anf', name: 'Anfängermethode', sub: 'Sieben Schritte, ganz ohne Notation', plain: true, icon: 'F2 R2 B2 L2', iconView: [-34, 40],
    intro: 'die Anfängermethode in sieben Schritten (Gänseblümchen, weisses Kreuz, weisse Ecken, zweite Ebene, gelbes Kreuz, Kanten ausrichten und Ecken an den Platz, gelbe Ecken drehen). Die wichtigsten Zugfolgen heissen «Rechte Bewegung» (oben nach links, rechts hoch, oben zurück, rechts runter) und «Linke Bewegung» (gespiegelt)',
    steps: mkSteps([['daisy', '1', HEX.W, 'Gänseblümchen', 'Schritt 1: Gänseblümchen'], ['cross2', '2', HEX.W, 'Weisses Kreuz', 'Schritt 2: Weisses Kreuz'], ['corners', '3', HEX.G, 'Weisse Ecken', 'Schritt 3: Weisse Ecken', 'focus', 1], ['middle', '4', HEX.O, 'Zweite Ebene', 'Schritt 4: Zweite Ebene', 'focus', 1],
      ['ycross', '5', HEX.Y, 'Gelbes Kreuz', 'Schritt 5: Gelbes Kreuz', 'oll'], ['edges', '6A', HEX.Y, 'Kanten ausrichten', 'Schritt 6A: Kanten ausrichten', 'all'], ['place', '6B', HEX.Y, 'Ecken an den Platz', 'Schritt 6B: Ecken an ihren Platz', 'all'], ['twist', '7', HEX.Y, 'Ecken drehen', 'Schritt 7: Gelbe Ecken drehen', 'all']]) },
  { id: 'schnell', name: 'Schnellere Anfängermethode', sub: 'Dieselben Schritte mit dem Super-Move', icon: "R U R' U'", iconView: [-34, 26],
    intro: 'die schnellere Anfängermethode (weisses Kreuz direkt unten, weisse Ecken, zweite Ebene, gelbes Kreuz, Kanten ausrichten, Ecken an den Platz, gelbe Ecken drehen). Die Zugfolgen heissen Rechts-Move (U R U\' R\'), Links-Move (U\' L\' U L) und Super-Move (R U R\' U\')',
    steps: mkSteps([['crossfast', '1', HEX.W, 'Weisses Kreuz', '1 · Weisses Kreuz'], ['corners', '2', HEX.G, 'Weisse Ecken', '2 · Weisse Ecken', 'focus', 1], ['middle', '3', HEX.O, 'Zweite Ebene', '3 · Zweite Ebene', 'focus', 1], ['ycross', '4', HEX.Y, 'Gelbes Kreuz', '4 · Gelbes Kreuz', 'oll'],
      ['edges', '5', HEX.Y, 'Kanten ausrichten', '5 · Kanten ausrichten', 'all'], ['place', '6', HEX.Y, 'Ecken an den Platz', '6 · Ecken an ihren Platz', 'all'], ['twist', '7', HEX.Y, 'Ecken drehen', '7 · Gelbe Ecken drehen', 'all']]) },
  { id: 'cfop', name: 'Beginner CFOP', sub: 'Kreuz, F2L, OLL und PLL', icon: '', iconView: [-34, 26],
    intro: 'die Methode Beginner CFOP (Kreuz, intuitives F2L, 2-Look OLL, 2-Look PLL)',
    steps: mkSteps([['cross', 'C', HEX.W, 'Kreuz', 'Das Kreuz'], ['f2l', 'F', HEX.G, 'F2L', 'F2L: Die ersten zwei Ebenen', 'focus', 1], ['oll', 'O', HEX.Y, 'OLL', 'OLL: Oben alles gelb', 'oll'], ['pll', 'P', HEX.O, 'PLL', 'PLL: Die letzte Ebene tauschen', 'all']]) },
  { id: 'cfop2', name: 'CFOP', sub: 'Fortgeschrittenes F2L und alle 21 PLL', icon: "R U R' U' R' F R2 U' R' U' R U R' F'", iconView: [-34, 32],
    intro: 'die Methode CFOP mit der ganzen PLL',
    steps: mkSteps([['cross', 'C', HEX.W, 'Kreuz', 'Das Kreuz'], ['f2l', 'F', HEX.G, 'F2L', 'F2L: Die ersten zwei Ebenen', 'focus', 1], ['oll', 'O', HEX.Y, 'OLL', 'OLL: Oben alles gelb', 'oll'], ['pll', 'P', HEX.O, 'PLL', 'PLL: Alle 21 Fälle', 'all']]) } ];
const WORD = { U: 'Oben nach links', "U'": 'Oben nach rechts', U2: 'Oben 180°', R: 'Rechts hoch', "R'": 'Rechts runter', R2: 'Rechts 180°', L: 'Links runter', "L'": 'Links hoch', L2: 'Links 180°', F: 'Vorn drehen', "F'": 'Vorn zurück', F2: 'Vorn 180°',
  B: 'Hinten drehen', "B'": 'Hinten zurück', B2: 'Hinten 180°', D: 'Unten nach rechts', "D'": 'Unten nach links', D2: 'Unten 180°', y: 'Würfel drehen', "y'": 'Würfel drehen', y2: 'Würfel drehen', z2: 'Würfel umdrehen' };
const LSKEY = 'wuerfelcoach.methode';
const FACE_DE = { R: 'Rechte Seite', L: 'Linke Seite', U: 'Obere Seite', D: 'Untere Seite', F: 'Vordere Seite', B: 'Hintere Seite', M: 'Mittlere Scheibe (zwischen links und rechts)', r: 'Rechte zwei Ebenen zusammen', f: 'Vordere zwei Ebenen zusammen', y: 'Ganzen Würfel drehen' };
const moveText = m => { const s = m[1] === "'" ? 'gegen den Uhrzeigersinn' : m[1] === '2' ? 'halbe Drehung' : 'im Uhrzeigersinn';
  if (m[0] === 'z') return 'Ganzen Würfel umdrehen: Was unten war, ist jetzt oben';
  if (m[0] === 'x') return 'Ganzen Würfel kippen: ' + (m === 'x' ? 'Die Vorderseite wandert nach oben' : m === "x'" ? 'Die Vorderseite wandert nach unten' : 'Zweimal kippen');
  if (m[0] === 'y') return 'Ganzen Würfel drehen: ' + (m === 'y' ? 'Die rechte Seite kommt nach vorn' : m === "y'" ? 'Die linke Seite kommt nach vorn' : 'Die hintere Seite kommt nach vorn');
  if (m[0] === 'M') return FACE_DE.M + ', ' + (m[1] === '2' ? 'halbe Drehung' : m[1] === "'" ? 'nach oben (von vorn gesehen)' : 'nach unten (von vorn gesehen)');
  return FACE_DE[m[0]] + ', ' + s; };

const S = { method: 'anf', step: 'daisy', map: null };
const P = { units: [], u: 0, t: 0, grp: [], segs: [], moves: [], states: [], segOf: [], lit: [], pos: 0, playing: false, yaw: -34, pitch: 26, note: '', error: '', why: [] };

// ---------- Zeichnen ----------
const shade = (hex, a) => { const n = parseInt(hex.slice(1), 16), t = a < 0 ? 0 : 255, k = Math.abs(a); return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (t - v) * k)).join(',') + ')'; };
const lighten = (hex, k) => { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join(''); };
function drawCube(cv, cs, o) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.translate(w / 2, h / 2 + Math.min(w, h) * .02); c.lineJoin = 'round';
  const ry = o.yaw * Math.PI / 180, rp = o.pitch * Math.PI / 180, cy = Math.cos(ry), sy = Math.sin(ry), cp = Math.cos(rp), sp = Math.sin(rp), D = 11, U = Math.min(w, h) / 5.9 * (o.zoom || 1);
  const view = p => C.ra(C.ra(p, 1, sy, cy), 0, sp, cp), proj = p => { const k = D / (D - p[2]) * U; return [p[0] * k, -p[1] * k]; };
  const quad = (p, n, f, half) => { const nv = f(n), m = f([p[0] + n[0] / 2, p[1] + n[1] / 2, p[2] + n[2] / 2]);
    if (nv[0] * m[0] + nv[1] * m[1] + nv[2] * (m[2] - D) >= 0) return null;
    const a = n[0] ? [0, 1, 0] : [1, 0, 0], b = n[2] ? [0, 1, 0] : [0, 0, 1];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => proj(f([0, 1, 2].map(e => p[e] + n[e] / 2 + (a[e] * i + b[e] * j) * half)))); };
  const path = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
  const body = '#0b1626', t = o.turn, ts = t ? Math.sin(t.ang) : 0, tc = t ? Math.cos(t.ang) : 1;
  const items = cs.map(q => { const on = t && t.ls.includes(q.p[t.a]), f = on ? x => view(C.ra(x, t.a, ts, tc)) : view; return { q, f, z: f(q.p)[2] }; }).sort((a, b) => a.z - b.z);
  for (const { q, f } of items) for (const fc of q.f) { const out = quad(q.p, fc.n, f, .5); if (!out) continue;
    c.fillStyle = body; c.strokeStyle = body; c.lineWidth = 1.5; path(out); c.fill(); c.stroke();
    let col = o.color(q, fc); if (!col) continue; if (o.hint && o.hint.ls.includes(q.p[o.hint.a])) col = lighten(col, .34 * o.hint.k);
    const nv = f(fc.n), lum = Math.min(1, Math.max(0, nv[0] * -.3 + Math.abs(nv[1]) * .42 + nv[2] * .72)), sc = shade(col, -.22 * (1 - lum));
    c.fillStyle = sc; c.strokeStyle = sc; c.lineWidth = U * .085; path(quad(q.p, fc.n, f, .39)); c.fill(); c.stroke();
    if (o.glow && o.glow(q)) { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = U * .06; path(quad(q.p, fc.n, f, .47)); c.stroke(); } }
  if (o.arrow && o.arrow.alpha > 0.02) { // gebogener Pfeil auf der Seite, die sich dreht
    const mv = C.parse(o.arrow.m), a = mv.a, whole = mv.ls.length === 3, side = whole ? 1 : mv.ls.includes(1) ? 1 : mv.ls.includes(-1) ? -1 : 0;
    const nrm = [0, 0, 0]; nrm[a] = side; const nv = view(nrm), ctr = view(nrm.map(x => x * 1.5));
    if (side && nv[0] * ctr[0] + nv[1] * ctr[1] + nv[2] * (ctr[2] - D) < 0) { const r = whole ? 1.3 : 1.02, h = Math.SQRT1_2 * r, v0 = a === 0 ? [0, h, h] : a === 1 ? [h, 0, h] : [h, h, 0], sweep = mv.q * Math.PI / 2 * .82, N = 28, pts = [];
      for (let i = 0; i <= N; i++) { const ph = -sweep / 2 + sweep * i / N, v = C.ra(v0, a, Math.sin(ph), Math.cos(ph)); v[a] = side * 1.56; pts.push(proj(view(v))); }
      const line = () => { c.beginPath(); pts.slice(0, N - 1).forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
      const head = (i, col2, grow) => { const p = pts[i], q0 = pts[i - 3], dx = p[0] - q0[0], dy = p[1] - q0[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, s = U * (.34 + grow);
        c.beginPath(); c.moveTo(p[0] + ux * s * .25, p[1] + uy * s * .25); c.lineTo(p[0] - ux * s - uy * s * .62, p[1] - uy * s + ux * s * .62); c.lineTo(p[0] - ux * s + uy * s * .62, p[1] - uy * s - ux * s * .62); c.closePath(); c.fillStyle = col2; c.fill(); };
      c.save(); c.globalAlpha = o.arrow.alpha; c.lineCap = 'round';
      c.strokeStyle = '#fff'; c.lineWidth = U * .3; line(); head(N, '#fff', .1); if (Math.abs(mv.q) === 2) head(N >> 1, '#fff', .1);
      c.strokeStyle = '#10243a'; c.lineWidth = U * .16; line(); head(N, '#10243a', 0); if (Math.abs(mv.q) === 2) head(N >> 1, '#10243a', 0);
      c.restore(); } }
}
const GREY = '#8ea4b5';
// ---------- Würfel aus Stickern, Lösung ----------
const method = () => METHODS.find(m => m.id === S.method) || METHODS[0], stepDef = () => method().steps.find(s => s.id === S.step);
function rebuild() { const res = C.stickersToCube(S.map); S.cube = res; loadSolution(C.solveMethod(res.cs, S.method, S.step, res.colors)); }
function loadSolution(r) { const cube = S.cube; P.error = ''; P.note = ''; P.segs = []; P.moves = []; P.segOf = []; P.lit = []; P.grp = []; P.units = [];
  P.states = [C.clone(cube.cs)];
  if (!r) P.error = 'Für diesen Würfel gibt es keine Lösung. Mach bitte zwei neue Fotos.'; else if (r.error) P.error = r.error; else { P.segs = r.segments; P.note = r.note || '';
    r.segments.forEach((sg, i) => { const start = P.states[P.states.length - 1], d = C.dirs(start), ids = new Set(sg.pieces);
      if (stepDef().keep) for (const c of start) if (!C.sticker(c, 'U') && C.pieceOk(c, d)) ids.add(c.id);
      P.lit.push(ids); for (const g of sg.groups || sg.moves.map(() => ({ n: 1 }))) { P.units.push({ i: P.grp.length, n: g.n, seg: i, label: g.label || '' }); for (let j = 0; j < g.n; j++) P.grp.push(g.label || ''); }
      for (const m of sg.moves) { P.moves.push(m); P.segOf.push(i); P.states.push(C.turn(C.clone(P.states[P.states.length - 1]), m)); } }); }
  go(0); renderSegs(); draw(); }
function colorFn(si) { const colors = S.cube.colors, lit = stepDef().lit, all = $('allcol').checked || !P.segs.length || lit === 'all', ids = P.lit[si];
  return (q, f) => { if (!f.k) return null; const col = HEX[colors[f.k]] || HEX['?']; if (all || C.kind(q.h) === 1) return col;
    if (lit === 'oll') return (!C.sticker(q, 'U') || f.k === 'U') ? col : GREY;
    return ids.has(q.id) ? col : GREY; }; }
const HL = .55, TR = .8, HOLD = 1.6, REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
function viewFor(u) { const f = new Set(P.moves.slice(u.i, u.i + u.n).map(m => m[0])); return [f.has('L') && !f.has('R') ? 34 : f.has('B') ? -124 : -34, f.has('D') && !f.has('U') ? -24 : 26]; }
function draw() { const n = P.units.length, on = n > 0 && P.u < n, u = on ? P.units[P.u] : null, si = on ? u.seg : Math.max(0, P.segs.length - 1), now = $('now'); now.textContent = '';
  let st = P.states[on ? u.i : P.moves.length], turn = null, hint = null, arrow = null, after = false, m = on ? P.moves[u.i] : '';
  if (on) { const per = HL + TR, t = REDUCED ? .3 : P.t % (u.n * per + HOLD);
    if (t < u.n * per) { const k = Math.min(u.n - 1, Math.floor(t / per)), lt = Math.min(per, t - k * per), mv = C.parse(m = P.moves[u.i + k]); st = P.states[u.i + k];
      if (lt < HL) { hint = { a: mv.a, ls: mv.ls, k: Math.sin(Math.PI * lt / HL) * .6 + .4 }; arrow = { m, alpha: 1 }; }
      else { const f = Math.min(1, (lt - HL) / TR), e = f * f * (3 - 2 * f); turn = { a: mv.a, ls: mv.ls, ang: mv.q * Math.PI / 2 * e }; hint = { a: mv.a, ls: mv.ls, k: .4 * (1 - e) }; arrow = { m, alpha: Math.max(0, 1 - f * 1.6) }; } }
    else { st = P.states[u.i + u.n]; after = true; m = P.moves[u.i + u.n - 1]; } }
  const foc = P.segs[si] && new Set(P.segs[si].pieces), showGlow = on && foc && foc.size > 0 && foc.size < 5 && !$('allcol').checked && stepDef().lit !== 'oll';
  drawCube($('cube'), st, { yaw: P.yaw, pitch: P.pitch, turn, hint, arrow, color: colorFn(si), glow: showGlow ? q => foc.has(q.id) : null });
  $('after').hidden = !after;
  if (on) { const plain = method().plain; if (u.label) { const g = document.createElement('em'); g.textContent = u.label; now.append(g); }
    if (!plain) { const sp = document.createElement('span'); sp.textContent = m; now.append(sp); } now.append(plain ? (m[0] === 'y' || m[0] === 'z' ? moveText(m) : WORD[m] || moveText(m)) : moveText(m)); }
  else if (n) now.textContent = 'Geschafft: So sieht der Würfel nach diesem Schritt aus.'; }
function refresh() { const n = P.units.length, on = n > 0 && P.u < n;
  document.querySelectorAll('#segs .chips button').forEach(b => { const k = +b.dataset.u; b.classList.toggle('cur', k === P.u); b.classList.toggle('done', k < P.u); });
  document.querySelectorAll('#segs .seg').forEach((el, k) => el.classList.toggle('on', n > 0 && k === (on ? P.units[P.u].seg : P.segs.length - 1)));
  $('next').textContent = !n ? 'Weiter ▶' : on ? 'Weiter ▶' : '↺ Nochmals von vorn'; $('next').disabled = !n; $('prev').disabled = !n || P.u === 0;
  $('count').textContent = !n ? '' : on ? 'Zug ' + (P.u + 1) + ' von ' + n : 'Alle ' + n + ' Züge gemacht'; }
function renderSegs() { const box = $('segs'); box.textContent = ''; $('solTitle').textContent = stepDef().title;
  const info = (cls, text) => { const p = document.createElement('p'); p.className = 'msg ' + cls; p.textContent = text; box.append(p); };
  if (P.error) info('bad', P.error); if (P.note) info('good', P.note);
  let k = 0, un = 0; P.segs.forEach((sg, si) => { const el = document.createElement('div'); el.className = 'seg'; const h = document.createElement('h3'); h.textContent = sg.title + ' ';
    const sm = document.createElement('small'); sm.textContent = sg.moves.length === 1 ? '1 Zug' : sg.moves.length + ' Züge'; h.append(sm); const ch = document.createElement('div'); ch.className = 'chips';
    let j = 0; for (const g of sg.groups || sg.moves.map(() => ({ n: 1 }))) { const m = sg.moves[j], b = document.createElement('button'), plain = method().plain, rot = m[0] === 'y' || m[0] === 'z';
      b.textContent = g.label || (plain || rot ? WORD[m] || m : m); b.dataset.i = k; b.dataset.n = g.n; b.title = g.label ? sg.moves.slice(j, j + g.n).map(x => plain ? WORD[x] : x).join(plain ? ', ' : ' ') : moveText(m);
      b.className = (g.label ? 'word grp' : plain || rot ? 'word' : '') + (!g.label && rot ? ' rot' : ''); const at = un++; b.dataset.u = at; b.onclick = () => go(at); ch.append(b); k += g.n; j += g.n; }
    const why = document.createElement('p'); why.className = 'why'; why.textContent = sg.facts; el.append(h, ch, why); box.append(el); });
   refresh(); }
// ---------- Mitmachen: Der aktuelle Zug läuft in einer Schleife, bis man weitertippt ----------
let raf = 0, last = 0;
function tick(t) { const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = t; raf = 0; const on = P.units.length > 0 && P.u < P.units.length;
  if (on) P.t += dt; if (!P.drag && !P.userView) { const [ty, tp] = on ? viewFor(P.units[P.u]) : [-34, 26]; P.yaw += (ty - P.yaw) * Math.min(1, dt * 6); P.pitch += (tp - P.pitch) * Math.min(1, dt * 6); }
  draw(); const [ty, tp] = on ? viewFor(P.units[P.u]) : [-34, 26], moving = !P.userView && (Math.abs(ty - P.yaw) > .3 || Math.abs(tp - P.pitch) > .3);
  if ((on && !REDUCED) || moving) loop(); }
function loop() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }
function go(u) { P.u = Math.max(0, Math.min(P.units.length, u)); P.t = 0; P.userView = false; refresh(); draw(); loop(); }
document.addEventListener('visibilitychange', loop);
$('next').onclick = () => go(P.u >= P.units.length ? 0 : P.u + 1);
$('prev').onclick = () => go(P.u - 1);
$('allcol').onchange = draw;
{ const v = $('view'); let d = null;
  v.addEventListener('pointerdown', e => { P.drag = true; P.userView = true; d = [e.clientX, e.clientY, P.yaw, P.pitch]; v.setPointerCapture(e.pointerId); });
  v.addEventListener('pointermove', e => { if (!d) return; P.yaw = d[2] + (e.clientX - d[0]) * .5; if (e.pointerType === 'mouse') P.pitch = Math.max(-80, Math.min(80, d[3] + (e.clientY - d[1]) * .5)); draw(); });
  const up = () => { d = null; P.drag = false; }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  v.addEventListener('dblclick', () => { P.userView = false; loop(); }); }

// ---------- Beispiel ----------
function demoCube(seed) { let x = seed; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, steps = method().steps;
  let cs = C.apply(C.fresh(), Array.from({ length: 25 }, () => C.ALL18[rnd() * 18 | 0]));
  for (const st of steps.slice(0, steps.findIndex(s => s.id === S.step))) { const r = C.solveMethod(cs, S.method, st.id, STD); if (r.end) cs = r.end; }
  // nach Würfeldrehungen wieder Grün nach vorn holen
  for (const r of ['', 'y', "y'", 'y2']) { const w = r ? C.turn(C.clone(cs), r) : cs; if (C.dirs(w).F[2] === 1) { cs = w; break; } }
  if (S.step === 'pll' || S.step === 'edges') C.apply(cs, ['U', "U'", 'U2'][rnd() * 3 | 0]);
  return C.cubeToStickers(cs, STD); }
const setOwn = on => { S.own = on; $('ownBadge').hidden = !on; };
$('demo').onclick = () => { setOwn(false); S.map = demoCube(Date.now() % 100000 + 1); rebuild(); };

// ---------- Schritte und Methode ----------
const demoSeed = () => (S.method.length * 31 + S.step.length) * 7919 + 4;
function renderSteps() { const m = $('method'); m.textContent = '';
  for (const x of METHODS) { const o = document.createElement('button'); o.type = 'button'; o.setAttribute('aria-pressed', x === method()); const cv = document.createElement('canvas'), t = document.createElement('span'), b = document.createElement('b'), sub = document.createElement('span');
    b.textContent = x.name; sub.textContent = x.sub; t.append(b, sub); o.append(cv, t); m.append(o);
    o.onclick = () => { if (S.method === x.id) return; S.method = x.id; S.step = x.steps[0].id; try { localStorage.setItem(LSKEY, x.id); } catch (e) {} renderSteps(); if (!S.own) S.map = demoCube(demoSeed()); rebuild(); };
    const cs = C.fresh(); if (x.icon) C.apply(cs, x.icon); drawCube(cv, cs, { yaw: x.iconView[0], pitch: x.iconView[1], zoom: 1.28, color: (q, f) => f.k ? HEX[STD[f.k]] : null }); }
  const box = $('steps'); box.textContent = ''; for (const st of method().steps) { const b = document.createElement('button'); const l = document.createElement('span'); l.className = 'ltr'; l.textContent = st.letter; l.style.background = st.tint; b.append(l, st.name); b.setAttribute('aria-pressed', st.id === S.step);
    b.onclick = () => { S.step = st.id; renderSteps(); if (!S.own) S.map = demoCube(demoSeed()); rebuild(); }; box.append(b); } }

// ---------- Start ----------
function start() { let saved = null; try { saved = localStorage.getItem(LSKEY); } catch (e) {}
  S.method = METHODS.some(m => m.id === saved) ? saved : 'anf'; S.step = method().steps[0].id; renderSteps(); S.map = demoCube(demoSeed()); rebuild(); }
addEventListener('resize', () => { if (document.body.dataset.mode === 'coach') { renderSteps(); draw(); } });
if (document.fonts) document.fonts.ready.then(() => { if (S.cube) draw(); });

// ---------- Gegliederter Algorithmus: Blöcke mit Zügen, darunter der Name. Bausteine sind farbig. ----------
const partKind = label => !label ? '' : /Sledgehammer/.test(label) ? ' sledge' : /Super-Move/.test(label) ? ' super' : /Rechte Bewegung/.test(label) ? ' rechte' : '';
function partsStrip(parts, fill) { const box = document.createElement('div'); box.className = 'parts'; let i = 0;
  for (const [label, mv, b] of parts) { const p = document.createElement('span'), row = document.createElement('span'), list = C.seq(mv); p.className = 'part' + (b ? ' block' + partKind(label) : ''); row.className = 'pm'; let open = false;
    for (const m of list) { const s = document.createElement('code'), shown = !fill || i < fill.done; s.textContent = shown ? m : '·'; if (!shown) { s.className = 'todo'; open = true; } row.append(s); i++; }
    p.append(row); if (label && !open) { const l = document.createElement('small'); l.textContent = label; p.append(l); } box.append(p); }
  return box; }
