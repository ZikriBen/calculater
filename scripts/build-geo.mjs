// Build the bundled vector maps for the flags & map game from Natural Earth
// (public domain, https://www.naturalearthdata.com/). Not run at build time —
// run it by hand when the map data should change:
//
//   node scripts/build-geo.mjs <dir-with-natural-earth-geojson>
//
// Inputs (from github.com/nvkelso/natural-earth-vector/tree/master/geojson):
//   ne_110m_admin_0_countries.geojson, ne_50m_admin_0_countries.geojson,
//   ne_10m_lakes.geojson
// Outputs: src/data/geo/world.json (110m, all countries) and
//          src/data/geo/israel.json (50m, Israel and neighbours + lakes).
// Format: { features: [{ id, name, cont, lx, ly, polys: [[ring...]...] }] }
// where every ring is a flat [lon, lat, lon, lat, …] array.

import fs from "node:fs";
import path from "node:path";

const src = process.argv[2];
if (!src) { console.error("usage: node scripts/build-geo.mjs <natural-earth-geojson-dir>"); process.exit(1); }
const out = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../src/data/geo");
const read = (f) => JSON.parse(fs.readFileSync(path.join(src, f), "utf8"));

// Douglas–Peucker on [lon, lat] points.
const simplify = (pts, tol) => {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-12;
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
};

const ringOut = (ring, tol, dec) => {
  // closed ring: simplify both halves so the endpoints are not the same point
  const mid = Math.floor(ring.length / 2);
  const s = [...simplify(ring.slice(0, mid + 1), tol), ...simplify(ring.slice(mid), tol).slice(1)];
  if (s.length < 4) return null;
  const f = 10 ** dec, flat = [];
  for (const [x, y] of s) flat.push(Math.round(x * f) / f, Math.round(y * f) / f);
  return flat;
};

const polysOf = (geom, tol, dec, minArea = 0) => {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
  const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  return polys
    .filter((p) => area(p[0]) >= minArea)
    .map((p) => p.map((r) => ringOut(r, tol, dec)).filter(Boolean))
    .filter((p) => p.length);
};

const idOf = (p) => (p.ISO_A2_EH && p.ISO_A2_EH !== "-99" ? p.ISO_A2_EH : p.ADM0_A3);
// Parts merged into a neighbour so a click there counts for the main country.
const MERGE = { CYN: "CY", SOL: "SO" };
// Shorter / kid-friendly Hebrew names. PS is drawn as land but is never a
// quiz target, so it gets no name.
const NAME_FIX = {
  CN: "סין", GB: "בריטניה", KR: "דרום קוריאה", KP: "צפון קוריאה", AE: "איחוד האמירויות",
  CD: "קונגו (קינשאסה)", CG: "קונגו (ברזוויל)", BS: "בהאמה",
  TF: "", PS: "",
};

const build = (file, { tol, dec, keep, minArea }) => {
  const byId = new Map();
  for (const f of read(file).features) {
    const p = f.properties;
    let id = idOf(p);
    const merged = !!MERGE[id];
    if (merged) id = MERGE[id];
    if (id === "AQ" || (keep && !keep.includes(id))) continue;
    const polys = polysOf(f.geometry, tol, dec, minArea);
    if (!polys.length) continue;
    const cur = byId.get(id);
    const props = {
      id, name: NAME_FIX[id] ?? p.NAME_HE, en: p.NAME_EN, cont: p.CONTINENT,
      lx: Math.round(p.LABEL_X * 100) / 100, ly: Math.round(p.LABEL_Y * 100) / 100,
    };
    if (cur) { cur.polys.push(...polys); if (!merged) Object.assign(cur, props); continue; }
    byId.set(id, { ...props, polys });
  }
  return [...byId.values()];
};

const world = build("ne_110m_admin_0_countries.geojson", { tol: 0.04, dec: 2 });
fs.writeFileSync(path.join(out, "world.json"), JSON.stringify({ source: "Natural Earth 1:110m admin-0 (public domain)", features: world }));

const ISRAEL_AREA = ["IL", "PS", "LB", "SY", "JO", "EG", "SA", "CY"];
const israel = build("ne_50m_admin_0_countries.geojson", { tol: 0.006, dec: 3, keep: ISRAEL_AREA, minArea: 0.001 });
const lakes = read("ne_10m_lakes.geojson").features
  .filter((f) => ["Sea of Galilee", "Dead Sea"].includes(f.properties.name))
  .map((f) => ({ id: f.properties.name === "Dead Sea" ? "dead-sea" : "kinneret", name: f.properties.name_he, polys: polysOf(f.geometry, 0.003, 3) }));
fs.writeFileSync(path.join(out, "israel.json"), JSON.stringify({ source: "Natural Earth 1:50m admin-0 + 1:10m lakes (public domain)", features: israel, lakes }));

for (const f of ["world.json", "israel.json"]) console.log(f, fs.statSync(path.join(out, f)).size, "bytes");
