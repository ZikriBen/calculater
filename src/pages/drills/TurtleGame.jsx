import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Lightbulb } from "lucide-react";
import { themeTokens, useStudent } from "@/lib/student";
import { TURTLE_LEVELS } from "@/lib/turtleLevels";
import {
  CANVAS_SIZE, compareDrawings, drawGrid, drawSegs, drawTurtle,
  finalState, levelStart, simulateOps, solToOps, startState,
} from "@/lib/turtleEngine";
import { blocksToOps, defineTurtleBlocks, toolboxFor } from "@/lib/turtleBlocks";

// "הצב המצייר" — learn to code by steering a drawing turtle with Hebrew Blockly
// blocks. Levels live in src/lib/turtleLevels.js. Progress and each level's
// blocks are kept in localStorage (same keys as the standalone version).

const PROGRESS_KEY = "turtle-he-progress";
const wsKey = (i) => `turtle-he-ws-${i}`;
const LAST = TURTLE_LEVELS.length - 1;
const WIN_TITLES = ["כל הכבוד!", "מדהים!", "אלופים!", "יופי של עבודה!", "וואו!"];

const loadProgress = () => {
  try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}").done || 0; }
  catch { return 0; }
};

// Lightweight confetti burst on a full-screen overlay canvas.
const burstConfetti = (cf) => {
  if (!cf) return;
  const ctx = cf.getContext("2d");
  if (!ctx) return;
  cf.width = window.innerWidth;
  cf.height = window.innerHeight;
  const cols = ["#ff5d8f", "#ffd23f", "#3bb273", "#2fa4ff", "#7b5cff", "#ff8c42"];
  const parts = Array.from({ length: 180 }, () => ({
    x: Math.random() * cf.width, y: -20 - Math.random() * cf.height * 0.5,
    vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4,
    r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
    w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
    c: cols[Math.floor(Math.random() * cols.length)],
  }));
  let t = 0;
  const frame = () => {
    ctx.clearRect(0, 0, cf.width, cf.height);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (++t < 240) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, cf.width, cf.height);
  };
  frame();
};

// Test hooks live on window (untyped).
const testHooks = () => /** @type {any} */ (window);

const speedPx = (v) => (v >= 10 ? 1e9 : 1.2 * Math.pow(1.75, v)); // px per frame
const speedDeg = (v) => (v >= 10 ? 1e9 : 3 * Math.pow(1.6, v));     // degrees per frame

let blocklyTheme = null;
const getTheme = (Blockly) => {
  if (!blocklyTheme) {
    blocklyTheme = Blockly.Theme.defineTheme("turtle-kids", {
      name: "turtle-kids",
      base: Blockly.Themes.Classic,
      fontStyle: { family: "Rubik, 'Varela Round', Arial, sans-serif", weight: "600", size: 14 },
      componentStyles: {
        workspaceBackgroundColour: "#fbfcff", flyoutBackgroundColour: "#eef3ff", flyoutOpacity: 1,
        scrollbarColour: "#c9d3ea", toolboxBackgroundColour: "#eef3ff",
      },
    });
  }
  return blocklyTheme;
};

export default function TurtleGame() {
  const navigate = useNavigate();
  useStudent();
  const theme = themeTokens();
  const [searchParams, setSearchParams] = useSearchParams();

  const [progress, setProgress] = useState(loadProgress);
  const [cur, setCur] = useState(() => {
    const done = loadProgress();
    const q = parseInt(searchParams.get("level") || "", 10);
    if (q >= 1 && q <= done + 1 && q <= TURTLE_LEVELS.length) return q - 1;
    return Math.min(done, LAST);
  });
  const [msg, setMsgState] = useState({ text: "", tone: "" });
  const [running, setRunning] = useState(false);
  const [winInfo, setWinInfo] = useState(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [speed, setSpeed] = useState(5);

  const blocklyAreaRef = useRef(null);
  const blocklyDivRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const confettiRef = useRef(null);
  const wsRef = useRef(null);
  const curRef = useRef(cur);
  const progressRef = useRef(progress);
  const speedRef = useRef(speed);
  const runningRef = useRef(false);
  const animTokenRef = useRef(0);
  const targetRef = useRef({ start: {}, segs: [] });
  const winTimerRef = useRef(null);
  const lastResultRef = useRef(null);

  const level = TURTLE_LEVELS[cur];
  const setMsg = (text, tone = "") => setMsgState({ text, tone });

  useEffect(() => {
    localStorage.removeItem("practice_context");
    localStorage.removeItem("exam_context");
  }, []);

  useEffect(() => { speedRef.current = speed; }, [speed]);

  const render = useCallback((segs, st) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawGrid(ctx);
    ctx.globalAlpha = 0.22;
    drawSegs(ctx, targetRef.current.segs, { width: 10 });
    ctx.globalAlpha = 1;
    drawSegs(ctx, segs);
    drawTurtle(ctx, st);
  }, []);

  const setIsRunning = (v) => { runningRef.current = v; setRunning(v); };

  const resetTurtle = useCallback(() => {
    clearTimeout(winTimerRef.current);
    setWinInfo(null);
    animTokenRef.current++;
    setIsRunning(false);
    wsRef.current?.highlightBlock(null);
    render([], startState(targetRef.current.start));
    setMsg("");
  }, [render]);

  const saveWs = useCallback(() => {
    const ws = wsRef.current;
    if (!ws) return;
    try {
      const Blockly = defineTurtleBlocks();
      localStorage.setItem(wsKey(curRef.current), JSON.stringify(Blockly.serialization.workspaces.save(ws)));
    } catch { /* storage full / private mode */ }
  }, []);

  const loadLevel = useCallback((i) => {
    const ws = wsRef.current;
    if (!ws) return;
    const Blockly = defineTurtleBlocks();
    saveWs();
    curRef.current = i;
    const lv = TURTLE_LEVELS[i];
    const start = levelStart(lv);
    targetRef.current = { start, segs: simulateOps(solToOps(lv.sol), start) };
    ws.updateToolbox(toolboxFor(lv));
    ws.clear();
    try {
      const saved = localStorage.getItem(wsKey(i));
      if (saved) Blockly.serialization.workspaces.load(JSON.parse(saved), ws);
    } catch { ws.clear(); }
    // drop blocks that are not offered in this level
    ws.getAllBlocks(false).forEach((b) => { if (!lv.tools.includes(b.type)) b.dispose(true); });
    setCur(i);
    setHintOpen(false);
    resetTurtle();
    setSearchParams({ level: String(i + 1) }, { replace: true });
  }, [resetTurtle, saveWs, setSearchParams]);

  const win = useCallback(() => {
    const i = curRef.current;
    if (i + 1 > progressRef.current) {
      progressRef.current = i + 1;
      setProgress(i + 1);
      try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ done: i + 1 })); } catch { /* ignore */ }
    }
    burstConfetti(confettiRef.current);
    const last = i + 1 >= LAST;
    const info = {
      title: WIN_TITLES[i % WIN_TITLES.length],
      text: last
        ? "סיימתם את כל השלבים! עכשיו מחכה לכם ציור חופשי 🎨"
        : `הצב צייר בדיוק את הציור. מוכנים לשלב ${i + 2}?`,
    };
    winTimerRef.current = setTimeout(() => setWinInfo(info), 500);
  }, []);

  const finish = useCallback((segs, used) => {
    setIsRunning(false);
    const lv = TURTLE_LEVELS[curRef.current];
    if (lv.free) {
      setMsg('איזה ציור יפה! 🎨 אפשר לשמור אותו בכפתור "שמור ציור"', "good");
      lastResultRef.current = { free: true };
      return;
    }
    const r = compareDrawings(segs, targetRef.current.segs);
    lastResultRef.current = r;
    if (!r.ok) { setMsg("כמעט! הציור עוד לא בדיוק כמו הציור החיוור. נסו לתקן 💪", "bad"); return; }
    if (lv.mustUse && !used.has(lv.mustUse)) {
      setMsg('הציור נכון! עכשיו נסו לעשות את זה עם הבלוק "חזור" 🔁', "bad"); r.ok = false; return;
    }
    if (lv.mustColor && !segs.every((s) => s.color === lv.mustColor)) {
      setMsg(lv.mustColorMsg || "הצורה מושלמת! אבל הצבע לא נכון 🎨", "bad"); r.ok = false; return;
    }
    setMsg("הצלחתם! 🎉", "good");
    win();
  }, [win]);

  const run = useCallback((instant) => {
    const ws = wsRef.current;
    if (!ws) return Promise.resolve();
    if (runningRef.current) { resetTurtle(); return Promise.resolve(); }
    const { start } = targetRef.current;
    const { ops, used } = blocksToOps(ws);
    if (!ops.length) { setMsg("גררו בלוקים לאזור העבודה כדי לתת לצב הוראות 🙂", "bad"); return Promise.resolve(); }
    setIsRunning(true);
    setMsg("הצב בדרך... 🐢");
    const token = ++animTokenRef.current;
    const st = startState(start);
    const segs = [];
    const finalSegs = simulateOps(ops, start);

    return new Promise((resolve) => {
      if (instant || speedPx(speedRef.current) > 1e8) {
        ws.highlightBlock(null);
        render(finalSegs, finalState(ops, start));
        finish(finalSegs, used);
        resolve();
        return;
      }
      let i = 0, prog = 0, curSeg = null, sx = 0, sy = 0, sh = 0;
      const step = () => {
        if (token !== animTokenRef.current) { resolve(); return; }
        let budget = 1; // one movement op per frame
        while (budget > 0 && i < ops.length) {
          const op = ops[i];
          if (op.id) ws.highlightBlock(op.id);
          if (op.t === "F") {
            const total = Math.abs(op.n), sgn = Math.sign(op.n) || 1, r = (st.h * Math.PI) / 180;
            if (prog === 0) {
              curSeg = st.pen ? { x1: st.x, y1: st.y, x2: st.x, y2: st.y, color: st.color, width: st.width } : null;
              if (curSeg) segs.push(curSeg);
              sx = st.x; sy = st.y;
            }
            prog = Math.min(total, prog + speedPx(speedRef.current));
            st.x = sx + Math.sin(r) * prog * sgn;
            st.y = sy - Math.cos(r) * prog * sgn;
            if (curSeg) { curSeg.x2 = st.x; curSeg.y2 = st.y; }
            if (prog >= total) { i++; prog = 0; }
            budget = 0;
          } else if (op.t === "T") {
            const total = Math.abs(op.n), sgn = Math.sign(op.n);
            if (prog === 0) sh = st.h;
            prog = Math.min(total, prog + speedDeg(speedRef.current));
            st.h = sh + prog * sgn;
            if (prog >= total) { i++; prog = 0; }
            budget = 0;
          } else {
            if (op.t === "U") st.pen = false;
            else if (op.t === "D") st.pen = true;
            else if (op.t === "C") st.color = op.c;
            else if (op.t === "W") st.width = op.n;
            i++;
          }
        }
        render(segs, st);
        if (i < ops.length) requestAnimationFrame(step);
        else { ws.highlightBlock(null); render(finalSegs, st); finish(finalSegs, used); resolve(); }
      };
      requestAnimationFrame(step);
    });
  }, [finish, render, resetTurtle]);

  // Keep the drawing square and as large as the stage allows; resize Blockly.
  const onResize = useCallback(() => {
    const stage = stageRef.current, canvas = canvasRef.current;
    if (stage && canvas) {
      const narrow = window.matchMedia("(max-width:759px)").matches;
      let size = narrow ? Math.min(stage.clientWidth, 420) : Math.min(stage.clientWidth, stage.clientHeight);
      size = Math.max(100, Math.floor(size));
      canvas.style.width = canvas.style.height = `${size}px`;
    }
    if (wsRef.current) defineTurtleBlocks().svgResize(wsRef.current);
  }, []);

  // Inject Blockly once.
  useEffect(() => {
    const Blockly = defineTurtleBlocks();
    const small = window.innerHeight < 620 || window.innerWidth < 1150;
    const ws = Blockly.inject(blocklyDivRef.current, {
      rtl: true,
      renderer: "zelos",
      media: "/blockly-media/",
      theme: getTheme(Blockly),
      toolbox: toolboxFor(TURTLE_LEVELS[curRef.current]),
      trashcan: true,
      sounds: true,
      move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: false, startScale: small ? 0.7 : 0.9, maxScale: 2, minScale: 0.4 },
      grid: { spacing: 24, length: 3, colour: "#e3e8f4", snap: true },
    });
    wsRef.current = ws;
    ws.addChangeListener((e) => { if (!e.isUiEvent) saveWs(); });

    window.addEventListener("resize", onResize);
    const ro = window.ResizeObserver ? new ResizeObserver(onResize) : null;
    ro?.observe(blocklyAreaRef.current);
    ro?.observe(stageRef.current);
    onResize();
    loadLevel(curRef.current);

    // Hooks for headless tests.
    testHooks().TurtleGame = {
      loadLevel: (i) => loadLevel(i),
      run: (instant) => run(instant),
      workspace: () => wsRef.current,
      loadBlocks: (json) => Blockly.serialization.workspaces.load(json, wsRef.current),
      lastResult: () => lastResultRef.current,
      levels: TURTLE_LEVELS,
      progress: () => progressRef.current,
    };

    return () => {
      saveWs();
      animTokenRef.current++;
      clearTimeout(winTimerRef.current);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      delete testHooks().TurtleGame;
      ws.dispose();
      wsRef.current = null;
    };
  }, []);

  // Hint text toggles the layout height on short screens.
  useEffect(() => { onResize(); }, [hintOpen, onResize]);

  const saveDrawing = () => {
    const c = document.createElement("canvas");
    c.width = c.height = CANVAS_SIZE;
    const x = c.getContext("2d");
    drawGrid(x);
    drawSegs(x, simulateOps(blocksToOps(wsRef.current).ops, targetRef.current.start));
    const a = document.createElement("a");
    a.download = "הציור-שלי.png";
    a.href = c.toDataURL("image/png");
    a.click();
  };

  const card = `bg-white rounded-[20px] shadow-[0_6px_18px_rgba(43,45,66,.12)] p-3 [@media(max-height:640px)]:p-2 [@media(max-height:640px)]:rounded-2xl`;
  const btn = `rounded-2xl px-4 py-2 font-extrabold text-white text-[17px] shadow-[0_4px_0_rgba(0,0,0,.18)] active:translate-y-[3px] active:shadow-[0_1px_0_rgba(0,0,0,.18)] transition whitespace-nowrap [@media(max-height:640px)]:text-[15px] [@media(max-height:640px)]:px-3 [@media(max-height:640px)]:py-1.5 [@media(max-height:640px)]:rounded-xl`;

  return (
    <div
      className={`h-[100dvh] overflow-hidden flex flex-col ${theme.pageBg} max-[759px]:h-auto max-[759px]:min-h-screen max-[759px]:overflow-visible`}
      dir="rtl"
    >
      <header className={`flex-none bg-white/70 backdrop-blur-md border-b ${theme.borderSoft} flex items-center gap-3 px-4 py-1.5 [@media(max-height:640px)]:py-0.5 max-[759px]:flex-wrap`}>
        <button
          onClick={() => navigate("/games")}
          className="flex items-center gap-1.5 text-purple-500 hover:text-purple-700 text-sm font-medium transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          חזרה
        </button>
        <h1 className={`font-bold whitespace-nowrap text-xl [@media(max-height:640px)]:text-base ${theme.accentText}`}>
          <span className="inline-block animate-bounce [animation-duration:2.4s]">🐢</span> הצב המצייר
        </h1>
        <div id="levels" className="flex gap-1.5 flex-wrap justify-end ms-auto">
          {TURTLE_LEVELS.map((lv, i) => (
            <button
              key={i}
              type="button"
              title={lv.title}
              disabled={i > progress}
              onClick={() => loadLevel(i)}
              className={`lvl w-9 h-9 [@media(max-height:640px)]:w-7 [@media(max-height:640px)]:h-7 [@media(max-height:640px)]:text-[13px] [@media(max-height:520px)]:w-[26px] [@media(max-height:520px)]:h-[26px] rounded-full font-extrabold text-white shadow-[0_3px_0_rgba(0,0,0,.15)] transition-transform disabled:cursor-not-allowed disabled:opacity-60 enabled:hover:scale-110 ${
                i < progress ? "bg-green-500" : i <= progress ? "bg-sky-500" : "bg-slate-300"
              } ${i === cur ? "ring-[3px] ring-yellow-400 scale-110" : ""}`}
            >
              {i === LAST ? "🎨" : i + 1}
            </button>
          ))}
        </div>
      </header>

      <main className={`flex-1 min-h-0 overflow-hidden grid grid-cols-[clamp(280px,34vw,500px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3 p-3 [@media(max-height:640px)]:gap-2 [@media(max-height:640px)]:p-2 max-[759px]:flex max-[759px]:flex-col max-[759px]:overflow-visible max-[759px]:flex-none`}>
        <section className={`flex flex-col gap-2.5 [@media(max-height:640px)]:gap-1.5 min-h-0 min-w-0`}>
          <div className={`${card} flex-none`}>
            <h2 className={`font-bold text-lg [@media(max-height:640px)]:text-base mb-1 ${theme.accentText}`}>
              {level.title}{" "}
              <button
                id="hintBtn"
                type="button"
                aria-label="רמז"
                title="רמז"
                onClick={() => setHintOpen((v) => !v)}
                className={`hidden [@media(max-height:640px)]:inline-flex items-center justify-center w-7 h-7 rounded-full bg-violet-50 align-middle`}
              >
                <Lightbulb className="w-4 h-4 text-yellow-500" />
              </button>
            </h2>
            <p className={`text-base leading-snug [@media(max-height:640px)]:text-sm [@media(max-height:520px)]:text-[13px]`}>{level.text}</p>
            <div className={`mt-1.5 text-sm text-slate-500 bg-violet-50 rounded-xl px-2.5 py-1 ${hintOpen ? "" : `[@media(max-height:640px)]:hidden`}`}>
              {level.hint}
            </div>
          </div>

          <div className={`${card} flex-1 min-h-0 overflow-hidden flex flex-col gap-2 items-center max-[759px]:flex-none max-[759px]:overflow-visible`}>
            <div ref={stageRef} id="stage" className="flex-1 min-h-0 w-full overflow-hidden flex items-center justify-center relative max-[759px]:flex-none">
              <canvas
                ref={canvasRef}
                id="display"
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className={`block w-[300px] h-[300px] rounded-2xl border-[3px] border-slate-100 bg-white [@media(max-height:640px)]:border-2`}
              />
              {msg.text && (
                <div
                  id="msg"
                  className={`absolute bottom-2 left-1/2 -translate-x-1/2 max-w-[94%] text-center text-[15px] [@media(max-height:640px)]:text-[13px] font-semibold px-3 py-1 rounded-2xl bg-white/90 shadow pointer-events-none ${
                    msg.tone === "bad" ? "text-orange-700" : msg.tone === "good" ? "text-green-700" : ""
                  }`}
                >
                  {msg.text}
                </div>
              )}
            </div>
            <div className="flex-none flex gap-2 flex-wrap items-center justify-center">
              <button
                id="runBtn"
                type="button"
                onClick={() => run(false)}
                className={`${btn} ${running ? "bg-pink-500" : "bg-green-500"} text-[19px]`}
              >
                {running ? "■ עצור" : "▶ הפעל את הצב"}
              </button>
              <button id="resetBtn" type="button" onClick={resetTurtle} className={`${btn} bg-orange-400`}>
                ↺ מההתחלה
              </button>
              {level.free && (
                <button id="saveBtn" type="button" onClick={saveDrawing} className={`${btn} bg-violet-500`}>
                  💾 שמור ציור
                </button>
              )}
              <div className={`flex items-center gap-2 text-[17px] [@media(max-height:640px)]:text-sm [@media(max-height:640px)]:gap-1`}>
                🐌
                <input
                  id="speed"
                  type="range"
                  min="1"
                  max="10"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  aria-label="מהירות"
                  className={`w-28 [@media(max-height:640px)]:w-20 accent-green-500`}
                />
                🐇
              </div>
            </div>
          </div>
        </section>

        <section
          ref={blocklyAreaRef}
          id="blocklyArea"
          className={`${card} !p-0 relative min-h-0 min-w-0 overflow-hidden max-[759px]:h-[70vh] max-[759px]:flex-none`}
        >
          <div ref={blocklyDivRef} className={`absolute inset-0 rounded-[20px] [@media(max-height:640px)]:rounded-2xl overflow-hidden`} />
        </section>
      </main>

      <canvas ref={confettiRef} id="confetti" className="fixed inset-0 pointer-events-none z-[60]" />

      {winInfo && (
        <div id="winPop" className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50">
          <div className="bg-white rounded-[26px] px-8 py-6 text-center max-w-sm shadow-2xl animate-in zoom-in-50 duration-300">
            <div className="text-6xl">🏆</div>
            <h3 className="text-3xl font-extrabold text-green-700 my-1">{winInfo.title}</h3>
            <p className="text-lg mt-1.5 mb-4">{winInfo.text}</p>
            <button
              id="nextBtn"
              type="button"
              onClick={() => { setWinInfo(null); if (curRef.current < LAST) loadLevel(curRef.current + 1); }}
              className={`${btn} bg-green-500 text-[19px]`}
            >
              לשלב הבא ⬅
            </button>
            <div className="mt-3">
              <button id="stayBtn" type="button" onClick={() => setWinInfo(null)} className={`${btn} bg-orange-400`}>
                להישאר כאן
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
