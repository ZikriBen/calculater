import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Lightbulb } from "lucide-react";
import { themeTokens, useStudent } from "@/lib/student";
import { MUSIC_LEVELS } from "@/lib/musicLevels";
import { compareNotes, drawRoll, runProgram, solToProgram } from "@/lib/musicEngine";
import { blocksToProgram, defineMusicBlocks, pitchName, solToBlocks, starterBlocks, toolboxFor } from "@/lib/musicBlocks";
import { playEvents } from "@/lib/musicAudio";
import {
  GameFrame, GameHeader, WinPopup, WIN_TITLES, btn, burstConfetti, card,
  initialLevel, loadProgress, saveProgress, testHooks,
} from "@/components/games/GameShell";

// "המלחין הקטן" — functions with Hebrew Blockly music blocks, played with a
// WebAudio synth. Levels: src/lib/musicLevels.js, engine + piano roll:
// src/lib/musicEngine.js. Progress and each level's blocks are in localStorage.

const PROGRESS_KEY = "music-he-progress";
const wsKey = (i) => `music-he-ws-${i}`;
const LAST = MUSIC_LEVELS.length - 1;
const eighthSec = (v) => 0.34 * Math.pow(0.87, v); // speed slider → tempo

let blocklyTheme = null;
const getTheme = (Blockly) => {
  if (!blocklyTheme) {
    blocklyTheme = Blockly.Theme.defineTheme("music-kids", {
      name: "music-kids",
      base: Blockly.Themes.Classic,
      fontStyle: { family: "Rubik, 'Varela Round', Arial, sans-serif", weight: "600", size: 14 },
      componentStyles: {
        workspaceBackgroundColour: "#fbfcff", flyoutBackgroundColour: "#fff1f6", flyoutOpacity: 1,
        scrollbarColour: "#c9d3ea", toolboxBackgroundColour: "#fff1f6",
      },
    });
  }
  return blocklyTheme;
};

export default function MusicGame() {
  useStudent();
  const theme = themeTokens();
  const [searchParams, setSearchParams] = useSearchParams();
  const [progress, setProgress] = useState(() => loadProgress(PROGRESS_KEY).done);
  const [cur, setCur] = useState(() => initialLevel(searchParams, loadProgress(PROGRESS_KEY).done, MUSIC_LEVELS.length));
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
  const targetRef = useRef([]);
  const lastDrawRef = useRef({ played: [], opts: {} });
  const winTimerRef = useRef(null);
  const audioRef = useRef(null);
  const lastResultRef = useRef(null);
  const loadedRef = useRef(false);

  const level = MUSIC_LEVELS[cur];
  const setMsg = (text, tone = "") => setMsgState({ text, tone });
  useEffect(() => { speedRef.current = speed; }, [speed]);

  const render = useCallback((played, opts = {}) => {
    lastDrawRef.current = { played, opts };
    const c = canvasRef.current, ctx = c?.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRoll(ctx, c.width / dpr, c.height / dpr, targetRef.current, played, opts);
  }, []);

  const setIsRunning = (v) => { runningRef.current = v; setRunning(v); };
  const stopAudio = () => { audioRef.current?.stop(); audioRef.current = null; };

  const resetSong = useCallback(() => {
    clearTimeout(winTimerRef.current);
    setWinInfo(null);
    animTokenRef.current++;
    stopAudio();
    setIsRunning(false);
    wsRef.current?.highlightBlock(null);
    render([]);
    setMsg("");
  }, [render]);

  const updateCapacity = () => { if (wsRef.current) setCapacity(wsRef.current.remainingCapacity()); };

  const saveWs = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || !loadedRef.current) return;
    try {
      const Blockly = defineMusicBlocks();
      localStorage.setItem(wsKey(curRef.current), JSON.stringify(Blockly.serialization.workspaces.save(ws)));
    } catch { /* storage full / private mode */ }
  }, []);

  const loadLevel = useCallback((i) => {
    const ws = wsRef.current;
    if (!ws) return;
    const Blockly = defineMusicBlocks();
    saveWs();
    loadedRef.current = false;
    curRef.current = i;
    const lv = MUSIC_LEVELS[i];
    targetRef.current = lv.free ? [] : runProgram(solToProgram(lv.sol)).events;
    ws.options.maxBlocks = lv.maxBlocks;
    ws.updateToolbox(toolboxFor(lv));
    ws.clear();
    try {
      const saved = localStorage.getItem(wsKey(i));
      Blockly.serialization.workspaces.load(saved ? JSON.parse(saved) : starterBlocks(), ws);
    } catch { ws.clear(); }
    const allowed = new Set(["mu_start", ...lv.tools]);
    ws.getAllBlocks(false).forEach((b) => { if (!allowed.has(b.type)) b.dispose(true); });
    if (!ws.getAllBlocks(false).length) Blockly.serialization.workspaces.load(starterBlocks(), ws);
    loadedRef.current = true;
    setCur(i);
    setHintOpen(false);
    updateCapacity();
    resetSong();
    setSearchParams({ level: String(i + 1) }, { replace: true });
  }, [resetSong, saveWs, setSearchParams]);

  const win = useCallback(() => {
    const i = curRef.current;
    if (i + 1 > progressRef.current) {
      progressRef.current = i + 1;
      setProgress(i + 1);
      saveProgress(PROGRESS_KEY, { done: i + 1 });
    }
    burstConfetti(confettiRef.current);
    const last = i + 1 >= LAST;
    winTimerRef.current = setTimeout(() => setWinInfo({
      title: WIN_TITLES[i % WIN_TITLES.length],
      text: last ? "סיימתם את כל השלבים! עכשיו מחכה לכם הלחנה חופשית 🎼" : `ניגנתם בדיוק את המנגינה. מוכנים לשלב ${i + 2}?`,
      last: i >= LAST,
    }), 500);
  }, []);

  const finish = useCallback((events, used) => {
    setIsRunning(false);
    wsRef.current?.highlightBlock(null);
    const lv = MUSIC_LEVELS[curRef.current];
    if (lv.free) { lastResultRef.current = { free: true, ok: true }; setMsg("איזו מנגינה יפה! 🎶", "good"); render(events); return; }
    const r = compareNotes(events, targetRef.current);
    lastResultRef.current = r;
    if (!r.ok) {
      const wrong = r.reason === "missing" ? targetRef.current[r.index] : events[r.index];
      render(events, { wrong });
      const n = r.index + 1;
      setMsg(r.reason === "missing" ? `כמעט! חסרים תווים מהתו ה-${n} 🎵`
        : r.reason === "extra" ? "יש יותר תווים ממה שצריך — מחקו את המיותרים ✂️"
        : r.reason === "pitch" ? `התו ה-${n} (${pitchName(wrong.p)}) לא נכון — סימנו אותו באדום`
        : r.reason === "duration" ? `האורך של התו ה-${n} לא נכון ⏱️`
        : `התו ה-${n} מתחיל בזמן הלא נכון ⏱️`, "bad");
      return;
    }
    if (lv.mustUse && !used.has(lv.mustUse)) { r.ok = false; setMsg('המנגינה נכונה! עכשיו נסו עם "מנגינה" ו"נגן מנגינה" 🎼', "bad"); return; }
    setMsg("בדיוק כמו המנגינה! 🎉", "good");
    win();
  }, [render, win]);

  const run = useCallback((instant) => {
    const ws = wsRef.current;
    if (!ws) return Promise.resolve();
    if (runningRef.current) { resetSong(); return Promise.resolve(); }
    const { program, loose, used } = blocksToProgram(ws);
    if (!program.voices.length) { setMsg('צריך בלוק "כשלוחצים על נגן" כדי להתחיל 🏁', "bad"); lastResultRef.current = { ok: false, reason: "nostart" }; return Promise.resolve(); }
    if (loose) { setMsg('יש בלוקים שלא מחוברים — חברו אותם ל"כשלוחצים על נגן" או ל"מנגינה" 🔗', "bad"); lastResultRef.current = { ok: false, reason: "loose" }; return Promise.resolve(); }
    const { events, rests, length, error } = runProgram(program);
    if (error) {
      setMsg(error === "missing" ? "ניגנתם מנגינה שעוד לא הגדרתם 🎼" : error === "recursion" ? "מנגינה לא יכולה לנגן את עצמה 🌀" : "המנגינה ארוכה מדי 😅", "bad");
      lastResultRef.current = { ok: false, reason: error };
      return Promise.resolve();
    }
    if (!events.length && !MUSIC_LEVELS[curRef.current].free) { setMsg("גררו תווים מתחת ל\"כשלוחצים על נגן\" 🎵", "bad"); lastResultRef.current = { ok: false, reason: "empty" }; return Promise.resolve(); }
    setIsRunning(true);
    setMsg("מנגנים... 🎶");
    const token = ++animTokenRef.current;
    return new Promise((resolve) => {
      if (instant) { render(events); finish(events, used); resolve(); return; }
      const sec = eighthSec(speedRef.current);
      const audio = playEvents(events, sec);
      audioRef.current = audio;
      const t0 = performance.now() + (audio ? 80 : 0);
      const marks = [...events, ...rests].filter((e) => e.id).sort((a, b) => a.t0 - b.t0);
      let mi = 0;
      const step = () => {
        if (token !== animTokenRef.current) { resolve(); return; }
        const t = Math.max(0, (performance.now() - t0) / 1000 / sec);
        while (mi < marks.length && marks[mi].t0 <= t) { ws.highlightBlock(marks[mi].id); mi++; }
        render(events, { upto: t, length });
        if (t >= length) { audioRef.current = null; finish(events, used); resolve(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, [finish, render, resetSong]);

  const onResize = useCallback(() => {
    const stage = stageRef.current, c = canvasRef.current;
    if (stage && c) {
      const narrow = window.matchMedia("(max-width:759px)").matches;
      const w = Math.max(160, Math.floor(stage.clientWidth));
      const h = Math.max(140, Math.floor(narrow ? Math.min(300, w * 0.7) : stage.clientHeight));
      const dpr = window.devicePixelRatio || 1;
      c.style.width = `${w}px`; c.style.height = `${h}px`;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      render(lastDrawRef.current.played, lastDrawRef.current.opts);
    }
    if (wsRef.current) defineMusicBlocks().svgResize(wsRef.current);
  }, [render]);

  useEffect(() => {
    const Blockly = defineMusicBlocks();
    const small = window.innerHeight < 620 || window.innerWidth < 1150;
    const ws = Blockly.inject(blocklyDivRef.current, {
      rtl: true,
      renderer: "zelos",
      media: "/blockly-media/",
      theme: getTheme(Blockly),
      toolbox: toolboxFor(MUSIC_LEVELS[curRef.current]),
      maxBlocks: MUSIC_LEVELS[curRef.current].maxBlocks,
      trashcan: true,
      sounds: true,
      move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: false, startScale: small ? 0.65 : 0.85, maxScale: 2, minScale: 0.3 },
      grid: { spacing: 24, length: 3, colour: "#e3e8f4", snap: true },
    });
    wsRef.current = ws;
    ws.addChangeListener((e) => { if (!e.isUiEvent) { saveWs(); updateCapacity(); } });
    window.addEventListener("resize", onResize);
    const ro = window.ResizeObserver ? new ResizeObserver(onResize) : null;
    ro?.observe(blocklyAreaRef.current);
    ro?.observe(stageRef.current);
    loadLevel(curRef.current);
    onResize();

    testHooks().MusicGame = {
      loadLevel: (i) => loadLevel(i),
      run: (instant) => run(instant),
      workspace: () => wsRef.current,
      loadSol: (sol) => { wsRef.current.clear(); Blockly.serialization.workspaces.load(solToBlocks(sol), wsRef.current); },
      lastResult: () => lastResultRef.current,
      levels: MUSIC_LEVELS,
      progress: () => progressRef.current,
      capacity: () => wsRef.current.remainingCapacity(),
      target: () => targetRef.current,
    };
    return () => {
      saveWs();
      animTokenRef.current++;
      stopAudio();
      clearTimeout(winTimerRef.current);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      delete testHooks().MusicGame;
      ws.dispose();
      wsRef.current = null;
    };
  }, []);

  useEffect(() => { onResize(); }, [hintOpen, onResize]);

  return (
    <GameFrame theme={theme}>
      <GameHeader theme={theme} emoji="🎵" title="המלחין הקטן" levels={MUSIC_LEVELS} progress={progress} cur={cur} onPick={loadLevel} />
      <main className="flex-1 min-h-0 overflow-hidden grid grid-cols-[clamp(300px,38vw,560px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3 p-3 [@media(max-height:640px)]:gap-2 [@media(max-height:640px)]:p-2 max-[759px]:flex max-[759px]:flex-col max-[759px]:overflow-visible max-[759px]:flex-none">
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
            <div ref={stageRef} id="stage" className="flex-1 min-h-0 w-full overflow-hidden relative max-[759px]:flex-none">
              <canvas ref={canvasRef} id="display" className="block rounded-xl border-2 border-slate-100" style={{ width: 300, height: 200 }} />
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
                {running ? "■ עצור" : "▶ נגן"}
              </button>
              <button id="resetBtn" type="button" onClick={resetSong} className={`${btn} bg-orange-400`}>↺ מההתחלה</button>
              <div className="flex items-center gap-2 text-[17px] [@media(max-height:640px)]:text-sm [@media(max-height:640px)]:gap-1">
                🐢
                <input
                  id="speed" type="range" min="1" max="10" value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  aria-label="קצב"
                  className="w-24 [@media(max-height:640px)]:w-16 accent-pink-500"
                />
                🐇
              </div>
            </div>
          </div>
        </section>
        <section
          ref={blocklyAreaRef} id="blocklyArea"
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
