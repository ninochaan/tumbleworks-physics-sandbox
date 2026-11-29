// Tumbleworks — mouse and keyboard play.
// The toolbar and level tabs live on the canvas, so this module hit-tests the same
// rectangles render.js draws. Tools: grab and drag bodies, lay beams by dragging from one
// end to the other, drop crates, balls and wheels, string ropes, pin points in place,
// detonate bombs, erase pieces. Nothing here steps the physics; it only changes the world
// and tells the game what happened (for sounds and flashes).

import { MAX_BEAM_LENGTH, MIN_BEAM_LENGTH, TOOLS } from './config.js';
import { makeConstraint, makePoint } from './physics.js';
import { makeBall, makeBeam, makeCrate, makeRope, makeWheel } from './bodies.js';
import { hitTest, toWorld } from './render.js';

const GRAB_RADIUS = 34;

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.mouse = { x: 0, y: 0, down: false };
    this.grab = null; // { constraint, mousePoint, point }
    this.drag = null; // beam/rope placement in progress, in world coords
    this.onAction = () => {};
    canvas.addEventListener('mousedown', (e) => this.press(e));
    canvas.addEventListener('mousemove', (e) => this.move(e));
    canvas.addEventListener('mouseup', (e) => this.release(e));
    canvas.addEventListener('mouseleave', () => this.release(null));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.key(e));
  }

  viewPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  press(e) {
    const game = this.game;
    game.sound.unlock();
    const p = this.viewPos(e);
    this.mouse = { ...p, down: true };
    const hit = hitTest(p.x, p.y, game.level.id);
    if (hit) {
      if (hit.type === 'tool') {
        game.setTool(hit.id);
        this.onAction('click');
      } else if (hit.type === 'tab') {
        game.setLevel(hit.id);
        this.onAction('click');
      } else if (hit.type === 'button') {
        game.pressButton(hit.id);
        this.onAction('click');
      }
      return;
    }
    const w = toWorld(game.view, p.x, p.y);
    const tool = game.tool;
    if (tool === 'hand') {
      this.startGrab(w);
    } else if (tool === 'bomb') {
      game.bombAt(w.x, w.y);
    } else if (tool === 'pin') {
      this.togglePin(w);
    } else if (tool === 'erase') {
      this.eraseAt(w);
    } else if (tool === 'crate') {
      const body = makeCrate(game.world, w.x, w.y);
      body.playerBuilt = true;
      this.onAction('place');
    } else if (tool === 'ball') {
      const body = makeBall(game.world, w.x, w.y);
      body.playerBuilt = true;
      this.onAction('place');
    } else if (tool === 'wheel') {
      const body = makeWheel(game.world, w.x, w.y);
      body.playerBuilt = true;
      this.onAction('place');
    } else if (tool === 'wood' || tool === 'steel' || tool === 'rope') {
      this.drag = { active: true, x1: w.x, y1: w.y, x2: w.x, y2: w.y };
      game.drag = this.drag;
    }
  }

  move(e) {
    const p = this.viewPos(e);
    this.mouse = { ...p, down: this.mouse.down };
    const game = this.game;
    if (this.grab) {
      const w = toWorld(game.view, p.x, p.y);
      this.grab.mousePoint.x = w.x;
      this.grab.mousePoint.y = w.y;
      this.grab.mousePoint.px = w.x;
      this.grab.mousePoint.py = w.y;
      return;
    }
    if (this.drag) {
      const w = toWorld(game.view, p.x, p.y);
      this.drag.x2 = w.x;
      this.drag.y2 = w.y;
    }
  }

  release(e) {
    this.mouse.down = false;
    if (this.grab) {
      this.game.world.constraints = this.game.world.constraints.filter((c) => c !== this.grab.constraint);
      this.game.world.points = this.game.world.points.filter((pt) => pt !== this.grab.mousePoint);
      this.grab = null;
    }
    if (this.drag) {
      const game = this.game;
      const d = this.drag;
      const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      if (game.tool === 'wood' || game.tool === 'steel') {
        if (len >= MIN_BEAM_LENGTH) {
          const clamped = Math.min(len, MAX_BEAM_LENGTH);
          const t = clamped / len;
          const x2 = d.x1 + (d.x2 - d.x1) * t;
          const y2 = d.y1 + (d.y2 - d.y1) * t;
          const cx = (d.x1 + x2) / 2;
          const cy = (d.y1 + y2) / 2;
          const angle = Math.atan2(y2 - d.y1, x2 - d.x1);
          const body = makeBeam(game.world, cx, cy, clamped, angle, game.tool);
          body.playerBuilt = true;
          if (game.level.id === 'bridge') game.level.beamsUsed += 1;
          this.onAction('place');
        }
      } else if (game.tool === 'rope' && len >= 30) {
        const body = makeRope(game.world, d.x1, d.y1, d.x2, d.y2, Math.max(3, Math.round(len / 24)), false);
        body.playerBuilt = true;
        // Pin the rope's start to whatever point is nearest, so it hangs from something.
        const near = this.nearestPoint(d.x1, d.y1, 40);
        if (near) {
          const c = makeConstraint(near, body.points[0], 'rope', 10, 1);
          game.world.addConstraint(c);
          body.constraints.push(c);
        }
        this.onAction('place');
      }
      this.drag = null;
      game.drag = null;
    }
    if (e) this.mouse = { ...this.viewPos(e), down: false };
  }

  key(e) {
    const game = this.game;
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === k);
    if (tool) {
      game.setTool(tool.id);
      return;
    }
    if (k === 'r') game.setLevel(game.level.id); // rebuild the current level
    else if (k === 'n') game.nextLevel();
    else if (k === 'g') game.pressButton('drive');
    else if (k === 'm') game.toggleSound();
    else if (k === 'c') game.pressButton('clear');
    else if (k === ' ') {
      e.preventDefault();
      game.pressButton('drive');
    }
  }

  nearestPoint(x, y, radius) {
    let best = null;
    let bestD = radius;
    for (const p of this.game.world.points) {
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  startGrab(w) {
    const p = this.nearestPoint(w.x, w.y, GRAB_RADIUS);
    if (!p) return;
    const mousePoint = makePoint(w.x, w.y, 1, 0, 0);
    mousePoint.pinned = true;
    this.game.world.addPoint(mousePoint);
    const c = makeConstraint(mousePoint, p, 'mouse', 10, 0.25);
    this.game.world.addConstraint(c);
    this.grab = { constraint: c, mousePoint, point: p };
  }

  togglePin(w) {
    let best = null;
    let bestD = 30;
    for (const p of this.game.world.points) {
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      best.pinned = !best.pinned;
      this.onAction('click');
    }
  }

  eraseAt(w) {
    const world = this.game.world;
    let best = null;
    let bestD = 40;
    for (const body of world.bodies) {
      if (body.kind === 'basket' || body.kind === 'flag') continue;
      const c = WorldCentre(body);
      const d = Math.hypot(c.x - w.x, c.y - w.y);
      if (d < bestD) {
        bestD = d;
        best = body;
      }
    }
    if (best) {
      world.removeBody(best);
      this.onAction('erase');
    }
  }
}

function WorldCentre(body) {
  let x = 0;
  let y = 0;
  for (const p of body.points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / Math.max(1, body.points.length), y: y / Math.max(1, body.points.length) };
}
