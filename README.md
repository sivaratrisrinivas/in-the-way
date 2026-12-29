# In the Way

[Play in your browser](https://in-the-way-delta.vercel.app/) · [Try the one-pillar layout](https://in-the-way-delta.vercel.app/#01/0,1.5) · [Architecture](#architecture) · [Run locally](#run-locally)

In the Way is a 3D puzzle built for 12 Days of Astra. Get 200 people through one narrow exit. You can put things in their way. You can't widen the door.

In Nightclub, the last person gets out in 53.366 seconds. Put one concrete pillar 1.5 m in front of the door and the time drops to 37.386 seconds. **That one pillar saves 15.98 seconds.**

![Nightclub five seconds into a split replay. On the left, a red arch presses against the exit. On the right, two streams curve around a pillar.](docs/screenshots/desktop-split.png)

## Why a pillar can help

Pause the replay at five seconds. On the left, 21 people have made it out. On the right, 22. Look at the gap between the pillar and the door.

In the empty room, everyone pushes toward the same gap. The harder they press together, the harder it gets to slide past one another. That red arch shows where the crowd is under the most pressure. The pillar splits the rush into two streams and leaves people space to turn toward the exit. Move it right up to the doorway and nobody gets through.

The puzzle lets you experiment with the *faster-is-slower* effect in the [social-force model by Helbing, Farkas and Vicsek](https://arxiv.org/abs/cond-mat/0009448). These results apply to the game. Always keep real exits clear.

## How to play

1. Open Nightclub and tap the orange target. The game records the empty room automatically.
2. Choose **Split view** to run both layouts on one clock. The time difference compares matching exits. When your 50th person gets out, the game compares their time with the empty room's 50th exit.
3. Choose **Edit** and drag the pillar one step to the left. That's 10 cm. Try again, then see what a tilted baffle does in Blueprint view.

| Placing a pillar in 3D | Rotating a baffle in Blueprint |
| --- | --- |
| ![The distance guide above a concrete pillar reads 1.5 m.](docs/screenshots/desktop-placed.png) | ![A top-down grid shows an angled baffle at 45 degrees.](docs/screenshots/desktop-baffle.png) |

Each campaign room gives you three pieces. Start in Nightclub, then try Subway Turnstiles, Stadium Tunnel, Two-Stream Merge and The Crush. The room menu remembers your best layout for each room until you reload. Fewer pieces break a tie.

Daily Puzzle gives everyone the same two-piece challenge each UTC day. Open Sandbox lets you place twenty pieces.

<details>
<summary>Controls and keyboard shortcuts</summary>

| Action | Control |
| --- | --- |
| Place a piece | Click or tap the floor, or press Enter with the room focused |
| Move a selected piece | Drag or use the arrow keys |
| Rotate a baffle by 15° | Rotate button or R |
| Remove a piece | Bin, right-click, drag off the floor, Delete or Backspace |
| Undo | Undo button or Ctrl/Cmd + Z |
| Play or pause | Playback button or Space with the room focused |
| Inspect a run | Scrub the timeline, cycle 1× to 8× speed or skip to the result |
| Return to placement | Edit or Escape |
| Toggle sound | Speaker button in the header |

</details>

### Share a challenge or a clip

**Share** copies a link with the room, positions and baffle angles. The [Nightclub example](https://in-the-way-delta.vercel.app/#01/0,1.5) ends in `#01/0,1.5`. Daily links keep the original date.

**Export 10s** saves a silent MP4 of the empty room beside your best completed layout. The clip holds the final times on screen for two seconds. The browser encodes H.264 at 1280 × 720 and 24 fps. Software rendering can take several minutes.

## Screenshots

On portrait phones, Split view stacks the empty room above your layout. These captures follow the first puzzle from placement to the final score.

| Start | Empty room | One pillar | Result |
| :---: | :---: | :---: | :---: |
| ![The mobile starting layout with the orange placement target.](docs/screenshots/mobile-idle.png) | ![A red arch at the exit five seconds into the empty run.](docs/screenshots/mobile-jam.png) | ![The crowd separates around the pillar at the same five-second mark.](docs/screenshots/mobile-pillar.png) | ![Both rooms cleared, with 15.98 seconds saved.](docs/screenshots/mobile-result.png) |

Full-size [desktop start](docs/screenshots/desktop-idle.png) · [empty-room jam](docs/screenshots/desktop-jam.png) · [pillar run](docs/screenshots/desktop-pillar.png) · [mobile split replay](docs/screenshots/mobile-split.png)

## Architecture

Vercel serves a static Vite build. Your browser runs the simulation, draws the room and encodes the video. A shared link carries enough information for another browser to replay the layout.

```mermaid
flowchart TD
    Input["Floor edits or shared link"] --> App["Room and layout in main.js"]
    App --> Cache{"Replay in memory?"}
    Cache -->|Yes| Playback["Playback clock and scoring"]
    Cache -->|No| Worker["Simulation worker per run"]
    Worker --> Model["model.js runs the simulation"]
    Kernel["model.c compiled to model.wasm"] --> Model
    Model -->|Frames and exit times| Playback
    Playback --> Scene["Three.js room and crowd"]
    Playback -->|Empty room and best run| Clip["MP4 export"]
```

[main.js](src/main.js) requests the empty room and your layout separately. It keeps six recent completed runs in memory. Undo can reuse a recording without starting another [worker](src/simulation.worker.js).

Each worker runs the [C model](sim/model.c) through [WebAssembly](sim/model.wasm). Every 2 ms, the model updates each person's velocity using the pull toward the exit, repulsion, compression and sliding friction. A room seed fixes the starting crowd. When an obstacle covers a starting position, only the affected people move to new spots.

[model.js](src/model.js) records crossing times every 2 ms and snapshots of the crowd every 40 ms. The first message contains 0.2 seconds of motion. Playback can start while the worker computes the rest. Seeking and scoring wait for both complete recordings. The last crossing sets the score. Anyone still inside at 80 seconds means the attempt failed.

[Three.js](src/scene.js) interpolates between snapshots. The game builds the [rooms and textures](src/architecture.js) in code and draws the crowd with instanced meshes. Contact forces drive the color changes and the optional [crowd sound](src/audio.js). The [exporter](src/export.js) renders the same recordings through a [clip worker](src/clip.worker.js) when available, with a canvas fallback on the main thread.

<details>
<summary>Model parameters and numerical approximations</summary>

Each person has a mass of 80 kg, mean shoulder diameter of 0.42 m, desired speed of 8 m/s and relaxation time of 0.5 s. The model uses 4500 N repulsion amplitude, 0.035 m range, 120000 N/m compression stiffness and 5000000 kg/(m·s) sliding coefficient. It bounds damping for explicit integration, approximates the exponential by repeated squaring and uses a spatial grid for neighbor checks.

</details>

## Nightclub measurements

The room measures 10 × 10 m with a 1.2 m exit and 200 people (seed 138). The pillar is 1.08 m in diameter. Its center is measured from the middle of the doorway, with x across the room and y into it. All runs use the same WebAssembly module as the game.

| Pillar center (x, y) in meters | Elapsed | Time saved |
| --- | ---: | ---: |
| Empty room | 53.366 s | Baseline |
| (0, 1.4) | 37.206 s | 30.28% |
| **(0, 1.5)** | **37.386 s** | **29.94%** |
| (0, 1.6) | 39.902 s | 25.23% |
| (−0.2, 1.5) | 36.078 s | 32.40% |
| (+0.2, 1.5) | 37.184 s | 30.32% |
| (0, 0.54) | 80.000 s limit | Blocked, 200 still inside |

All 30 nearby placements beat the empty layout on this seed. The median time was **39.143 s**, a **26.65%** reduction. Sixteen placements saved between 25% and 35%. Other seeds and layouts can produce different results.

<details>
<summary>All 30 placements, in seconds</summary>

The [placement sweep](tests/sweep.mjs) moves the pillar in 10 cm steps. Each row gives its distance into the room. Each column gives its lateral offset.

| y / x (m) | −0.2 | −0.1 | 0.0 | +0.1 | +0.2 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1.3 | 39.456 | 45.706 | 38.638 | 42.656 | 43.232 |
| 1.4 | 36.432 | 41.824 | 37.206 | 36.038 | 44.806 |
| 1.5 | 36.078 | 34.814 | 37.386 | 45.128 | 37.184 |
| 1.6 | 39.204 | 43.080 | 39.902 | 40.068 | 39.912 |
| 1.7 | 45.442 | 36.526 | 33.618 | 39.082 | 47.408 |
| 1.8 | 40.032 | 36.920 | 33.602 | 38.448 | 31.952 |

</details>

## Run locally

Use Node.js 22.12 or later, npm and a browser with WebGL 2 and WebAssembly. The repository includes the compiled simulation.

```sh
git clone https://github.com/sivaratrisrinivas/in-the-way.git
cd in-the-way
npm ci
npm run dev
```

Open the local address Vite prints.

Run `npm run build` to create the static site in `dist/` and `npm run preview` to serve it locally. For an offline copy, run `npm run standalone` and open `evidence/in-the-way.html`. The build includes the fonts and icons listed in the [third-party notices](public/third-party.txt).

## Verification

```sh
npm test
node tests/sweep.mjs
node tests/buffers.mjs
```

The [physics tests](tests/physics.mjs) print the pressure map and check that people cross through the doorway. The [room tests](tests/rooms.mjs) cover all seven modes, shared links and 366 daily starting crowds. The [buffer test](tests/buffers.mjs) times the first playable frames and the full simulation separately, then checks both against the original replay.

With a C compiler installed, run `sh tests/speeds.sh` to change only the crowd's desired speed. In the empty Nightclub, the crowd cleared in 34.672 seconds at 2 m/s and 53.366 seconds at 8 m/s.

<details>
<summary>Browser tests and rebuilding the simulation</summary>

```sh
npm run build
npx playwright install chromium
npm run test:browser
node tests/playback.mjs
npm run test:export
npm run standalone
npm run test:offline
```

Playwright runs the production build locally and emulates a phone's viewport and touch input. Set `CHROME` to use an existing Chromium executable. Screenshots and clips go to `evidence/`.

After editing the C model, run `npm run kernel` with Zig 0.14.1, then rerun the tests. Set `ZIG` to select the executable. Commit the rebuilt WebAssembly file alongside the source.

</details>
