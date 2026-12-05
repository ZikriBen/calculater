import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Lightbulb } from "lucide-react";
import { themeTokens, useStudent } from "@/lib/student";
import { MAZE_LEVELS } from "@/lib/mazeLevels";
import { drawMaze, parseMap, runProgram } from "@/lib/mazeEngine";
import { blocksToProgram, defineMazeBlocks, solToBlocks, toolboxFor } from "@/lib/mazeBlocks";
import {
  GameFrame, GameHeader, WinPopup, WIN_TITLES, btn, burstConfetti, card,
  initialLevel, loadProgress, saveProgress, testHooks,
} from "@/components/games/GameShell";

// "מבוך הרובוט" — conditions and loops with Hebrew Blockly blocks. Levels live
// in src/lib/mazeLevels.js, the interpreter + drawing in src/lib/mazeEngine.js.
// Progress and each level's blocks are kept in localStorage.

const PROGRESS_KEY = "maze-he-progress";
const wsKey = (i) => `maze-he-ws-${i}`;
const LAST = MAZE_LEVELS.length - 1;
const BOARD = 480; // canvas resolution

const frameMs = (v) => (v >= 10 ? 0 : Math.round(520 / Math.pow(1.35, v)));

let blocklyTheme = null;
const getTheme = (Blockly) => {
  if (!blocklyTheme) {
    blocklyTheme = Blockly.Theme.defineTheme("maze-kids", {
      name: "maze-kids",
      base: Blockly.Themes.Classic,
      fontStyle: { family: "Rubik, 'Varela Round', Arial, sans-serif", weight: "600", size: 14 },
      componentStyles: {
        workspaceBackgroundColour: "#fbfcff", flyoutBackgroundColour: "#eaf7ee", flyoutOpacity: 1,
        scrollbarColour: "#c9d3ea", toolboxBackgroundColour: "#eaf7ee",
      },
    });
  }
  return blocklyTheme;
};

export default function MazeGame() {
  useStudent();
  const theme = themeTokens();
  const [searchParams, setSearchParams] = useSearchParams();

  const [progress, setProgress] = useState(() => loadProgress(PROGRESS_KEY).done);
  const [cur, setCur] = useState(() => initialLevel(searchParams, loadProgress(PROGRESS_KEY).done, MAZE_LEVELS.length));
  const [msg, setMsgState] = useState({ text: "", tone: "" });
  const [running, setRunning] = useState(false);
  const [winInfo, setWinInfo] = useState(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [speed, setSpeed] = useState(5);
  const [capacity, setCapacity] = useState(Infinity);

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
  const mapRef = useRef(parseMap(MAZE_LEVELS[cur]));
  const winTimerRef = useRef(null);
  const lastResultRef = useRef(null);
  const loadedRef = useRef(false); // a level's blocks are in the workspace

  const level = MAZE_LEVELS[cur];
  const setMsg = (text, tone = "") => setMsgState({ text, tone });

  useEffect(() => { speedRef.current = speed; }, [speed]);

  const render = useCallback((bot) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawMaze(ctx, mapRef.current, bot, BOARD);
  }, []);

  const startBot = () => ({ x: mapRef.current.start.x, y: mapRef.current.start.y, dir: mapRef.current.dir });
  const setIsRunning = (v) => { runningRef.current = v; setRunning(v); };

  const resetBot = useCallback(() => {
    clearTimeout(winTimerRef.current);
    setWinInfo(null);
    animTokenRef.current++;
    setIsRunning(false);
    wsRef.current?.highlightBlock(null);
    render(startBot());
    setMsg("");
  }, [render]);

  const updateCapacity = () => {
    const ws = wsRef.current;
    if (ws) setCapacity(ws.remainingCapacity());
  };

  const saveWs = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || !loadedRef.current) return;
    try {
      const Blockly = defineMazeBlocks();
      localStorage.setItem(wsKey(curRef.current), JSON.stringify(Blockly.serialization.workspaces.save(ws)));
    } catch { /* storage full / private mode */ }
  }, []);

  const loadLevel = useCallback((i) => {
    const ws = wsRef.current;
    if (!ws) return;
    const Blockly = defineMazeBlocks();
    saveWs();
    loadedRef.current = false;
    curRef.current = i;
    const lv = MAZE_LEVELS[i];
    mapRef.current = parseMap(lv);
    ws.options.maxBlocks = lv.maxBlocks;
    ws.updateToolbox(toolboxFor(lv));
    ws.clear();
    try {
      const saved = localStorage.getItem(wsKey(i));
      if (saved) Blockly.serialization.workspaces.load(JSON.parse(saved), ws);
    } catch { ws.clear(); }
    ws.getAllBlocks(false).forEach((b) => { if (!lv.tools.includes(b.type)) b.dispose(true); });
    loadedRef.current = true;
    setCur(i);
    setHintOpen(false);
    updateCapacity();
    resetBot();
    setSearchParams({ level: String(i + 1) }, { replace: true });
  }, [resetBot, saveWs, setSearchParams]);

  const win = useCallback(() => {
    const i = curRef.current;
    if (i + 1 > progressRef.current) {
      progressRef.current = i + 1;
      setProgress(i + 1);
      saveProgress(PROGRESS_KEY, { done: i + 1 });
    }
    burstConfetti(confettiRef.current);
    const last = i >= LAST;
    winTimerRef.current = setTimeout(() => setWinInfo({
      title: WIN_TITLES[i % WIN_TITLES.length],
      text: last ? "פתרתם את כל המבוכים! אתם מתכנתים אמיתיים 🤖" : `בוטי הגיע לסוללה! מוכנים לשלב ${i + 2}?`,
      last,
    }), 500);
  }, []);

  const finish = useCallback((result) => {
    setIsRunning(false);
    wsRef.current?.highlightBlock(null);
    lastResultRef.current = { result, ok: result === "goal" };
    if (result === "goal") { setMsg("הצלחתם! 🎉 בוטי הגיע לסוללה", "good"); win(); }
    else if (result === "wall") setMsg("אוי! בוטי נתקע בשיח 🌳 נסו לתקן את התוכנית", "bad");
    else if (result === "timeout") setMsg("בוטי מסתובב בלי סוף... אולי חסר \"קדימה\" בלולאה? 🔁", "bad");
    else setMsg("התוכנית נגמרה, אבל בוטי עוד לא הגיע לסוללה 🔋", "bad");
  }, [win]);

  const run = useCallback((instant) => {
    const ws = wsRef.current;
    if (!ws) return Promise.resolve();
    if (runningRef.current) { resetBot(); return Promise.resolve(); }
    const { program, tops } = blocksToProgram(ws);
    if (!program.length) { setMsg("גררו בלוקים לאזור העבודה כדי לתת לבוטי הוראות 🙂", "bad"); return Promise.resolve(); }
    if (tops > 1) { setMsg("חברו את כל הבלוקים לשרשרת אחת 🔗", "bad"); lastResultRef.current = { result: "tops", ok: false }; return Promise.resolve(); }
    const { result, frames } = runProgram(MAZE_LEVELS[curRef.current], program);
    setIsRunning(true);
    setMsg("בוטי בדרך... 🤖");
    const token = ++animTokenRef.current;
    const ms = instant ? 0 : frameMs(speedRef.current);
    return new Promise((resolve) => {
      if (!ms) {
        const lastF = frames[frames.length - 1];
        render(lastF ? { x: lastF.x, y: lastF.y, dir: lastF.dir } : startBot());
        finish(result);
        resolve();
        return;
      }
      let i = 0, t0 = performance.now();
      let from = startBot();
      const step = (now) => {
        if (token !== animTokenRef.current) { resolve(); return; }
        if (i >= frames.length) { finish(result); resolve(); return; }
        const f = frames[i];
        if (f.id) ws.highlightBlock(f.id);
        const dur = f.a === "look" ? ms * 0.4 : ms;
        const k = Math.min(1, (now - t0) / dur);
        if (f.a === "F") render({ x: from.x + (f.x - from.x) * k, y: from.y + (f.y - from.y) * k, dir: f.dir });
        else if (f.a === "L" || f.a === "R") {
          const d0 = from.dir, d1 = f.a === "L" ? d0 - 1 : d0 + 1;
          render({ x: f.x, y: f.y, dir: d0 + (d1 - d0) * k });
        } else if (f.a === "bump") render({ x: f.x, y: f.y, dir: f.dir, bump: k });
        else render({ x: f.x, y: f.y, dir: from.dir });
        if (k >= 1) { from = { x: f.x, y: f.y, dir: f.dir }; i++; t0 = now; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, [finish, render, resetBot]);

  const onResize = useCallback(() => {
    const stage = stageRef.current, canvas = canvasRef.current;
    if (stage && canvas) {
      const narrow = window.matchMedia("(max-width:759px)").matches;
      let size = narrow ? Math.min(stage.clientWidth, 420) : Math.min(stage.clientWidth, stage.clientHeight);
      size = Math.max(100, Math.floor(size));
      canvas.style.width = canvas.style.height = `${size}px`;
    }
    if (wsRef.current) defineMazeBlocks().svgResize(wsRef.current);
  }, []);

  useEffect(() => {
    const Blockly = defineMazeBlocks();
    const small = window.innerHeight < 620 || window.innerWidth < 1150;
    const ws = Blockly.inject(blocklyDivRef.current, {
      rtl: true,
      renderer: "zelos",
      media: "/blockly-media/",
      theme: getTheme(Blockly),
      toolbox: toolboxFor(MAZE_LEVELS[curRef.current]),
      maxBlocks: MAZE_LEVELS[curRef.current].maxBlocks,
      trashcan: true,
      sounds: true,
      move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: false, startScale: small ? 0.7 : 0.9, maxScale: 2, minScale: 0.4 },
      grid: { spacing: 24, length: 3, colour: "#e3e8f4", snap: true },
    });
    wsRef.current = ws;
    ws.addChangeListener((e) => { if (!e.isUiEvent) { saveWs(); updateCapacity(); } });

    window.addEventListener("resize", onResize);
    const ro = window.ResizeObserver ? new ResizeObserver(onResize) : null;
    ro?.observe(blocklyAreaRef.current);
    ro?.observe(stageRef.current);
    onResize();
    loadLevel(curRef.current);

    testHooks().MazeGame = {
      loadLevel: (i) => loadLevel(i),
      run: (instant) => run(instant),
      workspace: () => wsRef.current,
      loadSol: (sol) => {
        wsRef.current.clear();
        const top = solToBlocks(sol); top.x = 20; top.y = 20;
        Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [top] } }, wsRef.current);
      },
      lastResult: () => lastResultRef.current,
      levels: MAZE_LEVELS,
      progress: () => progressRef.current,
      capacity: () => wsRef.current.remainingCapacity(),
    };

    return () => {
      saveWs();
      animTokenRef.current++;
      clearTimeout(winTimerRef.current);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      delete testHooks().MazeGame;
      ws.dispose();
      wsRef.current = null;
    };
  }, []);

  useEffect(() => { onResize(); }, [hintOpen, onResize]);

  return (
    <GameFrame theme={theme}>
      <GameHeader theme={theme} emoji="🤖" title="מבוך הרובוט" levels={MAZE_LEVELS} progress={progress} cur={cur} onPick={loadLevel} />

      <main className="flex-1 min-h-0 overflow-hidden grid grid-cols-[clamp(280px,34vw,500px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3 p-3 [@media(max-height:640px)]:gap-2 [@media(max-height:640px)]:p-2 max-[759px]:flex max-[759px]:flex-col max-[759px]:overflow-visible max-[759px]:flex-none">
        <section className="flex flex-col gap-2.5 [@media(max-height:640px)]:gap-1.5 min-h-0 min-w-0">
          <div className={`${card} flex-none`}>
            <h2 className={`font-bold text-lg [@media(max-height:640px)]:text-base mb-1 ${theme.accentText}`}>
              {level.title}{" "}
              <button
                id="hintBtn" type="button" aria-label="רמז" title="רמז"
                onClick={() => setHintOpen((v) => !v)}
                className="hidden [@media(max-height:640px)]:inline-flex items-center justify-center w-7 h-7 rounded-full bg-violet-50 align-middle"
              >
                <Lightbulb className="w-4 h-4 text-yellow-500" />
              </button>
            </h2>
            <p className="text-base leading-snug [@media(max-height:640px)]:text-sm [@media(max-height:520px)]:text-[13px]">{level.text}</p>
            <div className={`mt-1.5 text-sm text-slate-500 bg-violet-50 rounded-xl px-2.5 py-1 ${hintOpen ? "" : "[@media(max-height:640px)]:hidden"}`}>
              {level.hint}
            </div>
          </div>

          <div className={`${card} flex-1 min-h-0 overflow-hidden flex flex-col gap-2 items-center max-[759px]:flex-none max-[759px]:overflow-visible`}>
            <div ref={stageRef} id="stage" className="flex-1 min-h-0 w-full overflow-hidden flex items-center justify-center relative max-[759px]:flex-none">
              <canvas
                ref={canvasRef} id="display" width={BOARD} height={BOARD}
                className="block w-[300px] h-[300px] rounded-2xl border-[3px] border-slate-100 bg-white [@media(max-height:640px)]:border-2"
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
              <button id="runBtn" type="button" onClick={() => run(false)} className={`${btn} ${running ? "bg-pink-500" : "bg-green-500"} text-[19px]`}>
                {running ? "■ עצור" : "▶ הפעל את בוטי"}
              </button>
              <button id="resetBtn" type="button" onClick={resetBot} className={`${btn} bg-orange-400`}>↺ מההתחלה</button>
              <div className="flex items-center gap-2 text-[17px] [@media(max-height:640px)]:text-sm [@media(max-height:640px)]:gap-1">
                🐌
                <input
                  id="speed" type="range" min="1" max="10" value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  aria-label="מהירות"
                  className="w-24 [@media(max-height:640px)]:w-16 accent-green-500"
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
          <div ref={blocklyDivRef} className="absolute inset-0 rounded-[20px] [@media(max-height:640px)]:rounded-2xl overflow-hidden" />
          {Number.isFinite(capacity) && (
            <div
              id="capacity"
              className={`absolute top-2 left-2 z-10 text-sm font-bold px-3 py-1 rounded-full shadow pointer-events-none ${capacity > 0 ? "bg-sky-100 text-sky-800" : "bg-orange-100 text-orange-800"}`}
            >
              {capacity > 0 ? `נשארו ${capacity} בלוקים` : "אין יותר בלוקים — מחקו אחד כדי להוסיף"}
            </div>
          )}
        </section>
      </main>

      <canvas ref={confettiRef} className="fixed inset-0 pointer-events-none z-[60]" />
      <WinPopup
        info={winInfo}
        onNext={() => { setWinInfo(null); if (curRef.current < LAST) loadLevel(curRef.current + 1); }}
        onStay={() => setWinInfo(null)}
      />
    </GameFrame>
  );
}
