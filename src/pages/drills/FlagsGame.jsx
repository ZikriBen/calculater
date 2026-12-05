import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { themeTokens, useStudent } from "@/lib/student";
import { FLAGS_LEVELS } from "@/lib/flagsLevels";
import { ISRAEL, ISRAEL_LAKES, WORLD, countryById, flagUrl } from "@/lib/flagsData";
import { cityAt, featurePath, hitTest, inView, isCountryHit, makeProjection, makeRounds, passMark } from "@/lib/flagsEngine";
import {
  GameFrame, GameHeader, WinPopup, WIN_TITLES, btn, burstConfetti, card,
  initialLevel, loadProgress, saveProgress, testHooks,
} from "@/components/games/GameShell";

// "דגלים ומפות" — flag quiz + click-on-the-map. Levels: src/lib/flagsLevels.js,
// geometry & hit-testing: src/lib/flagsEngine.js, data: src/lib/flagsData.js.

const PROGRESS_KEY = "flags-he-progress";
const LAST = FLAGS_LEVELS.length - 1;
const NEXT_MS = 1300;

const nameOf = (level, id) => (level.mode === "city" ? level.cities.find((c) => c.id === id)?.name : countryById(id)?.name) || "";

export default function FlagsGame() {
  useStudent();
  const theme = themeTokens();
  const [searchParams, setSearchParams] = useSearchParams();
  const [prog, setProg] = useState(() => loadProgress(PROGRESS_KEY));
  const [cur, setCur] = useState(() => initialLevel(searchParams, loadProgress(PROGRESS_KEY).done, FLAGS_LEVELS.length));
  const [game, setGame] = useState(() => ({ rounds: makeRounds(FLAGS_LEVELS[cur]), qi: 0, score: 0, answered: null, over: false }));
  const [winInfo, setWinInfo] = useState(null);
  const [upp, setUpp] = useState(1); // SVG units per screen pixel
  const svgRef = useRef(null);
  const confettiRef = useRef(null);
  const timerRef = useRef(null);
  const gameRef = useRef(game);
  const curRef = useRef(cur);
  gameRef.current = game;
  curRef.current = cur;

  const level = FLAGS_LEVELS[cur];
  const proj = useMemo(() => makeProjection(level.view), [level]);
  const shapes = useMemo(() => {
    const src = level.map === "israel" ? ISRAEL : WORLD;
    return src.filter((f) => inView(f, level.view)).map((f) => ({ f, d: featurePath(f, proj) }));
  }, [level, proj]);
  const lakes = useMemo(() => (level.map === "israel" ? ISRAEL_LAKES.map((l) => featurePath(l, proj)) : []), [level, proj]);
  const q = game.rounds[game.qi];
  const pass = passMark(level);

  const startGame = useCallback((i) => {
    clearTimeout(timerRef.current);
    setGame({ rounds: makeRounds(FLAGS_LEVELS[i]), qi: 0, score: 0, answered: null, over: false });
    setWinInfo(null);
  }, []);

  const loadLevel = useCallback((i) => {
    setCur(i);
    startGame(i);
    setSearchParams({ level: String(i + 1) }, { replace: true });
  }, [startGame, setSearchParams]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const finishGame = useCallback((score) => {
    const i = curRef.current, lv = FLAGS_LEVELS[i];
    if (score < passMark(lv)) return;
    setProg((p) => {
      const best = { ...(p.best || {}) };
      best[i] = Math.max(best[i] || 0, score);
      const np = { ...p, done: Math.max(p.done, i + 1), best };
      saveProgress(PROGRESS_KEY, np);
      return np;
    });
    burstConfetti(confettiRef.current);
    const last = i >= LAST;
    setWinInfo({
      title: WIN_TITLES[i % WIN_TITLES.length],
      text: `${score} מתוך ${gameRef.current.rounds.length}! ${last ? "סיימתם את כל השלבים — אתם גאוגרפים אמיתיים 🌍" : `מוכנים לשלב ${i + 2}?`}`,
      last,
    });
  }, []);

  // picked: id (or null for "clicked the sea")
  const answer = useCallback((picked, ok) => {
    const gm = gameRef.current;
    if (gm.answered || gm.over) return;
    const score = gm.score + (ok ? 1 : 0);
    setGame({ ...gm, score, answered: { picked, ok } });
    timerRef.current = setTimeout(() => {
      const g2 = gameRef.current;
      if (g2.qi + 1 >= g2.rounds.length) { setGame({ ...g2, over: true }); finishGame(g2.score); }
      else setGame({ ...g2, qi: g2.qi + 1, answered: null });
    }, NEXT_MS);
  }, [finishGame]);

  const toSvg = (clientX, clientY) => {
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [p.x, p.y];
  };

  const onMapClick = (e) => {
    const gm = gameRef.current;
    if (!q || gm.answered || gm.over) return;
    const [x, y] = toSvg(e.clientX, e.clientY);
    const tolPx = 14 * upp;
    if (level.mode === "city") {
      const c = cityAt(level.cities, proj, x, y, 20 * upp);
      answer(c ? c.id : null, !!c && c.id === q.answer);
    } else if (level.mode === "map") {
      const target = countryById(q.answer);
      const ok = isCountryHit(target, proj, x, y, tolPx);
      const hit = hitTest(shapes.map((s) => s.f), ...proj.unproject(x, y));
      answer(ok ? q.answer : hit?.id || null, ok);
    }
  };

  // keep track of SVG scale for click tolerance and dot sizes
  useEffect(() => {
    const upd = () => {
      const ctm = svgRef.current?.getScreenCTM();
      if (ctm && ctm.a) setUpp(1 / ctm.a);
    };
    upd();
    window.addEventListener("resize", upd);
    const ro = window.ResizeObserver && svgRef.current ? new ResizeObserver(upd) : null;
    if (svgRef.current) ro?.observe(svgRef.current);
    return () => { window.removeEventListener("resize", upd); ro?.disconnect(); };
  }, [level]);

  useEffect(() => {
    testHooks().FlagsGame = {
      levels: FLAGS_LEVELS,
      loadLevel: (i) => loadLevel(i),
      state: () => ({ ...gameRef.current, cur: curRef.current }),
      progress: () => loadProgress(PROGRESS_KEY),
      // client (screen) coordinates of a lon/lat point on the current map
      screenPoint: (lon, lat) => {
        const svg = svgRef.current;
        if (!svg) return null;
        const pr = makeProjection(FLAGS_LEVELS[curRef.current].view);
        const [x, y] = pr.project(lon, lat);
        const pt = svg.createSVGPoint(); pt.x = x; pt.y = y;
        const p = pt.matrixTransform(svg.getScreenCTM());
        return { x: p.x, y: p.y };
      },
      label: (id) => { const f = countryById(id); return f ? [f.lx, f.ly] : null; },
      city: (id) => FLAGS_LEVELS[curRef.current].cities?.find((c) => c.id === id) || null,
    };
    return () => { delete testHooks().FlagsGame; };
  }, [loadLevel]);

  const ans = game.answered;
  const prompt = !q ? "" : level.mode === "flag" ? "של איזו מדינה הדגל?" : `איפה ${level.mode === "city" ? "העיר" : ""} ${nameOf(level, q.answer)}?`;
  const fillFor = (f) => {
    if (ans && q && f.id === q.answer) return "#4ade80";
    if (ans && !ans.ok && ans.picked === f.id) return "#f87171";
    if (level.mode === "city") return f.id === "IL" || f.id === "PS" ? "#fef3c7" : "#e7e5e4";
    return level.mode === "map" && level.pool.includes(f.id) ? "#fde68a" : "#e7e5e4";
  };
  const showLabel = ans && q && level.mode === "map" ? countryById(q.answer) : null;
  const pickedLabel = ans && !ans.ok && ans.picked && level.mode === "map" ? countryById(ans.picked) : null;

  return (
    <GameFrame theme={theme}>
      <GameHeader theme={theme} emoji="🌍" title="דגלים ומפות" levels={FLAGS_LEVELS} progress={prog.done} cur={cur} onPick={loadLevel} />
      <main className="flex-1 min-h-0 overflow-hidden grid grid-cols-[clamp(260px,32vw,440px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3 p-3 [@media(max-height:640px)]:gap-2 [@media(max-height:640px)]:p-2 max-[759px]:flex max-[759px]:flex-col max-[759px]:overflow-visible max-[759px]:flex-none">
        <section className="flex flex-col gap-2.5 [@media(max-height:640px)]:gap-1.5 min-h-0 min-w-0">
          <div className={`${card} flex-none`}>
            <h2 className={`font-bold text-lg [@media(max-height:640px)]:text-base mb-1 ${theme.accentText}`}>{level.title}</h2>
            <p className="text-base leading-snug [@media(max-height:640px)]:text-sm [@media(max-height:520px)]:text-[13px]">{level.text}</p>
          </div>
          <div className={`${card} flex-1 min-h-0 flex flex-col gap-2 justify-center items-center text-center [@media(max-height:640px)]:gap-1 max-[759px]:flex-none`}>
            <div id="score" className="flex gap-1 flex-wrap justify-center">
              {game.rounds.map((_, k) => (
                <span
                  key={k}
                  className={`w-4 h-4 [@media(max-height:640px)]:w-3 [@media(max-height:640px)]:h-3 rounded-full ${k < game.qi || (k === game.qi && ans) ? "bg-slate-300" : "bg-slate-100"} ${k === game.qi && !game.over ? "ring-2 ring-sky-400" : ""}`}
                />
              ))}
            </div>
            <div className="text-sm text-slate-500">נקודות: <b id="points">{game.score}</b> · צריך {pass} כדי לעבור</div>
            {!game.over && q && (
              <>
                <div id="prompt" className="text-2xl [@media(max-height:640px)]:text-lg font-black text-slate-800">{prompt}</div>
                {level.mode === "map" && (
                  <img src={flagUrl(q.answer)} alt="" className="h-14 [@media(max-height:640px)]:h-9 rounded shadow border border-slate-200" />
                )}
              </>
            )}
            <div id="msg" className={`min-h-[1.5rem] text-[16px] [@media(max-height:640px)]:text-[13px] font-bold ${ans ? (ans.ok ? "text-green-700" : "text-orange-700") : ""}`}>
              {ans && (ans.ok ? "נכון! 🎉" : `לא נורא — ${level.mode === "city" ? "העיר" : "זו"} ${nameOf(level, q.answer)}${level.mode === "flag" ? "" : ans.picked ? `, ולחצתם על ${nameOf(level, ans.picked) || "מקום אחר"}` : level.mode === "city" ? " (לחצו על אחת הנקודות)" : ", ולחצתם על הים"}`)}
              {game.over && (game.score >= pass ? `סיימתם עם ${game.score} נקודות! 🏆` : `${game.score} נקודות — צריך ${pass}. נסו שוב! 💪`)}
            </div>
            {game.over && (
              <button id="againBtn" type="button" onClick={() => startGame(cur)} className={`${btn} bg-green-500`}>🔄 לשחק שוב</button>
            )}
          </div>
        </section>

        <section className={`${card} min-h-0 min-w-0 overflow-hidden flex max-[759px]:flex-none max-[759px]:h-[60vh]`}>
          {level.mode === "flag" ? (
            <div id="flagStage" className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 [@media(max-height:640px)]:gap-2">
              {q && !game.over && (
                <>
                  <img id="flagImg" src={flagUrl(q.answer)} alt="דגל" className="max-h-[45%] max-w-[80%] rounded-lg shadow-lg border border-slate-200" />
                  <div id="choices" className="grid grid-cols-2 gap-2 w-full max-w-lg">
                    {q.choices.map((id) => {
                      const st = ans ? (id === q.answer ? "bg-green-500" : id === ans.picked ? "bg-red-400" : "bg-slate-300") : "bg-sky-500";
                      return (
                        <button
                          key={id} type="button" data-choice={id} disabled={!!ans}
                          onClick={() => answer(id, id === q.answer)}
                          className={`${btn} ${st} !whitespace-normal text-[18px] [@media(max-height:640px)]:text-[15px] disabled:opacity-100`}
                        >
                          {nameOf(level, id)}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              {game.over && <div className="text-7xl">{game.score >= pass ? "🏆" : "🌍"}</div>}
            </div>
          ) : (
            <svg
              ref={svgRef} id="map" viewBox={`0 0 ${proj.width} ${Math.round(proj.height)}`}
              preserveAspectRatio="xMidYMid meet" onClick={onMapClick}
              className="flex-1 min-h-0 min-w-0 w-full h-full cursor-crosshair select-none"
            >
              <defs>
                <clipPath id="mapClip"><rect x="0" y="0" width={proj.width} height={proj.height} rx="12" /></clipPath>
              </defs>
              <rect x="0" y="0" width={proj.width} height={proj.height} fill="#bfe3fb" rx="12" />
              <g clipPath="url(#mapClip)">
              {shapes.map(({ f, d }) => (
                <path
                  key={f.id} d={d} data-id={f.id} fill={fillFor(f)} stroke="#78716c"
                  strokeWidth={0.8 * upp} strokeDasharray={f.id === "PS" ? `${3 * upp} ${3 * upp}` : undefined}
                />
              ))}
              {lakes.map((d, k) => <path key={k} d={d} fill="#93c5fd" stroke="#60a5fa" strokeWidth={0.6 * upp} />)}
              {level.mode === "city" && level.cities.map((c) => {
                const [x, y] = proj.project(c.lon, c.lat);
                const isAns = ans && q && c.id === q.answer, isWrong = ans && !ans.ok && ans.picked === c.id;
                return (
                  <g key={c.id} data-city={c.id}>
                    <circle cx={x} cy={y} r={(isAns ? 8 : 6) * upp} fill={isAns ? "#16a34a" : isWrong ? "#ef4444" : "#2563eb"} stroke="#fff" strokeWidth={2 * upp} />
                    {(isAns || isWrong) && (
                      <text x={x - 10 * upp} y={y + 5 * upp} fontSize={16 * upp} fontWeight="800" textAnchor="end" fill="#1e293b" stroke="#fff" strokeWidth={3 * upp} paintOrder="stroke">{c.name}</text>
                    )}
                  </g>
                );
              })}
              {[showLabel, pickedLabel].filter(Boolean).map((f) => {
                const [x, y] = proj.project(f.lx, f.ly);
                return (
                  <text key={f.id} x={x} y={y} fontSize={16 * upp} fontWeight="800" textAnchor="middle" fill="#1e293b" stroke="#fff" strokeWidth={3 * upp} paintOrder="stroke">{f.name}</text>
                );
              })}
              </g>
            </svg>
          )}
        </section>
      </main>
      <canvas ref={confettiRef} className="fixed inset-0 pointer-events-none z-[60]" />
      <WinPopup
        info={winInfo}
        onNext={() => { if (curRef.current < LAST) loadLevel(curRef.current + 1); }}
        onStay={() => setWinInfo(null)}
      />
    </GameFrame>
  );
}
