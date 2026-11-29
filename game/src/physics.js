// Tumbleworks — the Verlet physics engine.
// Bodies are clouds of point masses held together by distance constraints; nothing here
// knows about drawing, input or levels, so the same engine runs in the browser and in the
// headless playability checks. A point is {x, y, px, py} (current and previous position),
// a constraint is a spring that only pulls, never pushes, and static segments are the
// unmoving world: ground, walls, basket sides.

import {
  AIR_DRAG,
  GRAVITY,
  SOLVE_PASSES,
  STEP_DT,
  SUBSTEPS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';

let nextPointId = 1;
let nextBodyId = 1;

/** A point mass. invMass 0 means infinite mass (pinned); restitution is the bounce. */
export function makePoint(x, y, radius = 4, invMass = 1, restitution = 0.05) {
  return {
    id: nextPointId++,
    x, y, px: x, py: y,
    r: radius,
    invMass,
    pinned: false,
    restitution,
    round: false, // balls and wheels roll on beam edges; other points do not
    body: null,
  };
}

/** A distance constraint between two points. type names the material for breaking. */
export function makeConstraint(a, b, type, breakStrain, stiffness = 1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b,
    rest: Math.hypot(dx, dy),
    type,
    breakStrain,
    stiffness,
    broken: false,
  };
}

/** An unmoving line segment: ground, a wall, a basket side. */
export function makeSegment(x1, y1, x2, y2, friction = 0.35) {
  return { x1, y1, x2, y2, friction };
}

export class World {
  constructor(width = WORLD_WIDTH, height = WORLD_HEIGHT) {
    this.width = width;
    this.height = height;
    this.points = [];
    this.constraints = [];
    this.segments = [];
    this.bodies = [];
    this.particles = [];
    this.events = []; // consumed once per frame by the game loop (sound + flashes)
    this.time = 0;
    this.rng = Math.random;
    // The room itself: left wall, right wall, ceiling. The floor comes from the level.
    this.addSegment(0, 0, 0, height);
    this.addSegment(width, 0, width, height);
    this.addSegment(0, 0, width, 0);
  }

  clear() {
    this.points.length = 0;
    this.constraints.length = 0;
    this.bodies.length = 0;
    this.particles.length = 0;
    this.events.length = 0;
    this.segments.length = 0;
    this.time = 0;
    this.addSegment(0, 0, 0, this.height);
    this.addSegment(this.width, 0, this.width, this.height);
    this.addSegment(0, 0, this.width, 0);
  }

  addPoint(p) {
    this.points.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addSegment(x1, y1, x2, y2, friction) {
    const s = makeSegment(x1, y1, x2, y2, friction);
    this.segments.push(s);
    return s;
  }

  addBody(body) {
    body.id = nextBodyId++;
    for (const p of body.points) p.body = body;
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    for (const c of body.constraints) c.broken = true;
    this.constraints = this.constraints.filter((c) => !body.constraints.includes(c));
    this.points = this.points.filter((p) => !body.points.includes(p));
    this.bodies = this.bodies.filter((b) => b !== body);
  }

  /** Directly add velocity to a point (Verlet: shift its previous position). */
  addVelocity(p, vx, vy, dt = STEP_DT) {
    p.px -= vx * dt;
    p.py -= vy * dt;
  }

  /** A radial blast: shove every point in range, snap strained wood, throw dust. */
  explode(x, y, radius, power) {
    this.events.push({ type: 'explode', x, y, radius, power });
    for (const p of this.points) {
      if (p.pinned || p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius || d < 1) continue;
      const fall = 1 - d / radius;
      const kick = power * fall;
      this.addVelocity(p, (dx / d) * kick, (dy / d) * kick - kick * 0.35);
    }
    for (let i = 0; i < 26; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const sp = 60 + this.rng() * 320;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        life: 0.5 + this.rng() * 0.5, maxLife: 1,
        size: 2 + this.rng() * 5,
        color: i % 3 === 0 ? '#f2b04e' : '#8a6a42',
      });
    }
  }

  step(dt = STEP_DT) {
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      this.integrate(h);
      for (let pass = 0; pass < SOLVE_PASSES; pass += 1) {
        this.solveSubstep = s;
        this.solvePass = pass;
        this.solveConstraints();
        this.collide();
      }
    }
    this.time += dt;
    this.updateParticles(dt);
  }

  integrate(h) {
    const g = GRAVITY * h * h;
    for (const p of this.points) {
      if (p.pinned || p.invMass === 0) continue;
      const vx = (p.x - p.px) * AIR_DRAG;
      const vy = (p.y - p.py) * AIR_DRAG;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const { a, b } = c;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      const strain = (dist - c.rest) / c.rest;
      if (strain > c.breakStrain) {
        c.broken = true;
        this.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, material: c.type });
        for (let i = 0; i < 5; i += 1) {
          this.particles.push({
            x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
            vx: (this.rng() - 0.5) * 160, vy: -40 - this.rng() * 120,
            life: 0.6, maxLife: 0.6, size: 2 + this.rng() * 3,
            color: c.type === 'steel' ? '#c3cedd' : '#d29a5b',
          });
        }
        continue;
      }
      const diff = ((dist - c.rest) / dist) * c.stiffness;
      const wa = a.invMass / (a.invMass + b.invMass || 1);
      const wb = b.invMass / (a.invMass + b.invMass || 1);
      if (!a.pinned) {
        a.x += dx * diff * wa;
        a.y += dy * diff * wa;
      }
      if (!b.pinned) {
        b.x -= dx * diff * wb;
        b.y -= dy * diff * wb;
      }
    }
  }

  collide() {
    // Points against static segments.
    for (const p of this.points) {
      if (p.pinned) continue;
      for (const s of this.segments) {
        this.collidePointSegment(p, s);
      }
    }
    // Points against each other (circle-circle), spatial hash skipped: a few hundred
    // points at 60 Hz is cheap enough, and the sandbox stays simple and honest.
    const pts = this.points;
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      for (let j = i + 1; j < pts.length; j += 1) {
        const b = pts[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = (min - d) / d;
        const wa = a.pinned ? 0 : a.invMass / (a.invMass + b.invMass || 1);
        const wb = b.pinned ? 0 : b.invMass / (a.invMass + b.invMass || 1);
        a.x -= dx * overlap * wa * 0.5;
        a.y -= dy * overlap * wa * 0.5;
        b.x += dx * overlap * wb * 0.5;
        b.y += dy * overlap * wb * 0.5;
      }
    }
    // Round points (balls, wheels) roll on beam and crate edges: each foreign rectangle
    // edge is a segment with the beam's half-thickness as its radius. Without this a
    // ball only ever touches a beam's corner points and falls straight through its face.
    for (const p of pts) {
      if (!p.round || p.pinned) continue;
      for (const c of this.constraints) {
        if (c.broken || !c.edge) continue;
        const other = c.a.body;
        if (!other || other === p.body) continue;
        if (other.kind !== 'beam' && other.kind !== 'crate' && other.kind !== 'cart') continue;
        this.collidePointSegment(p, { x1: c.a.x, y1: c.a.y, x2: c.b.x, y2: c.b.y, friction: 0.3 }, 8);
      }
    }
  }

  collidePointSegment(p, s, extraR = 0) {
    const sx = s.x2 - s.x1;
    const sy = s.y2 - s.y1;
    const len2 = sx * sx + sy * sy;
    let t = len2 === 0 ? 0 : ((p.x - s.x1) * sx + (p.y - s.y1) * sy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = s.x1 + sx * t;
    const cy = s.y1 + sy * t;
    let dx = p.x - cx;
    let dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    const minDist = p.r + extraR;
    if (d >= minDist || d === 0) return;
    dx /= d;
    dy /= d;
    // Push out along the normal (every pass: this is what keeps things from sinking).
    p.x += dx * (minDist - d);
    p.y += dy * (minDist - d);
    // Split the velocity into normal and tangential parts — but only once per step, on
    // the last pass of the last substep. A per-pass damp would scrub the slide many times
    // over and make wheels and balls grind to a halt on any surface. Round points roll
    // (a small damp), flat points slide (the segment's friction): a ball keeps its speed
    // down a ramp, a crate still comes to rest.
    if (this.solveSubstep !== SUBSTEPS - 1 || this.solvePass !== SOLVE_PASSES - 1) return;
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const vn = vx * dx + vy * dy;
    if (vn < 0) {
      const tx = vx - vn * dx;
      const ty = vy - vn * dy;
      const damp = p.round ? 0.02 : (s.friction ?? 0.35) * 0.5;
      const rvx = tx * (1 - damp) - vn * dx * p.restitution;
      const rvy = ty * (1 - damp) - vn * dy * p.restitution;
      p.px = p.x - rvx;
      p.py = p.y - rvy;
      if (vn < -260) {
        this.events.push({ type: 'thud', x: p.x, y: p.y, power: Math.min(1, -vn / 900) });
      }
    }
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 500 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  /** Centre of a body, for goal checks and the HUD. */
  static bodyCentre(body) {
    let x = 0;
    let y = 0;
    for (const p of body.points) {
      x += p.x;
      y += p.y;
    }
    return { x: x / body.points.length, y: y / body.points.length };
  }

  /** Mean speed of a body's points, px/s. */
  static bodySpeed(body) {
    let v = 0;
    for (const p of body.points) {
      v += Math.hypot(p.x - p.px, p.y - p.py) * 60;
    }
    return v / body.points.length;
  }
}
