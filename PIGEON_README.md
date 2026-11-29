# Pigeon NYC

A playable browser prototype built on [Valdrada](https://github.com/mkturkcan/valdrada). Fly a pigeon over New York, land on rooftops, and collect first-person photographs.

## Play locally

From this project folder:

```sh
npm run play
```

The production build is already prepared. After changing code, run `npm run build` before `npm run play`. Use `npm run dev` while editing; stop the play server first because both use port 5219.

Open http://127.0.0.1:5219/pigeon.html. The launch page checks for city assets, then starts the game on a Midtown rooftop. First load compiles the city's shaders and can take a minute or more. The **Take flight** button stays disabled until the first city frame is rendered. If preparation is slow, use **Try a lighter scene** on the loading card. Click **Take flight** when the city is ready. A WebGL2 browser is required; Chrome was used for the browser playtest.

| Control | Action |
| --- | --- |
| WASD | Move relative to the camera |
| Mouse | Look and steer your movement heading |
| Tap Space | Hop |
| Hold Space | Flap and climb |
| Release Space | Glide and descend |
| P | Freeze and enter first-person photo mode |
| Enter | Save the photograph and return to third person |
| Escape | Cancel photography or pause and release the mouse |
| R | Return to the starting perch |
| Photo album button | Browse, download, or delete saved photographs while paused |

Photos are PNGs stored in IndexedDB in the current browser. Clearing browser data removes the album; download images to keep permanent copies. Exported images include Valdrada and OpenStreetMap credits.

## Fresh installation

Use Node.js 22.12 or newer and Python 3. Install the locked dependencies and the separate city assets:

```sh
npm ci --ignore-scripts
npm --prefix client ci --ignore-scripts
npm run assets
npm run build
npm run play
```

The installer downloads the tiles, models and textures from the published v0.7.1 dataset, retries transient failures and skips existing completed files. The downloaded banks currently occupy about 4.6 GB and are ignored by Git. `npm run build` also copies these assets into `client/dist`, so budget additional disk space for a production build. The installer should finish before a build begins.

## Verification

```sh
npm run test:pigeon
npm --prefix client test
npm run build
```

Pigeon tests cover jump/flight/glide transitions, normalized diagonal input, frame-rate equivalence, unloaded terrain, roof contact and real Valdrada wall collisions. Upstream geometry checks validate the downloaded city tiles.

The browser smoke test is `node tools/pigeon-smoke.mjs` with either the play server or dev server running. It uses Playwright's Chromium by default; set `PIGEON_BROWSER` to a Chrome executable if needed. It checks flight, frozen photo composition, PNG capture, the album and persistence after reload. Browser test photos use an isolated browser context and do not modify your normal album.

## Prototype boundaries

The bird is an original procedural mesh with simple wing and body animation. Building collisions use Valdrada's simplified prisms; detailed facade ornaments and moving vehicles are not exact collision surfaces. Flight through overhead structures and very tight gaps still needs further playtesting. The default game launch disables traffic and pedestrians. Sound polish, missions and scored photography remain future work.

Rendering a city is expensive. The game now defaults to Performance. Use the Graphics menu while paused to choose Performance, Balanced or Detailed; changing presets reloads the scene and keeps your photo album. Performance and Balanced reduce the detailed city radius, use simpler distant buildings, omit expensive facade rebuilds and dynamic shadows, and cull tiny props. Detailed restores the extra architecture and shadows. Rendering resolution adapts to sustained frame time and remains fixed during photo mode. Paused menus render less often to reduce GPU use. Performance has not been validated across devices.

The original MIT code license and asset/data notices remain in LICENSE, LICENSING.md and ACKNOWLEDGEMENTS.md. Keep those credits with redistributions. The project is a local clone on `codex/pigeon-game`; an online GitHub fork has not been created.

The startup regression test, `node tools/pigeon-startup-test.mjs`, deliberately holds rendering while the rooftop loads. It checks that gameplay stays disabled, then releases rendering and verifies that the loading overlay disappears. It accepts the same `PIGEON_BROWSER` setting as the smoke test.

## Performance profiling

With a local server running, use `node tools/pigeon-benchmark.mjs` (set `PIGEON_BROWSER` as for the smoke test). It compares the original preset with Performance at 1440 × 900 on the same scripted 240 m route. It records frame-time percentiles, CPU subsystem timing, GPU timer queries when available, draw calls and triangles in `.cache/pigeon-perf/results.json`. CPU render timings include driver submission and possible waits; they are not pure GPU timings. The benchmark disables paused-menu throttling during its measured route. Set `PIGEON_PRESET=balanced` or `performance` to measure just one preset.

Tile building remains on the main thread because the existing builders mutate shared Three.js state. The game now serializes assembly and yields between batches of buildings and furniture, rather than claiming that a worker migration has been completed. Individual complex geometry builders and shader compilation can still produce stalls.

Measured on the development Mac in a headless Chrome run: median frame time fell from 201.1 ms to 16.7 ms; the 95th percentile fell from 726.9 ms to 42.0 ms. A sampled complete frame fell from 15,539,819 triangles to 1,035,952. The final adaptive rendering scale was 60%. These are sequential, non-isolated runs with different graphics quality, not a promise of 60 FPS on every device. Full results and the measurement limitations are in `docs/pigeon-performance.json`.

The recorded before-and-after performance results were measured on the development server. Local play now uses the production bundle to avoid development-module loading overhead. In Midtown Performance/Balanced mode, distant bridges, rail and campus details initialize after the first playable frame. The game also bounds background shader warmup after the starting terrain becomes available; individual first-use shader compilations may still stall.

Production verification: the final browser smoke run passed scene presentation, Space/W flight, frozen photo position and resolution, Enter-to-PNG capture, album display, and persistence after reload, with no JavaScript runtime errors. All 17 pigeon tests and the production build passed. Pigeon mode requests controller/weather modules before tile downloads, loads named shops asynchronously, and skips dataset-export initialization unless its diagnostic flags are requested. Cold-load duration still varies with shader compilation, asset loading and machine load.

The default Empire State Building spawn now uses the landmark model’s antenna-tip perch (443.6 m above its base). R returns to that perch. Gravity accelerates the pigeon downward whenever it is unsupported; hold Space to generate lift, and release it to fall. Falling speed is capped at 25 m/s. Pause and photo mode continue to freeze the game.

Empire State Building collision audit: `node tools/pigeon-collision-audit.mjs` (same PIGEON_BROWSER setting) compares landing heights against independent rays through the rendered geometry at 81 positions near the antenna. The old coarse boxes produced 14 false roof heights, up to 104.72 m above visible geometry; the indexed visible-surface implementation produced zero in the same sample. This audit covers the starting landmark, not every building in NYC.

## Daily photo hunt

Choose **Daily Challenge · 1:30** from the welcome/pause screen. The game loads a fixed rooftop 100–150 metres from the answer before you reveal the clue and start the 90-second countdown. One landmark is the answer; press Enter to take and submit a first-person photo immediately, or P to compose first. Every attempt is saved to the album and shows an explicit correct/not-accepted verdict. Wrong photos allow another try. Two progressively clearer hints appear after 30 and 60 elapsed seconds; the answer is revealed when time expires. Menus, photo mode and tab switching do not stop the countdown; acceptance uses the shutter time, before PNG encoding. The first attempt is stored locally, later runs are practice, and reloading an unfinished attempt records a loss. Daily selection changes at midnight in New York, rotating through Empire State, Chrysler and Flatiron riddles in this initial version.

The judge checks framing, apparent size and actual scene ray intersections against the named landmark. It does not use image-recognition services. Successful photos retain credits and receive a date/time stamp; shareable text omits the answer. There is no account, server leaderboard or cross-device result sync. Run `node tools/pigeon-daily-smoke.mjs` with `PIGEON_BROWSER` set as for the other browser checks to verify all three targets, failed submissions, the timer, practice, photo storage and reload persistence.

Daily Challenge is the primary waiting-screen mode, with Free Flight below it. Correct submissions show a centered result dialog with time, attempts, and total score. Score is `max(0, round(1000 × (1 − elapsed / 90000)) − 100 × (attempts − 1))` for a win; losses score zero. Scores are included in the saved daily result and spoiler-free copied result.
