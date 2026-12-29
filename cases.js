// Würfel-Coach: die 16 Fälle von 2-Look OLL und 2-Look PLL für den Trainer. Reine Daten und Prüfungen, ohne DOM.
(function (root) {
  'use strict';
  const C = root.Cube;
  // Gruppe, Kennung, Name, Merkhilfe zum Erkennen, Hauptalgorithmus, Alternativen
  const RAW = [
    ['ollE', 'line', 'Linie', 'Zwei gelbe Kanten liegen sich gegenüber. Halte die Linie waagrecht.', "F R U R' U' F'", []],
    ['ollE', 'angle', 'Winkel', 'Zwei gelbe Kanten nebeneinander. Halte den Winkel hinten links.', "F U R U' R' F'", ["U2 f R U R' U' f'"]],
    ['ollE', 'dot', 'Punkt', 'Keine Kante zeigt Gelb nach oben. Die Haltung ist egal.', "R U' R2 D' r U r' D R2 U R'", ["U F R U R' U' F' f R U R' U' f'", "F R U R' U' F' f R U R' U' f'"]],
    ['ollC', 'sune', 'Sune', 'Eine gelbe Ecke, vorn links. Vorn rechts zeigt Gelb zu dir.', "R U R' U R U2 R'", ["y' R' U2 R U R' U R"]],
    ['ollC', 'antisune', 'Antisune', 'Eine gelbe Ecke, hinten links. Vorn links zeigt Gelb zu dir.', "R' U' R U' R' U2 R", ["y R U2 R' U' R U' R'"]],
    ['ollC', 'h', 'H', 'Keine gelbe Ecke. Gelb zeigt zweimal nach links und zweimal nach rechts.', "R U R' U R U' R' U R U2 R'", ["y R U2 R' U' R U R' U' R U' R'"]],
    ['ollC', 'pi', 'Pi', 'Keine gelbe Ecke. Links zeigt Gelb zweimal zur Seite, rechts nach vorn und nach hinten.', "R U2 R2 U' R2 U' R2 U2 R", ["R' U2 R2 U R2 U R2 U2 R'"]],
    ['ollC', 'u', 'U (Scheinwerfer)', 'Zwei gelbe Ecken vorn. Hinten zeigt Gelb zweimal nach hinten.', "R2 D' R U2 R' D R U2 R", ["U2 R2 D R' U2 R D' R' U2 R'"]],
    ['ollC', 't', 'T', 'Zwei gelbe Ecken rechts. Links zeigt Gelb nach vorn und nach hinten.', "r U R' U' r' F R F'", []],
    ['ollC', 'l', 'L (Diagonal)', 'Zwei gelbe Ecken diagonal: hinten links und vorn rechts.', "F R' F' r U R U' r'", ["R U2 R D R' U2 R D' R2"]],
    ['pllC', 'adj', 'Ecken nebeneinander', 'Eine Seite hat Scheinwerfer: zwei gleiche Ecken. Halte sie links.', "R U R' U' R' F R2 U' R' U' R U R' F'", ["R U R' U' R' F R2 U' R' U F' L' U L U2"]],
    ['pllC', 'diag', 'Ecken diagonal', 'Keine Seite hat Scheinwerfer.', "F R U' R' U' R U R' F' R U R' U' R' F R F'", ["F R' F R2 U' R' U' R U R' F' R U R' U' F'"]],
    ['pllE', 'ua', 'Ua', 'Hinten ein fertiger Balken. Die vordere Kante gehört nach rechts.', "R U' R U R U R U' R' U' R2", ["M2 U M U2 M' U M2"]],
    ['pllE', 'ub', 'Ub', 'Hinten ein fertiger Balken. Die vordere Kante gehört nach links.', "R2 U R U R' U' R' U' R' U R'", ["M2 U' M U2 M' U' M2"]],
    ['pllE', 'hp', 'H-Perm', 'Kein Balken. Jede Kante gehört auf die gegenüberliegende Seite.', 'M2 U M2 U2 M2 U M2', ["M2 U' M2 U2 M2 U' M2"]],
    ['pllE', 'zp', 'Z-Perm', 'Kein Balken. Die vordere Kante tauscht mit der linken, die hintere mit der rechten.', "M' U M2 U M2 U M' U2 M2 U'", ["U M' U' M2 U' M2 U' M' U2 M2"]]];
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
