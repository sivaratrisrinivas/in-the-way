# In the Way

**Can 200 people get out faster if you put a concrete pillar in their way?**

In the Way is a 3D browser puzzle built for the **12 Days of Astra** showcase. The exit stays the same width. Place pillars and angled baffles, then race the same crowd through the room with and without your changes.

In the first room, one pillar saved **15.98 seconds**. The last person crossed the exit at **37.386 s** instead of **53.366 s**.

![Nightclub five seconds into a split replay. On the left, a red arch presses against the exit. On the right, two streams curve around a pillar.](docs/screenshots/desktop-split.png)

[Run locally](#run-locally) · [How to play](#how-to-play) · [Measurements](#nightclub-measurements) · [Screenshots](#screenshots)

## Why a pillar can help

The puzzle makes the *faster-is-slower* effect visible. In the simulation, everyone tries to reach the same narrow opening. As people press together, friction makes it harder to slide past one another. A jam forms in an arch across the doorway.

A pillar set back from the door splits the crowd before it reaches that arch. Watch the space between the pillar and the exit. People there turn from red to amber or cyan as the load falls. Move the pillar too close and it can block both paths.

The game adapts the [social-force model by Helbing, Farkas and Vicsek](https://arxiv.org/abs/cond-mat/0009448). The measurements below apply only to this simulation. **Always keep real exits clear.**

## Run locally

Use Node.js 22.12 or later, npm and a browser with WebGL 2 and WebAssembly. The repository includes the compiled simulation.

```sh
git clone https://github.com/sivaratrisrinivas/in-the-way.git
cd in-the-way
npm ci
npm run dev
```

Open the local address printed by Vite. The game runs entirely in the browser.

- **Static site** — Run `npm run build` and serve `dist/`. Use `npm run preview` to check the build locally.
- **Offline copy** — Run `npm run standalone` and open `evidence/in-the-way.html` directly in a browser.

## How to play

1. Open **Nightclub**. The game automatically records the empty room. Press **Play** to watch the jam, or go straight to placement.
2. In **Edit**, tap the orange floor target to drop a pillar **1.5 m** from the exit. Drag to adjust it in 10 cm steps.
3. Choose **Split view**. Both runs share a clock. The live time difference compares when the same number of people had crossed the exit in each run.
4. Try a new placement or rotate a **Baffle** in **Blueprint** view. Beat your best time. Fewer pieces win a tie.

| Placing a pillar in 3D | Rotating a baffle in Blueprint |
| --- | --- |
| ![The distance guide above a concrete pillar reads 1.5 m.](docs/screenshots/desktop-placed.png) | ![A top-down grid shows an angled baffle at 45 degrees.](docs/screenshots/desktop-baffle.png) |

The five campaign rooms are **Nightclub**, **Subway Turnstiles**, **Stadium Tunnel**, **Two-Stream Merge** and **The Crush**. Each allows three pieces. **Daily Puzzle** gives everyone the same two-piece challenge for each UTC date. **Open Sandbox** allows twenty pieces. The room menu remembers your best completed layouts for the current session.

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

**Share** copies a link containing the room, coordinates and baffle angles. Append `#01/0,1.5` to the game URL to try the centered pillar. Daily links preserve the puzzle date. Share a hosted URL so other people can open it from their devices.

**Export 10s** saves a silent, split-screen MP4 comparing the empty room with your best completed layout in that room. The browser encodes 1280 × 720 video at 24 fps using H.264. The final two seconds hold the scores over a frame from the replay. Software rendering can take several minutes.

## Screenshots

On portrait phones, Split view stacks the empty room above your layout. These captures follow the first puzzle from placement to the final score.

| Start | Empty room | One pillar | Result |
| :---: | :---: | :---: | :---: |
| ![The mobile starting layout with the orange placement target.](docs/screenshots/mobile-idle.png) | ![A red arch at the exit five seconds into the empty run.](docs/screenshots/mobile-jam.png) | ![The crowd separates around the pillar at the same five-second mark.](docs/screenshots/mobile-pillar.png) | ![Both rooms cleared, with 15.98 seconds saved.](docs/screenshots/mobile-result.png) |

Full-size [desktop start](docs/screenshots/desktop-idle.png) · [empty-room jam](docs/screenshots/desktop-jam.png) · [pillar run](docs/screenshots/desktop-pillar.png) · [mobile split replay](docs/screenshots/mobile-split.png)

## Nightclub measurements

The room measures 10 × 10 m with a 1.2 m exit and 200 people (seed 138). The pillar is 1.08 m in diameter. Its center is measured from the middle of the doorway, with x across the room and y into it. All runs use the same WebAssembly module as the game.

| Pillar center (x, y) in meters | Elapsed | Time saved |
| --- | ---: | ---: |
| Empty room | 53.366 s | — |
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

## How the simulation works

- **Motion.** The [C kernel](sim/model.c) advances each person in fixed 2 ms steps. Desired velocity pulls them toward the exit. Nearby people and walls repel them. Contact adds compression and sliding friction. Pillars are circles and baffles are thick line segments. People approaching a divider can steer around its shorter accessible end.
- **Scoring.** Each layout starts from the same seeded crowd. A piece covering a starting position displaces only the affected people. The clock stops when the last person crosses the opening. Anyone left inside after 80 simulated seconds means the attempt failed. Placing an obstacle never changes the clock or awards a time bonus.
- **Replay.** A [worker](src/simulation.worker.js) runs the [simulation](src/model.js) and records positions at 25 Hz and crossings at 500 Hz. [Three.js](src/scene.js) interpolates the recorded frames. The [clip exporter](src/export.js) samples the same recordings independently of display speed.
- **Presentation.** The game generates the [architecture](src/architecture.js), textures and instanced figures in code. Color shows smoothed contact load. Optional [Web Audio](src/audio.js) adds a crowd murmur and a completion chime. Fonts and icons are bundled locally. See the [third-party notices](public/third-party.txt).

<details>
<summary>Model parameters and numerical approximations</summary>

Each person has a mass of 80 kg, mean shoulder diameter of 0.42 m, desired speed of 8 m/s and relaxation time of 0.5 s. The model uses 4500 N repulsion amplitude, 0.035 m range, 120000 N/m compression stiffness and 5000000 kg/(m·s) sliding coefficient. It bounds damping for explicit integration, approximates the exponential by repeated squaring and uses a spatial grid for neighbor checks.

</details>

## Verification

Run the [physics checks](tests/physics.mjs), [room and sharing tests](tests/rooms.mjs) and placement sweep after installing dependencies.

```sh
npm test
node tests/sweep.mjs
```

To measure replay startup, run `node tests/buffers.mjs`. It times the first playable buffer and the full simulation separately and checks each buffer against the unbuffered recording. The worker sends 0.2 seconds of motion first, then progressively longer recordings. Playback can start while the rest of the run computes. Seeking and scoring wait for the final recordings. The last six completed runs are cached in memory, so undoing an edit can reuse a replay.

The tests print the pressure map and timing comparisons, check repeated runs and doorway crossings, exercise all seven modes and verify 366 daily starting populations. With a C compiler installed, `sh tests/speeds.sh` also varies desired speed. In the empty Nightclub, 2 m/s cleared in 34.672 s and 8 m/s took 53.366 s.

To reproduce the screenshots, check the exported MP4 and test the offline build, run the browser suite.

```sh
npm run build
npx playwright install chromium
npm run test:browser
node tests/playback.mjs
npm run test:export
npm run standalone
npm run test:offline
```

Playwright serves the production build locally. Mobile checks use Chromium touch and viewport emulation. Set `CHROME` to use an existing Chromium executable. Generated screenshots and clips go to `evidence/`.

If you change the C model, rebuild with Zig 0.14.1 using `npm run kernel` before running the tests. Set `ZIG` to select the executable. Commit [model.wasm](sim/model.wasm) alongside the source.
