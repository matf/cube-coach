# Würfel-Coach

Learn to solve the Rubik's cube, step by step, on a 3D cube you can follow along with. A static
page with no build step, no dependencies and no server. The interface is in German.

**Open it:** https://matf.github.io/cube-coach/

## What it does

- **Lernen** (learn): four methods, each as a path of short lessons.
  - *Anfängermethode*: seven steps, without any cube notation.
  - *Schnellere Anfängermethode*: the same steps with fewer repetitions.
  - *Beginner CFOP*: cross, intuitive F2L, 2-look OLL and 2-look PLL.
  - *CFOP*: ten further F2L cases and the full PLL (all 21 cases), on top of Beginner CFOP.
- Every lesson has three parts: the idea, the cases as questions with two or three answers, and
  practice on a random cube.
- **Üben** (practice): pick a method and a step and get a random cube at that step, solved move
  by move. The current move plays in a loop, with an arrow on the face that turns, until you tap
  *Weiter*.
- **Trainer**: learn and drill the 16 cases of 2-look OLL and 2-look PLL, on screen or on your own cube.
  - *Geführt lernen*: a path that introduces one algorithm at a time in five stages (understand,
    turn along, recall with blocks hidden one by one, align, mix), a daily session of ten tasks
    with spaced repetition, and three exams (OLL, PLL, whole last layer).
  - *Freies Training*: any mix of groups and single cases. Name the case, align it with U turns,
    then enter the moves or turn them on your own cube from a shown setup.
  - *Alle Fälle*: the reference list, with a direct start per case and a choice of algorithm
    variant for four cases.
  - Short sessions by available time (2, 5, 10 or 15 minutes), an overview matrix of all 16 cases
    by skill, and repetition series on your own cube for muscle memory.
  - Progress is kept per skill (recognise, hold, execute) and per variant and input mode.
- **Eigener Würfel** (your own cube, in practice mode): take two photos of the cube over a corner,
  so that together they show all six sides. Drag seven points onto the cube's corners, check the
  colours the page read, tap a circle to correct one, and get the solution for your cube.

Progress and the chosen method stay in your browser (`localStorage`). The photos are read in the
browser and never leave the device. The page loads nothing from other sites and sends nothing
anywhere; a content security policy forbids it.

## Files

| File | Content |
| --- | --- |
| `index.html`, `style.css` | Page and look |
| `core.js` | Cube model and the solvers for the four methods (no DOM) |
| `lessons.js` | The lessons as data: cube state, moves, question and answers per card |
| `scan.js` | Reading colours from two photos: geometry, colour samples, assignment to six colours (no DOM) |
| `app.js` | Drawing the cube, the methods and the practice mode |
| `cases.js` | The 16 two-look cases: start state, goal checks, valid orientations (no DOM) |
| `coachlogic.js` | Trainer logic without DOM: variants, task generation, exams, progress per skill, session planning, learning path. Thresholds, weights and intervals sit in `CFG` at the top |
| `trainer.js` | Trainer interface on top of `coachlogic.js` |
| `photo.js` | Camera, the seven corner points and the colour check |
| `learn.js` | Start screen, lesson list and lesson cards |
| `fonts/` | Fira Sans and DM Mono (SIL Open Font License, see the licence files there) |
| `test/` | Solver and lesson checks |

## Develop

No build: serve the folder (`python3 -m http.server`) and open it.

Tests, two suites:

- `node --test` (or `npm test`): cube logic, solvers, lessons, photo reading and the trainer logic. No install needed.
- `npm run test:e2e`: browser tests with Playwright, the only dependency and a development one.
  Once: `npm ci` and `npx playwright install chromium`. The tests start their own static server
  (`python3 -m http.server` on port 8766) and run twice: desktop at 1200 px wide with normal
  animation, and touch at 360 x 800 with reduced motion. Two of them also turn the page to
  800 x 360. Time is driven by Playwright's clock, so nothing waits in real time. To use an
  already installed Chromium, set `CHROME_PATH`. The specs live in `e2e/`, where `node --test`
  does not look.

Every push to `main` and every pull request runs both suites; on `main` the site is published only
if both pass. Traces and screenshots of failed browser tests are kept as a workflow artifact. Publishing goes through
`.github/workflows/pages.yml` (Pages source: GitHub Actions).

The tests solve random cubes with every method and check every lesson card: the shown moves must
really finish the step the card is about. They also read cubes back from noisy colour samples.

How the photos are read: the two photos show opposite corners. The six centres tell how the two
views fit together (standard colour scheme). The 48 other stickers are sorted into the six
colours so that each colour occurs nine times, by closeness to the centres' colours.

### Trainer: what is tested where

`test/coach.test.mjs` names the requirement (WC-01 to WC-12) each test covers. Random choices use
`Coach.rngFrom(seed)` (seed `20261229` in the tests) and the clock is passed in as a number, so a
failure can be reproduced.

| Requirement | Automated (`node --test`) | By hand in the browser |
| --- | --- | --- |
| WC-01 selection, direct start | selection of groups and single cases, empty selection | Pick Sune and Antisune, reload, start. Answer a diagonal-corner question wrongly, tap *Diesen Fall üben*: the Y-perm must be asked |
| WC-02 own cube | setup and solution round trip for all 20 variants | *Mein Würfel*: setup, *Bereit*, *Lösung zeigen* disables the two best ratings |
| WC-03 playback | | Play, pause, single step, repeat block and whole sequence, three speeds, reduced motion |
| WC-04, WC-05 path and stages | start, skipping without invented successes, five stages, hiding blocks, resume after reload | Learn Sune from a known cross on your own cube |
| WC-06 recognise, hold, execute | four U positions per variant, several valid answers, hold explanation | Hold question with U, U', U2 and *So starten*; reduced keypad |
| WC-07 progress | status per skill, two calendar days, history limit, migration, locked storage | Reset asks for confirmation |
| WC-08 planning | intervals 1, 3, 7, 14 days, same-day repeats, due first, weights, requeue after two and five tasks, carry-over | One daily session to the end |
| WC-09 confusions | three in ten, both directions, new offer only after a new error | Mix up Ua and Ub, compare, reload |
| WC-10 realistic tasks | every step and case, verified setups, fallback when generation fails | |
| WC-11 exams | skipped steps, AUF, first failing step, other algorithms accepted | Whole last layer with a skipped step and a final U turn |
| WC-12 variants | blocks equal the sequence, own start orientation, case identity | Switch Ua to *Nur R und U* in *Alle Fälle* and practise it |

| WC-13 rating | `test/coach2.test.mjs`: slow independent success counts, corrected slip and help do not, reading along never raises the streak | Six «Geschafft» runs on the own cube move Sune from full hint to stage 4 |
| WC-14 stage 5 | target counter, gap between counted target runs, reload, variant change, first case | Antisune in stage 5: Sune successes show 0 of 2; reload at 1 of 2 |
| WC-15 own cube | hiding follows the block count of the active variant | The strip shows `?` per hidden move; *Nächster Block* blocks the two best ratings |
| WC-16 mixed round | the Pi example with a controlled random source, empty pots, first case | A Pi round with a cross case continues the Pi lesson |
| WC-17 names | names and ids | *Ecken nebeneinander (T-Perm)*, *T (OLL)* in lists and answers |
| WC-18 overview | | Matrix cell *Antisune, Haltung* starts without a name question; *Punkt, Haltung* is disabled; return to the same scroll position |
| WC-19 time budget | active time with pause, content of the four budgets | Time running out during a task lets it finish, then *Beenden* or *Weiterüben* |
| WC-20 series | exactly n confirmed solutions, double tap, failure, no other skill touched | Series of five at 360 x 800 without scrolling, space bar |

| WC-21 new attempt | | B01, B02, B03 |
| WC-22 pause | U01 | B04, B05 |
| WC-23 resize and rotation | | B06, B07 |
| WC-24 open repetitions | U02, U03 | B08 |
| WC-25 no direct repeats in the mixed round | U04, U05 | |
| WC-26 one rating everywhere | U06 | B09 |
| WC-27 feedback and names | U07 | B10 |
| WC-28 browser tests in CI | | B01 to B12; B11 and B12 cover the overview matrix (WC-18) |

U01 to U07 are in `test/coach3.test.mjs`, B01 to B12 in `e2e/trainer.spec.js`.

Mixed round, fourth pot: it holds every known case of another group, also from a later section
of the path (someone who started in the middle). Earlier steps only would leave those cases out.

Check by hand at desktop width and at 360 CSS pixels: no horizontal scrolling, touch, keyboard
with a visible focus ring.

## License

MIT. The fonts in `fonts/` are under the SIL Open Font License 1.1.
