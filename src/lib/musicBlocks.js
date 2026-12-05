// Blockly blocks + workspace -> program compiler for the music game.
import * as Blockly from "blockly/core";
import * as He from "blockly/msg/he";
import { DURATIONS, FUNC_NAMES, NOTES } from "./musicEngine.js";

let defined = false;
const PITCHES = NOTES.map(([p, name]) => [name, p]);
const nameOf = (p) => NOTES.find((n) => n[0] === p)?.[1] || p;

export const defineMusicBlocks = () => {
  if (defined) return Blockly;
  defined = true;
  Blockly.setLocale(/** @type {any} */ (He));
  Blockly.defineBlocksWithJsonArray([
    { type: "mu_start", message0: "🏁 כשלוחצים על נגן", nextStatement: null, colour: 0, tooltip: "כאן מתחיל קול. אפשר כמה כאלה – והם מנגנים ביחד" },
    {
      type: "mu_note", message0: "🎵 %1 %2",
      args0: [
        { type: "field_dropdown", name: "P", options: PITCHES },
        { type: "field_dropdown", name: "D", options: DURATIONS },
      ],
      previousStatement: null, nextStatement: null, colour: 200, tooltip: "מנגן תו",
    },
    {
      type: "mu_rest", message0: "🤫 שקט %1", args0: [{ type: "field_dropdown", name: "D", options: DURATIONS }],
      previousStatement: null, nextStatement: null, colour: 230, tooltip: "רגע של שקט",
    },
    {
      type: "mu_def", message0: "🎼 מנגינה %1", args0: [{ type: "field_dropdown", name: "F", options: FUNC_NAMES }],
      message1: "%1", args1: [{ type: "input_statement", name: "DO" }],
      colour: 290, tooltip: "מגדירים מנגינה פעם אחת – ומנגנים אותה כמה פעמים שרוצים",
    },
    {
      type: "mu_call", message0: "▶ נגן מנגינה %1", args0: [{ type: "field_dropdown", name: "F", options: FUNC_NAMES }],
      previousStatement: null, nextStatement: null, colour: 290, tooltip: "מנגן את המנגינה שהגדרתם",
    },
  ]);
  return Blockly;
};

// Pitches the level's melody uses (high → low), so the toolbox stays short.
const pitchesFor = (level) => {
  const used = new Set();
  const walk = (list) => list.forEach((s) => { if (s[0] === "N") used.add(s[1]); });
  level.sol.voices.forEach(walk); Object.values(level.sol.funcs || {}).forEach(walk);
  return level.free || !used.size ? NOTES.map((n) => n[0]) : NOTES.map((n) => n[0]).filter((p) => used.has(p));
};
const funcsFor = (level) => (level.free ? FUNC_NAMES.map((f) => f[1]) : Object.keys(level.sol.funcs || {}));

export const toolboxFor = (level) => {
  const contents = [];
  if (level.tools.includes("mu_start")) contents.push({ kind: "block", type: "mu_start" });
  if (level.tools.includes("mu_note")) for (const p of pitchesFor(level)) contents.push({ kind: "block", type: "mu_note", fields: { P: p, D: "2" } });
  if (level.tools.includes("mu_rest")) contents.push({ kind: "block", type: "mu_rest", fields: { D: "8" } });
  if (level.tools.includes("mu_def")) for (const f of funcsFor(level)) contents.push({ kind: "block", type: "mu_def", fields: { F: f } });
  if (level.tools.includes("mu_call")) for (const f of funcsFor(level)) contents.push({ kind: "block", type: "mu_call", fields: { F: f } });
  return { kind: "flyoutToolbox", contents };
};

// Workspace -> { program: { funcs, voices }, loose, used }
//   loose = number of statement stacks not under a start / melody block
export const blocksToProgram = (workspace) => {
  const used = new Set();
  const walk = (block) => {
    const out = [];
    while (block) {
      if (!block.isEnabled || block.isEnabled()) {
        used.add(block.type);
        const id = block.id;
        if (block.type === "mu_note") out.push({ t: "N", p: block.getFieldValue("P"), d: Number(block.getFieldValue("D")), id });
        else if (block.type === "mu_rest") out.push({ t: "R", d: Number(block.getFieldValue("D")), id });
        else if (block.type === "mu_call") out.push({ t: "CALL", f: block.getFieldValue("F"), id });
      }
      block = block.getNextBlock();
    }
    return out;
  };
  const funcs = {}, voices = [];
  let loose = 0;
  for (const top of workspace.getTopBlocks(true)) {
    if (top.type === "mu_start") { used.add("mu_start"); voices.push(walk(top.getNextBlock())); }
    else if (top.type === "mu_def") { used.add("mu_def"); funcs[top.getFieldValue("F")] = walk(top.getInputTargetBlock("DO")); }
    else loose++;
  }
  return { program: { funcs, voices }, loose, used };
};

// A start block for a fresh workspace.
export const starterBlocks = () => ({ blocks: { languageVersion: 0, blocks: [{ type: "mu_start", x: 20, y: 20 }] } });

// sol (musicLevels.js format) -> Blockly serialization JSON (tests / "show me")
export const solToBlocks = (sol) => {
  const chain = (list) => {
    let first = null, prev = null;
    for (const s of list) {
      const b = s[0] === "N" ? { type: "mu_note", fields: { P: s[1], D: String(s[2]) } }
        : s[0] === "R" ? { type: "mu_rest", fields: { D: String(s[1]) } }
        : { type: "mu_call", fields: { F: s[1] } };
      if (prev) /** @type {any} */ (prev).next = { block: b }; else first = b;
      prev = b;
    }
    return first;
  };
  const blocks = [];
  let vy = 20;
  sol.voices.forEach((v) => {
    const b = { type: "mu_start", x: 20, y: vy };
    vy += 80 + v.length * 46;
    const c = chain(v); if (c) /** @type {any} */ (b).next = { block: c };
    blocks.push(b);
  });
  let fy = 20;
  Object.entries(sol.funcs || {}).forEach(([f, body]) => {
    const b = { type: "mu_def", x: 320, y: fy, fields: { F: f } };
    fy += 90 + body.length * 46;
    const c = chain(body); if (c) /** @type {any} */ (b).inputs = { DO: { block: c } };
    blocks.push(b);
  });
  return { blocks: { languageVersion: 0, blocks } };
};

export { nameOf as pitchName };
