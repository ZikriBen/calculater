// Blockly blocks + workspace -> program compiler for the flying-bird game.
// Comparisons use Hebrew words ("קטן מ-" / "גדול מ-") instead of < and >,
// because the RTL workspace would show the symbols in mirrored order.

import * as Blockly from "blockly/core";
import * as He from "blockly/msg/he";

let defined = false;

export const defineBirdBlocks = () => {
  if (defined) return Blockly;
  defined = true;
  Blockly.setLocale(/** @type {any} */ (He));
  Blockly.defineBlocksWithJsonArray([
    {
      type: "b_heading", message0: "🐦 עוף בכיוון %1 מעלות",
      args0: [{ type: "field_number", name: "DEG", value: 90, min: 0, max: 360 }],
      previousStatement: null, nextStatement: null, colour: 290, tooltip: "0 = ימינה, 90 = למעלה, 180 = שמאלה, 270 = למטה",
    },
    {
      type: "b_if", message0: "אם %1", args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: "עשה %1", args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null, nextStatement: null, colour: 210, tooltip: "עושה את מה שבפנים רק אם התנאי נכון",
    },
    {
      type: "b_ifelse", message0: "אם %1", args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: "עשה %1", args1: [{ type: "input_statement", name: "DO" }],
      message2: "אחרת %1", args2: [{ type: "input_statement", name: "ELSE" }],
      previousStatement: null, nextStatement: null, colour: 210, tooltip: "אם התנאי נכון – החלק הראשון, אחרת – החלק השני",
    },
    { type: "b_noworm", message0: "אין לי תולעת 🪱", output: "Boolean", colour: 160, tooltip: "נכון כל עוד הציפור עוד לא אכלה את התולעת" },
    {
      type: "b_compare", message0: "%1 %2 %3",
      args0: [
        { type: "field_dropdown", name: "V", options: [["x", "x"], ["y", "y"]] },
        { type: "field_dropdown", name: "OP", options: [["קטן מ-", "<"], ["גדול מ-", ">"]] },
        { type: "field_number", name: "N", value: 50, min: 0, max: 100 },
      ],
      output: "Boolean", colour: 160, tooltip: "x = כמה רחוק מהצד השמאלי, y = כמה גבוה",
    },
    {
      type: "b_and", message0: "%1 וגם %2",
      args0: [{ type: "input_value", name: "A", check: "Boolean" }, { type: "input_value", name: "B", check: "Boolean" }],
      inputsInline: true, output: "Boolean", colour: 160, tooltip: "נכון רק אם שני התנאים נכונים",
    },
  ]);
  return Blockly;
};

export const toolboxFor = (level) => ({
  kind: "flyoutToolbox",
  contents: level.tools.map((type) => ({ kind: "block", type })),
});

const condOf = (block) => {
  if (!block || (block.isEnabled && !block.isEnabled())) return null;
  if (block.type === "b_noworm") return { t: "NOWORM" };
  if (block.type === "b_compare") return { t: "CMP", v: block.getFieldValue("V"), op: block.getFieldValue("OP"), n: Number(block.getFieldValue("N")) };
  if (block.type === "b_and") return { t: "AND", a: condOf(block.getInputTargetBlock("A")), b: condOf(block.getInputTargetBlock("B")) };
  return null;
};

// Returns { program, tops } — tops = number of separate statement stacks.
export const blocksToProgram = (workspace) => {
  const walk = (block) => {
    const out = [];
    while (block) {
      if (!block.isEnabled || block.isEnabled()) {
        const id = block.id;
        if (block.type === "b_heading") out.push({ t: "H", deg: Number(block.getFieldValue("DEG")), id });
        else if (block.type === "b_if") out.push({ t: "IF", cond: condOf(block.getInputTargetBlock("COND")), body: walk(block.getInputTargetBlock("DO")), id });
        else if (block.type === "b_ifelse") out.push({
          t: "IFELSE", cond: condOf(block.getInputTargetBlock("COND")),
          body: walk(block.getInputTargetBlock("DO")), alt: walk(block.getInputTargetBlock("ELSE")), id,
        });
      }
      block = block.getNextBlock();
    }
    return out;
  };
  const tops = workspace.getTopBlocks(true).filter((b) => !b.outputConnection);
  return { program: tops.length ? walk(tops[0]) : [], tops: tops.length };
};

const condBlock = (c) => {
  if (c[0] === "NOWORM") return { type: "b_noworm" };
  if (c[0] === "CMP") return { type: "b_compare", fields: { V: c[1], OP: c[2], N: c[3] } };
  return { type: "b_and", inputs: { A: { block: condBlock(c[1]) }, B: { block: condBlock(c[2]) } } };
};

// sol (birdLevels.js format) -> Blockly serialization JSON
export const solToBlocks = (sol) => {
  let first = null, prev = null;
  for (const s of sol) {
    /** @type {any} */
    let b;
    if (s[0] === "H") b = { type: "b_heading", fields: { DEG: s[1] } };
    else {
      const inputs = { COND: { block: condBlock(s[1]) } };
      if (s[2].length) inputs.DO = { block: solToBlocks(s[2]) };
      if (s[0] === "IFELSE" && s[3].length) inputs.ELSE = { block: solToBlocks(s[3]) };
      b = { type: s[0] === "IF" ? "b_if" : "b_ifelse", inputs };
    }
    if (prev) prev.next = { block: b }; else first = b;
    prev = b;
  }
  return first;
};
