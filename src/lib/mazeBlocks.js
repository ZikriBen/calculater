// Blockly blocks + workspace -> program compiler for the robot maze game.
// Shares the Blockly media in public/blockly-media/ with the turtle game.

import * as Blockly from "blockly/core";
import * as He from "blockly/msg/he";

let defined = false;

const PATH_DIRS = [["קדימה ⬆️", "F"], ["ימינה ↪️", "R"], ["שמאלה ↩️", "L"]];

export const defineMazeBlocks = () => {
  if (defined) return Blockly;
  defined = true;
  Blockly.setLocale(/** @type {any} */ (He));
  Blockly.defineBlocksWithJsonArray([
    {
      type: "m_forward", message0: "🤖 קדימה",
      previousStatement: null, nextStatement: null, colour: 160, tooltip: "בוטי זז משבצת אחת קדימה",
    },
    {
      type: "m_turn", message0: "פנה %1",
      args0: [{ type: "field_dropdown", name: "DIR", options: [["ימינה ↪️", "R"], ["שמאלה ↩️", "L"]] }],
      previousStatement: null, nextStatement: null, colour: 200, tooltip: "בוטי מסתובב ימינה או שמאלה במקום",
    },
    {
      type: "m_if", message0: "אם יש שביל %1",
      args0: [{ type: "field_dropdown", name: "DIR", options: PATH_DIRS }],
      message1: "עשה %1", args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null, nextStatement: null, colour: 210, tooltip: "עושה את הבלוקים שבפנים רק אם יש שביל בכיוון הזה",
    },
    {
      type: "m_ifelse", message0: "אם יש שביל %1",
      args0: [{ type: "field_dropdown", name: "DIR", options: PATH_DIRS }],
      message1: "עשה %1", args1: [{ type: "input_statement", name: "DO" }],
      message2: "אחרת %1", args2: [{ type: "input_statement", name: "ELSE" }],
      previousStatement: null, nextStatement: null, colour: 210, tooltip: "אם יש שביל – עושה את החלק הראשון, אחרת את החלק השני",
    },
    {
      type: "m_until", message0: "🔁 חזור עד הסוללה 🔋",
      message1: "עשה %1", args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null, colour: 120, tooltip: "חוזר על הבלוקים שבפנים עד שבוטי מגיע לסוללה",
    },
  ]);
  return Blockly;
};

export const toolboxFor = (level) => ({
  kind: "flyoutToolbox",
  contents: level.tools.flatMap((type) => (type === "m_turn"
    ? [{ kind: "block", type, fields: { DIR: "L" } }, { kind: "block", type, fields: { DIR: "R" } }]
    : [{ kind: "block", type }])),
});

// Compile a workspace into an engine program (see mazeEngine.js).
// Returns { program, tops } — tops = number of separate block stacks.
export const blocksToProgram = (workspace) => {
  const walk = (block) => {
    const out = [];
    while (block) {
      if (!block.isEnabled || block.isEnabled()) {
        const id = block.id;
        switch (block.type) {
          case "m_forward": out.push({ t: "F", id }); break;
          case "m_turn": out.push({ t: block.getFieldValue("DIR"), id }); break;
          case "m_if": out.push({ t: "IF", dir: block.getFieldValue("DIR"), body: walk(block.getInputTargetBlock("DO")), id }); break;
          case "m_ifelse": out.push({
            t: "IFELSE", dir: block.getFieldValue("DIR"),
            body: walk(block.getInputTargetBlock("DO")), alt: walk(block.getInputTargetBlock("ELSE")), id,
          }); break;
          case "m_until": out.push({ t: "UNTIL", body: walk(block.getInputTargetBlock("DO")), id }); break;
          default: break;
        }
      }
      block = block.getNextBlock();
    }
    return out;
  };
  const tops = workspace.getTopBlocks(true);
  return { program: tops.length ? walk(tops[0]) : [], tops: tops.length };
};

// sol (mazeLevels.js format) -> Blockly serialization JSON (used by tests / "show me").
export const solToBlocks = (sol) => {
  let first = null, prev = null;
  for (const s of sol) {
    /** @type {any} */
    let b;
    if (s[0] === "F") b = { type: "m_forward" };
    else if (s[0] === "L" || s[0] === "R") b = { type: "m_turn", fields: { DIR: s[0] } };
    else if (s[0] === "IF") b = { type: "m_if", fields: { DIR: s[1] }, inputs: s[2].length ? { DO: { block: solToBlocks(s[2]) } } : {} };
    else if (s[0] === "IFELSE") {
      const inputs = {};
      if (s[2].length) inputs.DO = { block: solToBlocks(s[2]) };
      if (s[3].length) inputs.ELSE = { block: solToBlocks(s[3]) };
      b = { type: "m_ifelse", fields: { DIR: s[1] }, inputs };
    } else if (s[0] === "UNTIL") b = { type: "m_until", inputs: s[1].length ? { DO: { block: solToBlocks(s[1]) } } : {} };
    if (prev) prev.next = { block: b }; else first = b;
    prev = b;
  }
  return first;
};
