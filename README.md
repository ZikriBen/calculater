# המורה הפרטית לחשבון 🧮

A Hebrew-language elementary math tutor. React + Vite frontend with an LLM proxy
that supports AWS Bedrock, OpenAI, and Together AI as providers.

## Features

- Hebrew chat tutor with gender-aware language
- Daily practice drills tailored per grade (א'–ו')
- Interactive vertical multiplication (כפל מאונך) drill
- "משחקים אינטראקטיביים" — a games category on the home screen (`/games`), no teacher
  needed. Add a game = a `DRILL_MODES` entry with `subject: "games"`.
  First game: "הצב המצייר", a Hebrew Blockly turtle-drawing coding game (10 levels,
  pixel check, progress in localStorage; levels in `src/lib/turtleLevels.js`).
  - "מבוך הרובוט" — Blockly maze about conditions and loops (10 levels, block limits;
    levels `src/lib/mazeLevels.js`, interpreter `src/lib/mazeEngine.js`).
  - "סודוקו" — kids sudoku 4×4 / 6×6 / 9×9 with a unique-solution generator, hints
    and error highlighting (`src/lib/sudokuLevels.js`, `src/lib/sudokuEngine.js`).
  - "דגלים ומפות" — flag quiz and click-on-the-map (world regions + Israeli cities),
    offline vector maps (`src/lib/flagsLevels.js`, `src/lib/flagsEngine.js`).
  - "הציפור המעופפת" — Blockly bird: headings in degrees, x/y coordinates and
    conditions (10 levels; `src/lib/birdLevels.js`, `src/lib/birdEngine.js`).
  - "המלחין הקטן" — Blockly music: functions (named melodies), two-voice canon,
    WebAudio synth (10 levels; `src/lib/musicLevels.js`, `src/lib/musicEngine.js`).
  Shared game UI: `src/components/games/GameShell.jsx`. Third-party data and
  licenses: `THIRD_PARTY.md`.
- Exam image upload + analysis (vision)
- Per-student settings: name, gender, grade, theme

## Run locally

```bash
npm install
npm run dev   # http://localhost:5173
```

## Configuration

Create `.env.local` in the project root:

```
# Provider selection
LLM_PROVIDER=bedrock          # bedrock | openai | together
LLM_VISION_PROVIDER=bedrock   # optional, falls back to LLM_PROVIDER

# Bedrock (default)
AWS_REGION=eu-west-1
BEDROCK_MODEL_ID=eu.anthropic.claude-sonnet-4-5-20250929-v1:0

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o

# Together
TOGETHER_API_KEY=tgp_v1_...
TOGETHER_MODEL=meta-llama/Llama-3.3-70B-Instruct-Turbo
```

Restart `npm run dev` after changing env vars.
