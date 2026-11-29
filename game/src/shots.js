// Tumbleworks — the deterministic screenshot scenes behind ?shot=.
// Each scene builds a level fresh, plays it forward with a fixed script (a bomb, a motor,
// a ramp, a swung wrecking ball) for a fixed number of steps, and then the game holds
// that frame: the same URL always shows the same moment, so the screenshots are real
// renders of the real rules and reproducible. No randomness here — the world's RNG is
// seeded before staging, so even the dust lands in the same place.

import { GROUND_Y, STEP_DT } from './config.js';
import { World } from './physics.js';
import { makeBeam } from './bodies.js';
import { buildLevel } from './levels.js';

function run(world, level, seconds, perStep) {
  const steps = Math.round(seconds / STEP_DT);
  for (let i = 0; i < steps; i += 1) {
    if (perStep) perStep(i);
    if (level.update) level.update(STEP_DT);
    world.step(STEP_DT);
  }
}

/** Stage `name` into a fresh world and return { world, level, levelState }. */
export function stageShot(name, seed = 7) {
  const world = new World();
  // Seeded dust and debris, so the staged frame is identical on every load.
  let s = seed >>> 0;
  world.rng = () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  if (name === 'bridge') {
    const level = buildLevel(world, 'bridge');
    // A player's bridge: a long flat steel deck across the gap, plus a long gentle exit
    // ramp whose top edge starts flush with the deck and runs past the flag, so the cart
    // rolls down to the floor instead of dropping off a cliff. Both are pinned at
    // opposite corners — the pin tool is how a bridge holds still under a cart.
    const deck = makeBeam(world, 650, GROUND_Y - 8, 320, 0, 'steel');
    const exit = makeBeam(world, 920, GROUND_Y - 8, 270, 0.076, 'steel');
    for (const b of [deck, exit]) {
      b.playerBuilt = true;
      b.points[0].pinned = true;
      b.points[2].pinned = true;
    }
    // Pin the deck's lower-left corner too: a free corner can be knocked clean through
    // the floor when the cart climbs aboard, and then its edge snaps.
    deck.points[3].pinned = true;
    level.beamsUsed = 2;
    level.cart.motorOn = true;
    run(world, level, 2.2);
    return { world, level, levelState: level.update(STEP_DT) };
  }

  if (name === 'basket') {
    const level = buildLevel(world, 'basket');
    // A player's ramp: two steel beams in a run from the ledge to above the basket's
    // rim, each pinned at two opposite corners — the pin tool is how a ramp holds in
    // mid-air — so the ball rolls down and arcs over the rim into the basket.
    const r1 = makeBeam(world, 552, 405, 309, 0.4, 'steel');
    const r2 = makeBeam(world, 835, 490, 296, 0.2, 'steel');
    for (const b of [r1, r2]) {
      b.playerBuilt = true;
      b.points[0].pinned = true;
      b.points[2].pinned = true;
    }
    // A nudge, as if the player just let go of the ball: enough to roll it off the ledge.
    world.addVelocity(level.ball.points[0], 240, 0);
    run(world, level, 3.0);
    return { world, level, levelState: level.update(STEP_DT) };
  }

  if (name === 'free') {
    const level = buildLevel(world, 'free');
    // Swing the wrecking ball into the crate pile, mid-swing.
    world.addVelocity(level.ball.points[0], 420, -60);
    // Two loose beams tossed in, as if the player was mid-build.
    const b1 = makeBeam(world, 480, 500, 200, 0.5, 'wood');
    const b2 = makeBeam(world, 900, 480, 180, -0.4, 'wood');
    for (const b of [b1, b2]) b.playerBuilt = true;
    run(world, level, 0.85);
    return { world, level, levelState: level.update(STEP_DT) };
  }

  // Default: tower — a bomb at the base, caught mid-collapse, before the pile settles.
  const level = buildLevel(world, 'tower');
  run(world, level, 0.4);
  world.explode(640, GROUND_Y - 30, 260, 620);
  run(world, level, 0.55);
  return { world, level, levelState: level.update(STEP_DT) };
}
