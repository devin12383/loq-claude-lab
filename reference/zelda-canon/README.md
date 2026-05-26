# Zelda Canon Reference

NES Legend of Zelda 1 reference material — sprites, walkthroughs, dungeon maps, overworld maps. **For AI agent and developer reference only.** Files in this folder are NOT loaded by the game at runtime.

## Folder structure

- `overworld/` — overworld map images, walkthrough HTML, terrain references
- `dungeons/` — all 9 dungeon maps (level1.gif through level9.gif), per-dungeon walkthroughs
- `enemies/` — enemy sprite reference, behavior notes, attack patterns
- `items/` — item sprites and descriptions
- `walkthroughs/` — full game walkthroughs (HTML, text)
- `misc/` — uncategorized but kept

## Usage rules for AI agents

1. **Reference only.** Do NOT copy files from here into `public/sprites/` automatically. Game-loadable assets live in `public/sprites/`.
2. **Read freely.** Use these files to understand authentic NES Zelda layouts, behaviors, and aesthetics when building features.
3. **Specific sprint instructions take precedence.** If a sprint brief says ""use level3.gif as the D3 layout reference,"" look in `dungeons/level3.gif`.
4. **Don't bulk-import.** This folder is a library, not a manifest. Take what's specifically asked for, ignore the rest.

## Game vs canon — design philosophy

Legend Open Quest uses NES Zelda 1 as its visual and structural foundation, but the game has unique additions:
- Math Monster (educational encounter — overworld + dungeons + caves + shops)
- Math + Spelling schools
- Number bond gates
- Three-tier rupee economy (yellow 1, blue 5, red 20)
- Crimson fire sword (replaces NES candle for tree-burning; D1 old man gives it free, no boomerang at all in D1)
- D2 reward is the bow (replaces canon's magical boomerang)

When in doubt: NES-canon for visuals + structure, project-canon for educational mechanics.
