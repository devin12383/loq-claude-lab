# Legend Open Quest — Design Document

This document captures the design decisions made for Legend Open Quest. It exists so future contributors (human or AI) can pick up the project without re-debating settled questions.

## Project context

Legend Open Quest is an NES Zelda-style fan game built for the developer's young son (~5yo). It runs in a browser via Vite. The visual and structural foundation is The Legend of Zelda (NES, 1986, Quest 1), but the game has unique educational additions.

## Core philosophy

**Kid-friendly is the highest priority.** When a feature works against kid-friendliness, it gets cut or simplified, even at the cost of being less faithful to NES canon.

**Educational features are the engine of the game economy.** School (math + spelling) is the primary way the kid earns rupees, which gate dungeon access. Combat earns rupees too, but school is the steady, kid-positive path.

## Locked design decisions

### Controls philosophy

The kid has limited dexterity. The control scheme uses 5 core keys + 1 special key. Auto-systems (auto-swing, auto-use) reduce cognitive load. See CONTROLS.md for the full reference.

### Weapon progression

The sword does everything, growing in power over time. One ranged secondary weapon at a time (cycles via Shift). Auto-use items don't need keypresses.

| Stage | Sword | Behavior |
|-------|-------|----------|
| Game start | Wooden sword | Melee, auto-swing |
| Sword beam unlock (canon: full hearts) | Wooden + beam | Beam fires when at full health |
| Old man in D1 (free) | Fire sword | Melee + tree-burn passive |
| D2 reward | Magical sword (visual upgrade) | Longer range, more damage |
| Future (D7+) | Red flame upgrade | Continuous fireballs at any health |

### Items found in dungeons

- D1: Fire sword (free from old man), red key (gates D1 boss)
- D2: Bow (kid's first ranged weapon, uses Shift key)
- D3: Raft (auto-use on dock tiles)
- D4: Stepladder (auto-use on 1-tile water gaps)
- D5: Whistle (W key — only key reserved for late-game)
- D6: Magical Wand (auto-replaces bow on Shift)
- D7: TBD (canon was Red Candle but we removed candles)
- D8: Magical Key (auto-use, opens any locked door)
- D9: Final dungeon, Triforce of Power, Ganon

### Removed items

- Ice boomerang (basic and medium): removed; old man gives fire sword instead
- Candle (blue and red): removed entirely; fire sword burns trees natively
- Regular boomerang in D1: removed (replaced by fire sword)

### Three-tier rupees

| Color | Value | Source |
|-------|-------|--------|
| Yellow | 1 | Common drops, basic enemies |
| Blue | 5 | Stronger enemies, most overworld pickups |
| Red | 20 | Rare drops, boss/chest jackpots (3% chance) |

### Starting hearts

4 hearts at game start. Add more via dungeon clears + heart container shop slot.

### Math content

- **Number bonds:** parts 1-10, sum maximum 11. No zero answers, no negative answers.
- **Subtraction:** whole 2-11, missing part always 1-10.
- Renders as inverted Triforce-gold triangle with corner circles.
- Background image: public/sprites/Other/triforce_number_bond.png
- Font: Tri Bond Quest Elegant (locked — Sprint 15a removed the MedievalSharp primary preference; woff2 was never bundled)
- Operator (+ or minus) renders large in center of triangle.

### Spelling content

- 10 locked words: cat, hat, bat, dog, sun, bug, pig, cup, bed, box
- Free-typed letter input (kid types each letter)
- Correct letters stay locked in slots
- Wrong letters trigger red X flash, slot stays empty, retry until correct
- No penalty for wrong letters (educational, not punishing)

### Math Monster

- Encounter creature, NOT an enemy in the combat sense
- Spawn scope: overworld + dungeons + caves + shops. School interiors and
  the two dungeon-entrance screens (`(0,-2)`, `(0,-10)`) are excluded.
  Sprint 11 had overworld-only guards; Sprint 13 expanded the scope and
  introduced the `canSpawnMathMonster` helper.
- Spawn cadence: once every ~37.5–90 seconds (random) since last
  encounter cleared. Sprint 13 hotfix tightened from 50–120s by 25%.
- Visual: Pols Voice sprite (gif from public/sprites/enemies/polsvoice.gif)
- Movement: A* wall-aware pathfinding (walks around obstacles, treats
  red doors / locked doors as impassable)
- Cross-screen behavior: respawns on the screen-edge OPPOSITE where the
  player just entered (catch-from-behind). Skips solid edge tiles.
- Right answer first try restores all hearts to max
- Wrong answer takes 2 health (1 heart), encounter dismissed, grace timer starts
- Grace timer: 30 sec after each cleared encounter

### School (combined building)

- ONE school near D2 entrance (replaces former separate math/spelling buildings)
- Two NPCs inside:
  - Woman NPC: spelling questions
  - Man NPC: math word problems (number bonds)
- Walking into NPC starts a 5-question battery (no key press needed)
- 10 rupees per correct answer
- Max per battery: 50 rupees per NPC; 100 rupees total per visit (across both NPCs)
- Wrong answer at school: NO health change, just retry
- Battery completes after 5 correct, then 5-min cooldown for that NPC
- Walk away mid-battery: keep rupees earned, NO cooldown until full 50 earned
- Pressing Esc: same as walking away
- After cooldown trigger, NPC says "TRY AGAIN LATER" until cooldown clears

### Death mechanics

- Death in D2+ dungeons: school cooldowns reset (kid can immediately re-grind school for re-entry rupees)
- Death in D1 or overworld: cooldowns NOT reset
- D2+ entry charges 50 rupees per entry (no free re-entry after first)
- Player keeps remaining rupees on continue (no rupee penalty on death)

### Auto-swing range tuning

- Original: 1.5 tiles
- Sprint 5 reduced to: 0.75 (too weak)
- Sprint 6 tuned to: 0.9 (still too slow)
- Sprint 7 tuned to: 1.1 (current, feels balanced)

### Sword length

Sprint 7 reduced visual sword length by 25%. Hitbox unaffected.

### Message duration

Sprint 7 cut on-screen message duration by 70%. Messages now show for ~54 frames instead of 180.

### Border tree burning

Only fire sword can burn trees. Wooden sword cannot cut trees at all (sprint 7 fix). Burned trees may drop hearts (10%) or fairies (5%).

### Shop layout

Three shops on overworld (early, mid, late) with horizontal NES-row layout. 16px icons. Prices below each item. NES-style "BUY SOMETHIN' WILL YA!" header.

| Shop | Items |
|------|-------|
| Early (-2,0) | Heart 10r, Bomb 20r, Arrow bundle 30r |
| Mid (0,103) | Heart 15r, Bomb 25r, Future late-game item TBD |
| Late (0,110) | Shield upgrade 100r, Heart container 300r |

### Shield upgrade

Blocks Octorok rocks and Moblin arrows when player faces incoming projectile. Plays plink sound on successful block. Does NOT block boss projectiles or melee. Upgrade purchase only.

## Reference materials

The reference/zelda-canon/ folder contains NES Zelda 1 reference: all 9 dungeon maps, overworld map tiles, enemy sprites, walkthroughs. See reference/zelda-canon/README.md for usage rules.

When building canon-faithful content, refer to:
- reference/zelda-canon/dungeons/levelN.gif for dungeon room geometry
- reference/zelda-canon/overworld/ for overworld layout
- reference/zelda-canon/enemies/ for enemy reference

## Things explicitly NOT canon

- D1 has fire sword in place of canon's bow (custom)
- D2 has bow in place of canon's magical boomerang (custom)
- Math Monster doesn't exist in canon
- Schools (math + spelling) don't exist in canon
- Three shops with our specific inventory don't exist in canon
- Wooden sword can't cut trees (canon: it can; our fire sword gates this)

## Room borders (Sprint 20 Item 8)

Every room is auto-bordered: for any side that has no `exits` entry AND
no edge warp, the engine fills that edge row/column with the appropriate
border tile (rock for overworld, dungeon wall for dungeons/caves) at
`makeRoom` time via `ensureRoomBorders` in `maps.ts`.

The kid was walking into ragged screen edges that did nothing
(the engine already clamps player position when there is no exit, but
the visual read as "go here"). Auto-bordering is silent and idempotent;
templates that already have proper borders are unaffected. Warp tiles
on the boundary (cave mouths, stair warps) are preserved.

This rule applies retroactively to all current rooms and to every
future room added through `makeRoom`. No per-room opt-in is needed.

## Jester + Block Math Room (Sprint 21)

Post-D2, a single global "Jester" instance hunts the kid across all
screens (overworld, dungeons, caves, shops, schools). HP=7, speed
0.9× player, contact damage 1 hp (half heart). Sword hit detection
ONLY engages on deliberate Space presses — auto-swing skips Jester so
the kid can't accidentally chip him through proximity. Defeat drops a
fairy at the last position; respawn fires 5 minutes later. Killing the
kid does NOT take the standard gameover/continue path — it launches
Block Math Room.

Block Math Room is the death penalty: a single enclosed screen with a
horizontal divider, a brick wall painted with a target number (6, 7,
or 8), a yellow spawn pad, and 8 pushable blocks. The kid must arrange
blocks above + below the divider so the counts sum to the target,
finding every distinct decomposition before the wall breaks. Push (walk
into block), spawn (Space on pad), bomb (B, unlimited; doesn't drain
inventory), submit (Enter). Wrong answer = -1 heart, blocks stay. Dup =
"ALREADY HAVE THAT", no penalty. Correct unseen = +5 rupees, blocks
reset, message. All decompositions found = wall breaks, 20 rupees +
fairy drop, kid auto-exits to the screen they died on with full HP and
a fresh 5-min Jester cooldown.

Targets cycle 6 → 7 → 8 → 6 across deaths, persisted on
`Player.blockMathTargetIndex`. Decomposition pairs are deduplicated:
6 → {1+5, 2+4, 3+3} (3), 7 → {1+6, 2+5, 3+4} (3),
8 → {1+7, 2+6, 3+5, 4+4} (4). Esc does not exit the room.
Per-session "found pairs" reset on every entry.

`Player.blockMathCompletions: { 6, 7, 8 }` increments per wall-break;
reserved for future gating but inert today.

## Debug functions (Sprint 21 Item 8)

Two developer escape hatches are exposed on `window` while the game
canvas is mounted. Both no-op outside the `'playing'` phase.

- `window.debugBlockMath(target?: 6 | 7 | 8)` — launch Block Math Room
  immediately. With no arg, the current `blockMathTargetIndex` picks
  the target (matches a real Jester death). With an arg, the target
  is forced and the kid's progression index is NOT bumped on
  completion (debug runs are non-canonical). The kid returns to their
  current screen with full HP after the puzzle.
- `window.debugSpawnJester()` — force-spawn Jester at the current
  screen, bypassing the 5-min respawn cooldown and the D2-clear gate.
  Useful for combat tuning. Sets `triforcePieces[1] = true` in memory
  if it wasn't already (NOT persisted via save).

These are provided for in-browser playtest debugging only. Do not
ship hooks into production UI.

## Math Monster wrong-answer rule (Sprint 20 Item 6)

Wrong answer at a Math Monster encounter mirrors the Sprint 17 hotfix
behavior for math gates: apply -2 hp (blue-ring halved), reroll a fresh
number bond, leave the encounter live. The kid cannot dismiss the
encounter by typing nonsense. Dying from accumulated wrong answers takes
the standard gameover path. Correct answer still restores all hearts.
School math (the man-NPC battery) keeps the original no-penalty retry
behavior — pedagogy over punishment.

## Bombable walls (Sprint 18 Stream 5)

D1 and D2 do **not** have bombable walls (canon-faithful for those quest layouts).
D3 onwards may use them, in non-trivial locations gating optional rewards or
shortcuts (never critical path). Bombable walls render with a visible crack
pattern + tiny bomb insignia (`drawBombableWall` in renderer.ts). Tile type 10.

D4-D9 must follow this rule when those dungeons are built.

## Sprint logging protocol (Sprint 18 Stream 12)

Every sprint MUST append a structured entry to `docs/CLAUDE_SESSION_LOG.md`
on completion. Format:

```
## Sprint NN — YYYY-MM-DD — One-line summary
**Branch:** branch-name
**Time worked:** XX min of YYY-min budget
**Streams shipped:** X / Y
**Streams deferred:** [list]
**Files changed:** [list]
**Notable findings:** [1-3 sentences]
**Open questions:** [list]
**Commits:** [hashes, short]
---
```

This is in addition to the SESSION_REPORT.md per-sprint section and the
Obsidian vault session log. The CLAUDE_SESSION_LOG.md file is the
machine-readable index; SESSION_REPORT.md is the prose narrative.

## Save profile system (Sprint 19 Streams 1-7)

3-slot NES-style profile system. localStorage layout:

  loq_slot_0 / loq_slot_1 / loq_slot_2   → JSON Profile
  loq_last_slot                          → "0" | "1" | "2"

Profile shape: `{ name: string, save: SaveData, lastPlayed: number }`.
Names are uppercase, max 8 chars. `lastPlayed` is a JS Date.now() ms
timestamp, used by the slot picker to show "TODAY" / "12 DAYS AGO".

Migration: pre-Sprint-19 single-key save (`legend_of_stone_save`) is
migrated into slot 0 as "PLAYER 1" on first launch by
`migrateLegacySaveIfNeeded()`. Idempotent and bail-safe.

Tutorial hint flags (Sprint 18 Stream 9) are PER-PROFILE — they live
in SaveData, not module-global state. Each profile gets the
"PUSH BOTH BLOCKS" / "ONE BLOCK CAN BE BOMBED" / "ARROWS RECHARGE"
hints once, independently.

### No mid-session profile switching (Sprint 19 Stream 6)

v1 deliberately ships WITHOUT a mid-session "Quit to title" or
"Switch profile" option. To switch slots, the kid refreshes the
browser page — the title flow then re-asks. Rationale:
- Kid-friendly: one fewer way to accidentally bail mid-dungeon.
- Implementation simplicity: no need to dismantle the engine state
  mid-tick or write a custom dispose path.
- Failsafe: autosave runs on a 10s timer + on triforce pickup + on
  school encounter, so refresh-to-switch never loses meaningful
  progress.

A future sprint can add a "Quit to title" if playtest needs it.

## Water, Stepladder, and Raft — Canonical Rules (Sprint 22.6)

This section is the **source of truth** for water behaviour. The engine
(`canTraverseWaterTile` in `engine.ts`) and the world data (`maps.ts`)
must match this spec exactly. Sprint 22.5 Item 9's "shore-walkable"
wading rule is **superseded** — water is binary now: WATER tiles are
impassable to all without an item, full stop. There is no swimming, no
wading, and no shallow/deep distinction at any point in the game.

### Tile types (only these — no others)

| Tile | Const | Behaviour                                                                          |
|------|-------|------------------------------------------------------------------------------------|
| 2    | WATER | Impassable to all without an item. No swimming, no wading.                         |
| 17   | DOCK  | Raft boards / disembarks here; otherwise behaves as land for walking ON the dock.  |

There are NO `deep` vs `shallow` water distinctions. There is no
`WADE` / `SHALLOW_WATER` / `DEEP_WATER` / `WATER_BAND` tile type.

### Item rules

**`hasStepladder`** ("the bridge"):

- The stepladder is the in-game "bridge" — a portable plank that lets
  the kid cross any single-tile water gap.
- Kid auto-walks across a 1-tile-wide WATER band: a single row or
  column of WATER tiles surrounded by walkable tiles on both sides
  (perpendicular to the move direction).
- Plays a one-shot ladder-place SFX on first cross.
- Does **NOT** work on wider water (2+ tiles deep in the direction of
  movement).
- Does **NOT** work on DOCK tiles (those are raft territory).

**`hasRaft`** (canon Zelda 1 behaviour):

- Kid walks onto a DOCK tile from land. Auto-boards.
- Raft auto-traverses the WATER tiles in a **straight line** in the
  direction the kid was facing when they boarded.
- Traversal continues until the raft reaches the opposite-side DOCK
  tile and auto-disembarks the kid onto land beyond it.
- Kid **cannot steer** mid-traversal. **Cannot stop. Cannot reverse.**
- If the straight line does **not** terminate in a DOCK tile, the dock
  is mis-paired (a level-design bug — see the world audit) and the kid
  cannot board from that direction.
- A single dock tile may pair with up to 4 opposite docks (one per
  cardinal direction) on the same screen.

**Without either item:** all WATER tiles are impassable. Kid bumps the
shore.

**No swimming. Ever.**

### Worked example

A screen with a horizontal water band, dock at col 3 row 5, dock at
col 12 row 5, water rows 4–6 cols 4–11:

- Kid walks east. Lands on (col 3, row 5) — DOCK. Auto-boards.
- Raft auto-pilots east through (col 4, row 5) … (col 11, row 5) —
  all WATER tiles on the straight line.
- Reaches (col 12, row 5) — opposite DOCK. Auto-disembarks.
- Kid resumes walking east onto land at (col 13, row 5).

### Engine

`canTraverseWaterTile(player, targetTile, fromTile, facing, room,
targetCol, targetRow)` in `engine.ts` is the **single** canonical
helper. Returns `{ allowed, mode, raftPath? }` with mode in:

- `walk` — target is land or DOCK (no boarding intent yet)
- `ladder` — `hasStepladder` AND target is WATER AND it sits on a
  1-tile-wide band (both perpendicular neighbours are land)
- `raft_board` — `hasRaft` AND target is DOCK AND `fromTile` is land
- `raft_traverse` — kid is in raft mode, target is WATER on the raft line
- `raft_disembark` — kid is in raft mode, target is DOCK on opposite side
- `blocked` — anything else

Every water-traversal check in the engine routes through this helper.
Grep for any leftover ad-hoc water checks; there should be none.

**Player state:** `Player.ridingRaft = { active, direction, remainingTiles } | null`
is transient and **not persisted** in the save (raft rides clear on
screen change anyway). Cleared by the engine on auto-disembark.

### Dock pairing (level-design rule)

Every DOCK tile MUST have at least one opposite-side DOCK tile in some
cardinal direction, with a straight line of WATER tiles between them.
Mis-paired docks are a level-design bug — flagged in the world audit
(Sprint 22.6 Item 5).

Audited rooms with paired docks:

- `(-3,5)` Southern Coast — col 8 / col 12, row 5 (raft to D3-area heart container).
- `(0,5)` D4 entrance — col 3 / col 12, row 3 (Sprint 22 Item 9).

## Open design questions

- D7 item: canon was Red Candle, we don't have candles. Substitute TBD.
- Late shop empty 200-rupee slot: not yet filled
- Spelling visual prompts: currently emoji at 3x scale. Custom AI-generated images planned for future.

## Branch history

| Branch | Sprint | What |
|--------|--------|------|
| main | - | Base + package.json fix |
| sprite-wiring | 1 | 107 NES sprites wired |
| dungeon-2 | 2 | D2 (Moon) + bow + Dodongo |
| education | 3 | Schools + Math Monster + number bonds + math gates |
| polish-and-fixes | 4 | Dungeon floor + doors + D1 triforce + facing direction + minimap waypoint |
| shops-and-weapons | 5 | Shops + fire sword + ice boomerang + shield upgrade |
| playtest-fixes | 6 | + - operator + crimson sword + 3-tier rupees + Math Monster chase + UI consistency |
| sprint7-quickwins | 7 | Math Monster ungate + message timing + sword tuning + sword beam fix + tile traps + tree gating + reference library |
| math-school-overhaul | 8 | Number bond UI redesign + Math Monster A* + school consolidation + free-typed spelling |
| sprint9-d1-redesign | 9 | D1 weapon redesign — fire sword + red key from old man, ice boomerang + candle removed, blue ring, half-heart renderer |
| sprint10-overworld-west | 10 | 6 new overworld screens W/S of D2 + 1 hidden cave + reciprocal exits |
| continue-safety-fix | — | Bug fix — door/key/entry-fee respawn safety so death can't soft-lock the kid |
| numberbond-html-and-monster-dungeons | 11 | Number bond UI matched to reference HTML + Math Monster overworld-only guards + removed MOON banner |
| sprint12-numberbond-clean | 12 | Procedural number bond rewrite (parchment, triangle, glyph, blink cursor) — replaces PNG asset |
| hotfix-mathmonster-frequency | — | Hotfix — Math Monster spawn cadence tightened by 25% (50–120s → 37.5–90s) |
| sprint13-mathmonster-expansion | 13 | Math Monster spawn extended to dungeons/caves/shops via `canSpawnMathMonster` + cross-screen respawn + A* red-door fix |
| sprint14-cleanup | 14 | TS error cleanup + heart container relocation to (-3,5) + raft mechanic foundation + D3 entry gate |
| sprint15a-d3-layout | 15a | D3 ("The Manji") 14-room layout + Manhandla boss-room placeholder |
| sprint15b-d3-boss | 15b | Manhandla boss (4 heads) + D3 triforce drop + minimap waypoint advances at 2 pieces |
| sprint16-redkey-progression | 16 | Unified red-key boss-gate across D1/D2/D3 — NPC handoff + gated red_key floor drop + red door + boss-defeat triforce drop |

## Dungeon progression rule (Sprint 16+)

Every dungeon (D1..D9) follows the same red-key progression:

1. **Dungeon item**: each dungeon has a signature item (D1 fire_sword, D2 bow, D3 raft, D4+ TBD).
2. **NPC handoff**: an `old_man` NPC stands in a room **deep in the maze** (NOT the first 1–2 rooms) and awards the dungeon item on Z/Enter. Sets `has<Item>` AND a separate `<item>Taken` flag (`fireSwordTaken` / `bowTaken` / `raftTaken` / …).
3. **Gated red_key floor drop**: a `red_key` floor item is placed in a room the kid naturally passes after the NPC. Use `createGatedItem('red_key', col, row, gateFlag)` where `gateFlag` is the corresponding `has<Item>` Player boolean. The item is invisible / un-pickupable until the flag flips true.
4. **Red door before the boss**: the door immediately south of the boss room is a RED door (tile type 16, `RD`). Build with `dungeonRoom({ n: true, ... })` then overwrite `t[0][7] = RD; t[0][8] = RD`. Kid uses the red_key (consumed by the flood-fill in `engine.ts`) to open it.
5. **Boss-defeat triforce drop**: `handleBossDefeat` spawns a `triforce` item at the boss's body center on death. No pre-placed triforce floor items — every piece is earned by killing the boss.
6. **Triforce pickup → warp out**: `case 'triforce'` in `checkItemPickup` routes by boss-room screen y (D1=-7, D2=-15, D3=-25, …) → sets `triforcePieces[idx]` and warps the kid to a configured overworld screen.

**Implementation pattern** (reuse for D4–D9):

```ts
// maps.ts — pre-boss room
const dN_pre_boss = dungeonRoom({ n: true, s: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
});

// maps.ts — room with NPC handoff
rooms.set(`${X},${Y}`, makeRoom(dN_npc_room,
  [/* enemies */],
  [/* items */],
  { /* exits */ },
  [createNPC('old_man', col, row, 'TAKE THE <ITEM>.', 'item_type')],
  [], 'dungeon'
));

// maps.ts — gated red_key drop
items: [..., createGatedItem('red_key', col, row, 'has<Item>')]

// engine.ts — NPC handoff case (already wired for fire_sword/bow/raft;
// add a new case per future dungeon item)
case 'item_type':
  p.has<Item> = true;
  p.<item>Taken = true;
  p.receivingItem = true; p.receivingItemTimer = 90;
  playItemSfx();
  state.activeMessage = 'YOU GOT THE <ITEM>!';
  state.messageTimer = 54;
  break;

// engine.ts — handleBossDefeat
if (b.type === 'newBoss') {
  room.items.push({ type: 'triforce', pos: <body center>, ... });
  state.activeMessage = '<BOSS> SLAIN!\nCLAIM THE TRIFORCE!';
  state.messageTimer = 54;
  return;
}

// engine.ts — case 'triforce' add a new branch:
} else if (sc.y === <new boss room y>) {
  pieceIdx = N; warp = { /* overworld */ };
}
```

## Bosses (cross-reference)

Per-dungeon boss roster, with engine notes:

| Dungeon | Boss | Boss type | Body model | Combat shape |
|---|---|---|---|---|
| D1 | Aquamentus | `'aquamentus'` | Single 32×32 | Vertical patrol + 3-way fireball spread |
| D2 | Dodongo | `'dodongo'` | Single 32×32 | Cardinal patrol + 5-fireball burst; bombs stun, arrows kill (Sprint 17 Item 7) |
| D3 | Manhandla | `'manhandla'` | 32×32 body + 4 heads, per-head HP | Body drift; per-head fireball every ~120 frames (Sprint 15b) |
| D4 | Gleeok | `'gleeok'` | 32×32 body + 4 splayed heads, per-head HP | Body stationary; per-head 3-projectile `gleeok_shot` volley + bobbing (Sprint 23b/c). Body invulnerable; only heads take damage. `gleeokPhase` lifecycle: 'active' → 'dying' (90-frame fade) → 'dead' before `handleBossDefeat`. |
| D5–D9 | TBD | — | — | — |

## Boss-Arena Respawn Rule (Sprint 23c Item 10)

Dying inside a D2+ boss arena (any room with `room.boss !== undefined`
AND `currentScreen.y <= -10`) refunds the kid to the dungeon entrance
with `maxHealth` and ALL live-state inventory preserved, instead of
triggering gameover. D1 (Aquamentus, y=-7) intentionally keeps the
legacy gameover flow — the tutorial dungeon's hard death is a recoverable
signal that the kid still needs the sword cave / NPC handoff.

The respawn uses a copy of the y-range table from `save.ts`'s
`dungeonEntranceFor`, kept separate so the in-place respawn doesn't
need a save snapshot round-trip:

| Death y range | Respawn screen | Spawn (col, row) |
|---|---|---|
| -2..-8   | (0,-2)  | (7, 8) |
| -10..-16 | (0,-10) | (7, 8) |
| -18..-25 | (0,-18) | (7, 8) |
| -28..-36 | (0,-28) | (7, 8) |

When you add a new dungeon, extend BOTH `dungeonEntranceFor` (save.ts)
and `dungeonEntranceForRespawn` (engine.ts) — they cover different
paths (gameover-Continue vs in-place boss respawn).

## Multi-grade build-time switch (Sprint 27)

The game ships as a separate Netlify deploy per grade. The `VITE_GRADE`
env var (`k` | `g1` | `g2` | `g3`, default `k`) is read once at build
time by `src/config/grade.ts` and dispatches `src/content/banks/index.ts`
to the right bank set. **This is the SINGLE switch controlling grade
content.** Nothing else — URL params, profile fields, runtime toggles —
should ever influence difficulty. Total isolation between grades is
the per-Netlify-origin localStorage; families bookmark the URL for
their kid's grade.

When `activeBanks.<field>` is null (grade k; or g2/g3 until populated),
the existing K samplers in `education.ts` keep running unchanged. Grade
1 swaps in three banks: math (Math Monster + warp gate), word problems
(school math NPC), spelling (school spelling NPC, OpenMoji 72×72 PNGs).

`JESTER_ENABLED` (also from `grade.ts`, true only for k) gates the
post-D2 Jester arming. Past K, the Jester never spawns, Block Math
Room is unreachable in normal play, and the Jester music never starts.
The code stays intact and testable via `debugSpawnJester()`.
