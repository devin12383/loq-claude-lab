# Legend Open Quest

A browser-based NES Zelda-style fan game built for kids learning to read and do math.

## What is this?

Legend Open Quest is a Zelda fan game with educational mechanics built in. Visual and structural foundation is The Legend of Zelda (NES, 1986), with additions:

- Math Monster encounters that pop number bond questions
- A combined math + spelling school where kids earn rupees for correct answers
- Math gates on caves and shops that test learning
- Three-tier rupee economy (yellow=1, blue=5, red=20)
- Auto-systems (auto-swing, auto-use items) playable by young kids

Designed for the developer's young son. Kid-friendly is the highest priority.

## Quick start

Requires Node.js 18+ and npm.

    git clone https://github.com/devin12383/legend-open-quest.git
    cd legend-open-quest
    npm install
    npm run dev

Then open http://localhost:8080/

## Documentation

- docs/DESIGN.md - Locked design decisions
- docs/CONTROLS.md - Full keyboard reference
- SESSION_REPORT.md - Sprint-by-sprint development log
- reference/zelda-canon/README.md - NES Zelda canon reference library

## Tech stack

React 18 + TypeScript + Vite + Canvas 2D + Tailwind CSS

## Status

Active development. Currently playable through Dungeon 2 (Moon).
Dungeons 3-9 planned per NES canon with educational additions.

## License

Game source code is original work. All NES Zelda assets (sprites, dungeon designs) are property of Nintendo. Non-commercial fan project for personal/family use.

The Tri Bond Quest Elegant font is included with its original license at public/fonts/TriBondQuest-LICENSE.txt.
