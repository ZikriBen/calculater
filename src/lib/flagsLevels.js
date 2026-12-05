// Levels for "דגלים ומפות" — a flags quiz and a click-on-the-map game.
// Maps are bundled vector data from Natural Earth (public domain), built by
// scripts/build-geo.mjs into src/data/geo/. Flags are bundled SVGs from
// flag-icons (MIT) in src/assets/flags/ (file name = lower-case ISO code).
//
// To add a level, append an object to FLAGS_LEVELS. Fields:
//   title, text — Hebrew UI strings
//   mode        — 'flag' (which country's flag is this? 4 answers)
//                 'map'  (click the named country on the map)
//                 'city' (click the named city on the map; dots are shown)
//   map         — 'world' or 'israel' (which bundled map to draw)
//   view        — [west, south, east, north] in degrees: the visible area
//   pool        — ISO codes of countries asked about (needs a flag SVG for
//                 'flag' mode and must exist in the map for 'map' mode)
//   cities      — for 'city' mode: [{ id, name, lat, lon }]
//   rounds      — questions per game (default 8); pass — needed to pass (default 6)

export const ISRAEL_CITIES = [
  { id: "jerusalem", name: "ירושלים", lat: 31.778, lon: 35.235 },
  { id: "tel-aviv", name: "תל אביב-יפו", lat: 32.085, lon: 34.782 },
  { id: "haifa", name: "חיפה", lat: 32.78, lon: 35.02 },
  { id: "beer-sheva", name: "באר שבע", lat: 31.252, lon: 34.791 },
  { id: "eilat", name: "אילת", lat: 29.558, lon: 34.952 },
  { id: "tiberias", name: "טבריה", lat: 32.795, lon: 35.531 },
  { id: "nazareth", name: "נצרת", lat: 32.70, lon: 35.30 },
  { id: "ashdod", name: "אשדוד", lat: 31.804, lon: 34.655 },
  { id: "netanya", name: "נתניה", lat: 32.333, lon: 34.857 },
  { id: "safed", name: "צפת", lat: 32.965, lon: 35.496 },
  { id: "akko", name: "עכו", lat: 32.928, lon: 35.076 },
  { id: "kiryat-shmona", name: "קריית שמונה", lat: 33.207, lon: 35.57 },
  { id: "dimona", name: "דימונה", lat: 31.07, lon: 35.03 },
  { id: "mitzpe-ramon", name: "מצפה רמון", lat: 30.61, lon: 34.80 },
];

export const FLAGS_LEVELS = [
  {
    title: "שלב 1: דגלי השכנים",
    text: "של איזו מדינה הדגל הזה? בחרו את התשובה הנכונה.",
    mode: "flag", map: "world", view: [22, 12, 62, 43],
    pool: ["IL", "EG", "JO", "LB", "SY", "CY", "TR", "SA", "IQ", "GR"],
  },
  {
    title: "שלב 2: ערים בישראל",
    text: "לחצו על הנקודה של העיר במפה.",
    mode: "city", map: "israel", view: [33.9, 29.35, 36.3, 33.45],
    cities: ISRAEL_CITIES,
  },
  {
    title: "שלב 3: המזרח התיכון במפה",
    text: "איפה המדינה? לחצו עליה במפה.",
    mode: "map", map: "world", view: [22, 10, 64, 43],
    pool: ["IL", "EG", "JO", "LB", "SY", "SA", "IQ", "IR", "TR", "YE", "OM", "CY"],
  },
  {
    title: "שלב 4: דגלי אירופה",
    text: "דגלים של מדינות באירופה. של מי הדגל?",
    mode: "flag", map: "world", view: [-25, 34, 45, 70],
    pool: ["FR", "DE", "IT", "ES", "GB", "GR", "NL", "PT", "SE", "CH", "PL", "UA", "IE", "NO", "AT", "BE", "DK", "FI"],
  },
  {
    title: "שלב 5: אירופה במפה",
    text: "מצאו את המדינות של אירופה במפה.",
    mode: "map", map: "world", view: [-25, 34, 45, 70],
    pool: ["FR", "DE", "IT", "ES", "GB", "GR", "PL", "UA", "SE", "NO", "FI", "PT", "RO", "IE", "IS"],
  },
  {
    title: "שלב 6: אסיה במפה",
    text: "אסיה היא היבשת הגדולה בעולם. מצאו את המדינות!",
    mode: "map", map: "world", view: [25, -11, 150, 62],
    pool: ["CN", "IN", "JP", "RU", "MN", "KZ", "TH", "ID", "PK", "IR", "SA", "VN", "KR", "PH", "AF"],
  },
  {
    title: "שלב 7: דגלי העולם",
    text: "דגלים מכל העולם. מי זה מי?",
    mode: "flag", map: "world", view: [-170, -58, 180, 80],
    pool: ["US", "CA", "BR", "AR", "MX", "JP", "CN", "IN", "KR", "AU", "ZA", "NG", "KE", "NZ", "TH", "RU"],
  },
  {
    title: "שלב 8: אפריקה במפה",
    text: "מצאו את המדינות של אפריקה.",
    mode: "map", map: "world", view: [-20, -36, 53, 38],
    pool: ["EG", "ZA", "NG", "KE", "ET", "MA", "DZ", "LY", "SD", "CD", "MG", "TZ", "AO", "ML"],
  },
  {
    title: "שלב 9: אמריקה במפה",
    text: "צפון אמריקה ודרום אמריקה. איפה המדינה?",
    mode: "map", map: "world", view: [-170, -56, -30, 75],
    pool: ["US", "CA", "MX", "BR", "AR", "CL", "PE", "CO", "VE", "CU", "BO", "GL"],
  },
  {
    title: "שלב 10: העולם כולו",
    text: "האתגר הגדול: כל העולם על מפה אחת!",
    mode: "map", map: "world", view: [-170, -58, 180, 80],
    pool: ["AU", "NZ", "GL", "BR", "CA", "IN", "EG", "ZA", "JP", "MX", "AR", "FR", "IL", "MG", "IS", "ID"],
  },
];
