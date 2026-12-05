// Pure engine for the flags & map game: projection, SVG paths, hit-testing
// and question rounds. No React here, so it can be tested in Node.
//
// Projection: equirectangular, x stretched by cos(middle latitude) so that the
// chosen view looks right. SVG units: the view is VIEW_W wide.

export const VIEW_W = 1000;

export const makeProjection = (view) => {
  const [w, s, e, n] = view;
  const kx = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const scale = VIEW_W / ((e - w) * kx);
  const height = (n - s) * scale;
  return {
    view, width: VIEW_W, height,
    project: (lon, lat) => [(lon - w) * kx * scale, (n - lat) * scale],
    unproject: (x, y) => [x / (kx * scale) + w, n - y / scale],
  };
};

const fmt = (v) => Math.round(v * 10) / 10;

// SVG path "d" for a feature ({ polys: [[flatRing, …], …] }).
export const featurePath = (feature, proj) => {
  let d = "";
  for (const poly of feature.polys) for (const ring of poly) {
    for (let i = 0; i < ring.length; i += 2) {
      const [x, y] = proj.project(ring[i], ring[i + 1]);
      d += (i ? "L" : "M") + fmt(x) + " " + fmt(y);
    }
    d += "Z";
  }
  return d;
};

// Does the feature's bounding box touch the view?
export const inView = (feature, view) => {
  const [w, s, e, n] = view;
  for (const poly of feature.polys) {
    const r = poly[0];
    for (let i = 0; i < r.length; i += 2) if (r[i] >= w && r[i] <= e && r[i + 1] >= s && r[i + 1] <= n) return true;
  }
  return false;
};

const inRing = (ring, x, y) => {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], yi = ring[i + 1], xj = ring[j], yj = ring[j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

// Point-in-feature (outer rings minus holes), in lon/lat.
export const contains = (feature, lon, lat) => feature.polys.some((poly) =>
  inRing(poly[0], lon, lat) && !poly.slice(1).some((hole) => inRing(hole, lon, lat)));

// Feature under a lon/lat point, or null.
export const hitTest = (features, lon, lat) => features.find((f) => contains(f, lon, lat)) || null;

// Is a click (SVG coords) a correct answer for country `target`? Inside the
// country counts, and so does a click close to its label point, so small
// countries (Lebanon, Israel, Cyprus…) stay clickable for kids.
export const isCountryHit = (target, proj, x, y, tolerance = 22) => {
  const [lon, lat] = proj.unproject(x, y);
  if (contains(target, lon, lat)) return true;
  const [lx, ly] = proj.project(target.lx, target.ly);
  return Math.hypot(lx - x, ly - y) <= tolerance;
};

// Nearest city to a click (SVG coords) within `tolerance`, or null.
export const cityAt = (cities, proj, x, y, tolerance = 26) => {
  let best = null, bd = Infinity;
  for (const c of cities) {
    const [cx, cy] = proj.project(c.lon, c.lat);
    const d = Math.hypot(cx - x, cy - y);
    if (d < bd) { bd = d; best = c; }
  }
  return bd <= tolerance ? best : null;
};

const shuffle = (arr, rand) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Questions for one game of a level. Each question:
//   { answer: id, choices?: [id × 4] }   ('flag' mode has choices)
export const makeRounds = (level, rand = Math.random) => {
  const ids = level.mode === "city" ? level.cities.map((c) => c.id) : level.pool;
  const n = Math.min(level.rounds || 8, ids.length);
  return shuffle(ids, rand).slice(0, n).map((answer) => {
    if (level.mode !== "flag") return { answer };
    const others = shuffle(ids.filter((i) => i !== answer), rand).slice(0, 3);
    return { answer, choices: shuffle([answer, ...others], rand) };
  });
};

export const passMark = (level) => level.pass || Math.min(6, Math.ceil((level.rounds || 8) * 0.75));
