// Levels for the "הצב המצייר" (turtle drawing) Blockly game.
//
// To add a level, append an object to TURTLE_LEVELS (the free-draw level
// should stay last). Fields:
//   title, text, hint  — Hebrew UI strings
//   tools              — block types offered in the toolbox (see turtleBlocks.js)
//   sol                — the target drawing as a solution program:
//                        ['F',n] forward · ['R',deg] / ['L',deg] turn
//                        ['U'] pen up · ['D'] pen down · ['C',hex] colour
//                        ['REP',n,[...]] repeat
//                        The target is auto-centred on the canvas.
//   mustUse            — optional block type the solution must contain
//   mustColor          — optional hex colour every drawn line must have
//   free               — free-draw level: no target, no check, "save" enabled

export const TURTLE_COLORS = [
  ["⚫ שחור", "#2b2d42"], ["🔴 אדום", "#ff3b3b"], ["🟠 כתום", "#ff8c00"], ["🟡 צהוב", "#f2c200"],
  ["🟢 ירוק", "#22b14c"], ["🔵 כחול", "#1e88ff"], ["🟣 סגול", "#8e44ff"], ["🩷 ורוד", "#ff4fa3"], ["🟤 חום", "#8b5a2b"],
];
export const DEFAULT_COLOR = "#2b2d42";

const sq = (n) => ["REP", 4, [["F", n], ["R", 90]]];
const star = (n) => ["REP", 5, [["F", n], ["R", 144]]];

const BASIC = ["t_move", "t_turn"];
const LOOPS = [...BASIC, "t_repeat"];
const PEN = [...LOOPS, "t_pen"];
const COLOR = [...PEN, "t_color"];

export const TURTLE_LEVELS = [
  {
    title: "שלב 1: ריבוע",
    text: 'עזרו לצב לצייר את הריבוע החיוור! גררו בלוקים של "סע" ו"פנה" וחברו אותם אחד מתחת לשני.',
    hint: "💡 ריבוע = 4 צלעות של 100 צעדים, ואחרי כל צלע פונים ימינה 90 מעלות.",
    tools: BASIC,
    sol: [sq(100)],
  },
  {
    title: "שלב 2: ריבוע עם קסם החזרה",
    text: 'אותו ריבוע, אבל הפעם עם הבלוק "חזור". שימו בתוכו רק "סע" ו"פנה" אחד – והצב יחזור עליהם בעצמו!',
    hint: "💡 חזור 4 פעמים: סע 100, פנה ימינה 90.",
    mustUse: "t_repeat",
    tools: LOOPS,
    sol: [sq(100)],
  },
  {
    title: "שלב 3: משולש",
    text: "עכשיו משולש! כמה צלעות יש למשולש? וכמה צריך לפנות בכל פינה?",
    hint: "💡 בכל צורה הצב מסתובב בסך הכל 360 מעלות. 360 ÷ 3 = ?",
    tools: LOOPS,
    sol: [["REP", 3, [["F", 100], ["R", 120]]]],
  },
  {
    title: "שלב 4: מחומש",
    text: "צורה עם 5 צלעות נקראת מחומש. נסו לצייר אותו!",
    hint: "💡 360 ÷ 5 = 72",
    tools: LOOPS,
    sol: [["REP", 5, [["F", 100], ["R", 72]]]],
  },
  {
    title: "שלב 5: כוכב",
    text: "ציירו כוכב עם 5 קצוות! זה כמו מחומש, אבל פונים הרבה יותר בכל קצה.",
    hint: "💡 חזור 5 פעמים: סע 100, פנה ימינה 144.",
    tools: LOOPS,
    sol: [star(100)],
  },
  {
    title: "שלב 6: שני ריבועים",
    text: "ציירו שני ריבועים קטנים עם רווח ביניהם. כדי לזוז בלי לצייר – הרימו את העט, ואחר כך הורידו אותו שוב.",
    hint: "💡 ריבוע של 60, הרם עט, פנה ימינה 90, סע 100, פנה שמאלה 90, הורד עט, ועוד ריבוע.",
    tools: PEN,
    sol: [sq(60), ["U"], ["R", 90], ["F", 100], ["L", 90], ["D"], sq(60)],
  },
  {
    title: "שלב 7: כוכב צבעוני",
    text: "בואו נוסיף צבע! ציירו את הכוכב באדום 🔴.",
    hint: '💡 שימו את הבלוק "צבע" בהתחלה, לפני שהצב מתחיל לצייר.',
    mustColor: "#ff3b3b",
    mustColorMsg: "הצורה מושלמת! אבל הכוכב צריך להיות אדום 🔴",
    tools: COLOR,
    sol: [["C", "#ff3b3b"], star(100)],
  },
  {
    title: "שלב 8: שלושה כוכבים",
    text: 'ציירו שלושה כוכבים בשורה! אפשר לשים "חזור" בתוך "חזור".',
    hint: "💡 חזור 3 פעמים: כוכב של 80, הרם עט, פנה ימינה 90, סע 110, פנה שמאלה 90, הורד עט.",
    tools: COLOR,
    sol: [["REP", 3, [star(80), ["U"], ["R", 90], ["F", 110], ["L", 90], ["D"]]]],
  },
  {
    title: "שלב 9: פרח",
    text: "ציירו פרח מ-8 ריבועים! אחרי כל ריבוע הצב מסתובב קצת.",
    hint: "💡 חזור 8 פעמים: (ריבוע של 70), ואז פנה ימינה 45.",
    tools: COLOR,
    sol: [["REP", 8, [sq(70), ["R", 45]]]],
  },
  {
    title: "שלב 10: ציור חופשי 🎨",
    text: "עכשיו אתם האמנים! ציירו כל מה שבא לכם – בית, פרח, שמש או רובוט. אין תשובה נכונה!",
    hint: "💡 נסו: חזור 36 פעמים: סע 10, פנה ימינה 10 – ומה יצא? אפשר לשמור את הציור למחשב.",
    tools: [...COLOR, "t_width"],
    free: true,
    sol: [],
  },
];
