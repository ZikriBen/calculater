// Levels for "המלחין הקטן" (little composer) — a Blockly music game about
// functions (named melodies that you "call" again and again). Inspired by the
// "Music" game of Blockly Games (Apache-2.0); levels, art and texts are ours.
// All melodies are traditional / public-domain tunes (Frère Jacques,
// Hänschen klein, Ah vous dirai-je maman, Beethoven's Ode to Joy, Mary Had a
// Little Lamb). Only the tunes are used, no lyrics.
//
// To add a level, append an object to MUSIC_LEVELS. Fields:
//   title, text, hint — Hebrew UI strings
//   tools             — toolbox block types (musicBlocks.js)
//   maxBlocks         — block limit (this is what makes functions necessary)
//   mustUse           — optional block type the answer must contain
//   free              — free composing level: no target, no check
//   sol               — the target as a program:
//                         funcs:  { A: [...], B: [...] } named melodies
//                         voices: [[...], …] one statement list per "start" block
//                       statements: ['N', pitch, eighths] note · ['R', eighths] rest · ['CALL', name]
//                       seq("C4:2 D4:2") is a shortcut for a list of notes
//                       (pitch names: see NOTES in musicEngine.js; 8 = whole,
//                       4 = half, 3 = dotted quarter, 2 = quarter, 1 = eighth)

export const seq = (s) => s.trim().split(/\s+/).map((t) => {
  const [p, d] = t.split(":");
  return p === "R" ? ["R", Number(d)] : ["N", p, Number(d)];
});
const call = (...names) => names.map((n) => ["CALL", n]);

const FJ_A = seq("C4:2 D4:2 E4:2 C4:2");
const FJ_B = seq("E4:2 F4:2 G4:4");
const FJ_C = seq("G4:1 A4:1 G4:1 F4:1 E4:2 C4:2");
const FJ_D = seq("C4:2 G3:2 C4:4");

const BASIC = ["mu_note"];
const FUNCS = ["mu_note", "mu_def", "mu_call"];

export const MUSIC_LEVELS = [
  {
    title: "שלב 1: ארבעה תווים",
    text: "גררו בלוקים של תווים מתחת ל\"כשלוחצים על נגן\" כדי לנגן את המנגינה החיוורת. כל עמודה היא רבע.",
    hint: "💡 דו, רה, מי, דו — כל אחד ברבע.",
    tools: BASIC, maxBlocks: Infinity,
    sol: { voices: [FJ_A] },
  },
  {
    title: "שלב 2: פונקציה ראשונה",
    text: "את אותה מנגינה מנגנים פעמיים, אבל יש רק 8 בלוקים! הגדירו \"מנגינה א\" פעם אחת, ונגנו אותה פעמיים.",
    hint: "💡 בתוך \"מנגינה א\": דו רה מי דו. מתחת ל\"כשלוחצים על נגן\": נגן מנגינה א, נגן מנגינה א.",
    tools: FUNCS, maxBlocks: 8, mustUse: "mu_call",
    sol: { funcs: { A: FJ_A }, voices: [call("A", "A")] },
  },
  {
    title: "שלב 3: שתי מנגינות",
    text: "תחילת השיר \"אחינו יעקב\": מנגינה א פעמיים, ואז מנגינה ב פעמיים.",
    hint: "💡 מנגינה ב: מי, פה (רבעים) וסול (חצי).",
    tools: FUNCS, maxBlocks: 14, mustUse: "mu_call",
    sol: { funcs: { A: FJ_A, B: FJ_B }, voices: [call("A", "A", "B", "B")] },
  },
  {
    title: "שלב 4: כל השיר",
    text: "השיר כולו! ארבע מנגינות, כל אחת פעמיים. שימו לב לתווים המהירים (שמיניות).",
    hint: "💡 מנגינה ג: סול לה סול פה (שמיניות), מי דו (רבעים). מנגינה ד: דו, סול נמוך (רבעים), דו (חצי).",
    tools: FUNCS, maxBlocks: 29, mustUse: "mu_call",
    sol: { funcs: { A: FJ_A, B: FJ_B, C: FJ_C, D: FJ_D }, voices: [call("A", "A", "B", "B", "C", "C", "D", "D")] },
  },
  {
    title: "שלב 5: יונתן הקטן",
    text: "המנגינה של \"יונתן הקטן\". איזה חלק חוזר פעמיים? שימו אותו בפונקציה.",
    hint: "💡 מנגינה א: סול מי מי(חצי) פה רה רה(חצי). אחריה: דו רה מי פה סול סול סול(חצי), שוב מנגינה א, ואז דו מי סול סול דו(שלם).",
    tools: FUNCS, maxBlocks: 22, mustUse: "mu_call",
    sol: {
      funcs: { A: seq("G4:2 E4:2 E4:4 F4:2 D4:2 D4:4") },
      voices: [[...call("A"), ...seq("C4:2 D4:2 E4:2 F4:2 G4:2 G4:2 G4:4"), ...call("A"), ...seq("C4:2 E4:2 G4:2 G4:2 C4:8")]],
    },
  },
  {
    title: "שלב 6: כוכב קטן",
    text: "שלוש שורות, ושתיים מהן חוזרות. כמה פונקציות צריך?",
    hint: "💡 א: דו דו סול סול לה לה סול(חצי). ב: פה פה מי מי רה רה דו(חצי). ג: סול סול פה פה מי מי רה(חצי). השיר: א ב ג ג א ב.",
    tools: FUNCS, maxBlocks: 31, mustUse: "mu_call",
    sol: {
      funcs: { A: seq("C4:2 C4:2 G4:2 G4:2 A4:2 A4:2 G4:4"), B: seq("F4:2 F4:2 E4:2 E4:2 D4:2 D4:2 C4:4"), C: seq("G4:2 G4:2 F4:2 F4:2 E4:2 E4:2 D4:4") },
      voices: [call("A", "B", "C", "C", "A", "B")],
    },
  },
  {
    title: "שלב 7: שיר השמחה",
    text: "המנגינה המפורסמת של בטהובן. ההתחלה חוזרת פעמיים, רק הסוף שונה.",
    hint: "💡 א: מי מי פה סול סול פה מי רה דו דו רה מי. סוף ראשון: מי(רבע עם נקודה) רה(שמינית) רה(חצי). סוף שני: רה(רבע עם נקודה) דו(שמינית) דו(חצי).",
    tools: FUNCS, maxBlocks: 22, mustUse: "mu_call",
    sol: {
      funcs: { A: seq("E4:2 E4:2 F4:2 G4:2 G4:2 F4:2 E4:2 D4:2 C4:2 C4:2 D4:2 E4:2") },
      voices: [[...call("A"), ...seq("E4:3 D4:1 D4:4"), ...call("A"), ...seq("D4:3 C4:1 C4:4")]],
    },
  },
  {
    title: "שלב 8: קאנון בשני קולות",
    text: "\"אחינו יעקב\" כקאנון: הקול השני מתחיל אחרי שני שלמים של שקט. אפשר להוסיף עוד \"כשלוחצים על נגן\"!",
    hint: "💡 קול 1: א א ב ב. קול 2 (עוד בלוק \"כשלוחצים על נגן\"): שקט שלם, שקט שלם, ואז א א ב ב.",
    tools: ["mu_start", "mu_note", "mu_rest", "mu_def", "mu_call"], maxBlocks: 21, mustUse: "mu_call",
    sol: { funcs: { A: FJ_A, B: FJ_B }, voices: [call("A", "A", "B", "B"), [["R", 8], ["R", 8], ...call("A", "A", "B", "B")]] },
  },
  {
    title: "שלב 9: מרי והכבשה",
    text: "מצאו בעצמכם את החלק שחוזר. רמז: השורה הראשונה והרביעית מתחילות אותו דבר.",
    hint: "💡 א: מי רה דו רה מי מי. השיר: א, מי(חצי), רה רה רה(חצי), מי סול סול(חצי), א, מי מי, רה רה מי רה דו(שלם).",
    tools: FUNCS, maxBlocks: 24, mustUse: "mu_call",
    sol: {
      funcs: { A: seq("E4:2 D4:2 C4:2 D4:2 E4:2 E4:2") },
      voices: [[...call("A"), ...seq("E4:4 D4:2 D4:2 D4:4 E4:2 G4:2 G4:4"), ...call("A"), ...seq("E4:2 E4:2 D4:2 D4:2 E4:2 D4:2 C4:8")]],
    },
  },
  {
    title: "שלב 10: הלחנה חופשית 🎼",
    text: "עכשיו אתם המלחינים! כתבו כל מנגינה שבא לכם, עם כמה קולות שתרצו.",
    hint: "💡 נסו מנגינה עם פונקציה שחוזרת, וקול שני עם תווים ארוכים מתחת.",
    tools: ["mu_start", "mu_note", "mu_rest", "mu_def", "mu_call"], maxBlocks: Infinity, free: true,
    sol: { voices: [[]] },
  },
];
