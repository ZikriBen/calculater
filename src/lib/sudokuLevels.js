// Levels for the kids sudoku game. Each level is a board size + difficulty;
// the puzzle itself is generated (see sudokuEngine.js) with a guaranteed
// unique solution. To add a level, append an object:
//   title, text — Hebrew UI strings
//   size        — 4, 6 or 9 (box shape comes from BOX_SHAPES in the engine)
//   clues       — how many numbers to leave on the board (fewer = harder).
//                 The generator stops removing numbers when uniqueness would
//                 break, so a very low number just means "as hard as possible".

export const SUDOKU_LEVELS = [
  { title: "4×4 קל", text: "בכל שורה, בכל עמודה ובכל ריבוע צריך את המספרים 1 עד 4 — כל אחד פעם אחת.", size: 4, clues: 10 },
  { title: "4×4 בינוני", text: "פחות רמזים! חפשו שורה או עמודה שחסר בה רק מספר אחד.", size: 4, clues: 7 },
  { title: "4×4 קשה", text: "רק מעט מספרים. חשבו איזה מספר יכול להיכנס לכל משבצת.", size: 4, clues: 5 },
  { title: "6×6 קל", text: "לוח של 6! הריבועים הם 2 שורות × 3 עמודות. מספרים 1 עד 6.", size: 6, clues: 22 },
  { title: "6×6 בינוני", text: "פחות רמזים בלוח של 6.", size: 6, clues: 17 },
  { title: "6×6 קשה", text: "לוח של 6 לאלופים.", size: 6, clues: 13 },
  { title: "9×9 קל", text: "סודוקו אמיתי! מספרים 1 עד 9, ריבועים של 3×3.", size: 9, clues: 42 },
  { title: "9×9 בינוני", text: "סודוקו אמיתי עם פחות רמזים.", size: 9, clues: 34 },
  { title: "9×9 קשה", text: "האתגר הגדול! קחו את הזמן.", size: 9, clues: 27 },
];
