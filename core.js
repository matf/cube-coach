// Würfel-Coach: Würfelmodell und Löser für die vier Methoden. Keine DOM-Zugriffe, damit die Logik separat testbar ist.
(function (root) {
  'use strict';
  const rq = (v, a, q) => { let x = v[0], y = v[1], z = v[2]; q = ((q % 4) + 4) % 4;
    for (let i = 0; i < q; i++) { if (a === 0) { const t = y; y = -z; z = t; } else if (a === 1) { const t = x; x = z; z = -t; } else { const t = x; x = -y; y = t; } }
    return [x + 0, y + 0, z + 0]; };
  const ra = (v, a, s, c) => a === 0 ? [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c] : a === 1 ? [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c] : [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
  // Achse, Ebenen, Drehsinn (Vierteldrehungen um die positive Achse für einen Zug im Uhrzeigersinn)
  const FACES = { R: [0, [1], -1], L: [0, [-1], 1], U: [1, [1], -1], D: [1, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1], M: [0, [0], 1],
    r: [0, [1, 0], -1], f: [2, [1, 0], -1], x: [0, [1, 0, -1], -1], y: [1, [1, 0, -1], -1], z: [2, [1, 0, -1], -1] };
  const VEC = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };
  const LET = ['R', 'L', 'U', 'D', 'F', 'B'];
  const key = v => v[0] + ',' + v[1] + ',' + v[2];
  const NAME = {}; for (const k of LET) NAME[key(VEC[k])] = k;
  const kind = p => Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]);   // 1 Mitte, 2 Kante, 3 Ecke

  function fresh() { const out = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue; const p = [x, y, z];
      out.push({ id: key(p), h: p, p: p.slice(), f: LET.map(k => ({ n: VEC[k].slice(), k: VEC[k][0] * x + VEC[k][1] * y + VEC[k][2] * z > 0 ? k : null })) });
    }
    return out; }
  const clone = cs => cs.map(c => ({ id: c.id, h: c.h, p: c.p.slice(), f: c.f.map(f => ({ n: f.n.slice(), k: f.k })) }));
  const parse = m => { const d = FACES[m[0]]; return { a: d[0], ls: d[1], q: d[2] * (m[1] === "'" ? -1 : m[1] === '2' ? 2 : 1) }; };
  function turn(cs, m) { const { a, ls, q } = parse(m);
    for (const c of cs) if (ls.includes(c.p[a])) { c.p = rq(c.p, a, q); for (const f of c.f) f.n = rq(f.n, a, q); }
    return cs; }
  const seq = s => (Array.isArray(s) ? s : String(s).trim().split(/\s+/)).filter(Boolean);
  const apply = (cs, s) => { for (const m of seq(s)) turn(cs, m); return cs; };
  const invMove = m => m[1] === '2' ? m : m[1] === "'" ? m[0] : m + "'";
  const inv = s => seq(s).reverse().map(invMove);

  // Richtung jeder Seite nach ihrer Mitte: Buchstabe -> aktueller Normalenvektor
  function dirs(cs) { const d = {}; for (const c of cs) if (kind(c.h) === 1) { const f = c.f.find(f => f.k); d[f.k] = f.n; } return d; }
  const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const pieceOk = (c, d) => { for (const f of c.f) if (f.k && !same(f.n, d[f.k])) return false; return true; };
  const solved = cs => { const d = dirs(cs); return cs.every(c => pieceOk(c, d)); };
  const at = (cs, p) => cs.find(c => same(c.p, p));
  const letterAt = (cs, n) => { const d = dirs(cs); return LET.find(k => same(d[k], n)); };
  const sticker = (c, k) => c.f.find(f => f.k === k);

  // ---------- Sticker <-> Würfel ----------
  const skey = (p, n) => key(p) + '|' + key(n);
  // Ansicht eines Fotos über Eck: obere Seite, links unten die vordere, rechts unten die rechte Seite. Zeile und Spalte -> Platz und Richtung.
  const VIEW = { top: (r, c) => [[c - 1, 1, r - 1], [0, 1, 0]], left: (r, c) => [[c - 1, 1 - r, 1], [0, 0, 1]], right: (r, c) => [[1, 1 - r, 1 - c], [1, 0, 0]] };
  // Fotos in beliebiger Haltung: Die Mitten zeigen, wie die zwei Ansichten zueinander liegen (Standard-Farbschema).
  const OPP = { W: 'Y', Y: 'W', G: 'B', B: 'G', R: 'O', O: 'R' };
  const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dotV = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function scanToStickersAuto(scan) { const cell = (ph, face, r, c) => { const g = scan[ph] && scan[ph][face]; if (!Array.isArray(g) || g.length !== 3 || !Array.isArray(g[r])) throw { kind: 'format' }; return String(g[r][c] || '?').trim().toUpperCase()[0]; };
    const mids = ph => ['top', 'left', 'right'].map(f => cell(ph, f, 1, 1)), m1 = mids('photo1'), m2 = mids('photo2'), all = m1.concat(m2);
    if (all.some(k => !OPP[k])) throw { kind: 'mids' };
    const twice = m1.filter(k => m2.includes(k)), missing = Object.keys(OPP).filter(k => !all.includes(k));
    if (twice.length || missing.length) throw { kind: 'overlap', twice, missing, same: new Set(m1).size < 3 || new Set(m2).size < 3 };
    const nrm = {}; [[0, 1, 0], [0, 0, 1], [1, 0, 0]].forEach((v, i) => { nrm[m1[i]] = v; nrm[OPP[m1[i]]] = v.map(x => -x + 0); });
    const nt = nrm[m2[0]], nl = nrm[m2[1]], nr = nrm[m2[2]]; if (!same(crossV(nr, nt), nl)) throw { kind: 'mirror' };
    const up = nrm.Y, front = nrm.G, right = crossV(up, front), norm = v => [dotV(v, right) + 0, dotV(v, up) + 0, dotV(v, front) + 0];
    const toCube = v => [0, 1, 2].map(i => v[0] * nr[i] + v[1] * nt[i] + v[2] * nl[i] + 0), map = {};
    for (const photo of ['photo1', 'photo2']) for (const face of ['top', 'left', 'right']) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { let [p, n] = VIEW[face](r, c); if (photo === 'photo2') { p = toCube(p); n = toCube(n); }
      map[skey(norm(p), norm(n))] = cell(photo, face, r, c); }
    return map; }

  function stickersToCube(map) { const errors = [], colors = {}, letterOf = {};
    for (const k of LET) { const col = map[skey(VEC[k], VEC[k])]; colors[k] = col; if (letterOf[col]) errors.push('Zwei Mitten haben dieselbe Farbe.'); letterOf[col] = k; }
    const count = {}; for (const k in map) count[map[k]] = (count[map[k]] || 0) + 1;
    for (const k of LET) if (count[colors[k]] !== 9) errors.push('Farbe ' + colors[k] + ' kommt ' + (count[colors[k]] || 0) + '-mal vor statt 9-mal.');
    const cs = [], seen = {}, bad = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue; const p = [x, y, z], f = [], h = [0, 0, 0]; let ok = true;
      for (const k of LET) { const n = VEC[k]; if (n[0] * x + n[1] * y + n[2] * z <= 0) { f.push({ n: n.slice(), k: null }); continue; }
        const L = letterOf[map[skey(p, n)]]; if (!L) { ok = false; f.push({ n: n.slice(), k: null }); continue; }
        f.push({ n: n.slice(), k: L }); for (let i = 0; i < 3; i++) h[i] += VEC[L][i]; }
      if (ok && (Math.max(...h.map(Math.abs)) > 1 || kind(h) !== kind(p) || seen[key(h)])) ok = false;
      if (!ok) { bad.push(p); cs.push({ id: 'bad' + key(p), h: p, p, f }); continue; }
      seen[key(h)] = 1; cs.push({ id: key(h), h, p, f });
    }
    if (bad.length) errors.push(bad.length + ' Teil(e) haben eine Farbkombination, die es auf dem Würfel nicht gibt oder doppelt vorkommt.');
    if (!errors.length) { const t = parity(cs); if (t) errors.push(t); }
    return { cs, colors, errors, bad }; }
  function cubeToStickers(cs, colors) { const map = {}; for (const c of cs) for (const f of c.f) if (f.k) map[skey(c.p, f.n)] = colors[f.k]; return map; }

  // Lösbarkeit: Eckendrehung, Kantenkippung, Tauschparität
  function parity(cs) { let tw = 0, fl = 0; const perm = [], idx = {}; let i = 0;
    for (const c of cs) idx[c.id] = i++;
    for (const c of cs) { const k = kind(c.p); perm[idx[key(c.p)]] = idx[c.id];
      if (k === 3) { const s = c.f.find(f => f.k === 'U' || f.k === 'D'), order = c.p[0] * c.p[1] * c.p[2] > 0 ? [1, 0, 2] : [1, 2, 0]; tw += order.findIndex(a => s.n[a] !== 0); }
      if (k === 2) { const s = c.f.find(f => f.k === 'U' || f.k === 'D') || c.f.find(f => f.k === 'F' || f.k === 'B'); fl += (c.p[1] !== 0 ? s.n[1] !== 0 : s.n[2] !== 0) ? 0 : 1; } }
    let sw = 0; const seenP = []; for (let j = 0; j < perm.length; j++) { if (seenP[j]) continue; let n = 0, t = j; while (!seenP[t]) { seenP[t] = 1; t = perm[t]; n++; } sw += n - 1; }
    if (tw % 3) return 'Eine Ecke ist verdreht: So wäre der Würfel nicht lösbar.';
    if (fl % 2) return 'Eine Kante ist gekippt: So wäre der Würfel nicht lösbar.';
    if (sw % 2) return 'Zwei Teile sind vertauscht: So wäre der Würfel nicht lösbar.';
    return ''; }

  // ---------- Zustandstabellen: ein Teil = Platz + Ausrichtung (24 Zustände), Züge als Tabellenzugriff ----------
  const ALL18 = []; for (const f of ['U', 'D', 'R', 'L', 'F', 'B']) for (const s of ['', "'", '2']) ALL18.push(f + s);
  function pieceTable(start) { const ids = {}, list = [start]; ids[skey(start[0], start[1])] = 0;
    const step = (p, n, m) => { const { a, ls, q } = parse(m); return ls.includes(p[a]) ? [rq(p, a, q), rq(n, a, q)] : [p, n]; };
    for (let i = 0; i < list.length; i++) for (const m of ALL18) { const [p, n] = step(list[i][0], list[i][1], m), k = skey(p, n); if (!(k in ids)) { ids[k] = list.length; list.push([p, n]); } }
    return { ids, list, tr: list.map(([p, n]) => ALL18.map(m => { const r = step(p, n, m); return ids[skey(r[0], r[1])]; })) }; }
  let TE = null, TC = null;
  const tables = () => { if (!TE) { TE = pieceTable([[0, -1, 1], [0, -1, 0]]); TC = pieceTable([[1, -1, 1], [0, -1, 0]]); } };
  const tab = c => kind(c.h) === 2 ? TE : TC;
  const stateOf = (c, k) => tab(c).ids[skey(c.p, sticker(c, k).n)];
  const homeOf = (c, d) => { let p = [0, 0, 0]; for (const f of c.f) if (f.k) p = p.map((v, i) => v + d[f.k][i]); return p; };
  const goalOf = (c, k, d) => tab(c).ids[skey(homeOf(c, d), d[k])];

  // ---------- Kreuz: Breitensuche über die vier Kreuzkanten ----------
  function solveCross(cs) { tables(); const T = TE, d = dirs(cs), edges = cs.filter(c => kind(c.h) === 2 && sticker(c, 'D'));
    const start = edges.map(c => stateOf(c, 'D')), goal = edges.map(c => goalOf(c, 'D', d));
    const code = s => ((s[0] * 24 + s[1]) * 24 + s[2]) * 24 + s[3], G = code(goal), from = new Map([[code(start), null]]); let layer = [start];
    if (code(start) === G) return [];
    while (layer.length) { const next = [];
      for (const s of layer) { const cs0 = code(s);
        for (let m = 0; m < 18; m++) { const n = [T.tr[s[0]][m], T.tr[s[1]][m], T.tr[s[2]][m], T.tr[s[3]][m]], cn = code(n); if (from.has(cn)) continue; from.set(cn, [cs0, m]);
          if (cn === G) { const out = []; let k = cn; while (from.get(k)) { const [pk, pm] = from.get(k); out.unshift(ALL18[pm]); k = pk; } return out; }
          next.push(n); } }
      layer = next; }
    return null; }

  // ---------- F2L: ein Paar nach vorn rechts, IDA* mit dem Abstand des Paares als Schranke ----------
  const SETS = { T: ['U', "U'", 'U2', 'R', "R'", 'F', "F'"].map(m => ALL18.indexOf(m)), A: ['U', "U'", 'U2', 'R', "R'", 'F', "F'"].map(m => ALL18.indexOf(m)), B: ['U', 'R', 'F', 'L', 'B'].flatMap(f => ['', "'", '2'].map(s => ALL18.indexOf(f + s))) };
  const DIST = {};
  function pairDist(name) { if (name === 'T') name = 'A'; if (DIST[name]) return DIST[name]; tables(); const set = SETS[name], dist = new Int8Array(576).fill(-1);
    const c0 = TC.ids[skey([1, -1, 1], [0, -1, 0])], e0 = TE.ids[skey([1, 0, 1], [0, 0, 1])]; dist[c0 * 24 + e0] = 0; let layer = [[c0, e0]], depth = 0;
    while (layer.length) { depth++; const next = [];
      for (const [c, e] of layer) for (const m of set) { const nc = TC.tr[c][m], ne = TE.tr[e][m]; if (dist[nc * 24 + ne] < 0) { dist[nc * 24 + ne] = depth; next.push([nc, ne]); } }
      layer = next; }
    return (DIST[name] = dist); }
  const SLOTS = [[1, 1, ''], [-1, 1, "y'"], [1, -1, 'y'], [-1, -1, 'y2']];   // x, z, Drehung des ganzen Würfels, die den Platz nach vorn rechts bringt
  function pairOf(cs, sx, sz) { const a = letterAt(cs, [sx, 0, 0]), b = letterAt(cs, [0, 0, sz]), D = letterAt(cs, [0, -1, 0]);
    return { a, b, corner: cs.find(c => kind(c.h) === 3 && sticker(c, D) && sticker(c, a) && sticker(c, b)), edge: cs.find(c => kind(c.h) === 2 && sticker(c, a) && sticker(c, b)) }; }
  const crossOk = cs => { const d = dirs(cs), D = letterAt(cs, [0, -1, 0]); return !!D && cs.filter(c => kind(c.h) === 2 && sticker(c, D)).every(c => pieceOk(c, d)); };
  function f2lState(cs) { const d = dirs(cs); return SLOTS.map(([sx, sz, rot]) => { const p = pairOf(cs, sx, sz); return { sx, sz, rot, a: p.a, b: p.b, done: pieceOk(p.corner, d) && pieceOk(p.edge, d) }; }); }
  const f2lOk = cs => crossOk(cs) && f2lState(cs).every(s => s.done);
  // Teile, die erhalten bleiben müssen: Kreuz und fertige Paare (ohne den Platz vorn rechts)
  function keepers(w) { const D = letterAt(w, [0, -1, 0]), keep = w.filter(c => kind(c.h) === 2 && sticker(c, D));
    for (const s of f2lState(w)) if (s.done && !(s.sx === 1 && s.sz === 1)) { const p = pairOf(w, s.sx, s.sz); keep.push(p.corner, p.edge); }
    return keep; }
  function searchFR(w, name, max, limit) { const d = dirs(w), D = letterAt(w, [0, -1, 0]), F = letterAt(w, [0, 0, 1]), p = pairOf(w, 1, 1), keep = keepers(w), set = SETS[name], dist = pairDist(name);
    const n = keep.length + 2, tr = [TC.tr, TE.tr].concat(keep.map(c => tab(c).tr)), ks = keep.map(c => c.f.find(f => f.k).k);
    const start = [stateOf(p.corner, D), stateOf(p.edge, F)].concat(keep.map((c, i) => stateOf(c, ks[i]))), goal = keep.map((c, i) => goalOf(c, ks[i], d));
    if (dist[start[0] * 24 + start[1]] < 0) return null;
    const stack = [start]; for (let i = 1; i <= max; i++) stack.push(new Array(n)); const path = []; let nodes = 0, found = null;
    const trig = name === 'T', MR = ALL18.indexOf('R'), MRi = ALL18.indexOf("R'"), MFi = ALL18.indexOf("F'"); let open = 0;
    const dfs = (g, bound, last) => { const s = stack[g], h = dist[s[0] * 24 + s[1]];
      if (h === 0) { let ok = true; for (let i = 2; i < n; i++) if (s[i] !== goal[i - 2]) { ok = false; break; } if (ok && !open) { found = path.map(m => ALL18[m]); return true; } }
      if (g + h > bound || g >= bound || ++nodes > limit) return false;
      const t = stack[g + 1];
      for (const m of set) { const face = (m / 3) | 0; if (face === last) continue; let o = open;
        if (trig) { if (face === 0) { if (open && path.length && ((path[path.length - 1] / 3) | 0) === 0) continue; }   // nach X und einer U-Drehung muss X zurück
          else if (m === MR || m === MFi) { if (open) continue; o = m; } else { if (open !== (m === MRi ? MR : MFi) || last !== 0) continue; o = 0; } }
        for (let i = 0; i < n; i++) t[i] = tr[i][s[i]][m]; path.push(m); const sv = open; open = o; if (dfs(g + 1, bound, face)) return true; open = sv; path.pop(); }
      return false; };
    for (let b = dist[start[0] * 24 + start[1]]; b <= max && !found && nodes <= limit; b++) dfs(0, b, -1);
    return found; }
  const OUT = ["R U R'", "R U' R'", "R U2 R'", "F' U' F", "F' U F", "F' U2 F"].map(seq);
  const isFR = c => c.p[0] === 1 && c.p[2] === 1;
  const stuck = (w, c) => (kind(c.h) === 3 ? c.p[1] === -1 : c.p[1] === 0) && !isFR(c);
  // Liefert Abschnitte: [{kind:'out'|'in', rot, moves, before}], der Zielplatz steht durch a/b fest
  function planPair(cs, a, b, depth) { const D = letterAt(cs, [0, -1, 0]);
    const rot = ['', 'y', "y'", 'y2'].find(r => { const w = r ? turn(clone(cs), r) : cs, p = pairOf(w, 1, 1); return (p.a === a && p.b === b) || (p.a === b && p.b === a); });
    const w = clone(cs); if (rot) turn(w, rot); const p = pairOf(w, 1, 1);
    const before = { corner: p.corner.p.slice(), cornerD: sticker(p.corner, D).n.slice(), edge: p.edge.p.slice() };
    if (!stuck(w, p.corner) && !stuck(w, p.edge)) { const moves = searchFR(w, 'T', 16, 400000) || searchFR(w, 'A', 11, 300000) || searchFR(w, 'B', 12, 3000000); return moves && [{ kind: 'in', set: moves.set, rot, moves, before }]; }
    if (depth >= 2) { const moves = searchFR(w, 'B', 12, 3000000); return moves && [{ kind: 'in', rot, moves, before }]; }
    let best = null; const ids = [p.corner.id, p.edge.id];
    for (const r of ['', 'y', "y'", 'y2']) { const v = clone(cs); if (r) turn(v, r); const co = v.find(c => c.id === ids[0]), ed = v.find(c => c.id === ids[1]);
      const here = [co, ed].filter(c => isFR(c) && (kind(c.h) === 3 ? c.p[1] === -1 : c.p[1] === 0)); if (!here.length) continue;
      const q = pairOf(v, 1, 1); if ((q.a === a && q.b === b) || (q.a === b && q.b === a)) continue;
      const bef = { corner: co.p.slice(), cornerD: sticker(co, D).n.slice(), edge: ed.p.slice(), which: here.map(c => kind(c.h) === 3 ? 'Ecke' : 'Kante') };
      const keep = keepers(v), d = dirs(v);
      for (const t of OUT) { const u = apply(clone(v), t); if (!keep.every(c => pieceOk(u.find(x => x.id === c.id), d))) continue;
        const rest = planPair(u, a, b, depth + 1); if (!rest) continue;
        const plan = [{ kind: 'out', rot: r, moves: t, before: bef }].concat(rest), cost = plan.reduce((n, s) => n + s.moves.length + (s.rot ? 1 : 0), 0);
        if (!best || cost < best.cost) best = { cost, plan }; } }
    return best && best.plan; }
  function solveNextPair(cs) { let best = null;
    for (const slot of f2lState(cs)) { if (slot.done) continue; const plan = planPair(cs, slot.a, slot.b, 0); if (!plan) continue;
      const cost = plan.reduce((n, s) => n + s.moves.length + (s.rot ? 1 : 0), 0), p = pairOf(cs, slot.sx, slot.sz);
      if (!best || cost < best.cost) best = { cost, plan, a: slot.a, b: slot.b, pieces: [p.corner.id, p.edge.id] }; }
    return best; }
  // Was jeder Zug mit den beobachteten Teilen macht (Grundlage für die Erklärung)
  function trace(cs0, moves, ids, colors) { const cs = clone(cs0), lines = [], cn = k => COLOR[colors[k]] || colors[k];
    const nm = c => (kind(c.h) === 3 ? 'Ecke ' : 'Kante ') + c.f.filter(f => f.k).map(f => cn(f.k)).join('-');
    for (const m of moves) { const before = ids.map(id => cs.find(c => c.id === id).p.slice()); turn(cs, m); const ch = [];
      ids.forEach((id, i) => { const c = cs.find(c => c.id === id); if (!same(c.p, before[i])) ch.push(nm(c) + ' von ' + where(before[i]) + ' nach ' + where(c.p)); });
      lines.push(m + ': ' + (ch.length ? ch.join('; ') : 'bewegt keines dieser Teile')); }
    return lines.join('\n'); }

  // ---------- Letzte Ebene: 2-Look OLL und PLL über Falltabellen ----------
  const AUF = ['', 'U', 'U2', "U'"];
  const topPieces = cs => { const U = letterAt(cs, [0, 1, 0]); return cs.filter(c => kind(c.h) > 1 && sticker(c, U)); };
  const oriented = (cs, k) => { const U = letterAt(cs, [0, 1, 0]); return topPieces(cs).filter(c => kind(c.h) === k).every(c => same(sticker(c, U).n, [0, 1, 0])); };
  // Die 16 Fälle von 2-Look OLL und PLL: Gruppe, Kennung, Name, Merkhilfe (so erkennst und hältst du ihn), Hauptalgorithmus, Alternativen.
  // Lernen, Üben und Trainer nutzen alle diese eine Tabelle.
  const LL2 = [
    ['ollE', 'line', 'Linie', 'Zwei gelbe Kanten liegen sich gegenüber. Halte die Linie waagrecht.', "F R U R' U' F'", []],
    ['ollE', 'angle', 'Winkel', 'Zwei gelbe Kanten nebeneinander. Halte den Winkel hinten links.', "F U R U' R' F'", []],
    ['ollE', 'dot', 'Punkt', 'Keine Kante zeigt Gelb nach oben. Die Haltung ist egal.', "R U' R2 D' r U r' D R2 U R'", []],
    ['ollC', 'sune', 'Sune', 'Eine gelbe Ecke, vorn links. Vorn rechts zeigt Gelb zu dir.', "R U R' U R U2 R'", []],
    ['ollC', 'antisune', 'Antisune', 'Eine gelbe Ecke, hinten links. Vorn links zeigt Gelb zu dir.', "R' U' R U' R' U2 R", []],
    ['ollC', 'h', 'H', 'Keine gelbe Ecke. Gelb zeigt zweimal nach links und zweimal nach rechts.', "R U R' U R U' R' U R U2 R'", []],
    ['ollC', 'pi', 'Pi', 'Keine gelbe Ecke. Links zeigt Gelb zweimal zur Seite, rechts nach vorn und nach hinten.', "R U2 R2 U' R2 U' R2 U2 R", []],
    ['ollC', 'u', 'U (Scheinwerfer)', 'Zwei gelbe Ecken vorn. Hinten zeigt Gelb zweimal nach hinten.', "R2 D' R U2 R' D R U2 R", []],
    ['ollC', 't', 'T (OLL)', 'Zwei gelbe Ecken rechts. Links zeigt Gelb nach vorn und nach hinten.', "r U R' U' r' F R F'", []],
    ['ollC', 'l', 'L (Diagonal)', 'Zwei gelbe Ecken diagonal: hinten links und vorn rechts.', "F R' F' r U R U' r'", []],
    ['pllC', 'adj', 'Ecken nebeneinander (T-Perm)', 'Eine Seite hat Scheinwerfer: zwei gleiche Ecken. Halte sie links.', "R U R' U' R' F R2 U' R' U' R U R' F'", []],
    ['pllC', 'diag', 'Ecken diagonal (Y-Perm)', 'Keine Seite hat Scheinwerfer.', "F R U' R' U' R U R' F' R U R' U' R' F R F'", []],
    ['pllE', 'ua', 'Ua', 'Hinten ein fertiger Balken. Die vordere Kante gehört nach rechts.', "M2 U M U2 M' U M2", []],
    ['pllE', 'ub', 'Ub', 'Hinten ein fertiger Balken. Die vordere Kante gehört nach links.', "M2 U' M U2 M' U' M2", []],
    ['pllE', 'hp', 'H-Perm', 'Kein Balken. Jede Kante gehört auf die gegenüberliegende Seite.', 'M2 U M2 U2 M2 U M2', []],
    ['pllE', 'zp', 'Z-Perm', 'Kein Balken. Die vordere Kante tauscht mit der linken, die hintere mit der rechten.', "M' U M2 U M2 U M' U2 M2 U'", []]];
  // Gliederung der 16 Algorithmen: Blöcke [Name, Züge, Baustein?] und ein Merksatz. Bausteine (dritter Wert 1) kommen in mehreren Fällen vor.
  const SM4 = "R U R' U'", SLEDGE = "R' F R F'";
  const LLP = {
    line: [[[null, 'F'], ['Super-Move', SM4, 1], [null, "F'"]], "Rahmen F … F', innen der Super-Move."],
    angle: [[[null, 'F'], ['Rechte Bewegung', "U R U' R'", 1], [null, "F'"]], 'Wie die Linie, aber innen die Rechte Bewegung: U kommt zuerst.'],
    dot: [[['Hinweg', "R U' R2 D'"], ['Kern', "r U r'"], ['Rückweg', "D R2 U R'"]], 'Hinweg, Kern, und derselbe Weg rückwärts.'],
    sune: [[[null, "R U R'"], [null, 'U'], [null, "R U2 R'"]], 'Die rechte Seite geht hoch, runter, hoch, runter. Dazwischen dreht oben: U, U, U2.'],
    antisune: [[[null, "R' U' R"], [null, "U'"], [null, "R' U2 R"]], 'Sune gespiegelt: Jede Drehung geht in die andere Richtung.'],
    h: [[['Wie Sune', "R U R' U"], [null, "R U' R' U"], ['Wie Sune', "R U2 R'"]], "Beginnt und endet wie Sune. In der Mitte steht einmal U' statt U."],
    pi: [[[null, 'R U2'], ['Mitte', "R2 U' R2 U' R2"], [null, 'U2 R']], "Von der Mitte aus symmetrisch: aussen R U2, innen dreimal R2 mit U' dazwischen."],
    u: [[[null, "R2 D'"], ['Kern', "R U2 R'"], [null, 'D'], ['Kern ohne Strich', 'R U2 R']], "Zweimal fast derselbe Kern, dazwischen D. Am Schluss steht R statt R'."],
    t: [[['Breiter Super-Move', "r U R' U'", 1], ['Breiter Sledgehammer', "r' F R F'", 1]], 'Super-Move, dann Sledgehammer. Breit heisst: Der erste Zug ist ein kleines r.'],
    l: [[['Breiter Sledgehammer rückwärts', "F R' F' r", 1], ['Breiter Super-Move rückwärts', "U R U' r'", 1]], 'T rückwärts: zuerst der Sledgehammer, dann der Super-Move, beide von hinten nach vorn.'],
    adj: [[['Super-Move', SM4, 1], [null, "R' F R2 U' R'"], [null, "U'"], ['Schluss', "R U R' F'"]], "Beginnt mit dem Super-Move. Der Schluss R U R' F' kommt auch bei «Ecken diagonal (Y-Perm)» vor."],
    diag: [[[null, "F R U' R' U'"], ['Wie der Schluss beim T-Perm', "R U R' F'"], ['Super-Move', SM4, 1], ['Sledgehammer', SLEDGE, 1]], "Endet mit Super-Move und Sledgehammer. Davor steht R U R' F' wie bei «Ecken nebeneinander (T-Perm)»."],
    ua: [[[null, 'M2 U'], ['Mitte', "M U2 M'"], [null, 'U M2']], "Symmetrisch: aussen M2 und U, innen M U2 M'."],
    ub: [[[null, "M2 U'"], ['Mitte', "M U2 M'"], [null, "U' M2"]], "Wie Ua, aber oben dreht in die andere Richtung: U' statt U."],
    hp: [[[null, 'M2 U'], ['Mitte', 'M2 U2 M2'], [null, 'U M2']], 'Symmetrisch und nur halbe Drehungen der Mitte: M2 U, M2 U2 M2, U M2.'],
    zp: [[[null, "M' U M2 U"], [null, "M2 U M' U2"], [null, "M2 U'"]], "Oben dreht fast immer U, erst gegen Schluss U2 und U'. Die Mitte wechselt: M', M2, M2, M', M2."] };
  const llParts = id => LLP[id][0], llMemo = id => LLP[id][1];
  const llText = id => llParts(id).map(([label, mv]) => mv + (label ? ' (' + label + ')' : '')).join(' · ');
  const llGroups = (id, pre) => { const g = pre ? [{ label: null, n: 1 }] : []; for (const [label, mv, b] of llParts(id)) { const n = seq(mv).length; if (b) g.push({ label, n }); else for (let i = 0; i < n; i++) g.push({ label: null, n: 1 }); } return g; };
  const llGroup = g => LL2.filter(c => c[0] === g).map(c => [c[2], c[4], c[3], c[1]]);
  const OLL_EDGES = llGroup('ollE'), OLL_CORNERS = llGroup('ollC'), PLL_CORNERS = llGroup('pllC'), PLL_EDGES = llGroup('pllE');
  function pick(cs, table, test) { for (const [name, alg, hint, id] of table) for (const u of AUF) { const w = apply(clone(cs), (u + ' ' + alg).trim()); if (test(w)) return { name, hint, id, pre: u, alg: seq(alg) }; } return null; }
  const upToAuf = (cs, test) => AUF.some(u => test(u ? turn(clone(cs), u) : cs));
  const cornersOk = cs => { const d = dirs(cs); return cs.filter(c => kind(c.h) === 3).every(c => pieceOk(c, d)); };

  // ---------- Schritte ----------
  const COLOR = { W: 'Weiss', Y: 'Gelb', G: 'Grün', B: 'Blau', R: 'Rot', O: 'Orange' };
  const where = p => [p[1] > 0 ? 'oben' : p[1] < 0 ? 'unten' : 'Mitte', p[2] > 0 ? 'vorn' : p[2] < 0 ? 'hinten' : '', p[0] > 0 ? 'rechts' : p[0] < 0 ? 'links' : ''].filter(Boolean).join(' ');
  const facing = n => ({ U: 'nach oben', D: 'nach unten', F: 'nach vorn', B: 'nach hinten', R: 'nach rechts', L: 'nach links' })[NAME[key(n)]];
  const seg = (title, facts, moves, pieces) => ({ title, facts, moves, pieces: pieces || [] });
  function solveStep(cs0, step, colors) { const cs = clone(cs0), out = [], cn = k => COLOR[colors[k]] || colors[k];
    const D = letterAt(cs, [0, -1, 0]), U = letterAt(cs, [0, 1, 0]);
    if (solved(cs)) return { segments: [], note: 'Der Würfel ist schon gelöst.', end: cs };
    if (step === 'cross') { if (crossOk(cs)) return { segments: [], note: 'Das Kreuz ist schon fertig. Weiter mit F2L.', end: cs };
      const moves = solveCross(cs); if (!moves) return { error: 'Für diese Stellung finde ich kein Kreuz. Versuch es mit einem neuen Würfel.' };
      const pieces = cs.filter(c => kind(c.h) === 2 && sticker(c, D)).map(c => c.id);
      const sg = seg('Kreuz in ' + moves.length + ' Zügen', 'Kreuzfarbe ' + cn(D) + ' unten. Kürzeste Lösung für alle vier Kanten gleichzeitig: ' + moves.join(' ') + '. Die Kanten werden relativ zueinander gesetzt und sitzen am Schluss passend zu ihren Mitten.', moves, pieces); sg.trace = trace(cs, moves, pieces, colors); out.push(sg);
      apply(cs, moves); return { segments: out, end: cs }; }
    if (!crossOk(cs)) return { error: 'Das Kreuz (' + cn(D) + ' unten) ist noch nicht fertig. Wähle zuerst den Schritt Kreuz.' };
    if (step === 'f2l') { if (f2lOk(cs)) return { segments: [], note: 'Die ersten zwei Ebenen sind schon fertig. Weiter mit OLL.', end: cs };
      for (let i = 0; i < 4 && !f2lOk(cs); i++) { const r = solveNextPair(cs); if (!r) return out.length ? { segments: out, end: cs, note: 'Für das nächste Paar finde ich keine kurze Lösung. Löse so weit und nimm danach einen neuen Würfel.' } : { error: 'Für diese Stellung finde ich keine F2L-Lösung. Versuch es mit einem neuen Würfel.' };
        const name = cn(r.a) + '-' + cn(r.b);
        for (const s of r.plan) { const moves = (s.rot ? [s.rot] : []).concat(s.moves), b = s.before, turnTxt = s.rot ? 'Zuerst den ganzen Würfel drehen (' + s.rot + '). ' : '';
          const pos = 'Die Ecke liegt dann ' + where(b.corner) + ', ' + cn(D) + ' zeigt ' + facing(b.cornerD) + '; die Kante liegt ' + where(b.edge) + '. ';
          const facts = s.kind === 'out'
            ? 'Paar ' + name + ': ' + b.which.join(' und ') + ' steck' + (b.which.length > 1 ? 'en' : 't') + ' in einem falschen Platz. ' + turnTxt + 'Dieser Platz liegt dann vorn rechts. ' + pos + 'Mit ' + s.moves.join(' ') + ' kommt das Teil in die obere Ebene, ohne fertige Paare oder das Kreuz zu zerstören.'
            : 'Paar ' + name + ' einsetzen. ' + turnTxt + 'Der Zielplatz liegt vorn rechts. ' + pos + 'Züge: ' + s.moves.join(' ') + '.';
          const sg = seg('Paar ' + name + (s.kind === 'out' ? ': Herausholen' : ': Einsetzen'), facts, moves, r.pieces); sg.trace = trace(cs, moves, r.pieces, colors); out.push(sg); apply(cs, moves); } }
      return { segments: out, end: cs }; }
    if (!f2lOk(cs)) return { error: 'Die ersten zwei Ebenen sind noch nicht fertig. Wähle zuerst den Schritt F2L.' };
    const top = topPieces(cs).map(c => c.id);
    if (step === 'oll') { if (oriented(cs, 2) && oriented(cs, 3)) return { segments: [], note: 'Oben ist schon alles ' + cn(U) + '. Weiter mit PLL.', end: cs };
      if (!oriented(cs, 2)) { const r = pick(cs, OLL_EDGES, w => oriented(w, 2)); if (!r) return { error: 'Diesen Fall erkenne ich nicht. Versuch es mit einem neuen Würfel.' };
        const moves = (r.pre ? [r.pre] : []).concat(r.alg); out.push(seg('Blick 1: ' + r.name, 'Gelbes Kreuz, Fall ' + r.name + '. ' + r.hint + ' ' + (r.pre ? 'Dafür zuerst oben drehen (' + r.pre + '). ' : '') + 'Algorithmus: ' + llText(r.id) + '. ' + llMemo(r.id) + ' Danach zeigen alle vier Kanten oben ' + cn(U) + '.', moves, top.filter(id => kind(id.split(',').map(Number)) === 2))); out[out.length - 1].groups = llGroups(r.id, r.pre); apply(cs, moves); }
      if (!oriented(cs, 3)) { const r = pick(cs, OLL_CORNERS, w => oriented(w, 3) && oriented(w, 2)); if (!r) return { error: 'Diesen Eckenfall erkenne ich nicht. Versuch es mit einem neuen Würfel.' };
        const moves = (r.pre ? [r.pre] : []).concat(r.alg); out.push(seg('Blick 2: ' + r.name, 'Ecken drehen, Fall ' + r.name + '. ' + r.hint + ' ' + (r.pre ? 'Dafür zuerst oben drehen (' + r.pre + '). ' : '') + 'Algorithmus: ' + llText(r.id) + '. ' + llMemo(r.id) + ' Danach ist die ganze obere Seite ' + cn(U) + '.', moves, top.filter(id => kind(id.split(',').map(Number)) === 3))); out[out.length - 1].groups = llGroups(r.id, r.pre); apply(cs, moves); }
      return { segments: out, end: cs }; }
    if (!(oriented(cs, 2) && oriented(cs, 3))) return { error: 'Oben ist noch nicht alles ' + cn(U) + '. Wähle zuerst den Schritt OLL.' };
    if (step === 'pll') {
      if (!upToAuf(cs, cornersOk)) { const r = pick(cs, PLL_CORNERS, w => upToAuf(w, cornersOk)); if (!r) return { error: 'Diesen Eckenfall erkenne ich nicht. Versuch es mit einem neuen Würfel.' };
        const moves = (r.pre ? [r.pre] : []).concat(r.alg); out.push(seg('Blick 1: ' + r.name, 'Ecken an ihren Platz, Fall ' + r.name + '. ' + r.hint + ' ' + (r.pre ? 'Dafür zuerst oben drehen (' + r.pre + '). ' : '') + 'Algorithmus: ' + llText(r.id) + '. ' + llMemo(r.id) + '', moves, top.filter(id => kind(id.split(',').map(Number)) === 3))); out[out.length - 1].groups = llGroups(r.id, r.pre); apply(cs, moves); }
      if (!upToAuf(cs, solved)) { const r = pick(cs, PLL_EDGES, w => upToAuf(w, solved)); if (!r) return { error: 'Diesen Kantenfall erkenne ich nicht. Versuch es mit einem neuen Würfel.' };
        const moves = (r.pre ? [r.pre] : []).concat(r.alg); out.push(seg('Blick 2: ' + r.name, 'Kanten an ihren Platz, Fall ' + r.name + '. ' + r.hint + ' ' + (r.pre ? 'Dafür zuerst oben drehen (' + r.pre + '). ' : '') + 'Algorithmus: ' + llText(r.id) + '. ' + llMemo(r.id) + '', moves, top.filter(id => kind(id.split(',').map(Number)) === 2))); out[out.length - 1].groups = llGroups(r.id, r.pre); apply(cs, moves); }
      if (!solved(cs)) { const u = AUF.find(u => u && solved(turn(clone(cs), u))); if (!u) return { error: 'Nach den Algorithmen ist der Würfel nicht gelöst. Versuch es mit einem neuen Würfel.' }; out.push(seg('Ausrichten', 'Die obere Ebene mit ' + u + ' an ihren Platz drehen. Damit ist der Würfel gelöst.', [u], top)); apply(cs, [u]); }
      return { segments: out, end: cs }; }
    return { error: 'Unbekannter Schritt.' }; }

  // ---------- Anfängermethode und Schnellere Anfängermethode: Regeln wie auf den Merkblättern ----------
  const RM = seq("U R U' R'"), LM = seq("U' L' U L"), SM = seq("R U R' U'"), ROTS = ['', 'y', "y'", 'y2'];
  const NAMES = { anf: { r: 'Rechte Bewegung', l: 'Linke Bewegung' }, schnell: { r: 'Rechts-Move', l: 'Links-Move', s: 'Super-Move' } };
  const mk = (title, pieces) => ({ title, facts: '', moves: [], groups: [], pieces: pieces || [] });
  const add = (sg, cs, label, moves) => { moves = seq(moves); if (!moves.length) return; if (label) sg.groups.push({ label, n: moves.length }); else for (const m of moves) sg.groups.push({ label: null, n: 1 }); for (const m of moves) { sg.moves.push(m); turn(cs, m); } };
  const byId = (cs, id) => cs.find(c => c.id === id);
  const rotTo = (cs, test) => ROTS.find(r => test(r ? turn(clone(cs), r) : cs));
  const times = n => n === 1 ? 'einmal' : n === 2 ? 'zweimal' : n === 3 ? 'dreimal' : n === 4 ? 'viermal' : n === 5 ? 'fünfmal' : n + '-mal';
  const inPlace = (c, cs) => same(homeOf(c, dirs(cs)), c.p);
  const Dl = cs => letterAt(cs, [0, -1, 0]), Ul = cs => letterAt(cs, [0, 1, 0]);
  const dCorners = cs => { const D = Dl(cs); return cs.filter(c => kind(c.h) === 3 && sticker(c, D)); };
  const uCorners = cs => { const U = Ul(cs); return cs.filter(c => kind(c.h) === 3 && sticker(c, U)); };
  const uEdges = cs => { const U = Ul(cs); return cs.filter(c => kind(c.h) === 2 && sticker(c, U)); };
  const midEdges = cs => { const U = Ul(cs), D = Dl(cs); return cs.filter(c => kind(c.h) === 2 && !sticker(c, U) && !sticker(c, D)); };
  const allOk = (cs, list) => { const d = dirs(cs); return list.every(c => pieceOk(c, d)); };
  const layer1Ok = cs => crossOk(cs) && allOk(cs, dCorners(cs));
  const pname = (c, cn) => (kind(c.h) === 3 ? 'Ecke ' : 'Kante ') + c.f.filter(f => f.k).map(f => cn(f.k)).join('-');

  function stDaisy(cs, cn) { tables(); const D = Dl(cs), edges = cs.filter(c => kind(c.h) === 2 && sticker(c, D)), up = s => { const [p, n] = TE.list[s]; return p[1] === 1 && n[1] === 1; };
    if (crossOk(cs)) return { note: 'Das weisse Kreuz ist schon fertig. Weiter mit Schritt 3.' };
    const start = edges.map(c => stateOf(c, D)), code = s => ((s[0] * 24 + s[1]) * 24 + s[2]) * 24 + s[3], goal = s => up(s[0]) && up(s[1]) && up(s[2]) && up(s[3]);
    if (goal(start)) return { note: 'Das Gänseblümchen ist schon fertig. Weiter mit Schritt 2.' };
    const set = ALL18.map((m, i) => i).filter(i => ALL18[i][0] !== 'B'), from = new Map([[code(start), null]]); let layer = [start], moves = null;
    while (layer.length && !moves) { const next = [];
      for (const s of layer) { const c0 = code(s); for (const m of set) { const n = [TE.tr[s[0]][m], TE.tr[s[1]][m], TE.tr[s[2]][m], TE.tr[s[3]][m]], cn2 = code(n); if (from.has(cn2)) continue; from.set(cn2, [c0, m]);
          if (goal(n)) { moves = []; let k = cn2; while (from.get(k)) { const [pk, pm] = from.get(k); moves.unshift(ALL18[pm]); k = pk; } break; } next.push(n); } if (moves) break; }
      layer = next; }
    if (!moves) return { error: 'Für diese Stellung finde ich kein Gänseblümchen. Versuch es mit einem neuen Würfel.' };
    const sg = mk('Gänseblümchen in ' + moves.length + ' Zügen', edges.map(c => c.id)), before = clone(cs); add(sg, cs, null, moves);
    sg.facts = 'Alle vier ' + cn(D).toLowerCase() + 'en Kanten kommen nach oben rund um die ' + cn(Ul(cs)).toLowerCase() + 'e Mitte, ' + cn(D) + ' zeigt nach oben. Die Ecken und die Seitenfarben sind noch egal.'; sg.trace = trace(before, moves, sg.pieces, cn.colors);
    return { segments: [sg] }; }
  function stCross2(cs, cn) { const D = Dl(cs), out = [];
    if (crossOk(cs)) return { note: 'Das weisse Kreuz ist schon fertig. Weiter mit Schritt 3.' };
    for (let i = 0; i < 4; i++) { const d = dirs(cs), rest = cs.filter(c => kind(c.h) === 2 && sticker(c, D) && !pieceOk(c, d)); if (!rest.length) break; let best = null;
      for (const c of rest) { if (!(c.p[1] === 1 && sticker(c, D).n[1] === 1)) return { error: 'Eine ' + cn(D).toLowerCase() + 'e Kante liegt noch nicht oben im Gänseblümchen. Wähle zuerst Schritt 1.' };
        const side = c.f.find(f => f.k && f.k !== D), ui = ['', 'U', "U'", 'U2'].findIndex(u => { const w = u ? turn(clone(cs), u) : cs; return same(sticker(byId(w, c.id), side.k).n, d[side.k]); });
        if (!best || ui < best.ui) best = { c, ui, side: side.k }; }
      const sg = mk(pname(best.c, cn), [best.c.id]), u = ['', 'U', "U'", 'U2'][best.ui]; add(sg, cs, null, u); const face = NAME[key(sticker(best.c, best.side).n)]; add(sg, cs, null, face + '2');
      sg.facts = (u ? 'Oben drehen, bis ' + cn(best.side) + ' an der Seite über der ' + cn(best.side).toLowerCase() + 'en Mitte steht. ' : cn(best.side) + ' steht schon über der ' + cn(best.side).toLowerCase() + 'en Mitte. ') + 'Dann diese Seite um 180° drehen: Die Kante wandert nach unten und passt zur Mitte.'; out.push(sg); }
    return { segments: out }; }
  function stCorners(cs, cn, mid) { const fast = mid === 'schnell', N = NAMES[mid], D = Dl(cs), out = [];
    if (!crossOk(cs)) return { error: 'Das weisse Kreuz ist noch nicht fertig. Wähle zuerst den Schritt davor.' };
    if (layer1Ok(cs)) return { note: 'Die erste Ebene ist schon fertig. Weiter mit der zweiten Ebene.' };
    const ok = (w, id) => pieceOk(byId(w, id), dirs(w)) && crossOk(w), tryAll = (id, cands) => cands.find(([, ms]) => ok(apply(clone(cs), ms), id));
    const repeat = (sg, id, max) => { let n = 0; while (!ok(cs, id) && n < max) { add(sg, cs, N.r, RM); n++; } return n; };
    for (let i = 0; i < 8; i++) { const d = dirs(cs), rest = dCorners(cs).filter(c => !pieceOk(c, d)); if (!rest.length) break;
      const c = rest.find(c => c.p[1] === 1) || rest[0], id = c.id, sg = mk(pname(c, cn), [id]); let txt = '';
      if (c.p[1] === -1) { const r = rotTo(cs, w => same(byId(w, id).p, [1, -1, 1])); add(sg, cs, null, r);
        if (inPlace(byId(cs, id), cs)) { const hit = fast && tryAll(id, [[N.r, RM.concat(RM)], [N.s, SM.concat(SM)]]); let n = 2;
          if (hit) { add(sg, cs, hit[0], hit[1].slice(0, 4)); add(sg, cs, hit[0], hit[1].slice(4)); } else n = repeat(sg, id, 6);
          sg.facts = 'Die Ecke sitzt schon an ihrem Platz, ist aber verdreht. ' + (r ? 'Halte sie vorn rechts. ' : 'Sie liegt vorn rechts. ') + (hit ? hit[0] : N.r) + ' ' + times(n) + ', dann zeigt ' + cn(D) + ' nach unten.'; out.push(sg); continue; }
        add(sg, cs, N.r, RM); txt = 'Die Ecke sitzt unten im falschen Platz. ' + (r ? 'Halte sie vorn rechts und hol' : 'Hol') + ' sie mit einer ' + N.r + ' nach oben. '; }
      const r2 = rotTo(cs, w => same(homeOf(byId(w, id), dirs(w)), [1, -1, 1])); add(sg, cs, null, r2);
      const u = ['', 'U', "U'", 'U2'].find(u => same(byId(u ? turn(clone(cs), u) : cs, id).p, [1, 1, 1])); add(sg, cs, null, u);
      const wn = facing(sticker(byId(cs, id), D).n), hit = fast && tryAll(id, [[N.r, RM], [N.s, SM], [N.r, RM.concat(RM, RM)]]); let n;
      if (hit) { n = hit[1].length / 4; for (let k = 0; k < n; k++) add(sg, cs, hit[0], hit[1].slice(0, 4)); } else n = repeat(sg, id, 6);
      if (!ok(cs, id)) return { error: 'Diese Ecke lässt sich so nicht einsetzen. Versuch es mit einem neuen Würfel.' };
      sg.facts = txt + 'Der Platz der Ecke liegt vorn rechts' + (r2 ? ' (Würfel drehen)' : '') + ', die Ecke steht oben genau darüber' + (u ? ' (oben drehen)' : '') + '. ' + cn(D) + ' zeigt ' + wn + '. ' + (hit ? hit[0] : N.r) + ' ' + times(n) + (fast ? '.' : ', bis die Ecke unten passt.'); out.push(sg); }
    return { segments: out }; }
  function stMiddle(cs, cn, mid) { const N = NAMES[mid], out = [];
    if (!layer1Ok(cs)) return { error: 'Die erste Ebene (Kreuz und weisse Ecken) ist noch nicht fertig. Wähle zuerst den Schritt davor.' };
    if (allOk(cs, midEdges(cs))) return { note: 'Die zweite Ebene ist schon fertig. Weiter mit dem gelben Kreuz.' };
    for (let i = 0; i < 12; i++) { const d = dirs(cs), rest = midEdges(cs).filter(c => !pieceOk(c, d)); if (!rest.length) break; const c = rest.find(c => c.p[1] === 1);
      if (!c) { const e = rest[0], sg = mk(pname(e, cn) + ': Herausholen', [e.id]), r = rotTo(cs, w => same(byId(w, e.id).p, [1, 0, 1])); add(sg, cs, null, r); add(sg, cs, N.r, RM); add(sg, cs, null, 'y'); add(sg, cs, N.l, LM);
        sg.facts = 'Die Kante steckt in der zweiten Ebene am falschen Platz oder verkehrt herum. Halte sie vorn rechts und setze mit der Zugfolge «nach rechts» irgendeine Kante von oben dort ein. So kommt sie nach oben.'; out.push(sg); continue; }
      const id = c.id, sg = mk(pname(c, cn), [id]), side = c.f.find(f => f.k && f.n[1] === 0).k, top = c.f.find(f => f.k && f.n[1] === 1).k;
      const u = ['', 'U', "U'", 'U2'].find(u => { const w = u ? turn(clone(cs), u) : cs; return same(sticker(byId(w, id), side).n, d[side]); }); add(sg, cs, null, u);
      const r = rotTo(cs, w => same(sticker(byId(w, id), side).n, [0, 0, 1])); add(sg, cs, null, r); const right = same(dirs(cs)[top], [1, 0, 0]);
      if (right) { add(sg, cs, N.r, RM); add(sg, cs, null, 'y'); add(sg, cs, N.l, LM); } else { add(sg, cs, N.l, LM); add(sg, cs, null, "y'"); add(sg, cs, N.r, RM); }
      if (!pieceOk(byId(cs, id), dirs(cs))) return { error: 'Diese Kante lässt sich so nicht einsetzen. Versuch es mit einem neuen Würfel.' };
      sg.facts = 'Die Kante hat kein ' + cn(Ul(cs)) + ', sie gehört in die zweite Ebene. Oben drehen, bis ' + cn(side) + ' über der ' + cn(side).toLowerCase() + 'en Mitte steht, und diese Seite nach vorn halten. Oben zeigt ' + cn(top) + ': Die Kante muss nach ' + (right ? 'rechts. ' + N.r + ', Würfel drehen, ' + N.l + '.' : 'links. ' + N.l + ', Würfel drehen, ' + N.r + '.'); out.push(sg); }
    return { segments: out }; }
  function stYCross(cs, cn, mid) { const fast = mid === 'schnell', N = NAMES[mid], out = [], Y = cn(Ul(cs));
    if (!f2lOk(cs)) return { error: 'Die ersten zwei Ebenen sind noch nicht fertig. Wähle zuerst den Schritt davor.' };
    if (oriented(cs, 2)) return { note: 'Das gelbe Kreuz ist schon fertig. Weiter mit dem nächsten Schritt.' };
    const A = ['F'].concat(RM, ["F'"]), LF = ['F'].concat(SM, ["F'"]), NF = ['f'].concat(SM, ["f'"]);
    const play = (sg, alg) => { add(sg, cs, null, alg[0]); add(sg, cs, alg === A ? N.r : N.s, alg.slice(1, 5)); add(sg, cs, null, alg[5]); };
    const find = algs => rotTo(cs, w => oriented(apply(w === cs ? clone(cs) : w, algs.flat()), 2));
    for (let i = 0; i < 3 && !oriented(cs, 2); i++) { let r;
      if (!fast) { if ((r = find([A])) !== undefined) { const sg = mk('Winkel'); add(sg, cs, null, r); play(sg, A); sg.facts = 'Oben liegt ein ' + Y.toLowerCase() + 'er Winkel. Halte ihn hinten links. Vorn drehen, ' + N.r + ', vorn zurück: Das gelbe Kreuz ist fertig.'; out.push(sg); }
        else if ((r = find([A, A])) !== undefined) { const sg = mk('Linie'); add(sg, cs, null, r); play(sg, A); play(sg, A); sg.facts = 'Oben liegt eine ' + Y.toLowerCase() + 'e Linie. Halte sie waagrecht und mach die Zugfolge (vorn drehen, ' + N.r + ', vorn zurück) zweimal.'; out.push(sg); }
        else { const sg = mk('Punkt'); play(sg, A); sg.facts = 'Oben ist nur die Mitte ' + Y.toLowerCase() + '. Die Zugfolge einmal ausführen, egal wie du hältst. Danach liegt eine Linie oben.'; out.push(sg); } }
      else { if ((r = find([LF])) !== undefined) { const sg = mk('Linie'); add(sg, cs, null, r); play(sg, LF); sg.facts = 'Oben liegt eine ' + Y.toLowerCase() + 'e Linie. Halte sie waagrecht: Vorn drehen, ' + N.s + ', vorn zurück.'; out.push(sg); }
        else if ((r = find([NF])) !== undefined) { const sg = mk('Gelbe Neun'); add(sg, cs, null, r); play(sg, NF); sg.facts = 'Oben liegt die ' + Y.toLowerCase() + 'e Neun (ein Winkel). Halte sie auf 3 und 6 Uhr: Beide vorderen Ebenen zusammen drehen, ' + N.s + ', zurückdrehen.'; out.push(sg); }
        else { r = find([LF, NF]); const sg = mk('Punkt'); add(sg, cs, null, r || ''); play(sg, LF); if (r !== undefined) play(sg, NF); sg.facts = 'Oben ist nur die Mitte ' + Y.toLowerCase() + '. Erst wie bei der Linie, es entsteht die gelbe Neun. Dann direkt weiter mit der Zugfolge für die Neun.'; out.push(sg); } } }
    if (!oriented(cs, 2)) return { error: 'Das gelbe Kreuz lässt sich so nicht lösen. Versuch es mit einem neuen Würfel.' };
    return { segments: out }; }
  const K6 = seq("R U R' U R U' U' R' U"), AUFS = ['', 'U', "U'", 'U2'];
  const aufTo = (cs, test) => AUFS.find(u => test(u ? turn(clone(cs), u) : cs));
  function stEdges(cs, cn) { const out = [], okE = w => allOk(w, uEdges(w));
    if (!f2lOk(cs) || !oriented(cs, 2)) return { error: 'Das gelbe Kreuz ist noch nicht fertig. Wähle zuerst den Schritt davor.' };
    if (okE(cs)) return { note: 'Die Kanten passen schon zu ihren Mitten. Weiter mit den Ecken.' };
    for (let i = 0; i < 4 && !okE(cs); i++) { const u = aufTo(cs, okE);
      if (u !== undefined) { const sg = mk('Oben ausrichten', uEdges(cs).map(c => c.id)); add(sg, cs, null, u); sg.facts = 'Oben drehen, bis alle vier Kanten zu ihren Mitten passen.'; out.push(sg); break; }
      let hit = null; for (const u1 of AUFS) { for (const r of ROTS) { const w = apply(clone(cs), [u1, r].filter(Boolean).concat(K6)); if (aufTo(w, okE) !== undefined) { hit = [u1, r]; break; } } if (hit) break; }
      const sg = mk(hit ? 'Zwei Kanten passen' : 'Gegenüberliegende Kanten', uEdges(cs).map(c => c.id)); if (hit) { add(sg, cs, null, hit[0]); add(sg, cs, null, hit[1]); } add(sg, cs, null, K6);
      sg.facts = hit ? 'Oben drehen, bis zwei benachbarte Kanten zu ihren Mitten passen. Halte diese beiden hinten und rechts. Dann die Zugfolge: Sie tauscht die beiden anderen Kanten.' : 'Es passen nur zwei gegenüberliegende Kanten. Die Zugfolge einmal ausführen, danach passen zwei benachbarte Kanten.'; out.push(sg); }
    if (!okE(cs)) return { error: 'Die Kanten lassen sich so nicht ausrichten. Versuch es mit einem neuen Würfel.' };
    return { segments: out }; }
  function stPlace(cs, cn, mid) { const N = NAMES[mid], out = [], okP = w => uCorners(w).every(c => inPlace(c, w));
    if (!f2lOk(cs) || !oriented(cs, 2) || aufTo(cs, w => allOk(w, uEdges(w))) === undefined) return { error: 'Die gelben Kanten passen noch nicht zu ihren Mitten. Wähle zuerst den Schritt davor.' };
    const u = aufTo(cs, w => allOk(w, uEdges(w))); if (u) { const sg = mk('Oben ausrichten'); add(sg, cs, null, u); sg.facts = 'Oben drehen, bis alle vier Kanten zu ihren Mitten passen.'; out.push(sg); }
    if (okP(cs)) return out.length ? { segments: out } : { note: 'Alle Ecken sind schon an ihrem Platz. Weiter mit Schritt 7.' };
    for (let i = 0; i < 4 && !okP(cs); i++) { const r = rotTo(cs, w => inPlace(w.find(c => same(c.p, [1, 1, 1])), w)), sg = mk(r === undefined ? 'Keine Ecke passt' : 'Ecken tauschen', uCorners(cs).map(c => c.id));
      add(sg, cs, null, r || ''); for (let k = 0; k < 3; k++) add(sg, cs, N.r, RM); add(sg, cs, null, 'y'); for (let k = 0; k < 3; k++) add(sg, cs, N.l, LM);
      sg.facts = (r === undefined ? 'Keine Ecke ist an ihrem Platz. Die Zugfolge einmal von irgendwo ausführen, danach passt eine Ecke. ' : 'Eine Ecke ist schon an ihrem Platz (die drei Farben passen zu den drei Mitten, sie darf verdreht sein). Halte sie oben vorn rechts. ') + 'Dreimal ' + N.r + ', Würfel drehen, dreimal ' + N.l + ': Die anderen drei Ecken tauschen die Plätze.'; out.push(sg); }
    if (!okP(cs)) return { error: 'Die Ecken lassen sich so nicht tauschen. Versuch es mit einem neuen Würfel.' };
    return { segments: out }; }
  function stTwist(cs, cn, mid) { const fast = mid === 'schnell', N = NAMES[mid], out = [], Y = Ul(cs), down = c => same(sticker(c, Y).n, [0, -1, 0]);
    if (!f2lOk(cs) || !allOk(cs, uEdges(cs)) || !uCorners(cs).every(c => inPlace(c, cs))) return { error: 'Die gelben Ecken sind noch nicht alle an ihrem Platz. Wähle zuerst den Schritt davor.' };
    const ids = uCorners(cs).map(c => c.id), s0 = mk('Würfel umdrehen', ids); add(s0, cs, null, 'z2'); s0.facts = 'Dreh den Würfel um: ' + cn(Dl(cs)) + ' ist jetzt unten, ' + cn(Ul(cs)) + ' oben. Ab jetzt bleibt die Vorderseite immer dieselbe. Zwischendurch sieht der Würfel verdreht aus. Das ist normal.'; out.push(s0);
    for (let i = 0; i < 5; i++) { const rest = ids.map(id => byId(cs, id)).filter(c => !down(c)); if (!rest.length) break; const sg = mk('', []); let nD = 0;
      while (down(cs.find(c => same(c.p, [1, -1, 1]))) && nD < 4) { add(sg, cs, null, 'D'); nD++; }
      const c = cs.find(c => same(c.p, [1, -1, 1])); sg.pieces = [c.id]; sg.title = pname(c, cn); const wn = facing(sticker(c, Y).n); let n = 0, nm = N.r;
      const hit = fast && [[N.r, RM], [N.s, SM]].find(([, m]) => down(byId(apply(clone(cs), m.concat(m)), c.id)));
      if (hit) { nm = hit[0]; n = 2; add(sg, cs, nm, hit[1]); add(sg, cs, nm, hit[1]); } else while (!down(byId(cs, c.id)) && n < 6) { add(sg, cs, N.r, RM); n++; }
      sg.facts = (nD ? 'Nur unten drehen, bis die nächste verdrehte Ecke unten vorn rechts liegt. ' : 'Die Ecke unten vorn rechts ist verdreht. ') + cn(Y) + ' zeigt ' + wn + '. ' + nm + ' ' + times(n) + ', dann zeigt ' + cn(Y) + ' nach unten. Den Würfel nicht drehen, auch wenn oben alles durcheinander aussieht.'; out.push(sg); }
    if (!solved(cs)) { const u = ['D', "D'", 'D2'].find(u => solved(turn(clone(cs), u))); if (!u) return { error: 'Die Ecken lassen sich so nicht drehen. Versuch es mit einem neuen Würfel.' };
      const sg = mk('Unten ausrichten', ids); add(sg, cs, null, u); sg.facts = 'Zum Schluss unten drehen, bis alles passt. Der Würfel ist gelöst.'; out.push(sg); }
    return { segments: out }; }
  function stCrossFast(cs, cn) { const D = Dl(cs); if (crossOk(cs)) return { note: 'Das Kreuz ist schon fertig. Weiter mit den Ecken.' };
    const moves = solveCross(cs); if (!moves) return { error: 'Für diese Stellung finde ich kein Kreuz. Versuch es mit einem neuen Würfel.' };
    const sg = mk('Kreuz in ' + moves.length + ' Zügen', cs.filter(c => kind(c.h) === 2 && sticker(c, D)).map(c => c.id)), before = clone(cs); add(sg, cs, null, moves);
    sg.facts = 'Das ' + cn(D).toLowerCase() + 'e Kreuz wird direkt unten gebaut, ohne Gänseblümchen. Achte auf die Reihenfolge der Seitenfarben, am Schluss passt jede Kante zu ihrer Mitte.'; sg.trace = trace(before, moves, sg.pieces, cn.colors); return { segments: [sg] }; }
  const STEPS = { daisy: stDaisy, cross2: stCross2, crossfast: stCrossFast, corners: stCorners, middle: stMiddle, ycross: stYCross, edges: stEdges, place: stPlace, twist: stTwist };
  // ---------- CFOP: die ganze PLL in einem Blick ----------
  // Name, Algorithmus, woran man den Fall in dieser Haltung erkennt
  const PLL = [
    ['Ua-Perm', "M2 U M U2 M' U M2", 'Hinten ist ein fertiger Balken, die Ecken stimmen. Die vordere Kante gehört nach rechts.'],
    ['Ub-Perm', "M2 U' M U2 M' U' M2", 'Hinten ist ein fertiger Balken, die Ecken stimmen. Die vordere Kante gehört nach links.'],
    ['H-Perm', 'M2 U M2 U2 M2 U M2', 'Auf allen vier Seiten Scheinwerfer. Jede Kante gehört auf die gegenüberliegende Seite.'],
    ['Z-Perm', "M' U M2 U M2 U M' U2 M2 U'", 'Auf allen vier Seiten Scheinwerfer. Die Kanten vorn und links gehören vertauscht, ebenso hinten und rechts.'],
    ['Aa-Perm', "x R' U R' D2 R U' R' D2 R2 x'", 'Alle Kanten stimmen. Scheinwerfer hinten, vorn links ein Winkel aus zwei Zweierblöcken.'],
    ['Ab-Perm', "x R2 D2 R U R' D2 R U' R x'", 'Alle Kanten stimmen. Scheinwerfer rechts, vorn links ein Winkel aus zwei Zweierblöcken.'],
    ['E-Perm', "x' R U' R' D R U R' D' R U R' D R U' R' D' x", 'Alle Kanten stimmen, aber keine Seite hat Scheinwerfer oder einen Zweierblock.'],
    ['T-Perm', "R U R' U' R' F R2 U' R' U' R U R' F'", 'Scheinwerfer links. Vorn und hinten je ein Zweierblock, der an die linke Seite stösst.'],
    ['Ja-Perm', "L' U' L F L' U' L U L F' L2 U L", 'Rechts ein fertiger Balken. Vorn liegt der Zweierblock links.'],
    ['Jb-Perm', "R U R' F' R U R' U' R' F R2 U' R'", 'Links ein fertiger Balken. Vorn liegt der Zweierblock rechts.'],
    ['F-Perm', "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", 'Links ein fertiger Balken. Auf den anderen drei Seiten passt nichts zusammen.'],
    ['Ra-Perm', "R U' R' U' R U R D R' U' R D' R' U2 R'", 'Scheinwerfer links. Genau ein Zweierblock: vorn links, direkt neben den Scheinwerfern.'],
    ['Rb-Perm', "R' U2 R U2 R' F R U R' U' R' F' R2", 'Scheinwerfer vorn. Genau ein Zweierblock: links vorn, direkt neben den Scheinwerfern.'],
    ['Y-Perm', "F R U' R' U' R U R' F' R U R' U' R' F R F'", 'Keine Scheinwerfer. Zwei Zweierblöcke: vorn links und rechts hinten.'],
    ['V-Perm', "R' U R U' R' f' U' R U2 R' U' R U' R' f R", 'Keine Scheinwerfer. Zwei Zweierblöcke bilden vorn links einen Winkel.'],
    ['Na-Perm', "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'", 'Keine Scheinwerfer. Jede Seite hat einen Zweierblock, immer rechts.'],
    ['Nb-Perm', "R' U R U' R' F' U' F R U R' F R' F' R U' R", 'Keine Scheinwerfer. Jede Seite hat einen Zweierblock, immer links.'],
    ['Ga-Perm', "R2 U R' U R' U' R U' R2 D U' R' U R D'", 'Scheinwerfer links, ein Zweierblock vorn rechts.'],
    ['Gb-Perm', "R' U' R U D' R2 U R' U R U' R U' R2 D", 'Scheinwerfer links, ein Zweierblock rechts hinten.'],
    ['Gc-Perm', "R2 U' R U' R U R' U R2 D' U R U' R' D", 'Scheinwerfer links, ein Zweierblock hinten rechts.'],
    ['Gd-Perm', "R U R' U' D R2 U' R U' R' U R' U R2 D'", 'Scheinwerfer links, ein Zweierblock rechts vorn.']];
  function stPllFull(cs, cn) { const U = Ul(cs), out = [], top = topPieces(cs).map(c => c.id);
    if (!f2lOk(cs)) return { error: 'Die ersten zwei Ebenen sind noch nicht fertig. Wähle zuerst den Schritt F2L.' };
    if (!(oriented(cs, 2) && oriented(cs, 3))) return { error: 'Oben ist noch nicht alles ' + cn(U) + '. Wähle zuerst den Schritt OLL.' };
    if (!upToAuf(cs, solved)) { let hit = null; for (const [name, alg, hint] of PLL) { for (const u of AUF) { const w = apply(clone(cs), (u + ' ' + alg).trim()); if (upToAuf(w, solved)) { hit = { name, alg: seq(alg), hint, u }; break; } } if (hit) break; }
      if (!hit) return { error: 'Diesen Fall erkenne ich nicht. Versuch es mit einem neuen Würfel.' };
      const sg = mk(hit.name, top); add(sg, cs, null, hit.u); add(sg, cs, hit.name, hit.alg); sg.facts = (hit.u ? 'Zuerst oben drehen (' + hit.u + '), bis der Fall so liegt: ' : 'So liegt der Fall: ') + hit.hint + ' Algorithmus: ' + hit.alg.join(' ') + '.'; out.push(sg); }
    if (!solved(cs)) { const u = AUF.find(u => u && solved(turn(clone(cs), u))); if (!u) return { error: 'Nach dem Algorithmus ist der Würfel nicht gelöst. Versuch es mit einem neuen Würfel.' }; const sg = mk('Ausrichten', top); add(sg, cs, null, u); sg.facts = 'Die obere Ebene mit ' + u + ' an ihren Platz drehen. Damit ist der Würfel gelöst.'; out.push(sg); }
    return { segments: out }; }
  function solveMethod(cs0, method, step, colors) { if (method === 'cfop' || (method === 'cfop2' && step !== 'pll')) return solveStep(cs0, step, colors);
    if (method === 'cfop2') { const cs = clone(cs0), cn = k => COLOR[colors[k]] || colors[k]; if (solved(cs)) return { segments: [], note: 'Der Würfel ist schon gelöst.', end: cs }; const r = stPllFull(cs, cn); return r.error ? r : { segments: r.segments, end: cs }; }
    const cs = clone(cs0), cn = k => COLOR[colors[k]] || colors[k]; cn.colors = colors;
    if (solved(cs)) return { segments: [], note: 'Der Würfel ist schon gelöst.', end: cs };
    const r = STEPS[step](cs, cn, method); if (r.error) return r; return { segments: r.segments || [], note: r.note, end: cs }; }

  root.Cube = { fresh, clone, turn, apply, inv, invMove, seq, parse, ra, rq, dirs, solved, kind, key, VEC, LET, sticker, pieceOk,
    skey, VIEW, scanToStickersAuto, stickersToCube, cubeToStickers, parity,
    solveCross, solveNextPair, trace, ALL18, solveMethod, inPlace, PLL, LL2, LLP, llText, solveStep, crossOk, f2lOk, COLOR };
})(typeof window !== 'undefined' ? window : globalThis);
