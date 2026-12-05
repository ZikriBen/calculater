// Bundled data for the flags & map game (kept in src/lib so the Vite-only
// import.meta.glob stays out of the type-checked pages).
//   world.json / israel.json — Natural Earth (public domain), built by scripts/build-geo.mjs
//   assets/flags/*.svg       — flag-icons by Panayiotis Lipiridis (MIT), 4x3 variants

import world from "@/data/geo/world.json";
import israel from "@/data/geo/israel.json";

// @ts-ignore -- Vite-only API (vite/client types are not loaded by jsconfig)
const FLAG_FILES = import.meta.glob("/src/assets/flags/*.svg", { eager: true, query: "?url", import: "default" });

export const flagUrl = (id) => FLAG_FILES[`/src/assets/flags/${String(id).toLowerCase()}.svg`] || "";

export const WORLD = world.features;
export const ISRAEL = israel.features;
export const ISRAEL_LAKES = israel.lakes;
export const countryById = (id) => WORLD.find((f) => f.id === id);
