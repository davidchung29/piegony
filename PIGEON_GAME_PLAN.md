# Pigeon NYC build plan

Build a single-player NYC exploration and photography game on Valdrada's Three.js client. The player controls a pigeon in third person, walks and flies through the city, and switches to the pigeon's eye view to take photographs. The first playable version should make one short loop satisfying: launch from a plaza, fly between buildings, land on a roof, take a photo, and fly onward.

## Project foundation

Project folder: `/Users/davidjr/Downloads/CMU/Projects/pigeon-nyc`.

Source: https://github.com/mkturkcan/valdrada

Inspected source commit: `30009f588ae152f3e193cea253b10b42450b7a00`.

Use the existing JavaScript, Three.js and Vite client. Keep the city renderer, streaming, lighting and world data; add a focused pigeon game mode. The existing walking and driving controller provides useful camera and collision examples, but flight needs its own controller. No simulation server, Python API or Unreal build is needed for the first browser prototype.

A local clone is the project foundation. Creating a GitHub fork and setting it as the push remote remains a setup task requiring working GitHub authentication. Retain the original repository as `upstream` when the fork exists. Keep downloaded city banks out of Git.

## Controls and game feel

The requested controls are WASD movement, Space to jump or hold to fly, P for a first-person pigeon camera, and Enter to capture a photograph and return to third person. The following details are proposed defaults to tune through playtesting.

| Input | Behavior |
| --- | --- |
| WASD on ground | Move relative to the camera's horizontal heading; pigeon turns toward movement |
| WASD in air | W accelerates forward, S brakes, A and D steer laterally with a visual bank |
| Mouse | Orbit third-person camera; aim the first-person photo view |
| Tap Space | Immediate hop when grounded |
| Hold Space | After roughly 180 ms, transition from hop to powered flight; keep holding to flap and gain height |
| Release Space in air | Glide forward and gradually descend; hold again to regain lift |
| P | Enter first-person photo mode from the current pigeon position |
| Enter in photo mode | Capture one image, save it to the album, and return to third person |
| Escape | Cancel photo mode without a picture; otherwise release mouse capture/pause |

Start with forgiving arcade movement: no stamina, damage, combat or hunger. Tune walk speed around 2 m/s, flight cruise around 10–14 m/s and climb around 4–6 m/s; these are starting values, not requirements. Use acceleration and drag, limited climb speed and a predictable glide. Landing on a valid surface transitions to grounded movement; hitting a wall slides or brakes instead of bouncing violently.

Use movement states grounded, jumping, flying and gliding, with photo mode as a separate overlay state. Entering photo mode freezes the pigeon and preserves its prior velocity/state. Resume that state after the capture or cancel. Freeze local simulation time too where practical so passing traffic and animation do not change composition. City loading can continue.

## First playable scope

Start around Central Park South and nearby Midtown streets, with a repeatable safe spawn. Use real city tiles for this area and allow wider exploration as streaming is validated. Keep the initial quality preset modest until measured on the target Mac/browser.

Include a readable pigeon silhouette, animated wings, third-person following camera, ground and rooftop landings, first-person photography, a local photo album and a reset-to-spawn action. Begin with a simple procedural bird; replace it with an original or appropriately licensed rigged GLB once movement feels good.

Defer missions, photo scoring, multiplayer, detailed animal simulation, moving-vehicle collisions and full-city polish. The first game loop is exploration and taking pictures. Later, add optional photo prompts such as a skyline, a bridge, a taxi and a rooftop water tower.

## Integration design

Add modules under `client/src/game/pigeon/`:

- `PigeonController.js`: input intents, movement state, velocity, jumping and flight. Return the pigeon's world position as the streaming center.
- `PigeonAvatar.js`: mesh, animation, heading and banking. Hide the bird in first-person captures.
- `PigeonCamera.js`: smooth follow/orbit camera, obstruction avoidance and first-person head pose.
- `PigeonWorld.js`: terrain/street support queries, building/roof collision and safe spawn handling.
- `PhotoMode.js`: enter/cancel/capture/restore flow and camera viewfinder.
- `PhotoAlbum.js`: image blobs and metadata in IndexedDB, thumbnail gallery, export and delete.
- `config.js`: tunable movement, camera and graphics defaults.

In `client/src/main.js`, register a `?pigeon=1` mode at controller selection and connect it to the render loop. Disable conflicting upstream inputs while this mode is active, particularly the current P handler that only toggles the HUD. Keep input ownership explicit and ignore repeated keydown events for mode changes and shutter presses. Clear held keys on blur, pause and pointer-lock loss.

Use `client/src/game/control.js` for existing chase-camera and world-probe patterns. Use `client/src/city/colliders.js` building prisms, boxes and raycasts, plus `streamer.surfaceAt` and `streamer.terrainAt`. These are useful foundations, not proof of complete aerial collision. The browser scene uses Y-up coordinates; do not copy the Python API's coordinate conventions directly.

Run physics at a fixed timestep with bounded catch-up. Sweep or substep movement so fast flight cannot pass through thin walls. Probe downward for roof/ground support, consider only surfaces crossed during descent, and reject undersides as landing surfaces. Test bridges and roofs separately. Apply a small body radius rather than exact wing collision.

Anchor streaming to the pigeon, not the trailing or orbiting camera. Prevent entry into unloaded collision regions, prefetch ahead where available, and retain a last safe position. Define water/out-of-bounds recovery. Keep camera pull-in separate from body collision so a building behind the pigeon cannot move the bird.

## Photograph flow

1. P records the current movement/camera state and places the camera at the pigeon's eye position. Hide the bird and gameplay HUD; show a lightweight viewfinder.
2. Mouse input changes composition while movement is suspended. Avoid camera bob for this view.
3. Enter triggers exactly one clean render from that camera. Capture the final image before restoring third person, excluding UI and the bird.
4. Store a PNG blob plus timestamp, position and camera pose in IndexedDB. Show a thumbnail confirmation and restore third person. Offer image download from the album.
5. On storage or capture failure, show an actionable message and allow retry or cancel; do not claim the picture was saved.

Audit the existing postprocessing pipeline before choosing capture implementation. Prefer an explicit capture render or readback immediately after the completed frame; avoid keeping `preserveDrawingBuffer` enabled solely for photos. Test color, tone mapping, nonblank output and correct camera timing. Keep image assets same-origin or CORS-compatible. Handle quota limits and make it clear that local album data belongs to this browser and can be cleared.

## Build milestones

| Milestone | Work | Completion check |
| --- | --- | --- |
| 1 Baseline city | Install dependencies, obtain matching city banks, launch Vite and record a stable spawn/quality preset | NYC renders on the target machine, with no missing essential tile/model/texture requests |
| 2 Flight playground | Add placeholder pigeon, state machine, WASD/Space inputs and third-person camera in a small test area | Hop, sustained flight, glide and landing work consistently at different frame rates |
| 3 NYC integration | Connect terrain and colliders, roof support, camera obstruction and streaming | Complete a plaza-to-roof flight without clipping, falling through missing tiles or losing the camera |
| 4 Photography | Add P/Enter/Escape flow, capture and persistent album | Photograph shows the first-person composition; Enter saves once and exits; album survives refresh |
| 5 Pigeon polish | Improve model/wing animation, sound, banking, landing feedback and controls overlay | A new player can complete the loop without external instructions |
| 6 Wider exploration | Tune view distance, look-ahead streaming and quality; try multiple neighborhoods | Longer flights have bounded memory and acceptable measured frame times |

Aim for a responsive 60 fps on the chosen development machine, with an adjustable preset that remains playable around 30 fps. Measure before treating those as achievable performance guarantees. Flight feel and city asset availability are the first uncertainties to resolve.

## Setup and verification

Follow the repository's `BUILDING.md`: Node.js at least 22.12, root npm dependencies, then client npm dependencies. The compiled tiles, models and textures are separate from the clone; the build guide describes approximately 3.1 GB of banks and the matching Hugging Face dataset revision. Verify access and version alignment before downloading. Asset access is a milestone gate; a simple playground can be built while resolving it, but it does not validate NYC gameplay.

After dependencies and banks are available, launch with `cd client && npm run dev`. Run the existing client tests and production build as baseline checks. Add focused tests for tap-versus-hold Space, movement transitions, frame-rate independence, descending roof contact, high-speed wall collision and single-trigger photo capture. Manually verify mouse capture, blur recovery, resize, camera clipping, photo cancellation, storage failure and PNG export. Use integration checks to confirm that the saved image is from first person and that refreshing preserves album entries.

Keep upstream LICENSE, LICENSING.md and ACKNOWLEDGEMENTS.md. Include the required asset/data credits in the game and exported photographs where applicable, including OpenStreetMap attribution. Track the provenance of the pigeon model and audio. Consult the upstream licensing files when selecting assets and preparing distribution.

## Next implementation slice

Get the unmodified city running, then implement `?pigeon=1` with a placeholder pigeon and WASD/Space movement. Validate one hop, one controlled flight, one roof landing and one camera transition before adding visual polish. The plan does not require building or deploying the game during this planning task.

## References

- [Valdrada source](https://github.com/mkturkcan/valdrada)
- [Build instructions](https://github.com/mkturkcan/valdrada/blob/main/BUILDING.md)
- [Client entry point](https://github.com/mkturkcan/valdrada/blob/main/client/src/main.js)
- [Existing game controller](https://github.com/mkturkcan/valdrada/blob/main/client/src/game/control.js)
- [City collision queries](https://github.com/mkturkcan/valdrada/blob/main/client/src/city/colliders.js)
- [Licensing](https://github.com/mkturkcan/valdrada/blob/main/LICENSING.md)
