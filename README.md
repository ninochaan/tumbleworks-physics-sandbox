[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ninochaan/tumbleworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ninochaan/tumbleworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Tumbleworks — a 2D physics sandbox

Tumbleworks is a 2D physics sandbox that runs in a desktop browser from its own files,
with no network requests and no dependencies. Everything is built from points and
distance constraints, Verlet-style: beams, crates, balls, wheels and ropes that bend,
stretch, snap and tumble the way you would expect them to.

It was built for the make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
("Best physics sandbox game", $100 prize pool, top 50 paid).

## How to play

Open `game/index.html` through any static server — or run the one that ships with the
entry:

```sh
node serve.ts
# then open http://localhost:8080
```

Mouse and keyboard. The toolbar on the left holds the tools; the tabs on top switch
levels.

| Key | Tool |
| --- | --- |
| 1 | Grab — drag any part around |
| 2 | Wood beam — drag from one end to the other (snaps under a hard hit) |
| 3 | Steel beam — same, but holds almost anything |
| 4 | Crate |
| 5 | Ball |
| 6 | Wheel |
| 7 | Rope — drag from an anchor point to a free end |
| 8 | Bomb — click to detonate |
| 9 | Pin — click a point to pin it in place (click again to free it) |
| 0 | Erase |
| G / Space | Drive the cart (Bridge Run) |
| R | Rebuild the current level |
| N | Next level |
| C | Clear everything you built |
| M | Mute |

## The levels

1. **Tower Topple** — a Jenga-style tower of alternating wood layers with crates and a
   ball on top. Bomb the base or pull a beam out and topple at least 65% of it.
   Stars for 65%, 80% and 95% toppled.
2. **Bridge Run** — a gap in the floor, a cart on the left, a FINISH flag on the right.
   Lay beams across the gap (steel holds the cart; wood usually does not), then press
   G and drive across. Fewer beams means more stars.
3. **Basket Shot** — a ball waits on a high ledge, a steel basket waits on the floor.
   Build a ramp, or drag the ball and let go. The ball has to come to rest inside the
   basket; faster earns more stars.
4. **Free Build** — no goal. A crane with a wrecking ball, a pile of crates, and the
   whole toolbar. Make a mess.

Every level shows its goal, a progress bar and stars in the top bar, and plays small
synthesized sounds (knocks, cracks, booms, a win chime) made with the Web Audio API —
no audio files.

## How it works

- `game/src/physics.js` — the Verlet engine: points, constraints, static segments,
  collisions, breakable materials, explosions.
- `game/src/bodies.js` — the factories: beams, crates, balls, wheels, the cart, ropes,
  the basket, the crane.
- `game/src/levels.js` — the four levels: what is built, what the goal is, how stars
  are earned.
- `game/src/render.js` — all the drawing: dusk sky, hills, plank floor, wood grain,
  steel rivets, the toolbar and the HUD.
- `game/src/input.js` — mouse and keyboard: tools, dragging, pinning, bombs, erasing.
- `game/src/audio.js` — synthesized WebAudio sounds, no samples.
- `game/src/shots.js` — the deterministic `?shot=` scenes the screenshots are taken
  from: each one plays the real rules forward a fixed number of steps from a fresh
  level, then holds the frame.
- `game/src/main.js` — boot and the game loop.
- `game/src/config.js` — the numbers: world size, gravity, materials, palette.

## Screenshots

The four screenshots in `screenshots/` are real renders of this code in headless
Chrome, one per `?shot=` scene: the tower mid-collapse, the cart crossing the bridge,
the ball dropping into the basket, and free build with the crane. `shots.json` lists
the scene behind each file.

## Verifying the levels are winnable

The playability checks run headlessly in Node, driving each level to its goal with the
real engine:

```sh
node verify-levels.mjs
```

It asserts the tower topples past 65% after a base bomb, the cart crosses on three
steel beams, the ball lands in the basket off two ramp beams, and free build stays
stable with the wrecking ball swinging.

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`out/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
