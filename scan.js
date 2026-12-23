// Würfel-Coach: Farben aus zwei Fotos lesen. Reine Rechnung ohne DOM: Geometrie der drei sichtbaren Seiten, Farbproben, Zuordnung zu sechs Farben.
(function (root) {
  'use strict';
  // Sieben Punkte beschreiben den Würfel über Eck: Mitte (wo sich drei Seiten treffen), oben, oben rechts, unten rechts, unten, unten links, oben links.
  const KEYS = ['c', 't', 'tr', 'br', 'b', 'bl', 'tl'];
  // Startlage der Punkte: ein Würfel, wie ihn ein Handy von schräg oben sieht. Die obere Seite ist gross, nach unten laufen die Kanten zusammen.
  function defaultHandles(aspect) { const yaw = -Math.PI / 4, pitch = 44 * Math.PI / 180, D = 9, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const pr = ([x, y, z]) => { const x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, k = D / (D - z2 * 1.5); return [x1 * 1.5 * k, -y2 * 1.5 * k]; };
    const raw = { c: pr([1, 1, 1]), t: pr([-1, 1, -1]), tr: pr([1, 1, -1]), br: pr([1, -1, -1]), b: pr([1, -1, 1]), bl: pr([-1, -1, 1]), tl: pr([-1, 1, 1]) };
    const xs = KEYS.map(k => raw[k][0]), ys = KEYS.map(k => raw[k][1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const size = .64 / Math.max(x1 - x0, y1 - y0), w = Math.min(1, 1 / aspect), h = Math.min(1, aspect), out = {};
    for (const k of KEYS) out[k] = [.5 + (raw[k][0] - (x0 + x1) / 2) * size * w, .5 + (raw[k][1] - (y0 + y1) / 2) * size * h]; return out; }
  // Die vier Ecken jeder Seite in der Reihenfolge (0,0), (1,0), (0,1), (1,1) für Spalte/Zeile
  const QUADS = h => ({ top: [h.t, h.tr, h.tl, h.c], left: [h.tl, h.c, h.bl, h.b], right: [h.c, h.tr, h.b, h.br] });
  // Perspektivische Abbildung vom Einheitsquadrat auf ein Viereck
  function warp([p00, p10, p01, p11]) { const dx1 = p10[0] - p11[0], dx2 = p01[0] - p11[0], dx3 = p00[0] - p10[0] + p11[0] - p01[0], dy1 = p10[1] - p11[1], dy2 = p01[1] - p11[1], dy3 = p00[1] - p10[1] + p11[1] - p01[1];
    const den = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    const a = p10[0] - p00[0] + g * p10[0], b = p01[0] - p00[0] + h * p01[0], d = p10[1] - p00[1] + g * p10[1], e = p01[1] - p00[1] + h * p01[1];
    return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + p00[0]) / w, (d * u + e * v + p00[1]) / w]; }; }
  // 27 Messpunkte: Reihenfolge top, left, right; je Zeile, je Spalte
  function points(handles) { const q = QUADS(handles), out = [];
    for (const face of ['top', 'left', 'right']) { const f = warp(q[face]); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push(f((c + .5) / 3, (r + .5) / 3)); }
    return out; }
  // Mittlere Farbe um einen Punkt; die hellsten Pixel (Spiegelungen) und die dunkelsten (Fugen) zählen nicht mit
  function sample(img, x, y, rad) { const px = [], x0 = Math.max(0, Math.round(x - rad)), x1 = Math.min(img.width - 1, Math.round(x + rad)), y0 = Math.max(0, Math.round(y - rad)), y1 = Math.min(img.height - 1, Math.round(y + rad));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const k = (j * img.width + i) * 4; px.push([img.data[k], img.data[k + 1], img.data[k + 2]]); }
    if (!px.length) return [128, 128, 128]; px.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    const lo = Math.floor(px.length * .15), hi = Math.max(lo + 1, Math.ceil(px.length * .75)), s = [0, 0, 0]; for (let i = lo; i < hi; i++) for (let k = 0; k < 3; k++) s[k] += px[i][k];
    return s.map(v => v / (hi - lo)); }
  function sampleAll(img, handles) { const pts = points(handles), h = handles, size = Math.hypot((h.tr[0] - h.tl[0]) * img.width, (h.b[1] - h.t[1]) * img.height) / 2, rad = Math.max(2, size * .028);
    return pts.map(p => sample(img, p[0] * img.width, p[1] * img.height, rad)); }
  // sRGB -> Lab
  function lab([r, g, b]) { const f = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }, R = f(r), G = f(g), B = f(b);
    const t = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116, X = t((.4124 * R + .3576 * G + .1805 * B) / .95047), Y = t(.2126 * R + .7152 * G + .0722 * B), Z = t((.0193 * R + .1192 * G + .9505 * B) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; }
  // Abstand zweier Farben: Die Helligkeit zählt wenig, weil die drei Seiten verschieden beleuchtet sind
  const dist = (p, q) => Math.hypot((p[0] - q[0]) * .3, p[1] - q[1], p[2] - q[2]);
  // Zuordnung mit kleinsten Gesamtkosten (ungarische Methode), cost[i][j], quadratisch
  function assign(cost) { const n = cost.length, u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), p = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const minv = new Array(n + 1).fill(Infinity), used = new Array(n + 1).fill(false);
      do { used[j0] = true; const i0 = p[j0]; let delta = Infinity, j1 = 0;
        for (let j = 1; j <= n; j++) if (!used[j]) { const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < delta) { delta = minv[j]; j1 = j; } }
        for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; j0 = j1; } while (p[j0] !== 0);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
    const res = new Array(n); for (let j = 1; j <= n; j++) res[p[j] - 1] = j - 1; return res; }
  // Namen der sechs Mitten: Weiss ist die blasseste, die anderen der Reihe nach im Farbkreis
  function nameCentres(labs) { const chroma = labs.map(l => Math.hypot(l[1], l[2])), w = chroma.indexOf(Math.min(...chroma)), names = new Array(6); names[w] = 'W';
    const rest = labs.map((l, i) => i).filter(i => i !== w).sort((i, j) => hue(labs[i]) - hue(labs[j])); ['R', 'O', 'Y', 'G', 'B'].forEach((k, n) => { names[rest[n]] = k; }); return names; }
  const hue = l => (Math.atan2(l[2], l[1]) * 180 / Math.PI + 400) % 360;   // Rot liegt nahe 0 Grad und soll nicht hinter Blau einsortiert werden
  // Zwei Fotos mit je 27 Farbproben -> Buchstaben im Format von Cube.scanToStickersAuto. Jede Farbe kommt genau neunmal vor.
  function classify(rgbA, rgbB) { const all = rgbA.concat(rgbB).map(lab), mid = [4, 13, 22, 31, 40, 49], names = nameCentres(mid.map(i => all[i])), others = all.map((l, i) => i).filter(i => !mid.includes(i));
    let proto = mid.map(i => [all[i]]), pick = null; const near = (l, k) => Math.min(...proto[k].map(q => dist(l, q)));
    // Runde 1 misst gegen die sechs Mitten. Danach zählt jedes schon zugeordnete Feld als weiteres Muster seiner Farbe: So findet ein dunkles Rot zum dunklen Rot der Nachbarseite.
    for (let round = 0; round < 3; round++) { const cost = others.map(i => { const row = []; for (let k = 0; k < 6; k++) { const d = near(all[i], k); for (let n = 0; n < 8; n++) row.push(d * d); } return row; });
      pick = assign(cost).map(j => Math.floor(j / 8)); proto = mid.map((m, k) => [all[m]].concat(others.filter((i, x) => pick[x] === k && near(all[i], k) < 14).map(i => all[i]))); }
    const letters = new Array(54), cost = all.map(l => { const o = {}; names.forEach((n, k) => { o[n] = Math.pow(near(l, k), 2); }); return o; });
    mid.forEach((m, k) => { letters[m] = names[k]; }); others.forEach((i, x) => { letters[i] = names[pick[x]]; }); return { letters, cost, fixed: mid }; }
  // Ergibt die Zuordnung keinen möglichen Würfel, wird ein Paar unsicherer Felder vertauscht, bis einer entsteht. Mehr als ein Tausch wäre geraten und bleibt dem Menschen überlassen. Liefert die neuen Buchstaben und die geänderten Felder, oder null.
  function repair(res, valid) { if (valid(res.letters)) return { letters: res.letters, changed: [] }; const L = res.letters, C = res.cost, free = L.map((l, i) => i).filter(i => !res.fixed.includes(i)), swaps = [];
    for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) { const i = free[a], j = free[b]; if (L[i] !== L[j]) swaps.push([C[i][L[j]] + C[j][L[i]] - C[i][L[i]] - C[j][L[j]], i, j]); }
    swaps.sort((x, y) => x[0] - y[0]); const tryIt = list => { const t = L.slice(); for (const [, i, j] of list) { const v = t[i]; t[i] = t[j]; t[j] = v; } return valid(t) ? { letters: t, changed: list.flatMap(s => [s[1], s[2]]) } : null; };
    for (const sw of swaps.slice(0, 500)) { const r = tryIt([sw]); if (r) return r; }
    return null; }
  function toScan(letters) { const face = (o) => [0, 1, 2].map(r => letters.slice(o + r * 3, o + r * 3 + 3)), ph = o => ({ top: face(o), left: face(o + 9), right: face(o + 18) }); return { photo1: ph(0), photo2: ph(27) }; }
  root.Scan = { KEYS, defaultHandles, points, sampleAll, classify, repair, toScan, lab, warp };
})(typeof window !== 'undefined' ? window : globalThis);
