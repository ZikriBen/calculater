// Pure engine for the music game: pitch table, program → timed notes,
// comparison with the target, and the piano-roll drawing.
// No React / Blockly / WebAudio here (audio lives in musicAudio.js).
//
// Program: { funcs: { name: [stmt…] }, voices: [[stmt…], …] }
//   stmt: { t: 'N', p, d, id } · { t: 'R', d, id } · { t: 'CALL', f, id }
// Time is counted in eighth notes.

export const NOTES = [
  ["E5", "מי גבוה", 76], ["D5", "רה גבוה", 74], ["C5", "דו גבוה", 72],
  ["B4", "סי", 71], ["A4", "לה", 69], ["G4", "סול", 67], ["F4", "פה", 65],
  ["E4", "מי", 64], ["D4", "רה", 62], ["C4", "דו", 60],
  ["B3", "סי נמוך", 59], ["A3", "לה נמוך", 57], ["G3", "סול נמוך", 55],
];
export const DURATIONS = [["רבע", "2"], ["חצי", "4"], ["שלם", "8"], ["שמינית", "1"], ["רבע עם נקודה", "3"]];
export const FUNC_NAMES = [["א", "A"], ["ב", "B"], ["ג", "C"], ["ד", "D"]];
/** @type {Record<string, number>} */
const MIDI = Object.fromEntries(NOTES.map((n) => [String(n[0]), Number(n[2])]));
/** @param {string} p @returns {number} */
export const midiOf = (p) => MIDI[p];
// Note colours (one per pitch class, like kids' colour bells).
const PC_COL = { C: "#ff4d4d", D: "#ff9f1c", E: "#ffd23f", F: "#3bb273", G: "#2fa4ff", A: "#7b5cff", B: "#ff5dc8" };
export const colorOf = (p) => PC_COL[p[0]] || "#888";

export const MAX_EVENTS = 600;
export const MAX_DEPTH = 8;

const stmtOf = (s) => (s[0] === "N" ? { t: "N", p: s[1], d: s[2] } : s[0] === "R" ? { t: "R", d: s[1] } : { t: "CALL", f: s[1] });
export const solToProgram = (sol) => ({
  funcs: Object.fromEntries(Object.entries(sol.funcs || {}).map(([k, v]) => [k, v.map(stmtOf)])),
  voices: sol.voices.map((v) => v.map(stmtOf)),
});

// Blocks the reference solution uses (start + defs + statements).
export const countSol = (sol) => sol.voices.reduce((n, v) => n + 1 + v.length, 0)
  + Object.values(sol.funcs || {}).reduce((n, f) => n + 1 + f.length, 0);

// Program → { events: [{ t0, p, d, id, v }], rests: [...], length, error }
// error: 'recursion' (a melody calls itself) · 'missing' (calls an undefined melody) · 'long'
export const runProgram = (program) => {
  const events = [], rests = [];
  let error = null, length = 0;
  program.voices.forEach((voice, v) => {
    let t = 0;
    const exec = (list, depth, stack) => {
      for (const s of list) {
        if (events.length > MAX_EVENTS) { error = error || "long"; return; }
        if (s.t === "N") { events.push({ t0: t, p: s.p, d: s.d, id: s.id, v }); t += s.d; }
        else if (s.t === "R") { rests.push({ t0: t, d: s.d, id: s.id, v }); t += s.d; }
        else if (s.t === "CALL") {
          const body = program.funcs[s.f];
          if (!body) { error = error || "missing"; continue; }
          if (depth >= MAX_DEPTH || stack.includes(s.f)) { error = error || "recursion"; continue; }
          rests.push({ t0: t, d: 0, id: s.id, v }); // highlight the call block
          exec(body, depth + 1, [...stack, s.f]);
        }
      }
    };
    exec(voice, 0, []);
    length = Math.max(length, t);
  });
  events.sort((a, b) => a.t0 - b.t0 || midiOf(a.p) - midiOf(b.p));
  return { events, rests, length, error };
};

// Compare played notes with the target. Returns { ok, index, reason } where
// index is the first wrong note (in time order) and reason one of
// 'pitch' · 'duration' · 'time' · 'missing' (too few notes) · 'extra'.
export const compareNotes = (played, target) => {
  const n = Math.min(played.length, target.length);
  for (let i = 0; i < n; i++) {
    const a = played[i], b = target[i];
    if (a.t0 !== b.t0) return { ok: false, index: i, reason: "time" };
    if (a.p !== b.p) return { ok: false, index: i, reason: "pitch" };
    if (a.d !== b.d) return { ok: false, index: i, reason: "duration" };
  }
  if (played.length < target.length) return { ok: false, index: played.length, reason: "missing" };
  if (played.length > target.length) return { ok: false, index: target.length, reason: "extra" };
  return { ok: true, index: -1, reason: "" };
};

// ---------- piano roll ----------
// target / played: event lists; upto: draw played notes that start before this time
export const drawRoll = (ctx, w, h, target, played, opts = {}) => {
  const rows = NOTES.length, labelW = Math.max(62, w * 0.14), rowH = h / rows;
  const len = Math.max(16, opts.length || 0,
    ...target.map((e) => e.t0 + e.d), ...played.map((e) => e.t0 + e.d));
  const colW = (w - labelW - 6) / len;
  const X = (t) => 4 + t * colW, Y = (p) => NOTES.findIndex((n) => n[0] === p) * rowH;
  ctx.clearRect(0, 0, w, h);
  NOTES.forEach(([p, name], i) => {
    ctx.fillStyle = i % 2 ? "#fbfbff" : "#f2f4fb"; ctx.fillRect(0, i * rowH, w, rowH);
    ctx.fillStyle = p === "C4" ? "#2b2d42" : "#6b7280"; ctx.font = `${p === "C4" ? "bold " : ""}${Math.min(13, rowH * 0.7)}px Rubik, Arial`;
    ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(name, w - 8, i * rowH + rowH / 2);
    ctx.fillStyle = colorOf(p); ctx.fillRect(w - 4, i * rowH + 2, 3, rowH - 4);
  });
  // beat lines (every quarter), bar lines (every whole)
  for (let t = 0; t <= len; t += 2) {
    ctx.strokeStyle = t % 8 === 0 ? "#c7cce0" : "#e3e6f0"; ctx.lineWidth = t % 8 === 0 ? 1.5 : 1;
    ctx.beginPath(); ctx.moveTo(X(t), 0); ctx.lineTo(X(t), h); ctx.stroke();
  }
  const bar = (e, fill) => {
    const x = X(e.t0) + 1, y = Y(e.p) + 2, bw = Math.max(3, e.d * colW - 2), bh = Math.max(3, rowH - 4);
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, bw, bh, Math.min(6, bh / 2)) : ctx.rect(x, y, bw, bh);
    if (fill) { ctx.fillStyle = colorOf(e.p); ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1; ctx.stroke(); }
    else { ctx.fillStyle = "rgba(43,45,66,.08)"; ctx.fill(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "rgba(43,45,66,.45)"; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]); }
  };
  target.forEach((e) => bar(e, false));
  const upto = opts.upto ?? Infinity;
  played.filter((e) => e.t0 < upto).forEach((e) => bar(e, true));
  if (opts.wrong) { const e = opts.wrong; ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 3; ctx.strokeRect(X(e.t0), Y(e.p) + 1, Math.max(4, e.d * colW), rowH - 2); }
  if (Number.isFinite(upto) && upto > 0) {
    ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(upto), 0); ctx.lineTo(X(upto), h); ctx.stroke();
  }
};
