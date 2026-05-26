# Legend Open Quest — Codex Handoff Document
> Paste this file + the relevant source files into Codex before every session.
> This project is a NES Legend of Zelda (1986) fan game in React + TypeScript + Vite.
> Location: C:\dev\legend-open-quest

---

## Definition of Done
1. **Overworld** — majority playable, looks and acts like NES Zelda 1986
2. **Dungeon 1** — complete, playable start to finish
3. **Dungeon system** — architected so dungeons 2-9 can be added weekly
4. Everything matches STYLE_GUIDE.md visually

---

## Context Files to Paste into Every Codex Session
Always paste these before giving Codex a task:
- `STYLE_GUIDE.md` — visual law, colors, fonts, rules
- `GDD.md` — what the game is, tech stack, file structure
- `reference/GAME_DB.md` — NES accurate enemy stats, item locations, dialog

---

## TASK 1 — Integrate Real NES Enemy Sprites
**Priority: HIGH**
**Files to paste into Codex:** `src/game/renderer.ts`, `src/game/types.ts`

The real NES sprites are in `C:\dev\legend-open-quest\reference\sprites\enemies\`
They are numbered GIF files (10001.gif through 10078.gif).

Codex needs to:

1. Copy all GIF files from `reference\sprites\enemies\` to `public\sprites\enemies\`
2. Copy all GIF files from `reference\sprites\link\` to `public\sprites\link\`
3. In `src/game/renderer.ts`, replace all programmatically-drawn enemy sprites with `drawImage` calls loading the real GIF files
4. Add `image-rendering: pixelated` and `imageSmoothingEnabled = false` to all sprite draws
5. Scale each sprite 3x using canvas transforms (NES sprites are tiny, need 3x for display)
6. Fix transparency — use `ctx.clearRect` before drawing each sprite so backgrounds don't show

**Sprite mapping guide** (numbered files → enemy types):
Ask Codex to open each GIF and identify it visually, then create a mapping file:
`src/game/spriteMap.ts` — exports an object mapping enemy type strings to GIF filenames

Example format:
```typescript
export const ENEMY_SPRITES = {
  octorok_red: '/sprites/enemies/FILENAME.gif',
  octorok_blue: '/sprites/enemies/FILENAME.gif',
  tektite_red: '/sprites/enemies/FILENAME.gif',
  // etc
}
```

---

## TASK 2 — Fix Remaining Visual Issues
**Priority: HIGH**
**Files to paste into Codex:** `src/game/renderer.ts`

These issues still need fixing:

1. **Dungeon floor** — still rendering as dark grey grid, must be solid `#000000` black
2. **Overworld bottom-right glitch** — blue rectangle with enemies floating outside screen bounds, fix the coordinate clipping in renderer.ts
3. **Transparency checkerboard** — enemies still showing checkerboard background, fix canvas composite operation
4. **Ground tile noise** — some screens still show speckled texture, must be flat `#F8E8B8`

For each fix:
- Find the exact line in renderer.ts causing it
- Fix only that line
- Do not refactor or change anything else

---

## TASK 3 — Overworld Completeness Pass
**Priority: HIGH**
**Files to paste into Codex:** `src/game/maps.ts`, `reference/GAME_DB.md`

The overworld currently has 71 screens. Cross-reference against the NES Quest 1 overworld map and:

1. Verify all key locations exist:
   - Starting screen (Link spawn)
   - Old man cave with wooden sword (screen above start)
   - Dungeon 1 entrance (east side of map)
   - At least 2 shop locations
   - Fairy pond locations
   - Lost Hills (north, secret passage)
   - Lost Woods (west, secret passage)

2. For any missing key location, add it to maps.ts following the exact same format as existing screens

3. Verify enemy placements on overworld screens match NES Quest 1:
   - Octoroks on early screens near start
   - Tektites on rocky/mountain screens
   - Lynels only on specific dangerous screens (not near start)
   - Moblins in wooded areas

4. Do NOT invent new screens — only add what exists in the real NES game

---

## TASK 4 — Dungeon 1 Completeness Pass
**Priority: HIGH**
**Files to paste into Codex:** `src/game/maps.ts`, `reference/GAME_DB.md`, `reference/dungeon1_map.png`

Dungeon 1 (Eagle) should have exactly these rooms matching the NES original:

| Room | Enemies | Items | Notes |
|---|---|---|---|
| d1_entrance | 2 Stalfos | — | Door north |
| d1_r1 | 4 Stalfos | — | — |
| d1_r2 | Zola x3 | — | Water corridor |
| d1_r3 | Zola x3 | — | Water corridor continued |
| d1_r4 | 4 Stalfos, 4 Keese | — | — |
| d1_r5 | — | — | Old man: "EASTMOST PENNINSULA IS THE SECRET" |
| d1_r6 | 6 Gels | Compass | — |
| d1_r7 | 4 Keese | Map | — |
| d1_r8 | 4 Stalfos | Bow | Key item room |
| d1_boss | Aquamentus | — | Boss room |
| d1_triforce | — | Triforce piece | Win condition |

Verify each room exists in maps.ts with correct enemies and items.
Add any missing rooms following the exact format of existing rooms.

---

## TASK 5 — Dungeon Template System
**Priority: MEDIUM**
**Files to paste into Codex:** `src/game/maps.ts`, `src/game/types.ts`

Create a reusable dungeon template system so dungeons 2-9 can be added easily:

1. Create `src/game/dungeonBuilder.ts` with a function:
```typescript
function buildDungeon(config: DungeonConfig): DungeonRooms
```

2. `DungeonConfig` should accept:
```typescript
interface DungeonConfig {
  id: number;              // 1-9
  name: string;            // "Eagle", "Moon", etc
  rooms: RoomDefinition[]; // array of room configs
  boss: EnemyType;         // boss enemy type
  item: ItemType;          // key item reward
  triforceLocation: string; // room key for triforce
}
```

3. Each `RoomDefinition` should accept:
```typescript
interface RoomDefinition {
  key: string;          // e.g. "d2_r1"
  enemies: EnemySpawn[];
  items: ItemSpawn[];
  doors: DoorConfig;    // north/south/east/west open/locked/wall
  npc?: NPCConfig;
}
```

4. Write the builder so that adding Dungeon 2 is just:
```typescript
const dungeon2 = buildDungeon({
  id: 2,
  name: "Moon",
  rooms: [...],
  boss: 'dodongo',
  item: 'boomerang_magical',
  triforceLocation: 'd2_triforce'
})
```

This is the most important architectural task — it's what makes weekly dungeon additions possible.

---

## TASK 6 — NES-Accurate Game Feel
**Priority: MEDIUM**
**Files to paste into Codex:** `src/game/engine.ts`

These gameplay mechanics need to match NES Zelda exactly:

1. **Link movement speed** — NES Link moves at exactly 1.5 tiles per second. Check current speed constant and adjust.

2. **Enemy knockback** — when Link hits an enemy, it should flash and get knocked back 1 tile in the direction of the hit

3. **Link damage flash** — when Link takes damage, he should flash white/transparent for ~1 second and be invincible during that time (iframes)

4. **Screen transition** — when Link walks to a screen edge, the screen should SLIDE in the direction he walked, not hard-cut. Takes ~0.5 seconds.

5. **Enemy respawn** — enemies respawn when you re-enter a screen UNLESS the screen has been fully cleared. Cleared screens stay clear.

6. **Sword sweep** — Link's sword should sweep in an arc in front of him, not just appear as a static sprite

---

## TASK 7 — HUD Polish
**Priority: LOW**
**Files to paste into Codex:** `src/game/renderer.ts`

The HUD needs these fixes to match NES Zelda:

1. **Minimap** — currently just a white dot. Should show a small grid of visited screens with current position highlighted
2. **Item slots** — B slot (current item) and item selector should match NES layout exactly
3. **Heart display** — should show partial hearts (half heart = damage taken)
4. **Rupee/key/bomb counters** — verify they update correctly and display with correct NES font

---

## How to Use Codex Effectively

### Starting a Codex session:
1. Go to chatgpt.com → use GPT-4 with code interpreter
2. Paste STYLE_GUIDE.md content first
3. Paste GDD.md content
4. Paste the specific source file for the task (e.g. renderer.ts for visual tasks)
5. Then paste the task from this document
6. Tell Codex: "Do NOT add any enemies, items or screens not in STYLE_GUIDE.md. Do only what I ask."

### Getting code back into the project:
1. Codex outputs the modified file
2. Copy it and paste into Cowork: "Replace the contents of src/game/renderer.ts with this code: [paste]"
3. Or manually save it to the right file in C:\dev\legend-open-quest\src\game\

### When Codex gets stuck:
- Paste the error message back to Codex
- If it can't fix it in 2 tries, bring it to Claude Cowork instead
- Codex is best at repetitive/pattern tasks, Claude is best at reasoning about bugs

---

## GitHub Sync — Do This After Every Session
After any Cowork or Codex session that changes files, run in PowerShell:
```powershell
cd C:\dev\legend-open-quest
git add .
git commit -m "describe what changed"
git push
```

This keeps GitHub in sync so:
- Work is never lost
- When Lovable tokens restore, it sees the latest code
- You can always roll back if something breaks

---

## Weekly Dungeon Addition Workflow (Once Task 5 is Done)
Each week, adding a new dungeon takes one Codex session:

1. Open GAME_DB.md — find the dungeon layout for that level
2. Paste the dungeon config format into Codex
3. Ask Codex to generate the DungeonConfig object for that dungeon
4. Paste the output into maps.ts
5. Test in browser
6. Push to GitHub

Estimated time per dungeon once the template system exists: 30-60 minutes.
