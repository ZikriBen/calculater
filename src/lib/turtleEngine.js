// Pure turtle-graphics engine for the turtle game: simulation, drawing and the
// pixel check. No React / Blockly here so it stays easy to test.

import { DEFAULT_COLOR } from "@/lib/turtleLevels";

export const CANVAS_SIZE = 400;
export const MAX_OPS = 30000;

export const startState = (start = {}) => ({
  x: start.x ?? CANVAS_SIZE / 2,
  y: start.y ?? CANVAS_SIZE / 2,
  h: start.h ?? 0,
  pen: true,
  color: DEFAULT_COLOR,
  width: 5,
});

// Apply one non-animated op to a turtle state. Returns a segment if one was drawn.
export const applyOp = (st, op) => {
  if (op.t === "F") {
    const r = (st.h * Math.PI) / 180;
    const nx = st.x + Math.sin(r) * op.n;
    const ny = st.y - Math.cos(r) * op.n;
    const seg = st.pen ? { x1: st.x, y1: st.y, x2: nx, y2: ny, color: st.color, width: st.width } : null;
    st.x = nx; st.y = ny;
    return seg;
  }
  if (op.t === "T") st.h += op.n;
  else if (op.t === "U") st.pen = false;
  else if (op.t === "D") st.pen = true;
  else if (op.t === "C") st.color = op.c;
  else if (op.t === "W") st.width = op.n;
  return null;
};

export const simulateOps = (ops, start) => {
  const st = startState(start);
  const segs = [];
  for (const op of ops) {
    const seg = applyOp(st, op);
    if (seg) segs.push(seg);
  }
  return segs;
};

export const finalState = (ops, start) => {
  const st = startState(start);
  for (const op of ops) applyOp(st, op);
  return st;
};

// Solution program (see turtleLevels.js) -> flat op list.
export const solToOps = (prog, out = []) => {
  for (const c of prog) {
    if (c[0] === "F") out.push({ t: "F", n: c[1] });
    else if (c[0] === "R") out.push({ t: "T", n: c[1] });
    else if (c[0] === "L") out.push({ t: "T", n: -c[1] });
    else if (c[0] === "U") out.push({ t: "U" });
    else if (c[0] === "D") out.push({ t: "D" });
    else if (c[0] === "C") out.push({ t: "C", c: c[1] });
    else if (c[0] === "REP") for (let i = 0; i < c[1]; i++) solToOps(c[2], out);
  }
  return out;
};

// Start position that centres the level's target drawing on the canvas.
export const levelStart = (level) => {
  if (level.free || !level.sol.length) return level.start || {};
  const segs = simulateOps(solToOps(level.sol), { x: 0, y: 0 });
  const xs = segs.flatMap((q) => [q.x1, q.x2]);
  const ys = segs.flatMap((q) => [q.y1, q.y2]);
  const mid = CANVAS_SIZE / 2;
  return {
    x: Math.round(mid - (Math.min(...xs) + Math.max(...xs)) / 2),
    y: Math.round(mid - (Math.min(...ys) + Math.max(...ys)) / 2),
  };
};

// ------ Drawing ------

export const drawGrid = (ctx) => {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.strokeStyle = "#eef1f8";
  ctx.lineWidth = 1;
  for (let i = 25; i < CANVAS_SIZE; i += 25) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_SIZE); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(CANVAS_SIZE, i); ctx.stroke();
  }
};

export const drawSegs = (ctx, segs, override) => {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of segs) {
    ctx.strokeStyle = override?.color || s.color;
    ctx.lineWidth = override?.width || s.width;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
  }
};

export const drawTurtle = (ctx, st) => {
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate((st.h * Math.PI) / 180);
  // legs
  ctx.fillStyle = "#7ccf6a";
  for (const [lx, ly] of [[-13, -9], [13, -9], [-13, 10], [13, 10]]) {
    ctx.beginPath(); ctx.ellipse(lx, ly, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // tail
  ctx.beginPath(); ctx.moveTo(-3, 15); ctx.lineTo(0, 22); ctx.lineTo(3, 15); ctx.fill();
  // head + eyes
  ctx.beginPath(); ctx.arc(0, -19, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(-3, -21, 2.6, 0, Math.PI * 2); ctx.arc(3, -21, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#222";
  ctx.beginPath(); ctx.arc(-3, -21.5, 1.3, 0, Math.PI * 2); ctx.arc(3, -21.5, 1.3, 0, Math.PI * 2); ctx.fill();
  // shell
  ctx.fillStyle = "#2e9e57"; ctx.strokeStyle = "#1d6b3a"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffd23f"; ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffe98a";
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 10, Math.sin(a) * 11, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // pen indicator
  if (st.pen) { ctx.fillStyle = st.color; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
};

// ------ Pixel check ------

const rasterize = (segs) => {
  const c = document.createElement("canvas");
  c.width = c.height = CANVAS_SIZE;
  const x = c.getContext("2d");
  drawSegs(x, segs, { color: "#000", width: 6 });
  return x.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;
};

// Passes when fewer than 3% of the "inked" pixels differ from the target.
export const compareDrawings = (userSegs, targetSegs) => {
  const a = rasterize(userSegs);
  const b = rasterize(targetSegs);
  let diff = 0;
  let union = 0;
  for (let i = 3; i < a.length; i += 4) {
    const pa = a[i] > 127;
    const pb = b[i] > 127;
    if (pa || pb) union++;
    if (pa !== pb) diff++;
  }
  return { diff, union, ok: union > 0 && diff / union < 0.03 };
};
