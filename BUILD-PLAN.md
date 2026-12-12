# Build plan — Mercusuar Pasar Malam (Lighthouse Night Market Maze)

Bounty: make.fun "Make the best maze game" (`best-maze-game-20261212-1200`), $100, no entry fee.
Judged pairwise by an AI judge on screenshots + a source outline, in blind rounds.

## Differentiator

Not a generic maze: a seeded procedural maze through an Indonesian night
market (pasar malam) at night, lit only by the torch you carry. The torch is
the game — it burns with every step and every second, so a wrong turn has a
real, visible cost. Food stalls (Sate, Es Teh, Jagung, Kopi, Bakso, Ronde,
Cilok) relight it, which turns routing into a decision: shortcut in the dark,
or detour to a stall and arrive with flame to spare? You leave a glowing
trail of light on walked lanes, and the minimap literally fills in as you
explore. The exit is a lighthouse whose rotating beam sweeps the market, so
the goal is always visible and worth reaching. A daily seed makes one shared
market per day; levels grow the grid and raise the burn.

## Rubric mapping

1. **Complete maze in the screenshot** — the whole maze fills the left ~2/3 of
   the frame; the lighthouse exit is marked EXIT with a rotating beam; the
   right panel shows a large minimap that fills in as you walk (explored %
   printed under it), with the light trail, stalls, coins, player dot and
   pulsing exit marker; the run is timed and counted in big HUD numbers
   (TIME, STEPS, SCORE, COINS) plus a TORCH bar. Staged shots: start (title
   over a lit trail + partly filled map), play (mid-route, trail, half-filled
   map, full HUD), win (score/time/steps/torch-left), end (torch died).
2. **Fun / depth** — braided maze (loops, competing routes); torch economy
   tuned per-maze to the solution length so every seed is winnable but
   wandering kills you; stalls on the route and in dead ends change routing;
   coins reward detours; score = exploration + coins + leftover torch +
   time bonus; levels scale size and burn.
3. **Feel / polish** — smooth cell-to-cell walking, held-key controls plus
   click-to-walk (BFS) restricted to explored lanes only, so a click retraces
   lit routes but can never auto-solve through dark ones; torch glow that
   shrinks as fuel dies, flame flicker,
   fireflies, lantern sway, coin spin, relight banner, pause/restart,
   WebAudio synth sounds (step, bump, coin, relight, win, lose), no assets.
4. **Look / originality** — all art drawn in code: batik-dotted paving,
   teal-and-gold market partitions, striped stall awnings with name boards,
   paper lanterns, crescent moon, striped lighthouse. Frame-filling, saturated
   night palette, large type that survives thumbnailing.
5. **Structure** — one file, one job, descriptive names: `config.js`
   (constants/economy), `random.js` (seeded RNG, daily seed), `maze.js`
   (pure generation + BFS, Node-testable), `player.js` (movement + torch
   economy), `input.js`, `audio.js`, `minimap.js`, `render.js`, `shots.js`
   (deterministic staging), `main.js` (state machine + loop). No libraries,
   no network references in `game/`.

## Verification

- `node --check` on every `game/src/*.js`; no `http(s)://`, `fetch`, or CDN
  references under `game/`.
- Balance simulation in Node over 10 seeds × levels 1/2/3/5: perfect runs
  finish with 43–67 torch left and never dip to zero; wasted steps kill the
  torch, so losing is real.
- Headless Chromium screenshots from the running game at 1280×720, zero
  console errors; win and lose both reached in playtest.
- `main.ts` run twice into different output dirs: byte-identical trees,
  `dossier.json` written, directories 0755 / files 0644 inside the output.
