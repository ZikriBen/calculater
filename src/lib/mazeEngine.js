// Pure engine for the robot maze game: map parsing, program execution and the
// canvas drawing. No React / Blockly here so it can be tested in Node.
//
// A program is a statement list (same shape as `sol` in mazeLevels.js, but
// statements may also be objects coming from Blockly):
//   { t: 'F' | 'L' | 'R', id }                     move / turn
//   { t: 'IF', dir, body, id }                      dir: 'F' | 'L' | 'R'
//   { t: 'IFELSE', dir, body, alt, id }
//   { t: 'UNTIL', body, id }                         repeat until the goal

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
export const MAX_STEPS = 400;   // actions (move/turn) per run
export const MAX_TICKS = 4000;  // every executed statement, guards empty loops

export const parseMap = (level) => {
  const rows = level.map;
  /** @type {{ x: number, y: number } | null} */
  let start = null;
  /** @type {{ x: number, y: number } | null} */
  let goal = null;
  const walls = [];
  rows.forEach((row, y) => {
    walls.push([...row].map((ch) => ch === "#"));
    for (let x = 0; x < row.length; x++) {
      if (row[x] === "S") start = { x, y };
      if (row[x] === "G") goal = { x, y };
    }
  });
  if (!start || !goal) throw new Error("maze level needs S and G");
  return { w: rows[0].length, h: rows.length, walls, start, goal, dir: level.dir ?? 1 };
};

export const isOpen = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && !m.walls[y][x];

const turnDir = (dir, rel) => (rel === "L" ? (dir + 3) % 4 : rel === "R" ? (dir + 1) % 4 : dir);

export const pathTo = (m, st, rel) => {
  const d = DIRS[turnDir(st.dir, rel)];
  return isOpen(m, st.x + d[0], st.y + d[1]);
};

// Convert a `sol` array (['F'], ['IF','L',[...]] …) into statement objects.
export const solToProgram = (sol) => sol.map((s) => {
  switch (s[0]) {
    case "IF": return { t: "IF", dir: s[1], body: solToProgram(s[2]) };
    case "IFELSE": return { t: "IFELSE", dir: s[1], body: solToProgram(s[2]), alt: solToProgram(s[3]) };
    case "UNTIL": return { t: "UNTIL", body: solToProgram(s[1]) };
    default: return { t: s[0] };
  }
});

// Run a program. Returns { result, frames } where result is one of
//   'goal'    — reached the battery
//   'wall'    — tried to walk into a wall (robot stays in place)
//   'stopped' — program ended away from the goal
//   'timeout' — too many steps (endless loop)
// and frames is the list of actions for the animation:
//   { a: 'F'|'L'|'R'|'bump'|'look', x, y, dir, id }
export const runProgram = (level, program) => {
  const m = parseMap(level);
  const st = { x: m.start.x, y: m.start.y, dir: m.dir };
  const frames = [];
  let steps = 0, ticks = 0;
  const STOP = { goal: "goal", wall: "wall", timeout: "timeout" };
  const atGoal = () => st.x === m.goal.x && st.y === m.goal.y;

  const exec = (list) => {
    for (const s of list) {
      if (++ticks > MAX_TICKS) throw STOP.timeout;
      switch (s.t) {
        case "F": {
          const d = DIRS[st.dir];
          if (!isOpen(m, st.x + d[0], st.y + d[1])) {
            frames.push({ a: "bump", x: st.x, y: st.y, dir: st.dir, id: s.id });
            throw STOP.wall;
          }
          st.x += d[0]; st.y += d[1];
          frames.push({ a: "F", x: st.x, y: st.y, dir: st.dir, id: s.id });
          if (++steps > MAX_STEPS) throw STOP.timeout;
          if (atGoal()) throw STOP.goal;
          break;
        }
        case "L": case "R":
          st.dir = turnDir(st.dir, s.t);
          frames.push({ a: s.t, x: st.x, y: st.y, dir: st.dir, id: s.id });
          if (++steps > MAX_STEPS) throw STOP.timeout;
          break;
        case "IF":
          frames.push({ a: "look", x: st.x, y: st.y, dir: st.dir, id: s.id });
          if (pathTo(m, st, s.dir)) exec(s.body || []);
          break;
        case "IFELSE":
          frames.push({ a: "look", x: st.x, y: st.y, dir: st.dir, id: s.id });
          exec(pathTo(m, st, s.dir) ? (s.body || []) : (s.alt || []));
          break;
        case "UNTIL":
          while (!atGoal()) {
            if (++ticks > MAX_TICKS) throw STOP.timeout;
            exec(s.body || []);
          }
          break;
        default: break;
      }
    }
  };

  let result = "stopped";
  try { exec(program); } catch (e) {
    if (e === STOP.goal || e === STOP.wall || e === STOP.timeout) result = e; else throw e;
  }
  return { result, frames, map: m };
};

// Count blocks of a sol program (each statement = one block).
export const countSol = (sol) => sol.reduce((n, s) => {
  if (s[0] === "IF") return n + 1 + countSol(s[2]);
  if (s[0] === "IFELSE") return n + 1 + countSol(s[2]) + countSol(s[3]);
  if (s[0] === "UNTIL") return n + 1 + countSol(s[1]);
  return n + 1;
}, 0);

// ---------- drawing (canvas 2D) ----------

const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
};

// Draw the board. `bot` = { x, y, dir (may be fractional while animating), bump }
export const drawMaze = (ctx, m, bot, size, opts = {}) => {
  const cs = size / Math.max(m.w, m.h);
  const ox = (size - cs * m.w) / 2, oy = (size - cs * m.h) / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#7cc47f"; // grass
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const px = ox + x * cs, py = oy + y * cs;
    if (m.walls[y][x]) {
      // little bush
      ctx.fillStyle = (x + y) % 2 ? "#5aa95e" : "#62b166";
      ctx.fillRect(px, py, cs, cs);
      ctx.fillStyle = "#3f8d47";
      ctx.beginPath(); ctx.arc(px + cs * 0.32, py + cs * 0.6, cs * 0.2, 0, 6.29); ctx.arc(px + cs * 0.62, py + cs * 0.42, cs * 0.24, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = "#f6e3b4"; // sand path
      rr(ctx, px + 1, py + 1, cs - 2, cs - 2, cs * 0.18); ctx.fill();
      ctx.fillStyle = "rgba(190,150,80,.18)";
      ctx.beginPath(); ctx.arc(px + cs * 0.3, py + cs * 0.7, cs * 0.05, 0, 6.29); ctx.arc(px + cs * 0.72, py + cs * 0.3, cs * 0.04, 0, 6.29); ctx.fill();
    }
  }
  // goal: battery
  if (!opts.hideGoal) {
    const gx = ox + m.goal.x * cs + cs / 2, gy = oy + m.goal.y * cs + cs / 2;
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(-0.2);
    ctx.fillStyle = "#2b2d42"; rr(ctx, -cs * 0.13, -cs * 0.36, cs * 0.26, cs * 0.08, 3); ctx.fill();
    ctx.fillStyle = "#3bb273"; rr(ctx, -cs * 0.2, -cs * 0.3, cs * 0.4, cs * 0.62, cs * 0.08); ctx.fill();
    ctx.fillStyle = "#ffd23f"; ctx.beginPath();
    ctx.moveTo(cs * 0.04, -cs * 0.2); ctx.lineTo(-cs * 0.09, cs * 0.04); ctx.lineTo(0, cs * 0.04);
    ctx.lineTo(-cs * 0.04, cs * 0.22); ctx.lineTo(cs * 0.1, -cs * 0.03); ctx.lineTo(cs * 0.01, -cs * 0.03); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (bot) drawBot(ctx, ox + bot.x * cs + cs / 2, oy + bot.y * cs + cs / 2, bot.dir, cs, bot);
};

// "בוטי" — our robot. Drawn facing up, rotated by dir * 90°.
export const drawBot = (ctx, cx, cy, dir, cs, st = {}) => {
  const s = cs * 0.8;
  ctx.save();
  ctx.translate(cx + (st.bump ? Math.sin(st.bump * 30) * cs * 0.06 : 0), cy);
  ctx.rotate((dir * Math.PI) / 2);
  ctx.fillStyle = "rgba(0,0,0,.15)";
  ctx.beginPath(); ctx.ellipse(0, s * 0.42, s * 0.36, s * 0.1, 0, 0, 6.29); ctx.fill();
  // wheels
  ctx.fillStyle = "#2b2d42";
  rr(ctx, -s * 0.44, -s * 0.2, s * 0.14, s * 0.5, s * 0.06); ctx.fill();
  rr(ctx, s * 0.3, -s * 0.2, s * 0.14, s * 0.5, s * 0.06); ctx.fill();
  // body
  ctx.fillStyle = "#2fa4ff"; rr(ctx, -s * 0.32, -s * 0.3, s * 0.64, s * 0.66, s * 0.16); ctx.fill();
  ctx.fillStyle = "#7cc8ff"; rr(ctx, -s * 0.22, -s * 0.2, s * 0.44, s * 0.3, s * 0.1); ctx.fill();
  // eyes look "forward" (up before rotation)
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.08, s * 0.075, 0, 6.29); ctx.arc(s * 0.1, -s * 0.08, s * 0.075, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#2b2d42";
  ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.11, s * 0.037, 0, 6.29); ctx.arc(s * 0.1, -s * 0.11, s * 0.037, 0, 6.29); ctx.fill();
  // antenna + nose arrow (front)
  ctx.strokeStyle = "#2b2d42"; ctx.lineWidth = Math.max(1.5, s * 0.03);
  ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, -s * 0.44); ctx.stroke();
  ctx.fillStyle = "#ff5d8f"; ctx.beginPath(); ctx.arc(0, -s * 0.46, s * 0.06, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ffd23f"; ctx.beginPath();
  ctx.moveTo(-s * 0.08, s * 0.2); ctx.lineTo(s * 0.08, s * 0.2); ctx.lineTo(0, s * 0.1); ctx.closePath(); ctx.fill();
  ctx.restore();
};
