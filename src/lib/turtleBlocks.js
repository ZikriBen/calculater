// Blockly block definitions + workspace -> ops compiler for the turtle game.
// Blockly UI assets are served from public/blockly-media/ (copied from
// node_modules/blockly/media, Apache-2.0) so the game needs no CDN.

import * as Blockly from "blockly/core";
import * as He from "blockly/msg/he";
import { TURTLE_COLORS } from "@/lib/turtleLevels";
import { MAX_OPS } from "@/lib/turtleEngine";

let defined = false;

export const defineTurtleBlocks = () => {
  if (defined) return Blockly;
  defined = true;
  Blockly.setLocale(/** @type {any} */ (He));
  Blockly.defineBlocksWithJsonArray([
    {
      type: "t_move", message0: "🐢 סע %1 %2 צעדים",
      args0: [
        { type: "field_dropdown", name: "DIR", options: [["קדימה", "1"], ["אחורה", "-1"]] },
        { type: "field_number", name: "N", value: 100, min: 0, max: 1000 },
      ],
      previousStatement: null, nextStatement: null, colour: 160, tooltip: "הצב הולך קדימה ומצייר קו",
    },
    {
      type: "t_turn", message0: "↩️ פנה %1 %2 מעלות",
      args0: [
        { type: "field_dropdown", name: "DIR", options: [["ימינה", "R"], ["שמאלה", "L"]] },
        { type: "field_number", name: "N", value: 90, min: 0, max: 360 },
      ],
      previousStatement: null, nextStatement: null, colour: 200, tooltip: "הצב מסתובב במקום",
    },
    {
      type: "t_repeat", message0: "🔁 חזור %1 פעמים",
      args0: [{ type: "field_number", name: "N", value: 4, min: 0, max: 100, precision: 1 }],
      message1: "%1", args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null, nextStatement: null, colour: 30, tooltip: "חוזר על הבלוקים שבפנים כמה פעמים",
    },
    {
      type: "t_pen", message0: "✏️ %1 את העט",
      args0: [{ type: "field_dropdown", name: "MODE", options: [["הרם", "UP"], ["הורד", "DOWN"]] }],
      previousStatement: null, nextStatement: null, colour: 290, tooltip: "כשהעט למעלה הצב זז בלי לצייר",
    },
    {
      type: "t_color", message0: "🎨 צבע %1",
      args0: [{ type: "field_dropdown", name: "C", options: TURTLE_COLORS }],
      previousStatement: null, nextStatement: null, colour: 330, tooltip: "משנה את צבע הקו",
    },
    {
      type: "t_width", message0: "📏 עובי קו %1",
      args0: [{ type: "field_number", name: "N", value: 5, min: 1, max: 40 }],
      previousStatement: null, nextStatement: null, colour: 260, tooltip: "משנה את עובי הקו",
    },
  ]);
  return Blockly;
};

export const toolboxFor = (level) => ({
  kind: "flyoutToolbox",
  contents: level.tools.map((type) => ({ kind: "block", type })),
});

// Compile the workspace's blocks into a flat op list (repeat loops unrolled).
export const blocksToOps = (workspace) => {
  const out = [];
  const used = new Set();
  const walk = (start) => {
    let block = start;
    while (block) {
      if (block.isEnabled && !block.isEnabled()) { block = block.getNextBlock(); continue; }
      used.add(block.type);
      const id = block.id;
      switch (block.type) {
        case "t_move":
          out.push({ t: "F", n: Number(block.getFieldValue("N")) * Number(block.getFieldValue("DIR")), id });
          break;
        case "t_turn": {
          const n = Number(block.getFieldValue("N"));
          out.push({ t: "T", n: block.getFieldValue("DIR") === "R" ? n : -n, id });
          break;
        }
        case "t_pen": out.push({ t: block.getFieldValue("MODE") === "UP" ? "U" : "D", id }); break;
        case "t_color": out.push({ t: "C", c: block.getFieldValue("C"), id }); break;
        case "t_width": out.push({ t: "W", n: Number(block.getFieldValue("N")), id }); break;
        case "t_repeat": {
          const n = Math.floor(Number(block.getFieldValue("N")));
          const inner = block.getInputTargetBlock("DO");
          for (let i = 0; i < n && out.length < MAX_OPS; i++) walk(inner);
          break;
        }
      }
      if (out.length >= MAX_OPS) return;
      block = block.getNextBlock();
    }
  };
  for (const top of workspace.getTopBlocks(true)) walk(top);
  return { ops: out, used };
};
