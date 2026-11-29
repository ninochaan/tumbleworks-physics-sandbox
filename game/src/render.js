// Tumbleworks — everything you see.
// Canvas 2D, procedural art only: a dusk sky, hills, a plank floor, wood grain and steel
// rivets drawn from the bodies themselves. The HUD (level tabs, toolbar, goal line) is
// drawn here too, in screen space, so the screenshots show the whole game at its best.
// Layout helpers are exported so input.js hit-tests the exact same rectangles it draws.

import { COLORS, GROUND_Y, LEVELS, TOOLS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { World } from './physics.js';

export const TOP_H = 56;
export const TOOL_W = 76;
const TOOL_H = 56;
const TOOL_GAP = 6;
const TOOL_TOP = 64;

export function toolRect(index) {
  return { x: 6, y: TOOL_TOP + index * (TOOL_H + TOOL_GAP), w: 64, h: TOOL_H };
}

export function tabRect(index) {
  return { x: 218 + index * 112, y: 8, w: 104, h: 40 };
}

export function hudButtonRects(levelId) {
  const buttons = [
    { id: 'sound', label: 'SOUND', w: 86 },
    { id: 'reset', label: 'RESET', w: 78 },
    { id: 'clear', label: 'CLEAR', w: 78 },
  ];
  if (levelId === 'bridge') buttons.unshift({ id: 'drive', label: 'DRIVE', w: 86 });
  let x = WORLD_WIDTH - 10;
  const out = [];
  for (const b of buttons) {
    x -= b.w;
    out.push({ id: b.id, label: b.label, x, y: 8, w: b.w, h: 40 });
    x -= 8;
  }
  return out;
}

/** What, if anything, sits under screen point (x, y): a tool, a tab, a HUD button. */
export function hitTest(x, y, levelId) {
  for (let i = 0; i < TOOLS.length; i += 1) {
    const r = toolRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'tool', id: TOOLS[i].id };
  }
  for (let i = 0; i < LEVELS.length; i += 1) {
    const r = tabRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { type: 'tab', id: LEVELS[i].id };
  }
  for (const b of hudButtonRects(levelId)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { type: 'button', id: b.id };
  }
  return null;
}

// ------------------------------------------------------------------ bits ---

function star(ctx, x, y, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? COLORS.star : COLORS.starEmpty;
  ctx.fill();
  if (filled) {
    ctx.strokeStyle = 'rgba(120, 80, 0, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

// -------------------------------------------------------------- scenery ---

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(0.55, COLORS.skyMid);
  g.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Low sun, half down behind the hills.
  const sun = ctx.createRadialGradient(1010, 560, 10, 1010, 560, 150);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
  sun.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(860, 410, 300, 300);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(1010, 560, 42, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(242, 234, 216, 0.10)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + time * 6) % 1500) - 110;
    const cy = 90 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 50, cy + 8, 60, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills, two ridges.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = 0; x <= WORLD_WIDTH; x += 40) ctx.lineTo(x, 560 + Math.sin(x * 0.004 + 1.2) * 46);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = 0; x <= WORLD_WIDTH; x += 40) ctx.lineTo(x, 610 + Math.sin(x * 0.006 + 4.0) * 30);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, world) {
  for (const s of world.segments) {
    const horizontal = Math.abs(s.y1 - s.y2) < 1;
    const long = Math.abs(s.x2 - s.x1) > 100;
    if (!horizontal || !long || s.y1 < GROUND_Y - 1) continue;
    const x1 = Math.min(s.x1, s.x2);
    const x2 = Math.max(s.x1, s.x2);
    ctx.fillStyle = COLORS.ground;
    ctx.fillRect(x1, s.y1, x2 - x1, WORLD_HEIGHT - s.y1);
    ctx.fillStyle = COLORS.groundTop;
    ctx.fillRect(x1, s.y1, x2 - x1, 8);
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(x1, s.y1 - 4, x2 - x1, 6);
    // Plank seams in the dirt.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 2;
    for (let x = x1 + 70; x < x2; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, s.y1 + 10);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
  }
  // Other horizontal statics (the basket level's starting ledge) are wooden planks.
  for (const s of world.segments) {
    const horizontal = Math.abs(s.y1 - s.y2) < 1;
    const long = Math.abs(s.x2 - s.x1) > 40;
    if (!horizontal || !long || s.y1 >= GROUND_Y - 1) continue;
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
}

// --------------------------------------------------------------- bodies ---

function drawBeam(ctx, body) {
  const p = body.points;
  poly(ctx, p);
  if (body.material === 'wood') {
    ctx.fillStyle = COLORS.wood;
    ctx.fill();
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Grain: two lines along the beam's long axis.
    const mx = (p[0].x + p[1].x) / 2;
    const my = (p[0].y + p[1].y) / 2;
    const mx2 = (p[3].x + p[2].x) / 2;
    const my2 = (p[3].y + p[2].y) / 2;
    ctx.strokeStyle = 'rgba(125, 85, 39, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx2, my2);
    ctx.stroke();
    ctx.fillStyle = COLORS.woodLight;
    ctx.beginPath();
    ctx.arc(p[0].x, p[0].y, 2.5, 0, Math.PI * 2);
    ctx.arc(p[1].x, p[1].y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = COLORS.steel;
    ctx.fill();
    ctx.strokeStyle = COLORS.steelDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLORS.steelLight;
    for (const pt of p) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrate(ctx, body) {
  const p = body.points;
  poly(ctx, p);
  ctx.fillStyle = COLORS.crate;
  ctx.fill();
  ctx.strokeStyle = COLORS.crateDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  ctx.lineTo(p[2].x, p[2].y);
  ctx.moveTo(p[1].x, p[1].y);
  ctx.lineTo(p[3].x, p[3].y);
  ctx.stroke();
}

function drawBall(ctx, body) {
  const p = body.points[0];
  const g = ctx.createRadialGradient(p.x - body.radius * 0.35, p.y - body.radius * 0.35, 2, p.x, p.y, body.radius);
  g.addColorStop(0, '#ff8a7a');
  g.addColorStop(1, body.kind === 'wrecking' ? '#3a3d44' : COLORS.ballDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // A highlight and, on the wrecking ball, a chain link.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(p.x - body.radius * 0.35, p.y - body.radius * 0.4, body.radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
  if (body.kind === 'wrecking') {
    ctx.strokeStyle = COLORS.steelLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y - body.radius + 2, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWheel(ctx, body) {
  const p = body.points[0];
  ctx.fillStyle = COLORS.wheel;
  ctx.beginPath();
  ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const a = p.x * 0.03; // rolling mark, turns as the wheel travels
  ctx.strokeStyle = COLORS.wheelHub;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(a) * (body.radius - 3), p.y + Math.sin(a) * (body.radius - 3));
  ctx.stroke();
  ctx.fillStyle = COLORS.wheelHub;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawRope(ctx, body) {
  ctx.strokeStyle = COLORS.rope;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(body.points[0].x, body.points[0].y);
  for (let i = 1; i < body.points.length; i += 1) ctx.lineTo(body.points[i].x, body.points[i].y);
  ctx.stroke();
  ctx.fillStyle = COLORS.rope;
  for (const p of body.points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrane(ctx, body) {
  const p = body.points;
  ctx.strokeStyle = COLORS.steelDark;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  ctx.lineTo(p[2].x, p[2].y);
  ctx.moveTo(p[1].x, p[1].y);
  ctx.lineTo(p[4].x, p[4].y);
  ctx.moveTo(p[2].x, p[2].y);
  ctx.lineTo(p[3].x, p[3].y);
  ctx.stroke();
  ctx.strokeStyle = COLORS.steel;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  ctx.lineTo(p[2].x, p[2].y);
  ctx.moveTo(p[2].x, p[2].y);
  ctx.lineTo(p[3].x, p[3].y);
  ctx.stroke();
  // Cab + counterweight.
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(p[2].x - 26, p[2].y + 2, 44, 26);
  ctx.fillStyle = COLORS.steelDark;
  ctx.fillRect(p[0].x - 16, p[0].y - 40, 34, 40);
}

function drawBasket(ctx, body) {
  ctx.strokeStyle = COLORS.steel;
  ctx.lineWidth = 8;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(body.x, body.floorY - body.height);
  ctx.lineTo(body.x, body.floorY);
  ctx.moveTo(body.x + body.width, body.floorY - body.height);
  ctx.lineTo(body.x + body.width, body.floorY);
  ctx.stroke();
  ctx.strokeStyle = COLORS.steelDark;
  ctx.lineWidth = 2;
  for (let y = body.floorY - body.height + 14; y < body.floorY; y += 18) {
    ctx.beginPath();
    ctx.moveTo(body.x - 4, y);
    ctx.lineTo(body.x + 4, y);
    ctx.moveTo(body.x + body.width - 4, y);
    ctx.lineTo(body.x + body.width + 4, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(242, 234, 216, 0.75)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BASKET', body.x + body.width / 2, body.floorY - body.height - 12);
}

function drawFlag(ctx, body, time) {
  ctx.strokeStyle = COLORS.steelDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(body.x, body.floorY);
  ctx.lineTo(body.x, body.floorY - 120);
  ctx.stroke();
  const wave = Math.sin(time * 5) * 5;
  ctx.fillStyle = COLORS.flag;
  ctx.beginPath();
  ctx.moveTo(body.x, body.floorY - 120);
  ctx.lineTo(body.x + 52, body.floorY - 108 + wave);
  ctx.lineTo(body.x, body.floorY - 94);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(242, 234, 216, 0.85)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FINISH', body.x + 8, body.floorY - 128);
}

function drawBody(ctx, body, time) {
  switch (body.kind) {
    case 'beam': drawBeam(ctx, body); break;
    case 'crate': drawCrate(ctx, body); break;
    case 'ball':
    case 'wrecking': drawBall(ctx, body); break;
    case 'wheel': drawWheel(ctx, body); break;
    case 'rope': drawRope(ctx, body); break;
    case 'crane': drawCrane(ctx, body); break;
    case 'basket': drawBasket(ctx, body); break;
    case 'flag': drawFlag(ctx, body, time); break;
    case 'cart': {
      // Axles first, so the wheels read as attached to the chassis.
      ctx.strokeStyle = COLORS.steelDark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(body.wheels[0].x, body.wheels[0].y);
      ctx.lineTo(body.points[3].x, body.points[3].y);
      ctx.moveTo(body.wheels[1].x, body.wheels[1].y);
      ctx.lineTo(body.points[2].x, body.points[2].y);
      ctx.stroke();
      // Chassis, then wheels on top.
      poly(ctx, body.points.slice(0, 4));
      ctx.fillStyle = '#3f6d4e';
      ctx.fill();
      ctx.strokeStyle = '#274b34';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = COLORS.accent;
      ctx.fillRect(body.points[0].x + 8, body.points[0].y + 4, 30, 12);
      for (const w of body.wheels) drawWheel(ctx, { points: [w], radius: 16 });
      break;
    }
    default: break;
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ HUD ---

function drawToolIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = COLORS.text;
  ctx.fillStyle = COLORS.text;
  ctx.lineWidth = 2.5;
  switch (id) {
    case 'hand':
      ctx.beginPath();
      ctx.arc(0, -2, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 16);
      ctx.stroke();
      break;
    case 'wood':
      ctx.fillStyle = COLORS.wood;
      ctx.fillRect(-16, -6, 32, 12);
      ctx.strokeStyle = COLORS.woodDark;
      ctx.strokeRect(-16, -6, 32, 12);
      break;
    case 'steel':
      ctx.fillStyle = COLORS.steel;
      ctx.fillRect(-16, -6, 32, 12);
      ctx.strokeStyle = COLORS.steelDark;
      ctx.strokeRect(-16, -6, 32, 12);
      break;
    case 'crate':
      ctx.fillStyle = COLORS.crate;
      ctx.fillRect(-11, -11, 22, 22);
      ctx.strokeStyle = COLORS.crateDark;
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.beginPath();
      ctx.moveTo(-11, -11);
      ctx.lineTo(11, 11);
      ctx.moveTo(11, -11);
      ctx.lineTo(-11, 11);
      ctx.stroke();
      break;
    case 'ball':
      ctx.fillStyle = COLORS.ball;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'wheel':
      ctx.fillStyle = COLORS.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.wheelHub;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rope':
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.quadraticCurveTo(0, 10, 14, -8);
      ctx.stroke();
      break;
    case 'bomb':
      ctx.fillStyle = '#22242a';
      ctx.beginPath();
      ctx.arc(-2, 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -6);
      ctx.quadraticCurveTo(12, -14, 14, -8);
      ctx.stroke();
      break;
    case 'pin':
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(9, 8);
      ctx.lineTo(-9, 8);
      ctx.closePath();
      ctx.fill();
      break;
    case 'erase':
      ctx.beginPath();
      ctx.moveTo(-9, -9);
      ctx.lineTo(9, 9);
      ctx.moveTo(9, -9);
      ctx.lineTo(-9, 9);
      ctx.stroke();
      break;
    default:
      break;
  }
  ctx.restore();
}

function drawToolbar(ctx, game) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, 0, TOOL_TOP - 8, TOOL_W, TOOLS.length * (TOOL_H + TOOL_GAP) + 16, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let i = 0; i < TOOLS.length; i += 1) {
    const r = toolRect(i);
    const tool = TOOLS[i];
    const active = game.tool === tool.id;
    ctx.fillStyle = active ? 'rgba(242, 176, 78, 0.25)' : 'rgba(255, 255, 255, 0.04)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? COLORS.accent : COLORS.panelBorder;
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    drawToolIcon(ctx, tool.id, r.x + r.w / 2, r.y + 22);
    ctx.fillStyle = active ? COLORS.text : COLORS.textDim;
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tool.label.toUpperCase(), r.x + r.w / 2, r.y + 48);
  }
  // Hint line at the bottom of the screen.
  ctx.fillStyle = 'rgba(16, 22, 34, 0.7)';
  roundRect(ctx, TOOL_W + 12, WORLD_HEIGHT - 30, 560, 22, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.level.hint, TOOL_W + 22, WORLD_HEIGHT - 15);
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, WORLD_WIDTH, TOP_H);
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, TOP_H + 0.5);
  ctx.lineTo(WORLD_WIDTH, TOP_H + 0.5);
  ctx.stroke();
  // Title.
  ctx.fillStyle = COLORS.accent;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TUMBLEWORKS', 14, 35);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('physics sandbox', 14, 50);
  // Level tabs.
  for (let i = 0; i < LEVELS.length; i += 1) {
    const r = tabRect(i);
    const active = game.level.id === LEVELS[i].id;
    ctx.fillStyle = active ? 'rgba(242, 176, 78, 0.3)' : 'rgba(255, 255, 255, 0.05)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? COLORS.accent : COLORS.panelBorder;
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = active ? COLORS.text : COLORS.textDim;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1} · ${LEVELS[i].short.toUpperCase()}`, r.x + r.w / 2, r.y + 25);
  }
  // Goal + stars, centred under the tabs' right side. Short strings only: the goal must
  // end before the first star, and the stars before the HUD buttons.
  const state = game.levelState;
  ctx.fillStyle = COLORS.text;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.level.goal, 686, 21);
  // Progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, 686, 30, 140, 8, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.goal;
  if (state.progress > 0) {
    roundRect(ctx, 686, 30, 140 * Math.min(1, state.progress), 8, 4);
    ctx.fill();
  }
  for (let i = 0; i < 3; i += 1) star(ctx, 856 + i * 24, 34, 9, i < state.stars);
  // HUD buttons.
  for (const b of hudButtonRects(game.level.id)) {
    const on = b.id === 'drive' && game.level.cart?.motorOn;
    ctx.fillStyle = on ? 'rgba(127, 208, 138, 0.35)' : 'rgba(255, 255, 255, 0.06)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = on ? COLORS.goal : COLORS.panelBorder;
    ctx.lineWidth = on ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = b.id === 'sound' && !game.soundOn ? COLORS.textDim : COLORS.text;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.id === 'sound' ? (game.soundOn ? 'SOUND' : 'MUTED') : b.label, b.x + b.w / 2, b.y + 25);
  }
}

function drawBanner(ctx, game) {
  const state = game.levelState;
  if (!state.done && !game.level.lost) return;
  const cx = WORLD_WIDTH / 2;
  const cy = 190;
  ctx.fillStyle = 'rgba(16, 22, 34, 0.88)';
  roundRect(ctx, cx - 260, cy - 56, 520, 112, 14);
  ctx.fill();
  ctx.strokeStyle = state.done ? COLORS.goal : COLORS.flag;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  if (state.done) {
    ctx.fillStyle = COLORS.goal;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('LEVEL COMPLETE', cx, cy - 14);
    for (let i = 0; i < 3; i += 1) star(ctx, cx - 28 + i * 28, cy + 18, 13, i < state.stars);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Press N for the next level, or keep building', cx, cy + 42);
  } else {
    ctx.fillStyle = COLORS.flag;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('THE CART IS LOST', cx, cy - 14);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Press R to rebuild the level and try again', cx, cy + 22);
  }
}

function drawDragPreview(ctx, game) {
  const d = game.drag;
  if (!d || !d.active || game.tool === 'hand') return;
  const { x1, y1, x2, y2 } = d;
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (game.tool === 'wood' || game.tool === 'steel') {
    ctx.strokeStyle = game.tool === 'wood' ? COLORS.woodLight : COLORS.steelLight;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const len = Math.hypot(x2 - x1, y2 - y1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.text;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(len)} px`, (x1 + x2) / 2, (y1 + y2) / 2 - 14);
  } else if (game.tool === 'rope') {
    ctx.strokeStyle = COLORS.rope;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** Draw one frame. `game` carries the world, the level, the UI state and the flashes. */
export function drawGame(ctx, game, view) {
  const { scale, ox, oy, dpr } = view;
  const s = scale * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, ox * dpr, oy * dpr);
  drawSky(ctx, game.time);
  drawGround(ctx, game.world);
  // Static scenery that is not a body: the flag pole lives in the level as a body.
  for (const body of game.world.bodies) drawBody(ctx, body, game.time);
  drawParticles(ctx, game.world);
  // Bomb flashes: expanding rings.
  for (const f of game.flashes) {
    const age = game.time - f.t;
    if (age < 0.45) {
      ctx.globalAlpha = 1 - age / 0.45;
      ctx.strokeStyle = '#f2b04e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 20 + age * 420, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  game.flashes = game.flashes.filter((f) => game.time - f.t < 0.45);
  drawDragPreview(ctx, game);
  // HUD in screen space: same logical units as the mouse, scaled by the device pixels.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.scale(scale, scale);
  ctx.translate(ox / scale, oy / scale);
  drawToolbar(ctx, game);
  drawTopBar(ctx, game);
  // In a staged screenshot scene the win banner would cover the action; the top bar
  // already shows the goal, the progress and the stars.
  if (!game.shotMode) drawBanner(ctx, game);
}

/**
 * The scale/offset that fits the 1280x720 world into a CSS-pixel box of (w, h).
 * `dpr` is the canvas backing-store ratio; the view stays in CSS pixels so the mouse
 * and the hit-tests agree with what is drawn.
 */
export function fitView(w, h, dpr = 1) {
  const scale = Math.min(w / WORLD_WIDTH, h / WORLD_HEIGHT);
  return { scale, ox: (w - WORLD_WIDTH * scale) / 2, oy: (h - WORLD_HEIGHT * scale) / 2, dpr };
}

/** Screen point -> world point, inverting fitView. */
export function toWorld(view, x, y) {
  return { x: (x - view.ox) / view.scale, y: (y - view.oy) / view.scale };
}
