// Shared UI pieces for the games in the "משחקים אינטראקטיביים" category
// (maze, sudoku, flags…): page frame, header with level buttons, win popup,
// confetti and a tiny localStorage progress helper. The turtle game predates
// this file and keeps its own copy.

import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export const card = "bg-white rounded-[20px] shadow-[0_6px_18px_rgba(43,45,66,.12)] p-3 [@media(max-height:640px)]:p-2 [@media(max-height:640px)]:rounded-2xl";
export const btn = "rounded-2xl px-4 py-2 font-extrabold text-white text-[17px] shadow-[0_4px_0_rgba(0,0,0,.18)] active:translate-y-[3px] active:shadow-[0_1px_0_rgba(0,0,0,.18)] transition whitespace-nowrap disabled:opacity-50 [@media(max-height:640px)]:text-[15px] [@media(max-height:640px)]:px-3 [@media(max-height:640px)]:py-1.5 [@media(max-height:640px)]:rounded-xl";

// Progress = { done: number of levels passed in order, ...extra }
export const loadProgress = (key) => {
  try { return { done: 0, ...JSON.parse(localStorage.getItem(key) || "{}") }; }
  catch { return { done: 0 }; }
};
export const saveProgress = (key, p) => {
  try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* storage full / private mode */ }
};

// Which level to open: ?level=N if unlocked, else the first unfinished one.
export const initialLevel = (searchParams, done, count) => {
  const q = parseInt(searchParams.get("level") || "", 10);
  if (q >= 1 && q <= done + 1 && q <= count) return q - 1;
  return Math.min(done, count - 1);
};

// Test hooks live on window (untyped).
export const testHooks = () => /** @type {any} */ (window);

export const WIN_TITLES = ["כל הכבוד!", "מדהים!", "אלופים!", "יופי של עבודה!", "וואו!"];

export const burstConfetti = (cf) => {
  if (!cf) return;
  const ctx = cf.getContext("2d");
  if (!ctx) return;
  cf.width = window.innerWidth;
  cf.height = window.innerHeight;
  const cols = ["#ff5d8f", "#ffd23f", "#3bb273", "#2fa4ff", "#7b5cff", "#ff8c42"];
  const parts = Array.from({ length: 160 }, () => ({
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
    if (++t < 220) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, cf.width, cf.height);
  };
  frame();
};

export function GameFrame({ theme, children }) {
  return (
    <div
      className={`h-[100dvh] overflow-hidden flex flex-col ${theme.pageBg} max-[759px]:h-auto max-[759px]:min-h-screen max-[759px]:overflow-visible`}
      dir="rtl"
    >
      {children}
    </div>
  );
}

// levels: [{ title }], progress: number passed, cur: index, onPick(i)
export function GameHeader({ theme, emoji, title, levels, progress, cur, onPick }) {
  const navigate = useNavigate();
  return (
    <header className={`flex-none bg-white/70 backdrop-blur-md border-b ${theme.borderSoft} flex items-center gap-3 px-4 py-1.5 [@media(max-height:640px)]:py-0.5 max-[759px]:flex-wrap`}>
      <button
        type="button"
        onClick={() => navigate("/games")}
        className="flex items-center gap-1.5 text-purple-500 hover:text-purple-700 text-sm font-medium transition-colors"
      >
        <ArrowRight className="w-4 h-4" />
        חזרה
      </button>
      <h1 className={`font-bold whitespace-nowrap text-xl [@media(max-height:640px)]:text-base ${theme.accentText}`}>
        <span className="inline-block animate-bounce [animation-duration:2.4s]">{emoji}</span> {title}
      </h1>
      <div id="levels" className="flex gap-1.5 flex-wrap justify-end ms-auto">
        {levels.map((lv, i) => (
          <button
            key={i}
            type="button"
            title={lv.title}
            disabled={i > progress}
            onClick={() => onPick(i)}
            className={`lvl w-9 h-9 [@media(max-height:640px)]:w-7 [@media(max-height:640px)]:h-7 [@media(max-height:640px)]:text-[13px] [@media(max-height:520px)]:w-[26px] [@media(max-height:520px)]:h-[26px] rounded-full font-extrabold text-white shadow-[0_3px_0_rgba(0,0,0,.15)] transition-transform disabled:cursor-not-allowed disabled:opacity-60 enabled:hover:scale-110 ${
              i < progress ? "bg-green-500" : i <= progress ? "bg-sky-500" : "bg-slate-300"
            } ${i === cur ? "ring-[3px] ring-yellow-400 scale-110" : ""}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </header>
  );
}

// info: { title, text, last } | null
export function WinPopup({ info, onNext, onStay, nextLabel = "לשלב הבא ⬅" }) {
  if (!info) return null;
  return (
    <div id="winPop" className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50">
      <div className="bg-white rounded-[26px] px-8 py-6 text-center max-w-sm shadow-2xl animate-in zoom-in-50 duration-300">
        <div className="text-6xl">🏆</div>
        <h3 className="text-3xl font-extrabold text-green-700 my-1">{info.title}</h3>
        <p className="text-lg mt-1.5 mb-4">{info.text}</p>
        {!info.last && (
          <button id="nextBtn" type="button" onClick={onNext} className={`${btn} bg-green-500 text-[19px]`}>
            {nextLabel}
          </button>
        )}
        <div className="mt-3">
          <button id="stayBtn" type="button" onClick={onStay} className={`${btn} bg-orange-400`}>
            להישאר כאן
          </button>
        </div>
      </div>
    </div>
  );
}
