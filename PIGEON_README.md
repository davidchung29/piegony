# Pigeon NYC

A browser pigeon game with a lightweight OpenStreetMap/OSM2World Midtown scene. The original [Valdrada](https://github.com/mkturkcan/valdrada) city and daily photo hunt remain available through the welcome-screen link.

## Play locally

From this project folder:

```sh
npm run play
```

The production build is already prepared. After changing code, run `npm run build` before `npm run play`. Use `npm run dev` while editing; stop the play server first because both use port 5219.

Open http://127.0.0.1:5219/pigeon.html. This now opens **OSM Midtown**. Click **Free Flight** once the city is visible. The starting perch is a small visible cap at the OSM Empire State Building antenna. Use the welcome-screen **Full city & daily photo hunt** link for the original Valdrada scene. A WebGL2 browser is required.

This first OSM prototype covers approximately 1 km around the Empire State Building. It uses flat terrain, simplified untextured buildings, no traffic or pedestrians, and a visible boundary warning. Missing OSM attributes can produce estimated building heights; the converter's malformed-feature diagnostics are retained in `client/public/osm/import-report.json`. The new world uses the **same static triangles for rendering and physics**, accelerated with a BVH. Render batching changes draw calls, not geometry. Daily challenges stay in the full-city mode because Chrysler and Flatiron are outside this extract.

| Control | Action |
| --- | --- |
| WASD | Move relative to the camera |
| Mouse | Look and steer your movement heading |
| Tap Space | Hop |
| Hold Space | Flap and climb |
| Release Space | Fall under gravity |
| P | Freeze and enter first-person photo mode |
| Enter | Save the photograph and return to third person |
| Escape | Cancel photography or pause and release the mouse |
| R | Return to the starting perch |
| Photo album button | Browse, download, or delete saved photographs while paused |

Photos are PNGs stored in IndexedDB in the current browser. Clearing browser data removes the album; download images to keep permanent copies. Exported images identify the active city backend and credit OpenStreetMap contributors.

## Fresh installation

Use Node.js 22.12 or newer. The prepared OSM scene, source extract, provenance manifest and attribution are included in `client/public/osm` (about 13 MB combined):

```sh
npm ci --ignore-scripts
npm --prefix client ci --ignore-scripts
npm run build
npm run play
```

To regenerate the OSM model, install Python 3 and Java 17+, then run `npm run assets:osm`. This caches OSM2World 0.4.0 and the bounded OSM download under `.cache/osm2world`; use `npm run assets:osm -- --refresh` to explicitly request new map data. Conversion happens offline before play; the game does not query OSM servers or convert maps at runtime. The untextured export uses a muted game palette for the converter's default colors.

The optional full-city version requires `npm run assets`, which downloads roughly 4.6 GB of Valdrada data. Those legacy banks are ignored by Git. If present, the combined production build also copies them to `client/dist` so the full-city link remains usable.
## Verification

```sh
npm run test:pigeon
npm --prefix client test
npm run build
```

`npm run test:pigeon` includes the existing physics and daily rules plus OSM world tests: visible-mesh agreement across rotated setbacks, full falls, probe depth and geometry-preserving batching. `npm --prefix client test` is for the optional Valdrada geometry dataset.

Run `node tools/pigeon-osm-smoke.mjs` with the local server running. Set `PIGEON_BROWSER` to your Chrome executable if Playwright Chromium is not installed, and `PIGEON_URL` to override the server address. The test checks 224 visible/collision sample points, a full fall to street level, antenna spawn, Space/W movement, frozen photography, PNG capture, album persistence, local-only asset loading and frame timing. It writes results and a screenshot under `.cache/pigeon-osm`. The isolated browser context does not modify your normal album.

The previous `tools/pigeon-smoke.mjs`, `tools/pigeon-daily-smoke.mjs` and collision/benchmark scripts exercise the retained full-city mode.

Production verification on the development Mac: 35 tests passed; 224 collision samples matched the visible mesh; full street fall, flight, photos and reload persistence passed with no runtime errors or external requests. One headless Chrome run became playable in 1.21 s and measured 16.7 ms median / 17.6 ms p95 over a short flight sample. These local measurements are not a cross-device guarantee. See `docs/pigeon-osm-validation.json`.

## Retained Valdrada implementation

The notes below describe the original full-city backend, not the new default OSM prototype.

## Prototype boundaries

The bird is an original procedural mesh with simple wing and body animation. Building collisions use Valdrada's simplified prisms; detailed facade ornaments and moving vehicles are not exact collision surfaces. Flight through overhead structures and very tight gaps still needs further playtesting. The default game launch disables traffic and pedestrians. Sound polish and additional missions remain future work.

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

### Stylized detail pass

The OSM prototype now shades buildings with original procedural stone, brick, glass, window frames, entrances, and roof finishes. Warm directional sunlight, soft shadows, and a blue sky gradient add depth. This is a stylized treatment; façade patterns are not surveyed building details. No Stanford Simulator assets are used.

Trees and streetlights come from mapped nodes in the same OSM snapshot, with approximate procedural shapes and dimensions. Their rendered triangles join the collision mesh. Window and masonry patterns add no geometry or invisible collision surfaces. The performance preset uses a smaller shadow map.

### Valdrada data + campus toolkit adaptation

The Midtown prototype now uses Valdrada's compiled building footprints, courtyard holes, façade categories, colors, floor heights, window modules, and shop heights. Compatible M64 overlays supply stepped roof levels from the NYC DoITT 2014 3D Building Model. These are historical and partly classified data, not a claim that every building matches today's street. The OSM Empire State Building and its antenna perch remain; OSM2World still supplies street/ground geometry. Buildings are grounded at the prototype's flat zero datum, not NAVD88 terrain.

Run `npm run assets:nyc` to regenerate `client/public/osm/valdrada-midtown.json` from the nine local Valdrada tiles. The exporter checks overlay content keys, rejects missing tiles/stale overlays, and records source hashes. The current extract contains 2,283 building sections (not unique buildings), including 1,877 measured sections. The browser fetches this bounded extract, not the full city tile set.

The MIT campus-toolkit from https://stanfordsimulator.com/skill/campus-toolkit.zip supplies the adapted two-tone light and atmospheric fog functions, gradient sky, and layered tree prototypes in `client/src/game/osm/toolkit/`. Its license is retained there. NYC buildings are batched into 250 m cells; façades share shader code. Displayed roof/courtyard geometry also supplies the collision BVH. No remote rendering or WebGPU is required.

Validation includes explicit courtyard and multi-level roof tests, plus the 224-point visible-mesh collision audit, gravity, flight, camera capture, and photo persistence. See `docs/pigeon-toolkit-validation.json` for local browser measurements.

### Street stability and per-wall façade records

The renderer uses logarithmic depth for the street-to-antenna range. Before batching, coplanar OSM surface areas are lowered 2.5 cm and bright road-marking vertices raised 6 mm. Collision uses the adjusted visible geometry. The directional shadow camera moves in shadow-texel increments to reduce swimming while flying.

The Valdrada export now retains blind-wall bitmasks, front-edge indices, and floor counts. Each wall triangle carries its footprint-edge coordinates: window bays use the recorded module with centered corner margins; blind edges suppress glazing, and storefronts use recorded front edges. Loft/industrial glazing and Deco piers have distinct treatments. Small brick/roof/window detail fades at distance to reduce aliasing.

These are data-driven reconstructions: Valdrada’s façade classifications and window modules are not a surveyed inventory of individual openings or façade photographs. Exact window-for-window landmark reproductions still require building-specific reference modeling.
