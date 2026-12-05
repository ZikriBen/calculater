// Pure engine for the flying-bird game: runs the program step by step,
// collision with walls, worm and nest, plus the canvas drawing.
// No React / Blockly here so it can be tested in Node.
//
// Program = statement list (shape of `sol` in birdLevels.js, as objects):
//   { t: 'H', deg, id } · { t: 'IF', cond, body, id } · { t: 'IFELSE', cond, body, alt, id }
// cond = { t: 'NOWORM' } · { t: 'CMP', v: 'x'|'y', op: '<'|'>', n } · { t: 'AND', a, b } · null

export const WORLD = 100;
export const MAX_TICKS = 600;
export const REACH = 4;   // distance that counts as touching the worm / nest
export const SPEED = 1;   // units per step

export const solToProgram = (sol) => sol.map((s) => {
  if (s[0] === "H") return { t: "H", deg: s[1] };
  if (s[0] === "IF") return { t: "IF", cond: solCond(s[1]), body: solToProgram(s[2]) };
  return { t: "IFELSE", cond: solCond(s[1]), body: solToProgram(s[2]), alt: solToProgram(s[3]) };
});
const solCond = (c) => {
  if (!c) return null;
  if (c[0] === "NOWORM") return { t: "NOWORM" };
  if (c[0] === "CMP") return { t: "CMP", v: c[1], op: c[2], n: c[3] };
  return { t: "AND", a: solCond(c[1]), b: solCond(c[2]) };
};

export const countSol = (sol) => {
  const cc = (c) => (!c ? 0 : c[0] === "AND" ? 1 + cc(c[1]) + cc(c[2]) : 1);
  return sol.reduce((n, s) => n + 1 + (s[0] === "H" ? 0 : cc(s[1]) + countSol(s[2]) + (s[3] ? countSol(s[3]) : 0)), 0);
};

const evalCond = (c, st) => {
  if (!c) return false;
  if (c.t === "NOWORM") return !st.worm;
  if (c.t === "CMP") { const v = c.v === "x" ? st.x : st.y; return c.op === "<" ? v < c.n - 1e-9 : v > c.n + 1e-9; }
  if (c.t === "AND") return evalCond(c.a, st) && evalCond(c.b, st);
  return false;
};

// Execute the program once; returns { deg, id } of the last heading set, or null.
const evalProgram = (list, st, out = { deg: null, id: null }) => {
  for (const s of list) {
    if (s.t === "H") { out.deg = s.deg; out.id = s.id; }
    else if (s.t === "IF") { if (evalCond(s.cond, st)) evalProgram(s.body || [], st, out); }
    else if (s.t === "IFELSE") evalProgram(evalCond(s.cond, st) ? (s.body || []) : (s.alt || []), st, out);
  }
  return out;
};

const cross = (ax, ay, bx, by) => ax * by - ay * bx;
// Do segments p1-p2 and q1-q2 intersect?
export const segHit = (p1x, p1y, p2x, p2y, q1x, q1y, q2x, q2y) => {
  const rx = p2x - p1x, ry = p2y - p1y, sx = q2x - q1x, sy = q2y - q1y;
  const den = cross(rx, ry, sx, sy);
  if (Math.abs(den) < 1e-12) return false;
  const t = cross(q1x - p1x, q1y - p1y, sx, sy) / den, u = cross(q1x - p1x, q1y - p1y, rx, ry) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
};

// Run a program. Returns { result, frames } where result is
//   'nest' (success) · 'wall' · 'timeout' (flew around without arriving) · 'empty'
// and frames = [{ x, y, h, worm, id }] one per step (frames[0] = start).
export const runProgram = (level, program) => {
  const st = { x: level.start.x, y: level.start.y, h: level.start.h ?? 0, worm: !level.worm };
  const frames = [{ x: st.x, y: st.y, h: st.h, worm: st.worm, id: null }];
  if (!program.length) return { result: "empty", frames };
  for (let tick = 0; tick < MAX_TICKS; tick++) {
    const { deg, id } = evalProgram(program, st);
    if (deg !== null) st.h = ((Number(deg) % 360) + 360) % 360;
    const r = (st.h * Math.PI) / 180;
    let nx = st.x + Math.cos(r) * SPEED, ny = st.y + Math.sin(r) * SPEED;
    nx = Math.round(nx * 1e9) / 1e9; ny = Math.round(ny * 1e9) / 1e9;
    const blocked = nx < 0 || ny < 0 || nx > WORLD || ny > WORLD ||
      level.walls.some((w) => segHit(st.x, st.y, nx, ny, w[0], w[1], w[2], w[3]));
    if (blocked) { frames.push({ x: st.x, y: st.y, h: st.h, worm: st.worm, id, bump: true }); return { result: "wall", frames }; }
    st.x = nx; st.y = ny;
    if (!st.worm && Math.hypot(st.x - level.worm.x, st.y - level.worm.y) <= REACH) st.worm = true;
    frames.push({ x: st.x, y: st.y, h: st.h, worm: st.worm, id });
    if (st.worm && Math.hypot(st.x - level.nest.x, st.y - level.nest.y) <= REACH) return { result: "nest", frames };
  }
  return { result: "timeout", frames };
};

// ---------- drawing ----------

// canvas px for world coords (y up)
const P = (size, v) => (v / WORLD) * size;

export const drawBird = (ctx, level, size, frame, trail = []) => {
  const X = (x) => P(size, x), Y = (y) => size - P(size, y);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#e9f6ff"; ctx.fillRect(0, 0, size, size);
  // grid every 10, labels every 20
  ctx.lineWidth = 1;
  for (let v = 10; v < WORLD; v += 10) {
    ctx.strokeStyle = v % 50 === 0 ? "#bcd7ec" : "#d8e9f6";
    ctx.beginPath(); ctx.moveTo(X(v), 0); ctx.lineTo(X(v), size); ctx.moveTo(0, Y(v)); ctx.lineTo(size, Y(v)); ctx.stroke();
  }
  ctx.fillStyle = "#7d9bb5"; ctx.font = `${Math.max(9, size * 0.026)}px Rubik, Arial`; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
  for (let v = 20; v < WORLD; v += 20) { ctx.fillText(String(v), X(v) + 2, size - 2); ctx.fillText(String(v), 2, Y(v) - 1); }
  // compass (top-left)
  const cx = size * 0.15, cy = size * 0.12, cr = size * 0.05;
  ctx.strokeStyle = "#7d9bb5"; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, 6.29); ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${Math.max(8, size * 0.022)}px Rubik, Arial`;
  ctx.fillText("0°", cx + cr + size * 0.03, cy); ctx.fillText("90°", cx, cy - cr - size * 0.02);
  ctx.fillText("180°", cx - cr - size * 0.035, cy); ctx.fillText("270°", cx, cy + cr + size * 0.02);
  // walls
  ctx.strokeStyle = "#5b4636"; ctx.lineCap = "round"; ctx.lineWidth = Math.max(4, size * 0.02);
  for (const w of level.walls) { ctx.beginPath(); ctx.moveTo(X(w[0]), Y(w[1])); ctx.lineTo(X(w[2]), Y(w[3])); ctx.stroke(); }
  // trail
  if (trail.length > 1) {
    ctx.strokeStyle = "rgba(255,140,66,.55)"; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
    ctx.beginPath(); trail.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y)))); ctx.stroke(); ctx.setLineDash([]);
  }
  const u = size / 100;
  // nest
  const nx = X(level.nest.x), ny = Y(level.nest.y);
  ctx.fillStyle = "#8b5a2b"; ctx.beginPath(); ctx.ellipse(nx, ny + u, 6 * u, 3.2 * u, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#c08a4a"; ctx.lineWidth = Math.max(1, u * 0.6);
  for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(nx + k * 2 * u, ny + u, 3.5 * u, 3.6, 5.8); ctx.stroke(); }
  ctx.fillStyle = "#fff8e7"; ctx.beginPath(); ctx.ellipse(nx - 1.4 * u, ny - 0.6 * u, 1.3 * u, 1.7 * u, 0, 0, 6.29); ctx.ellipse(nx + 1.4 * u, ny - 0.6 * u, 1.3 * u, 1.7 * u, 0, 0, 6.29); ctx.fill();
  // worm
  if (level.worm && !(frame && frame.worm)) {
    const wx = X(level.worm.x), wy = Y(level.worm.y);
    ctx.strokeStyle = "#ff6fa5"; ctx.lineWidth = 2.2 * u; ctx.lineCap = "round";
    ctx.beginPath(); for (let k = 0; k <= 8; k++) { const px = wx - 4 * u + k * u, py = wy + Math.sin(k * 1.2) * u; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
    ctx.fillStyle = "#2b2d42"; ctx.beginPath(); ctx.arc(wx + 4 * u, wy + Math.sin(9.6) * u - 0.4 * u, 0.45 * u, 0, 6.29); ctx.fill();
  }
  // bird
  const f = frame || { x: level.start.x, y: level.start.y, h: level.start.h ?? 0, worm: !level.worm };
  ctx.save(); ctx.translate(X(f.x) + (f.bump ? u : 0), Y(f.y)); ctx.rotate((-f.h * Math.PI) / 180);
  ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.beginPath(); ctx.ellipse(0, 5 * u, 4 * u, 1.2 * u, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ffb703"; ctx.beginPath(); ctx.moveTo(4.2 * u, -1 * u); ctx.lineTo(7 * u, 0); ctx.lineTo(4.2 * u, 1 * u); ctx.closePath(); ctx.fill(); // beak
  ctx.fillStyle = "#3a86ff"; ctx.beginPath(); ctx.ellipse(0, 0, 4.6 * u, 3.6 * u, 0, 0, 6.29); ctx.fill(); // body
  ctx.fillStyle = "#8ecae6"; ctx.beginPath(); ctx.ellipse(-0.8 * u, 1.2 * u, 2.8 * u, 1.6 * u, -0.3, 0, 6.29); ctx.fill(); // wing
  ctx.fillStyle = "#3a86ff"; ctx.beginPath(); ctx.moveTo(-4 * u, 0); ctx.lineTo(-6.6 * u, -1.6 * u); ctx.lineTo(-6.6 * u, 1.6 * u); ctx.closePath(); ctx.fill(); // tail
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(2.2 * u, -1.4 * u, 1.2 * u, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#2b2d42"; ctx.beginPath(); ctx.arc(2.5 * u, -1.4 * u, 0.55 * u, 0, 6.29); ctx.fill();
  if (f.worm && level.worm) { ctx.strokeStyle = "#ff6fa5"; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(6.4 * u, 0); ctx.quadraticCurveTo(7.5 * u, 2 * u, 6.2 * u, 3 * u); ctx.stroke(); }
  ctx.restore();
};

// canvas px (from the top-left) → world coords, for the hover read-out
export const toWorld = (size, px, py) => ({ x: Math.round((px / size) * WORLD), y: Math.round(((size - py) / size) * WORLD) });
