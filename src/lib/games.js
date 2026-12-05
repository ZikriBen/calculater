// "משחקים אינטראקטיביים" — a category next to the teachers on the home screen.
// Unlike a teacher it has no chat / practice / curriculum: it is a hub that
// lists every DRILL_MODES entry with subject "games". To add a game, add a
// drill entry with subject: GAME_SUBJECT in src/lib/drillModes.js.

export const GAMES_CATEGORY = {
  id: "games",
  name: "משחקים אינטראקטיביים",
  emoji: "🎮",
  color: "fuchsia",
  path: "/games",
  blurb: "משחקים שמלמדים לחשוב — בלי מורה, בקצב שלך",
};
