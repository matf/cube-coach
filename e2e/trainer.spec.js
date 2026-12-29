// Browser-Regressionstests B01 bis B12 (WC-21 bis WC-28). Zustände werden gezielt eingerichtet, gehandelt wird über die Oberfläche.
const { test, expect } = require('@playwright/test');
const { open, B, tick, st, task, answerRec, doHold, key, execVirt, rate, next, noOverflow, shown } = require('./helpers');
const SUNE3 = "K.pathStart(st, true); st.prefs.mode = 'phys'; st.path.cur.stage = 3;";
const EXEC = 'sune|exec|sune:std|phys';
let errors; test.afterEach(() => { expect(errors, 'keine JavaScript-Fehler').toEqual([]); });

test('B01 (WC-21): Nicht geschafft, derselbe Fall nochmals, Flüssig: der zweite Versuch zählt', async ({ page }) => {
  errors = await open(page, SUNE3); await B(page, 'Fortsetzen: Sune').click(); const first = await task(page);
  await rate(page, 'Nicht geschafft'); await expect(page.locator('#trPanel')).toContainText('Noch nicht geschafft');
  await B(page, 'Denselben Fall nochmals').click(); const again = await task(page);
  expect([again.id, again.mode, again.level, again.key]).toEqual([first.id, first.mode, first.level, first.key]); expect(again.attempt).toBe(2); expect(again.res).toEqual({});
  await expect(page.locator('#trPanel .prep')).toHaveText("R U2 R' U' R U' R'");
  await B(page, 'Bereit', true).click(); expect(await shown(page)).toBe('xxxxxxx'); await tick(page, 300); await B(page, 'Flüssig', true).click(); await tick(page, 450);
  await expect(page.locator('#trPanel')).toContainText('Sauber gelöst. Der Durchgang zählt.'); await expect(page.locator('#trPanel')).not.toContainText('Noch nicht geschafft');
  await page.locator('#trPanel .btn.main.big').first().click(); const s = await st(page);
  expect(s.path.cur.level).toBe(1); expect(s.skills[EXEC].hist.map(h => h.res)).toEqual(['wrong', 'unsure']);   // sichtbare Vorgabe: Erfolg ohne Sicherheitsserie
  await B(page, 'Weiter', false).click(); await B(page, 'Bereit', true).click(); expect(await shown(page)).toBe('xxxx???'); await noOverflow(page);
});

test('B02 (WC-21): Flüssig, nochmals, Nicht geschafft: der alte Erfolg schaltet nichts frei', async ({ page }) => {
  errors = await open(page, SUNE3); await B(page, 'Fortsetzen: Sune').click();
  await rate(page, 'Flüssig'); await B(page, 'Denselben Fall nochmals').click(); await rate(page, 'Nicht geschafft');
  await expect(page.locator('#trPanel .msg').first()).toContainText('Noch nicht geschafft'); await page.locator('#trPanel .btn.main.big').first().click();
  const s = await st(page); expect(s.path.cur.level).toBe(0); expect(s.path.cur.stage).toBe(3); expect(s.skills[EXEC].hist.map(h => h.res)).toEqual(['unsure', 'wrong']);
  await expect(page.locator('#trPanel')).toContainText('Die Vorgabe bleibt beim nächsten Mal gleich.');
});

test('B03 (WC-21): Lösung zeigen sperrt nur den laufenden Versuch; Doppeltippen zählt einmal; virtueller Neustart stellt die erste Teilaufgabe neu', async ({ page }) => {
  errors = await open(page, SUNE3); await B(page, 'Fortsetzen: Sune').click();
  await B(page, 'Bereit', true).click(); await B(page, 'Lösung zeigen').click(); await expect(B(page, 'Geschafft', true)).toBeDisabled(); await expect(B(page, 'Flüssig', true)).toBeDisabled();
  await tick(page, 300); await B(page, 'Mit Hilfe', true).click(); await tick(page, 450); await B(page, 'Denselben Fall nochmals').click();
  await B(page, 'Bereit', true).click(); await expect(B(page, 'Geschafft', true)).toBeEnabled(); await expect(B(page, 'Flüssig', true)).toBeEnabled(); await expect(B(page, 'Lösung zeigen')).toBeVisible();
  await tick(page, 300); await B(page, 'Geschafft', true).dblclick(); await tick(page, 450);
  let s = await st(page); expect(s.skills[EXEC].hist.map(h => h.res)).toEqual(['help', 'unsure']); expect(s.skills[EXEC].n).toBe(2);
  await page.locator('#trPanel .btn.main.big').first().dblclick(); s = await st(page); expect(s.path.cur.level).toBe(1);   // genau einmal für die Lernstufe gewertet
  // Virtuell: «Von vorn» verschleiert einen Fehlzug nicht; «Neustart» stellt wieder die Erkennungsfrage
  await page.evaluate(() => { TRN.st.prefs.mode = 'virt'; TRN.st.sel = { groups: [], cases: ['sune'] }; closeTask(); }); await page.locator('#trTab1').click(); await B(page, 'Start: Sune').click();
  await answerRec(page); await B(page, 'Diesen Fall üben').click(); expect((await task(page)).phase).toBe('hold'); await B(page, 'Neustart').click();
  await expect(page.locator('#trPanel h3')).toHaveText('Welcher Fall ist das?'); const t2 = await task(page); expect(t2.attempt).toBe(2); expect(t2.res).toEqual({});
  await answerRec(page); await B(page, 'Diesen Fall üben').click(); await doHold(page); await key(page, 'U2'); await B(page, 'Von vorn').click(); await execVirt(page);
  expect(await page.evaluate(() => TRN.task.att.exec)).toEqual({ res: 'unsure', corrected: true, extra: false }); s = await st(page); expect(s.skills['sune|rec'].n).toBe(2);
});

const TWO = "for (const id of ['sune', 'antisune']) st.path.intro[id] = true; st.path.cur = K.pathFrom(st, 0);";
test('B04 (WC-22): Pause während der Erkennung hält alles an und sperrt jede Eingabe', async ({ page }) => {
  errors = await open(page, TWO); await B(page, '2 Minuten:').click(); await tick(page, 2000);
  const before = await task(page); await page.locator('#trBudgetPause').click(); const left0 = await page.evaluate(() => Coach.budgetLeft(TRN.budget.b, Date.now())); await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible(); await expect(page.locator('#trTask')).toBeHidden(); await expect(B(page, 'Fortsetzen', true)).toBeFocused();
  await page.clock.fastForward(30000);
  for (const k of ['r', 'u', "'", '2', 'f']) await page.keyboard.press(k);   // Zugtasten; Leertaste und Enter gehören dem fokussierten «Fortsetzen»
  await expect(page.locator('#trPanel .opt').first()).toBeHidden(); await page.locator('#trPanel .opt').first().click({ timeout: 300, force: true }).catch(() => {}); await page.touchscreen?.tap(180, 400).catch(() => {});
  await page.locator('#navLearn').click(); await page.clock.fastForward(5000); await page.locator('#navTrainer').click(); await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible();   // Bereichswechsel hebt die Pause nicht auf
  const mid = await task(page); expect(mid).toEqual(before); expect(await page.evaluate(() => Coach.budgetLeft(TRN.budget.b, Date.now()))).toBe(left0); await expect(page.locator('#trBudgetText')).toContainText('Pausiert bei 1:5');
  await B(page, 'Fortsetzen', true).click(); await expect(page.locator('#trTask')).toBeVisible(); await tick(page, 1000); await answerRec(page);
  const s = await st(page), ms = s.skills[before.id + '|rec'].hist[0].ms; expect(ms).toBeGreaterThanOrEqual(3000); expect(ms).toBeLessThan(6000);   // ohne die 35 Sekunden Pause
  const left1 = await page.evaluate(() => Coach.budgetLeft(TRN.budget.b, Date.now())); expect(left0 - left1).toBeGreaterThanOrEqual(1000); expect(left0 - left1).toBeLessThan(4000);   // genau einmal weitergelaufen await noOverflow(page);
});

test('B05 (WC-22): Pause während der Ausführung, kein automatisches Weiterschalten, Beenden wertet nichts Unbeantwortetes', async ({ page }) => {
  errors = await open(page, "st.path.intro.sune = true; st.path.cur = K.pathFrom(st, 0);"); await B(page, '10 Minuten:').click();
  await answerRec(page); await next(page); await doHold(page); const alg = await page.evaluate(() => Cube.seq(TRN.task.v.alg));
  for (const m of alg.slice(0, 2)) await key(page, m); await page.locator('#trBudgetPause').click(); await page.clock.fastForward(20000);
  await page.locator('#navCoach').click(); await page.locator('#navTrainer').click(); await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible();
  expect(await page.evaluate(() => TRN.task.x.done.length)).toBe(2); await B(page, 'Fortsetzen', true).click();
  for (const m of alg.slice(2)) await key(page, m);
  // Direkt nach dem letzten Zug pausieren: Der Übergang zur Auswertung wartet, bis fortgesetzt wird
  await page.locator('#trBudgetPause').click(); await page.clock.fastForward(10000); expect((await task(page)).phase).toBe('exec'); await B(page, 'Fortsetzen', true).click(); await tick(page, 1200); expect((await task(page)).phase).toBe('done');
  await next(page); await answerRec(page); const n0 = (await st(page)).day.n;
  await page.locator('#trBudgetPause').click(); await B(page, 'Beenden', true).click();
  await expect(page.locator('#trHome')).toContainText('1 Aufgabe bewertet. Selbstständig gelöst: 1.'); await expect(page.locator('#trBudget')).toBeHidden(); expect((await st(page)).day.n).toBe(n0);
});

test('B06 (WC-23): Konfiguration der Serie übersteht das Drehen', async ({ page }) => {
  errors = await open(page, ''); await page.locator('#trTab2').click(); const size = page.viewportSize();
  await page.locator('.tritem').nth(11).getByRole('button', { name: 'Am Würfel wiederholen' }).click(); await B(page, '10', true).click(); await B(page, 'Schrittweise ausblenden').click();
  await page.setViewportSize({ width: 800, height: 360 }); await expect(page.locator('#trHome h3')).toContainText('Am Würfel wiederholen: Ecken diagonal (Y-Perm)'); await page.setViewportSize(size);
  await expect(B(page, '10', true)).toHaveAttribute('aria-pressed', 'true'); await expect(B(page, 'Schrittweise ausblenden')).toHaveAttribute('aria-pressed', 'true'); await expect(B(page, 'Serie starten')).toBeEnabled();
});

test('B07 (WC-23): Y-Perm-Fünferserie mit Drehen in Vorbereitung, Lösung und Abschluss', async ({ page }) => {
  errors = await open(page, ''); await page.locator('#trTab2').click(); const size = page.viewportSize(), flip = async () => { await page.setViewportSize({ width: 800, height: 360 }); await page.setViewportSize(size); };
  await page.locator('.tritem').nth(11).getByRole('button', { name: 'Am Würfel wiederholen' }).click(); await B(page, 'Serie starten').click(); const main = page.locator('.drill .huge'), skills = JSON.stringify((await st(page)).skills);
  const fits = async () => { if (size.width > 400) return; const r = await page.evaluate(() => { const c = document.querySelector('.drill .counter').getBoundingClientRect(), m = document.querySelector('.drill .huge').getBoundingClientRect(), q = document.querySelector('.drill .prep, .drill .parts').getBoundingClientRect(); return [c.top, q.top, m.bottom, innerHeight]; }); expect(r[0]).toBeGreaterThanOrEqual(0); expect(r[2]).toBeLessThanOrEqual(r[3]); };
  await flip(); await expect(page.locator('.drill .counter')).toHaveText('1 von 5'); await expect(page.locator('.drill .prep')).toBeVisible(); await fits(); let confirms = 0, builds = 0;
  for (let i = 0; i < 5; i++) { await expect(page.locator('.drill .counter')).toHaveText((i + 1) + ' von 5'); await tick(page, 450); await main.dblclick(); builds++; expect(await page.evaluate(() => TRN.drill.phase)).toBe('solve');
    if (i === 2) { await flip(); await expect(page.locator('.drill .counter')).toHaveText('3 von 5'); await expect(page.locator('.drill .parts')).toBeVisible(); await fits(); expect(await page.evaluate(() => [TRN.drill.count, TRN.drill.phase, TRN.drill.fails])).toEqual([2, 'solve', 0]);
      await tick(page, 450); await B(page, 'Fehler / neu aufbauen').click(); await expect(page.locator('.drill')).toContainText('Der Zähler bleibt stehen'); await flip(); await expect(page.locator('.drill')).toContainText('Der Zähler bleibt stehen'); await tick(page, 450); await main.click(); }
    await tick(page, 450); await main.dblclick(); confirms++; }
  await expect(page.locator('#trHome')).toContainText('5 Durchgänge bestätigt, 1-mal neu aufgebaut'); expect([confirms, builds]).toEqual([5, 5]); await flip(); await expect(page.locator('#trHome h3')).toContainText('Serie fertig');
  const s = await st(page); expect(s.drills['diag:std']).toBe(5); expect(JSON.stringify(s.skills)).toBe(skills); await expect(B(page, 'Noch eine Serie')).toBeEnabled(); await noOverflow(page);
});

test('B08 (WC-24): offene Wiederholung bleibt über Neuladen sichtbar und wird wirklich gestellt', async ({ page }) => {
  errors = await open(page, TWO + " K.carryAdd(st, { id: 'antisune', kind: 'rec' });"); await expect(page.locator('#trHome')).toContainText('offen aus der letzten Einheit: 1');
  await B(page, 'Tagestraining starten').click(); expect((await task(page)).id).toBe('antisune'); await expect(page.locator('#trPanel .kick')).toContainText('offene Wiederholung');
  await page.reload(); await page.locator('#goTrainer').click(); await expect(page.locator('#trHome')).toContainText('offen aus der letzten Einheit: 1'); expect((await st(page)).carry).toEqual([{ id: 'antisune', kind: 'rec' }]);
  await B(page, 'Tagestraining starten').click(); const t = await task(page); expect([t.id, t.kind]).toEqual(['antisune', 'rec']); await answerRec(page); await next(page); expect((await st(page)).carry).toEqual([]);
});

test('B09 (WC-26): Kurztraining wertet «Geschafft», Hilfe und korrigierten Fehlzug einheitlich', async ({ page }) => {
  const one = mode => "st.path.intro.sune = true; st.path.cur = K.pathFrom(st, 0); st.prefs.mode = '" + mode + "';", end = async () => { await page.evaluate(() => { TRN.budget.b.ms = 1; }); await next(page); await B(page, 'Beenden', true).click(); };
  errors = await open(page, one('phys')); await B(page, '10 Minuten:').click(); await answerRec(page); await next(page); await doHold(page); await rate(page, 'Geschafft');
  await expect(page.locator('#trPanel .msg').first()).toContainText('Richtig gelöst. Der Durchgang zählt.'); await end();
  await expect(page.locator('#trHome')).toContainText('1 Aufgabe bewertet. Selbstständig gelöst: 1 (davon noch unsicher: 1). Mit Hilfe oder korrigiert: 0.'); expect((await st(page)).skills[EXEC].streak).toBe(0);
  await B(page, 'Zur Übersicht').click(); await B(page, '10 Minuten:').click(); await answerRec(page); await next(page); await doHold(page); await B(page, 'Bereit', true).click(); await B(page, 'Lösung zeigen').click(); await tick(page, 300); await B(page, 'Mit Hilfe', true).click(); await tick(page, 450); await end();
  await expect(page.locator('#trHome')).toContainText('Selbstständig gelöst: 0. Mit Hilfe oder korrigiert: 1.');
  errors.push(...await open(page, one('virt'), { clock: false })); await B(page, '10 Minuten:').click(); await answerRec(page); await next(page); await doHold(page); await execVirt(page, { slip: true });
  await expect(page.locator('#trPanel .msg').first()).toContainText('korrigierter Versuch'); await end(); await expect(page.locator('#trHome')).toContainText('Selbstständig gelöst: 0. Mit Hilfe oder korrigiert: 1.');
});

test('B10 (WC-27): letzter freier Sune-Abruf: richtiger Folgeschritt, kein unbelegtes Versprechen; PLL-Namen', async ({ page }) => {
  errors = await open(page, SUNE3 + ' st.path.cur.level = 4; st.path.cur.pass = 1;'); await B(page, 'Fortsetzen: Sune').click(); await B(page, 'Bereit', true).click(); expect(await shown(page)).toBe('');
  await tick(page, 300); await B(page, 'Geschafft', true).click(); await tick(page, 450); await expect(page.locator('#trPanel .msg').first()).toHaveText('Richtig gelöst. Der Durchgang zählt.');
  await page.locator('#trPanel .btn.main.big').first().click(); await expect(page.locator('#trPanel h3')).toHaveText('Sune: Stufe 4 von 5, Ausrichten'); await expect(page.locator('#trPanel')).toContainText('Stufe geschafft. Weiter mit: Ausrichten.'); await expect(page.locator('#trPanel')).not.toContainText('heute nochmals');
  await B(page, 'Zur Übersicht').click(); await page.locator('#trTab2').click(); const m = page.locator('table.matrix'); await expect(m).toContainText('Ecken nebeneinander (T-Perm)'); await expect(m).toContainText('Ecken diagonal (Y-Perm)'); await expect(m).toContainText('T (OLL)');
  await page.locator('#navLearn').click(); await page.evaluate(() => { L.method = 'cfop'; openLesson('pll1', 2); }); await expect(page.locator('#lhead')).toHaveText('Ecken nebeneinander (T-Perm)');
  await page.evaluate(() => { L.method = 'cfop2'; closeLesson(); }); await expect(page.locator('#learn')).toContainText('PLL: Zwei Ecken nebeneinander');
});

test('B11 (WC-18): jede Zelle der Matrix startet genau diesen Fall und diese Fähigkeit', async ({ page }) => {
  test.slow(); errors = await open(page, ''); await page.locator('#trTab2').click(); const rows = page.locator('table.matrix tr:not(.mgroup)').filter({ has: page.locator('td') }); await expect(rows).toHaveCount(16);
  const cases = await page.evaluate(() => Trainer.CASES.map(c => [c.id, c.name])), want = { rec: 'rec', hold: 'hold', exec: 'exec' }, off = [];
  for (let r = 0; r < 16; r++) { const [id, name] = cases[r], cells = rows.nth(r).locator('td button'); await expect(cells).toHaveCount(3); await expect(rows.nth(r).locator('th')).toContainText(name);
    for (const [c, kind] of [[0, 'rec'], [1, 'hold'], [2, 'exec']]) { const cell = cells.nth(c); if (await cell.isDisabled()) { off.push(id + '/' + kind); await expect(cell).toHaveText('Entfällt'); continue; }
      await cell.click(); const t = await task(page); expect([t.id, t.kind, t.phase]).toEqual([id, kind, want[kind]]);
      if (kind === 'rec') { await expect(page.locator('#trPanel h3')).toHaveText('Welcher Fall ist das?'); await expect(page.locator('#trPanel .kick')).not.toContainText(name); await answerRec(page); await expect(page.locator('#trPanel .msg').first()).toContainText('Richtig'); }
      if (kind === 'exec') expect(await page.evaluate(() => Coach.validTurns(TRN.task.cs, TRN.task.v).includes(0))).toBe(true);
      await B(page, 'Zur Übersicht').click(); await expect(page.locator('table.matrix')).toBeVisible(); } }
  expect(off).toEqual(['dot/hold', 'diag/hold', 'hp/hold']); await noOverflow(page);
});

test('B12 (WC-18): Antisune / Haltung per Tastatur, Rückkehr an dieselbe Stelle, Modus und Variante', async ({ page }) => {
  errors = await open(page, "st.sel = { groups: ['pllE'], cases: ['sune'] }; K.pathStart(st, true); for (let i = 0; i < 2; i++) K.record(st, K.skillKey('ua', 'exec', 'ua:std', 'virt'), { res: 'ok' }, Date.now());"); await page.locator('#trTab2').click();
  const keep = await page.evaluate(() => JSON.stringify([TRN.st.sel, TRN.st.path.cur])), cell = page.getByRole('button', { name: 'Antisune, Haltung:' }); await cell.scrollIntoViewIfNeeded(); const y0 = await page.evaluate(() => scrollY);
  await cell.focus(); await page.keyboard.press('Enter'); await expect(page.locator('#trPanel h3')).toHaveText('Antisune: Wie halten?'); await expect(page.locator('#trPanel')).not.toContainText('Welcher Fall');
  const k = await page.evaluate(() => Coach.validTurns(TRN.task.cs, TRN.task.v)[0]); if (k) { await page.locator('#trPanel .turns button').nth([0, 0, 2, 1][k]).focus(); await page.keyboard.press('Enter'); }
  await B(page, 'So starten').focus(); await page.keyboard.press('Enter'); await page.locator('#trPanel .btn.main.big').first().focus(); await page.keyboard.press('Enter');
  await expect(page.locator('table.matrix')).toBeVisible(); expect(Math.abs(await page.evaluate(() => scrollY) - y0)).toBeLessThan(3); await expect(page.getByRole('button', { name: 'Antisune, Haltung: In Arbeit' })).toBeVisible();
  await page.keyboard.press('Tab'); expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)).toBe('solid');
  await expect(page.getByRole('button', { name: 'Ua, Ausführen: In Arbeit' })).toBeVisible(); await B(page, 'Mein Würfel', true).click(); await expect(page.getByRole('button', { name: 'Ua, Ausführen: Neu' })).toBeVisible(); await expect(page.locator('#trHome')).toContainText('(Mein Würfel)');
  await B(page, 'Virtueller Würfel', true).click(); await page.locator('.tritem').nth(12).locator('select').selectOption('ua:ru'); await expect(page.getByRole('button', { name: 'Ua, Ausführen: Neu' })).toBeVisible(); await expect(page.locator('table.matrix')).toContainText('Nur R und U');
  await page.locator('.tritem').nth(12).locator('select').selectOption('ua:std'); await expect(page.getByRole('button', { name: 'Ua, Ausführen: In Arbeit' })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify([TRN.st.sel, TRN.st.path.cur]))).toBe(keep); await noOverflow(page);
});
