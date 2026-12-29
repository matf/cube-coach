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
- **Trainer**: a drill for the 16 cases of 2-look OLL and 2-look PLL. First name the case from a
  top-down picture in a random orientation, then enter its moves from memory; weak cases come up more often.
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
| `cases.js`, `trainer.js` | The 2-look cases with their algorithms, and the trainer |
| `photo.js` | Camera, the seven corner points and the colour check |
| `learn.js` | Start screen, lesson list and lesson cards |
| `fonts/` | Fira Sans and DM Mono (SIL Open Font License, see the licence files there) |
| `test/` | Solver and lesson checks |

## Develop

No build: serve the folder (`python3 -m http.server`) and open it. Tests: `node --test`.

Every push to `main` runs the tests and, if they pass, publishes the site through
`.github/workflows/pages.yml` (Pages source: GitHub Actions).

The tests solve random cubes with every method and check every lesson card: the shown moves must
really finish the step the card is about. They also read cubes back from noisy colour samples.

How the photos are read: the two photos show opposite corners. The six centres tell how the two
views fit together (standard colour scheme). The 48 other stickers are sorted into the six
colours so that each colour occurs nine times, by closeness to the centres' colours.

## License

MIT. The fonts in `fonts/` are under the SIL Open Font License 1.1.
