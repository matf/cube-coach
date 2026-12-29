// Würfel-Coach: die 16 Fälle von 2-Look OLL und 2-Look PLL für den Trainer. Reine Daten und Prüfungen, ohne DOM.
(function (root) {
  'use strict';
  const C = root.Cube;
  // Gruppe, Kennung, Name, Merkhilfe zum Erkennen, Hauptalgorithmus, Alternativen
  const RAW = C.LL2;
  const GROUPS = [['ollE', 'OLL 1: Kanten', 'Gelbes Kreuz'], ['ollC', 'OLL 2: Ecken', 'Oben alles gelb'], ['pllC', 'PLL 1: Ecken', 'Ecken an ihren Platz'], ['pllE', 'PLL 2: Kanten', 'Kanten an ihren Platz']];
  const top = (cs, k) => cs.filter(q => q.p[1] === 1 && C.kind(q.h) === k), upY = q => C.sticker(q, 'U').n[1] === 1, AUF = ['', 'U', "U'", 'U2'];
  const anyAuf = (cs, test) => AUF.some(u => test(u ? C.turn(C.clone(cs), u) : cs));
  // Ziel des Schritts, zu dem der Fall gehört
  const GOAL = { ollE: cs => top(cs, 2).every(upY), ollC: cs => top(cs, 2).every(upY) && top(cs, 3).every(upY),
    pllC: cs => anyAuf(cs, w => { const d = C.dirs(w); return top(w, 3).every(q => C.pieceOk(q, d)); }), pllE: cs => anyAuf(cs, C.solved) };
  const lower = cs => { const d = C.dirs(cs); return cs.filter(q => q.h[1] <= 0).every(q => C.pieceOk(q, d)); };
  const CASES = RAW.map(([group, id, name, hint, main, alts]) => { const start = C.apply(C.fresh(), C.inv(main)), works = a => { const w = C.apply(C.clone(start), a); return lower(w) && GOAL[group](w); };
    const holds = AUF.map(u => { const w = C.apply(u ? C.turn(C.clone(start), u) : C.clone(start), main); return { u, ok: lower(w) && GOAL[group](w) }; });
    return { group, id, name, hint, main, holds, setup: C.inv(main).join(' '), alts: alts.filter(works), rejected: alts.filter(a => !works(a)), ok: works(main) && !GOAL[group](start) }; });
  root.Trainer = { CASES, GROUPS, GOAL, lower };
})(typeof window !== 'undefined' ? window : globalThis);
