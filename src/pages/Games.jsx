import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { themeTokens, useStudent } from "@/lib/student";
import { gameDrills } from "@/lib/drillModes";
import { GAMES_CATEGORY } from "@/lib/games";

// Hub for the "משחקים אינטראקטיביים" category: one card per game drill.
export default function Games() {
  const navigate = useNavigate();
  useStudent();
  const theme = themeTokens();
  const games = gameDrills();

  return (
    <div className={`min-h-screen ${theme.pageBg} flex flex-col`} dir="rtl">
      <header className="bg-white/70 backdrop-blur-md border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-1.5 text-fuchsia-500 hover:text-fuchsia-700 text-sm font-medium transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            חזרה
          </button>
          <h1 className="font-bold text-lg text-fuchsia-700">{GAMES_CATEGORY.name} {GAMES_CATEGORY.emoji}</h1>
          <div className="w-12" />
        </div>
      </header>

      <main className="flex-1 px-4 py-8 max-w-3xl mx-auto w-full">
        <p className="text-center text-sm text-gray-500 mb-6">{GAMES_CATEGORY.blurb}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {games.map((g) => (
            <button
              key={g.id}
              type="button"
              data-game={g.id}
              onClick={() => navigate(`/practice/${g.id}`)}
              className="group text-right bg-white rounded-3xl p-4 shadow-sm ring-2 ring-fuchsia-200 hover:ring-fuchsia-400 transition-all hover:shadow-lg hover:-translate-y-0.5"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-fuchsia-400 via-pink-400 to-orange-400 flex items-center justify-center text-2xl shadow-md mb-2">
                {g.emoji}
              </div>
              <div className="text-lg font-black text-fuchsia-700">{g.label}</div>
              <div className="text-[11px] text-gray-500 mt-1 leading-tight">{g.topics.join(" · ")}</div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
