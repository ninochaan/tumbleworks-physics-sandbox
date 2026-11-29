// Tumbleworks — body factories.
// Each function builds one kind of thing out of the engine's points and constraints and
// registers it with the world. A body is { kind, points, constraints, ...kind fields } and
// the renderer draws it from those same fields, so what you see is what is simulated.

import { BALL_RADIUS, BEAM_THICKNESS, BREAK_STRAIN, CRATE_SIZE, WHEEL_RADIUS } from './config.js';
import { makeConstraint, makePoint } from './physics.js';

function rotate(x, y, cos, sin) {
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** Connect four corner points into a stiff rectangle (edges + both diagonals). */
function rectangleConstraints(world, pts, breakEdge, breakDiag, stiffness = 1) {
  const out = [];
  const pairs = [
    [0, 1, breakEdge], [1, 2, breakEdge], [2, 3, breakEdge], [3, 0, breakEdge],
    [0, 2, breakDiag], [1, 3, breakDiag],
  ];
  for (let k = 0; k < pairs.length; k += 1) {
    const [i, j, br] = pairs[k];
    const c = makeConstraint(pts[i], pts[j], 'rect', br, stiffness);
    c.edge = k < 4; // the four perimeter edges are the rolling surface; diagonals are not
    world.addConstraint(c);
    out.push(c);
  }
  return out;
}

/**
 * A beam: a rectangle of four points. `material` is 'wood' (snaps under a hard hit,
 * warm brown) or 'steel' (holds almost anything, grey-blue). Returns the body.
 */
export function makeBeam(world, cx, cy, length, angle, material = 'wood') {
  const half = length / 2;
  const thick = BEAM_THICKNESS / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [
    rotate(-half, -thick, cos, sin),
    rotate(half, -thick, cos, sin),
    rotate(half, thick, cos, sin),
    rotate(-half, thick, cos, sin),
  ];
  const points = corners.map((o) => world.addPoint(makePoint(cx + o.x, cy + o.y, 7, 1, 0.05)));
  const edge = material === 'steel' ? BREAK_STRAIN.steel : BREAK_STRAIN.wood;
  const diag = material === 'steel' ? BREAK_STRAIN.steelDiagonal : BREAK_STRAIN.woodDiagonal;
  const constraints = rectangleConstraints(world, points, edge, diag);
  for (const c of constraints) c.type = material;
  const body = { kind: 'beam', material, length, points, constraints, playerBuilt: false };
  return world.addBody(body);
}

/** A crate: a heavy square that stacks well and is hard to break. */
export function makeCrate(world, cx, cy, size = CRATE_SIZE) {
  const h = size / 2;
  const points = [
    world.addPoint(makePoint(cx - h, cy - h, 8, 0.5, 0.05)),
    world.addPoint(makePoint(cx + h, cy - h, 8, 0.5, 0.05)),
    world.addPoint(makePoint(cx + h, cy + h, 8, 0.5, 0.05)),
    world.addPoint(makePoint(cx - h, cy + h, 8, 0.5, 0.05)),
  ];
  const constraints = rectangleConstraints(world, points, BREAK_STRAIN.crate, BREAK_STRAIN.crate);
  for (const c of constraints) c.type = 'crate';
  const body = { kind: 'crate', size, points, constraints, playerBuilt: false };
  return world.addBody(body);
}

/** A ball: one point with a big radius, bouncy. */
export function makeBall(world, x, y, radius = BALL_RADIUS) {
  const p = world.addPoint(makePoint(x, y, radius, 1, 0.4));
  p.round = true;
  const body = { kind: 'ball', radius, points: [p], constraints: [], playerBuilt: false };
  return world.addBody(body);
}

/** A wheel: one point with a radius, a little bounce, rolls on the ground. */
export function makeWheel(world, x, y, radius = WHEEL_RADIUS) {
  const p = world.addPoint(makePoint(x, y, radius, 0.8, 0.2));
  p.round = true;
  const body = { kind: 'wheel', radius, points: [p], constraints: [], playerBuilt: false };
  return world.addBody(body);
}

/**
 * The bridge cart: a light chassis on two wheels joined by stiff axles.
 * Call driveCart(world, cart) each step while its motor is on.
 */
export function makeCart(world, x, y) {
  const w = 110;
  const h = 26;
  const chassis = [
    world.addPoint(makePoint(x - w / 2, y - h / 2, 7, 0.7, 0.05)),
    world.addPoint(makePoint(x + w / 2, y - h / 2, 7, 0.7, 0.05)),
    world.addPoint(makePoint(x + w / 2, y + h / 2, 7, 0.7, 0.05)),
    world.addPoint(makePoint(x - w / 2, y + h / 2, 7, 0.7, 0.05)),
  ];
  const constraints = rectangleConstraints(world, chassis, BREAK_STRAIN.crate, BREAK_STRAIN.crate);
  const wheels = [
    world.addPoint(makePoint(x - 40, y + 34, WHEEL_RADIUS, 0.8, 0.2)),
    world.addPoint(makePoint(x + 40, y + 34, WHEEL_RADIUS, 0.8, 0.2)),
  ];
  for (const w of wheels) w.round = true;
  // Axles: each wheel hangs off the two chassis points above it.
  for (let i = 0; i < 2; i += 1) {
    const anchor = i === 0 ? 3 : 2;
    const c1 = makeConstraint(wheels[i], chassis[anchor], 'axle', BREAK_STRAIN.axle, 1);
    const c2 = makeConstraint(wheels[i], chassis[anchor === 3 ? 0 : 1], 'axle', BREAK_STRAIN.axle, 0.6);
    world.addConstraint(c1);
    world.addConstraint(c2);
    constraints.push(c1, c2);
  }
  const body = {
    kind: 'cart', width: w, height: h, wheels,
    points: [...chassis, ...wheels], constraints,
    motorOn: false, playerBuilt: false,
  };
  return world.addBody(body);
}

const CART_TOP_SPEED = 240;
const CART_ACCEL = 1000;

/** Push the cart's wheels forward (called every step while the motor runs). */
export function driveCart(world, cart, dt = 1 / 60) {
  if (!cart.motorOn) return;
  for (const w of cart.wheels) {
    const vx = (w.x - w.px) / dt;
    if (vx < CART_TOP_SPEED) world.addVelocity(w, Math.min(CART_ACCEL * dt, CART_TOP_SPEED - vx), 0, dt);
  }
}

/**
 * A rope: a chain of points from (x1, y1) to (x2, y2). When `anchor` is true the first
 * point is pinned, so the rope hangs from a fixed spot; otherwise both ends are free.
 */
export function makeRope(world, x1, y1, x2, y2, segments = 8, anchor = true) {
  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const p = world.addPoint(makePoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, 1, 0));
    points.push(p);
  }
  if (anchor) points[0].pinned = true;
  const constraints = [];
  for (let i = 0; i < segments; i += 1) {
    const c = makeConstraint(points[i], points[i + 1], 'rope', BREAK_STRAIN.rope, 0.9);
    world.addConstraint(c);
    constraints.push(c);
  }
  const body = { kind: 'rope', points, constraints, playerBuilt: false };
  return world.addBody(body);
}

/**
 * A U-shaped steel basket, anchored to the floor: two walls and the floor between them
 * are static segments, so balls rest inside it. Returns the basket's inner rect.
 */
export function makeBasket(world, x, floorY, width = 140, height = 90) {
  world.addSegment(x, floorY - height, x, floorY, 0.2);
  world.addSegment(x + width, floorY - height, x + width, floorY, 0.2);
  const body = {
    kind: 'basket', x, floorY, width, height,
    points: [], constraints: [], playerBuilt: false,
  };
  return world.addBody(body);
}

/**
 * The free-build crane: a pinned steel mast and jib, with a rope and a wrecking ball
 * hanging from the jib's tip. Drag the ball, let go, and watch it swing.
 */
export function makeCrane(world, baseX, floorY) {
  const topY = 170;
  const tipX = baseX + 300;
  const mastBase = world.addPoint(makePoint(baseX, floorY, 6, 0, 0));
  const mastBase2 = world.addPoint(makePoint(baseX + 34, floorY, 6, 0, 0));
  const mastTop = world.addPoint(makePoint(baseX + 8, topY, 6, 0, 0));
  const jibTip = world.addPoint(makePoint(tipX, topY + 6, 6, 0, 0));
  const brace = world.addPoint(makePoint(baseX + 34, topY + 60, 6, 0, 0));
  for (const p of [mastBase, mastBase2, mastTop, jibTip, brace]) p.pinned = true;
  const points = [mastBase, mastBase2, mastTop, jibTip, brace];
  const constraints = [];
  const links = [[0, 1], [0, 2], [1, 4], [2, 3], [2, 4], [1, 2], [4, 3]];
  for (const [i, j] of links) {
    const c = makeConstraint(points[i], points[j], 'steel', BREAK_STRAIN.axle, 1);
    world.addConstraint(c);
    constraints.push(c);
  }
  const crane = { kind: 'crane', points, constraints, playerBuilt: false };
  world.addBody(crane);
  const rope = makeRope(world, tipX, topY + 6, tipX, topY + 150, 7, true);
  const ball = makeBall(world, tipX, topY + 176, 26);
  ball.kind = 'wrecking';
  // Tie the rope's last point to the ball.
  const tie = makeConstraint(rope.points[rope.points.length - 1], ball.points[0], 'rope', BREAK_STRAIN.axle, 1);
  world.addConstraint(tie);
  rope.constraints.push(tie);
  return { crane, rope, ball };
}

/** A flag pole the cart must reach: pure decoration + a target x for the goal check. */
export function makeFlag(world, x, floorY) {
  world.addSegment(x, floorY - 120, x, floorY, 0.2);
  const body = { kind: 'flag', x, floorY, points: [], constraints: [], playerBuilt: false };
  return world.addBody(body);
}
