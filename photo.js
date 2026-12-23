// Würfel-Coach: eigenen Würfel aus zwei Fotos über Eck einlesen. Alles geschieht im Browser, die Fotos verlassen das Gerät nicht.
'use strict';
const PH = { step: 0, shots: [null, null], stream: null, drag: null, letters: null, raf: 0, sel: -1, changed: new Set() };
const NAMES = { W: 'Weiss', Y: 'Gelb', G: 'Grün', B: 'Blau', R: 'Rot', O: 'Orange' };
const validLetters = L => { try { return C.stickersToCube(C.scanToStickersAuto(Scan.toScan(L))).errors.length === 0; } catch (e) { return false; } };
const STEPS = ['Irgendeine Ecke: Drei Seiten ganz im Bild.', 'Würfel auf den Kopf stellen und drehen: Die drei anderen Seiten.'];
const pmsg = (cls, text) => { const m = $('ownMsg'); m.hidden = !text; m.className = 'msg ' + cls; m.textContent = text; };
const show = (ids, on) => { for (const id of ids) $(id).hidden = !on; };

function stopCam() { if (PH.stream) for (const t of PH.stream.getTracks()) t.stop(); PH.stream = null; $('video').srcObject = null; $('video').hidden = true; cancelAnimationFrame(PH.raf); }
async function startCam() { stopCam(); try { if (!navigator.mediaDevices) throw new Error('none');
    PH.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    const v = $('video'); v.srcObject = PH.stream; v.hidden = false; await v.play().catch(() => {}); return true; }
  catch (e) { stopCam(); return false; } }

// ---------- Zeichnen: Foto oder Kamerabild mit Führungslinien, Griffen und Messpunkten ----------
function overlay(c, w, h, handles, opt) { const P = k => [handles[k][0] * w, handles[k][1] * h], line = (keys, close) => { c.beginPath(); keys.forEach((k, i) => { const p = P(k); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); if (close) c.closePath(); c.stroke(); };
  const s = Math.max(1, w / 420); c.lineJoin = 'round'; c.lineCap = 'round';
  for (const [col, lw] of [['rgba(16,36,58,.75)', 5 * s], ['#fff', 2.2 * s]]) { c.strokeStyle = col; c.lineWidth = lw; line(['t', 'tr', 'br', 'b', 'bl', 'tl'], true); line(['c', 'tl']); line(['c', 'tr']); line(['c', 'b']); }
  if (opt.dots) Scan.points(handles).forEach((p, i) => { c.beginPath(); c.arc(p[0] * w, p[1] * h, 8.5 * s, 0, 7); c.fillStyle = opt.dots[i]; c.fill(); c.lineWidth = 2 * s; c.strokeStyle = '#10243a'; c.stroke(); c.lineWidth = s; c.strokeStyle = '#fff'; c.stroke();
      if (opt.mark && opt.mark(i)) { c.beginPath(); c.arc(p[0] * w, p[1] * h, 13.5 * s, 0, 7); c.lineWidth = 3.5 * s; c.strokeStyle = opt.mark(i) === 2 ? '#10243a' : '#f6d21c'; c.stroke(); c.lineWidth = 1.2 * s; c.strokeStyle = '#fff'; c.stroke(); } });
  if (opt.grips) for (const k of Scan.KEYS) { const p = P(k); c.beginPath(); c.arc(p[0], p[1], 11 * s, 0, 7); c.fillStyle = 'rgba(246,210,28,.9)'; c.fill(); c.lineWidth = 2.5 * s; c.strokeStyle = '#10243a'; c.stroke(); } }
function fit(cv, aspect) { const w = cv.clientWidth || 320, dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(w / aspect * dpr); return [cv.width, cv.height]; }
const rgbCss = c => 'rgb(' + c.map(Math.round).join(',') + ')';
function drawLive() { const v = $('video'), cv = $('shot'); if (!PH.stream) return; if (v.videoWidth) { const [w, h] = fit(cv, v.videoWidth / v.videoHeight), c = cv.getContext('2d'); c.clearRect(0, 0, w, h); overlay(c, w, h, Scan.defaultHandles(w / h), {}); } PH.raf = requestAnimationFrame(drawLive); }
function drawShot() { const sh = PH.shots[PH.step], cv = $('shot'), [w, h] = fit(cv, sh.img.width / sh.img.height), c = cv.getContext('2d'); c.drawImage(sh.img, 0, 0, w, h);
  sh.rgb = Scan.sampleAll(sh.data, sh.handles); overlay(c, w, h, sh.handles, { grips: true, dots: sh.rgb.map(rgbCss) }); }
function drawResult() { const cv = $('shot'), a = PH.shots[0], b = PH.shots[1], asp = a.img.width / a.img.height, asp2 = b.img.width / b.img.height, W = cv.clientWidth || 320, dpr = Math.min(2, window.devicePixelRatio || 1);
  const stack = W < 520, w1 = stack ? W : W / 2, h1 = w1 / asp, h2 = w1 / asp2; cv.width = Math.round(W * dpr); cv.height = Math.round((stack ? h1 + h2 : Math.max(h1, h2)) * dpr); const c = cv.getContext('2d'); c.fillStyle = '#10243a'; c.fillRect(0, 0, cv.width, cv.height);
  PH.rects = [[0, 0, w1, h1], stack ? [0, h1, w1, h2] : [w1, 0, w1, h2]];
  [a, b].forEach((sh, i) => { const [x, y, w, h] = PH.rects[i].map(v => v * dpr); c.save(); c.translate(x, y); c.drawImage(sh.img, 0, 0, w, h); overlay(c, w, h, sh.handles, { dots: PH.letters.slice(i * 27, i * 27 + 27).map(k => HEX[k]), mark: j => PH.sel === i * 27 + j ? 2 : PH.changed.has(i * 27 + j) ? 1 : 0 }); c.restore(); }); }

// ---------- Ablauf ----------
async function begin(step) { PH.step = step; PH.letters = null; $('ownPal').hidden = true; $('ownPanel').hidden = false; $('ownStart').hidden = true; $('shotBox').classList.remove('pair');
  $('ownStep').textContent = ''; $('ownStep').append(Object.assign(document.createElement('b'), { textContent: 'Foto ' + (step + 1) }), STEPS[step]);
  show(['ownOk', 'ownRedo', 'ownSolve', 'ownBack'], false); show(['ownSnap', 'ownFileLab', 'ownCancel'], true); pmsg('', 'Kamera wird gestartet …');
  const ok = await startCam(); $('ownSnap').hidden = !ok; $('shot').hidden = !ok;
  if (ok) { pmsg('', 'Halte das Handy schräg von oben, bis der Würfel ungefähr in den Linien liegt. Genau anpassen kannst du danach.'); drawLive(); } else pmsg('', 'Die Kamera ist hier nicht verfügbar. Wähle stattdessen ein Foto.'); }
// Zuerst das Bild kopieren, erst dann die Kamera stoppen: Sonst ist das Kamerabild auf dem iPhone schon schwarz.
function adopt(src, w, h) { const k = Math.min(1, 1280 / Math.max(w, h)), img = document.createElement('canvas'); img.width = Math.round(w * k); img.height = Math.round(h * k); const c = img.getContext('2d', { willReadFrequently: true }); c.drawImage(src, 0, 0, img.width, img.height); stopCam();
  PH.shots[PH.step] = { img, data: c.getImageData(0, 0, img.width, img.height), handles: Scan.defaultHandles(img.width / img.height), rgb: null }; adjust(PH.step); }
function adjust(step) { PH.step = step; PH.letters = null; $('ownPal').hidden = true; $('shot').hidden = false; $('shotBox').classList.remove('pair'); $('ownStep').textContent = ''; $('ownStep').append(Object.assign(document.createElement('b'), { textContent: 'Foto ' + (step + 1) }), 'Zieh die gelben Punkte auf die Ecken des Würfels.');
  show(['ownSnap', 'ownFileLab', 'ownSolve', 'ownBack'], false); show(['ownOk', 'ownRedo', 'ownCancel'], true); pmsg('', 'Der mittlere Punkt gehört dorthin, wo sich die drei Seiten treffen. Die kleinen Kreise zeigen die gelesene Farbe: Jeder soll mitten in einem Feld liegen.'); drawShot(); }
function finish() { const [a, b] = PH.shots, res = Scan.classify(a.rgb, b.rgb), fix = Scan.repair(res, validLetters); PH.letters = (fix || res).letters.slice(); PH.changed = new Set(fix ? fix.changed : []); PH.sel = -1; result(); }
function result() { $('shotBox').classList.add('pair'); $('ownStep').textContent = ''; $('ownStep').append(Object.assign(document.createElement('b'), { textContent: 'Kontrolle' }), 'Stimmen die Farben? Tippe auf einen falschen Kreis und wähle die richtige Farbe.');
  show(['ownSnap', 'ownFileLab', 'ownOk', 'ownRedo'], false); show(['ownBack', 'ownCancel'], true); $('ownPal').hidden = PH.sel < 0; drawResult(); let map = null, text = '';
  try { map = C.scanToStickersAuto(Scan.toScan(PH.letters)); const res = C.stickersToCube(map); if (res.errors.length) { map = null; text = 'So ergibt sich noch kein möglicher Würfel: ' + res.errors[0].replace(/Farbe ([WYGBRO])\b/, (m, k) => NAMES[k]) + ' Vergleiche die Kreise mit deinem Würfel und tippe falsche an, oder passe die Punkte an.'; } }
  catch (e) { map = null; const n = l => l.map(k => NAMES[k]).join(' und ');
    text = e && e.kind === 'overlap' && !e.same ? 'Die Fotos zeigen nicht alle sechs Seiten: Die Mitte ' + n(e.twice) + ' ist auf beiden Fotos, die Mitte ' + n(e.missing) + ' fehlt. Mach Foto 2 nochmals mit den drei anderen Seiten.' : 'Die sechs Mitten passen nicht zusammen. Prüfe die mittleren Kreise jeder Seite und tippe falsche an.'; }
  PH.map = map; $('ownSolve').hidden = !map; pmsg(map ? 'good' : 'bad', map ? (PH.changed.size ? 'Zwei Farben waren unsicher: Ich habe die gelb umrandeten Kreise getauscht, damit ein möglicher Würfel entsteht. Vergleiche vor allem diese beiden mit deinem Würfel.' : 'Der Würfel ist gültig. Wenn die Kreise zu deinem Würfel passen, zeige ich dir die Lösung.') : text); }
function closeOwn() { stopCam(); $('ownPanel').hidden = true; $('ownStart').hidden = false; PH.shots = [null, null]; PH.letters = null; }

$('ownStart').onclick = () => begin(0);
$('ownCancel').onclick = closeOwn;
$('ownSnap').onclick = () => { const v = $('video'); if (v.videoWidth) adopt(v, v.videoWidth, v.videoHeight); };
$('ownFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const bm = await createImageBitmap(f); adopt(bm, bm.width, bm.height); } catch (err) { pmsg('bad', 'Diese Datei kann ich nicht als Bild lesen. Nimm ein JPEG oder PNG.'); } };
$('ownRedo').onclick = () => begin(PH.step);
$('ownOk').onclick = () => { if (PH.step === 0 && !PH.shots[1]) begin(1); else if (PH.step === 0) adjust(1); else finish(); };
$('ownBack').onclick = () => adjust(0);
$('ownSolve').onclick = () => { if (!PH.map) return; S.map = PH.map; setOwn(true); closeOwn(); rebuild(); $('h-loes').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
{ const cv = $('shot'), pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r]; };
  cv.addEventListener('pointerdown', e => { const [x, y, r] = pos(e);
    if (PH.letters) { let best = -1, bd = 26; PH.rects.forEach((q, i) => { const sh = PH.shots[i]; Scan.points(sh.handles).forEach((p, j) => { const d = Math.hypot(x * r.width - (q[0] + p[0] * q[2]), y * r.height - (q[1] + p[1] * q[3])); if (d < bd) { bd = d; best = i * 27 + j; } }); });
      PH.sel = best === PH.sel ? -1 : best; result(); return; }
    const sh = PH.shots[PH.step]; if (!sh || PH.stream) return; let key = null, bd = 44; for (const k of Scan.KEYS) { const d = Math.hypot((sh.handles[k][0] - x) * r.width, (sh.handles[k][1] - y) * r.height); if (d < bd) { bd = d; key = k; } }
    if (key) { PH.drag = key; cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
  cv.addEventListener('pointermove', e => { if (!PH.drag) return; const [x, y] = pos(e); PH.shots[PH.step].handles[PH.drag] = [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))]; drawShot(); });
  const up = () => { PH.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); }
addEventListener('resize', () => { if ($('ownPanel').hidden || PH.stream) return; if (PH.letters) drawResult(); else if (PH.shots[PH.step]) drawShot(); });
{ const pal = $('ownPal'); for (const k of ['W', 'Y', 'G', 'B', 'R', 'O']) { const b = document.createElement('button'); b.type = 'button'; b.className = 'sw sw-' + k; b.setAttribute('aria-label', NAMES[k]); b.title = NAMES[k];
    b.onclick = () => { if (PH.sel < 0 || !PH.letters) return; PH.letters[PH.sel] = k; PH.changed.delete(PH.sel); PH.sel = -1; result(); }; pal.append(b); } }
