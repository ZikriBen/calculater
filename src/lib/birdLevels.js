// Levels for "הציפור המעופפת" (flying bird) — a Blockly game about conditions,
// angles (heading in degrees) and x/y coordinates. Inspired by the "Bird" game
// of Blockly Games (Apache-2.0); levels, art and Hebrew texts are our own.
//
// World: 100 × 100, x grows to the right, y grows UP (like a math graph).
// Heading: 0° = right, 90° = up, 180° = left, 270° = down.
// The program runs again and again (every step); the bird flies 1 unit per
// step in its current heading. It has to pick up the worm (if there is one)
// and then land in the nest. Touching a wall or the border ends the flight.
//
// To add a level, append an object to BIRD_LEVELS. Fields:
//   title, text, hint — Hebrew UI strings
//   start             — { x, y, h } bird start (h = heading)
//   worm              — { x, y } or null (no worm: fly straight to the nest)
//   nest              — { x, y }
//   walls             — [[x1, y1, x2, y2], …] wall segments
//   tools, maxBlocks  — toolbox block types (birdBlocks.js) and block limit
//   sol               — reference solution, statement list:
//                         ['H', deg]                         set heading
//                         ['IF', cond, [...]] · ['IFELSE', cond, [...], [...]]
//                       cond: ['NOWORM'] · ['CMP', 'x'|'y', '<'|'>', n] · ['AND', c1, c2]

const T1 = ["b_heading"];
const T2 = ["b_heading", "b_ifelse", "b_noworm"];
const T3 = ["b_heading", "b_ifelse", "b_compare"];
const T4 = ["b_heading", "b_ifelse", "b_noworm", "b_compare"];
const T5 = ["b_heading", "b_if", "b_ifelse", "b_noworm", "b_compare", "b_and"];

export const BIRD_LEVELS = [
  {
    title: "שלב 1: לקן!",
    text: "הציפור צריכה לעוף לקן. באיזה כיוון? 0° זה ימינה, 90° זה למעלה.",
    hint: "💡 הקן באלכסון – בדיוק באמצע בין ימינה (0°) ולמעלה (90°).",
    start: { x: 20, y: 20, h: 90 }, worm: null, nest: { x: 80, y: 80 }, walls: [],
    tools: T1, maxBlocks: 2,
    sol: [["H", 45]],
  },
  {
    title: "שלב 2: קודם תולעת",
    text: "קודם אוכלים תולעת 🪱 ורק אחר כך עפים לקן. \"אם... אחרת\" יעזור לציפור להחליט.",
    hint: "💡 אם אין לי תולעת – עוף ב-0°, אחרת – עוף ב-90°.",
    start: { x: 20, y: 20, h: 90 }, worm: { x: 50, y: 20 }, nest: { x: 50, y: 80 }, walls: [],
    tools: T2, maxBlocks: 4,
    sol: [["IFELSE", ["NOWORM"], [["H", 0]], [["H", 90]]]],
  },
  {
    title: "שלב 3: באלכסון הביתה",
    text: "התולעת רחוקה והקן בצד השני. איזו זווית מובילה מהתולעת לקן?",
    hint: "💡 מהתולעת לקן עפים שמאלה ולמעלה: 135°.",
    start: { x: 20, y: 20, h: 90 }, worm: { x: 80, y: 20 }, nest: { x: 20, y: 80 }, walls: [],
    tools: T2, maxBlocks: 4,
    sol: [["IFELSE", ["NOWORM"], [["H", 0]], [["H", 135]]]],
  },
  {
    title: "שלב 4: ציר x",
    text: "קיר חוסם את הדרך הישרה! x אומר כמה הציפור רחוקה מהצד השמאלי.",
    hint: "💡 אם x קטן מ-80 – עוף ב-0°, אחרת – עוף ב-90°.",
    start: { x: 20, y: 20, h: 0 }, worm: null, nest: { x: 80, y: 80 }, walls: [[0, 40, 65, 40]],
    tools: T3, maxBlocks: 4,
    sol: [["IFELSE", ["CMP", "x", "<", 80], [["H", 0]], [["H", 90]]]],
  },
  {
    title: "שלב 5: ציר y",
    text: "עכשיו y – הגובה של הציפור. קודם למעלה, ואחר כך שמאלה.",
    hint: "💡 אם y קטן מ-80 – עוף ב-90°, אחרת – עוף ב-180°.",
    start: { x: 80, y: 20, h: 90 }, worm: null, nest: { x: 20, y: 80 }, walls: [[60, 0, 60, 65]],
    tools: T3, maxBlocks: 4,
    sol: [["IFELSE", ["CMP", "y", "<", 80], [["H", 90]], [["H", 180]]]],
  },
  {
    title: "שלב 6: למטה באלכסון",
    text: "התולעת למעלה והקן למטה מימין. מה הזווית שמובילה למטה-ימינה?",
    hint: "💡 למטה זה 270°, ימינה זה 360° (שזה כמו 0°). באמצע: 315°.",
    start: { x: 20, y: 20, h: 90 }, worm: { x: 20, y: 80 }, nest: { x: 80, y: 20 }, walls: [],
    tools: T2, maxBlocks: 4,
    sol: [["IFELSE", ["NOWORM"], [["H", 90]], [["H", 315]]]],
  },
  {
    title: "שלב 7: אם בתוך אם",
    text: "אחרי התולעת יש קיר בדרך לקן. אפשר לשים \"אם\" בתוך \"אם\"!",
    hint: "💡 אם אין תולעת – 0°. אחרת: אם y קטן מ-80 – 90°, אחרת – 180°.",
    start: { x: 20, y: 20, h: 0 }, worm: { x: 80, y: 20 }, nest: { x: 20, y: 80 }, walls: [[0, 50, 65, 50]],
    tools: T4, maxBlocks: 7,
    sol: [["IFELSE", ["NOWORM"], [["H", 0]], [["IFELSE", ["CMP", "y", "<", 80], [["H", 90]], [["H", 180]]]]]],
  },
  {
    title: "שלב 8: סביב הקיר",
    text: "הפעם צריך לעקוף את הקיר בדרך לתולעת, ואז לרדת לקן.",
    hint: "💡 אם אין תולעת: (אם y קטן מ-80 – 90°, אחרת – 0°). אחרת – 270°.",
    start: { x: 20, y: 20, h: 90 }, worm: { x: 80, y: 80 }, nest: { x: 80, y: 20 }, walls: [[50, 0, 50, 65]],
    tools: T4, maxBlocks: 7,
    sol: [["IFELSE", ["NOWORM"], [["IFELSE", ["CMP", "y", "<", 80], [["H", 90]], [["H", 0]]]], [["H", 270]]]],
  },
  {
    title: "שלב 9: וגם",
    text: "\"וגם\" בודק שני דברים ביחד. הציפור טסה ימינה, למעלה ושמאלה – בלי תולעת.",
    hint: "💡 אם x קטן מ-80 וגם y קטן מ-50 – 0°. אחרת: אם y קטן מ-80 – 90°, אחרת – 180°.",
    start: { x: 20, y: 20, h: 0 }, worm: null, nest: { x: 20, y: 80 }, walls: [[0, 50, 65, 50]],
    tools: T5, maxBlocks: 10,
    sol: [["IFELSE", ["AND", ["CMP", "x", "<", 80], ["CMP", "y", "<", 50]], [["H", 0]], [["IFELSE", ["CMP", "y", "<", 80], [["H", 90]], [["H", 180]]]]]],
  },
  {
    title: "שלב 10: הטיסה הגדולה",
    text: "תולעת למעלה מאחורי הקיר והקן למטה. תכננו את כל הדרך!",
    hint: "💡 אם אין תולעת: (אם x קטן מ-80 – 0°, אחרת – 90°). אחרת: (אם y גדול מ-20 – 270°, אחרת – 180°).",
    start: { x: 20, y: 20, h: 0 }, worm: { x: 80, y: 80 }, nest: { x: 50, y: 20 }, walls: [[50, 35, 50, 100]],
    tools: T5, maxBlocks: 12,
    sol: [["IFELSE", ["NOWORM"],
      [["IFELSE", ["CMP", "x", "<", 80], [["H", 0]], [["H", 90]]]],
      [["IFELSE", ["CMP", "y", ">", 20], [["H", 270]], [["H", 180]]]]]],
  },
];
