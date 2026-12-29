// Gemeinsames für die Browser-Tests: Zustand gezielt einrichten, Uhr steuern, Fehler sammeln.
const { expect } = require('@playwright/test');
const SEED = 4711;
// fixture: Funktionsrumpf als Text; bekommt st (leerer Lernstand) und K (Coach) und verändert st.
async function open(page, fixture, { clock = true } = {}) {
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (clock) await page.clock.install({ time: new Date(2027, 0, 4, 10, 0, 0) });
  await page.goto('/index.html');
  await page.evaluate(([body, seed]) => { const K = window.Coach, st = K.newStore(); st.migrated = true; st.path.asked = true; new Function('st', 'K', body)(st, K); K.save(localStorage, st); }, [fixture || '', SEED]);
  await page.reload(); await page.locator('#goTrainer').click();
  await page.evaluate(seed => { TRN.rng = Coach.rngFrom(seed); }, SEED);
  return errors;
}
const B = (page, name, exact = false) => page.locator('#trainer').getByRole('button', { name, exact }).first();
const tick = (page, ms) => page.clock.runFor(ms);
const st = page => page.evaluate(() => JSON.parse(JSON.stringify(TRN.st)));
const task = page => page.evaluate(() => TRN.task && { id: TRN.task.id, phase: TRN.task.phase, kind: TRN.task.kind, mode: TRN.task.mode, attempt: TRN.task.attempt, level: TRN.task.level, key: Coach.stateKey(TRN.task.cs0), res: TRN.task.res });
async function answerRec(page, right = true) { const id = (await task(page)).id; await page.locator(right ? `#trPanel .opt[data-id="${id}"]` : `#trPanel .opt:not([data-id="${id}"])`).first().click(); }
async function doHold(page) { const t = await task(page); if (!t || t.phase !== 'hold') return; const k = await page.evaluate(() => Coach.validTurns(TRN.task.cs, TRN.task.v)[0]); if (k) await page.locator('#trPanel .turns button').nth([0, 0, 2, 1][k]).click(); await B(page, 'So starten').click(); await page.locator('#trPanel .btn.main.big').first().click(); }
async function key(page, mv) { await page.locator('#trPanel .keys').getByRole('button', { name: new RegExp('^' + mv.replace(/'/g, "'") + ':') }).click(); }
async function execVirt(page, { slip = false } = {}) { const alg = await page.evaluate(() => Cube.seq(TRN.task.v.alg)); if (slip) await key(page, alg[0] === 'U2' ? "U'" : 'U2'); /* Fehlzug, den jede Tastatur hat */ for (const m of alg) await key(page, m); await tick(page, 1200); }
async function rate(page, label) { await B(page, 'Bereit', true).click(); await tick(page, 300); await B(page, label, true).click(); await tick(page, 450); }
const next = async page => { await tick(page, 400); await page.locator('#trPanel .btn.main.big').first().click(); };
const noOverflow = async page => expect(await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
const shown = page => page.evaluate(() => [...document.querySelectorAll('#trPanel .parts code')].map(c => c.textContent === '?' ? '?' : 'x').join(''));
module.exports = { open, B, tick, st, task, answerRec, doHold, key, execVirt, rate, next, noOverflow, shown, SEED };
