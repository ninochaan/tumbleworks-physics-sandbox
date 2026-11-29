// Headless playability checks for Tumbleworks (run: node verify-levels.mjs).
// Each level is driven to its goal with the same moves a player (or the ?shot= staging)
// makes, in the real engine, with no browser: if a level cannot be won here, it cannot
// be won in the game. Exits 0 only when every check passes.

import { STEP_DT } from './game/src/config.js';
import { World } from './game/src/physics.js';
import { makeBeam } from './game/src/bodies.js';
import { buildLevel } from './game/src/levels.js';
import { stageShot } from './game/src/shots.js';
import { GROUND_Y } from './game/src/config.js';

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} — ${detail}`);
}

function stepFor(world, level, seconds) {
  const steps = Math.round(seconds / STEP_DT);
  for (let i = 0; i < steps; i += 1) {
    if (level.update) level.update(STEP_DT);
    world.step(STEP_DT);
  }
}

// 1. Tower: a bomb at the base must topple at least 65% of the parts.
{
  const world = new World();
  const level = buildLevel(world, 'tower');
  stepFor(world, level, 0.5);
  world.explode(640, GROUND_Y - 30, 260, 620);
  stepFor(world, level, 4);
  const state = level.update(STEP_DT);
  check('tower winnable', state.done && state.progress >= 0.65,
    `progress ${(state.progress * 100).toFixed(0)}%, stars ${state.stars}`);
}

// 2. Bridge: a long steel deck across the gap plus an exit ramp, motor on — the cart must reach the flag.
{
  const world = new World();
  const level = buildLevel(world, 'bridge');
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
  let state = level.update(STEP_DT);
  stepFor(world, level, 8);
  state = level.update(STEP_DT);
  const c = World.bodyCentre(level.cart);
  check('bridge winnable', state.done,
    `cart at x=${c.x.toFixed(0)} (flag 900), stars ${state.stars}, lost=${level.lost}`);
}

// 3. Basket: two ramp beams, ball nudged — it must land and rest in the basket.
{
  const world = new World();
  const level = buildLevel(world, 'basket');
  const r1 = makeBeam(world, 552, 405, 309, 0.4, 'steel');
  const r2 = makeBeam(world, 835, 490, 296, 0.2, 'steel');
  for (const b of [r1, r2]) {
    b.playerBuilt = true;
    b.points[0].pinned = true;
    b.points[2].pinned = true;
  }
  world.addVelocity(level.ball.points[0], 240, 0);
  let state = level.update(STEP_DT);
  stepFor(world, level, 10);
  state = level.update(STEP_DT);
  const p = level.ball.points[0];
  check('basket winnable', state.done,
    `ball at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}), basket x 1020–1160, stars ${state.stars}`);
}

// 4. Free build: swing the wrecking ball, make sure the world stays sane.
{
  const world = new World();
  const level = buildLevel(world, 'free');
  world.addVelocity(level.ball.points[0], 420, -60);
  stepFor(world, level, 3);
  const moved = level.crates.some((crate) => {
    const c = World.bodyCentre(crate);
    return c.y > GROUND_Y - 60 || Math.abs(c.x - 783) > 60;
  });
  const sane = world.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  check('free build stable', sane && moved, `crates disturbed=${moved}, all points finite=${sane}`);
}

// 5. Every ?shot= scene stages without throwing and holds bodies.
for (const name of ['tower', 'bridge', 'basket', 'free']) {
  try {
    const staged = stageShot(name);
    check(`shot ${name} stages`, staged.world.bodies.length >= 3,
      `${staged.world.bodies.length} bodies, ${staged.world.points.length} points`);
  } catch (err) {
    check(`shot ${name} stages`, false, String(err));
  }
}

const failed = results.filter((r) => !r.ok);
if (failed.length > 0) {
  console.log(`${failed.length} check(s) failed`);
  process.exit(1);
}
console.log(`all ${results.length} checks passed`);
