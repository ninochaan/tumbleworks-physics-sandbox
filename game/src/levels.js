// Tumbleworks — the four levels.
// Each builder clears the world, lays down the level's ground and pieces, and returns a
// level object: its name and goal text for the HUD, and an update() the game calls every
// frame that reports progress (0..1), whether the goal is met, and how many stars that
// earns. A level is winnable when its own update() can reach done — the headless checks
// in verify-levels.mjs drive each one to its goal and assert exactly that.

import { GROUND_Y, WORLD_WIDTH } from './config.js';
import { World } from './physics.js';
import { driveCart, makeBall, makeBasket, makeBeam, makeCart, makeCrane, makeCrate, makeFlag, makeWheel } from './bodies.js';

function ground(world, fromX = 0, toX = WORLD_WIDTH, y = GROUND_Y) {
  world.addSegment(fromX, y, toX, y, 0.35);
}

function starsFor(progress, marks) {
  let stars = 0;
  for (const m of marks) if (progress >= m) stars += 1;
  return stars;
}

// ---------------------------------------------------------------- tower ---

/** A Jenga-style tower of alternating wood layers, crates on top, and a bomb's welcome. */
function buildTower(world) {
  ground(world);
  const cx = WORLD_WIDTH / 2;
  const parts = [];
  const starts = [];
  let y = GROUND_Y;
  const layer = (horizontal) => {
    if (horizontal) {
      const left = makeBeam(world, cx - 86, y - 8, 170, 0);
      const right = makeBeam(world, cx + 86, y - 8, 170, 0);
      parts.push(left, right);
      y -= 16;
    } else {
      const left = makeBeam(world, cx - 78, y - 85, 170, Math.PI / 2);
      const right = makeBeam(world, cx + 78, y - 85, 170, Math.PI / 2);
      parts.push(left, right);
      y -= 170;
    }
  };
  layer(true);
  layer(false);
  layer(true);
  layer(false);
  layer(true);
  const crate = makeCrate(world, cx, y - 23);
  const ball = makeBall(world, cx, y - 70, 18);
  parts.push(crate, ball);
  for (const b of parts) starts.push(World.bodyCentre(b));
  return {
    id: 'tower',
    name: 'Tower Topple',
    goal: 'Topple 65% of the tower.',
    hint: 'Bomb the base (8), or grab a beam (1) and pull.',
    parts,
    starts,
    update() {
      let down = 0;
      for (let i = 0; i < parts.length; i += 1) {
        const c = World.bodyCentre(parts[i]);
        const s = starts[i];
        if (Math.hypot(c.x - s.x, c.y - s.y) > 110 || c.y > s.y + 70) down += 1;
      }
      const progress = down / parts.length;
      const done = progress >= 0.65;
      return { progress, done, stars: done ? starsFor(progress, [0.65, 0.8, 0.95]) : 0 };
    },
  };
}

// --------------------------------------------------------------- bridge ---

/** A gap in the floor, a cart on the left, a flag on the right. Build across, then drive. */
function buildBridge(world) {
  const GAP_LEFT = 560;
  const GAP_RIGHT = 740;
  ground(world, 0, GAP_LEFT);
  ground(world, GAP_RIGHT, WORLD_WIDTH);
  const cart = makeCart(world, 420, GROUND_Y - 50);
  // The flag stands past the ramp's end, so the cart can reach it without its front
  // wheel ever touching the pole: the goal is the cart's centre passing 920.
  const flag = makeFlag(world, 1010, GROUND_Y);
  // A couple of loose parts to start from, so the scene is never empty.
  const spareWood = makeBeam(world, 300, GROUND_Y - 8, 150, 0, 'wood');
  const spareSteel = makeBeam(world, 180, GROUND_Y - 8, 150, 0, 'steel');
  const level = {
    id: 'bridge',
    name: 'Bridge Run',
    goal: 'Bridge the gap, then drive.',
    hint: 'Lay steel beams across the gap (3) and pin their ends (9), then press G to drive.',
    cart,
    flag,
    beamsUsed: 0,
    lost: false,
    update(dt) {
      driveCart(world, cart, dt);
      const c = World.bodyCentre(cart);
      const done = c.x >= 920 && c.y < GROUND_Y + 40;
      if (!level.lost && c.y > GROUND_Y + 120) level.lost = true;
      const stars = done ? (level.beamsUsed <= 4 ? 3 : level.beamsUsed <= 6 ? 2 : 1) : 0;
      return { progress: Math.max(0, Math.min(1, (c.x - 420) / 500)), done, stars };
    },
  };
  level.spares = [spareWood, spareSteel];
  return level;
}

// --------------------------------------------------------------- basket ---

/** A steel basket on the floor and a ball on a ledge. Guide the ball home. */
function buildBasket(world) {
  ground(world);
  // A starting ledge, high on the left, where the ball waits.
  world.addSegment(120, 300, 320, 300, 0.2);
  const ball = makeBall(world, 220, 272, 20);
  const basket = makeBasket(world, 1020, GROUND_Y, 140, 90);
  let insideTime = 0;
  const level = {
    id: 'basket',
    name: 'Basket Shot',
    goal: 'Drop the ball in the basket.',
    hint: 'Build a ramp with beams (2/3) and pin its ends (9) so it holds in mid-air.',
    ball,
    basket,
    elapsed: 0,
    update(dt) {
      level.elapsed += dt;
      const p = ball.points[0];
      const inside = p.x > basket.x + 8 && p.x < basket.x + basket.width - 8 && p.y > basket.floorY - basket.height + 8;
      const slow = World.bodySpeed(ball) < 90;
      insideTime = inside && slow ? insideTime + dt : 0;
      const done = insideTime > 0.4;
      const stars = done ? (level.elapsed < 12 ? 3 : level.elapsed < 25 ? 2 : 1) : 0;
      return { progress: inside ? 0.8 : Math.max(0, Math.min(0.7, (p.x - 220) / 800)), done, stars };
    },
  };
  return level;
}

// ----------------------------------------------------------------- free ---

/** No goal, just a crane, a wrecking ball and a pile of crates to knock about. */
function buildFree(world) {
  ground(world);
  const { ball } = makeCrane(world, 140, GROUND_Y);
  const crates = [];
  const spots = [[760, 637], [806, 637], [783, 591], [980, 637], [1026, 637], [1003, 591], [1003, 545]];
  for (const [x, y] of spots) crates.push(makeCrate(world, x, y));
  const wheel = makeWheel(world, 560, GROUND_Y - 16);
  const looseBall = makeBall(world, 620, GROUND_Y - 20, 20);
  return {
    id: 'free',
    name: 'Free Build',
    goal: 'Free build — no goal.',
    hint: 'Drag the wrecking ball (1), bomb the crates (8), build anything.',
    crates,
    ball,
    wheel,
    looseBall,
    update() {
      return { progress: 0, done: false, stars: 0 };
    },
  };
}

export const LEVEL_BUILDERS = {
  tower: buildTower,
  bridge: buildBridge,
  basket: buildBasket,
  free: buildFree,
};

/** Build a fresh level into a world and return its level object. */
export function buildLevel(world, id) {
  world.clear();
  const builder = LEVEL_BUILDERS[id] ?? LEVEL_BUILDERS.tower;
  return builder(world);
}
