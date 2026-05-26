# Legend Open Quest — Master Game Database
Source: NES Legend of Zelda, Quest 1, 1986
Compiled from training knowledge. Fetch live reference via `download.bat`.

---

## Exact NES Colors (2C02 PPU Palette)

| Element | Hex | NES Register | Notes |
|---|---|---|---|
| Overworld ground (tan) | `#F8E8B8` | — | Main ground tile color |
| Overworld trees (dark) | `#008800` | — | Tree canopy top |
| Overworld trees (light) | `#00A800` | $2A | Tree body lower |
| Overworld mountains | `#B85800` | — | Brown peaks |
| Overworld water | `#5870F8` | — | Blue lake/sea |
| Overworld path | `#C8B800` | — | Tan road/dirt |
| Dungeon walls | `#6888FC` | — | Teal-blue stone |
| Dungeon floor | `#000000` | $0F | Pure black |
| Dungeon accent / door | `#008888` | — | Teal highlight |
| Dungeon locked door | `#FC8800` | — | Orange locked block |
| HUD background | `#000000` | $0F | Full black strip |
| HUD text | `#FCFCFC` | — | Near-white |
| HUD gold counter | `#F8B800` | — | Rupee / bomb count |
| Heart (full) | `#F83800` | — | Bright red |
| Heart (empty) | `#503000` | — | Dark brown outline |
| Link tunic | `#00A800` | $2A | Green |
| Link skin | `#F8A800` | — | Orange/tan |
| Link hair | `#F83800` | — | Dark orange |
| Link shield | `#F83800` | — | Red shield |
| Blue rupee | `#0058F8` | — | Blue gem |
| Yellow rupee | `#F8B800` | — | Gold gem |
| Red rupee | `#F83800` | — | Red gem (×5) |
| Title screen sky | `#3038EC` | — | Deep blue |
| Title screen text | `#FCFCFC` | — | White |
| Game Over text | `#F83800` | — | Red |

---

## Enemy Stats — NES Quest 1 Accurate

All damage values in half-hearts. HP = hits to kill with wooden sword (1 dmg/hit).

### Overworld Enemies

| Enemy | HP | Sword Hits | Damage | Behavior | Drop |
|---|---|---|---|---|---|
| Octorok (red) | 1 | 1 | 1 | Fires rocks in 4 dirs, random walk | Random |
| Octorok (blue) | 2 | 2 | 2 | As red, slightly faster | Random |
| Tektite (red) | 2 | 2 | 1 | Hops randomly, no projectile | Random |
| Tektite (blue) | 4 | 4 | 2 | As red, larger hop | Random |
| Lynel (red) | 4 | 4 | 4 | Charges player, fires sword beam | Random |
| Lynel (blue) | 8 | 8 | 8 | As red, faster + more aggressive | Random |
| Moblin (red) | 3 | 3 | 2 | Fires arrows in player direction | Random |
| Moblin (blue) | 6 | 6 | 4 | As red, faster | Random |
| Leever (red) | 2 | 2 | 2 | Emerges from ground, circles | Random |
| Leever (blue) | 4 | 4 | 4 | As red, faster emergence | Random |
| Peahat | 4 | 4 | 2 | Spins fast, only stoppable when paused | Random |
| Zola | 4 | 4 | 4 | Rises from water, fires fireballs | Nil |
| Ghini | 1 | 1 | 2 | Graveyard ghost, spawns from gravestones | Nil |
| Armos | 4 | 4 | 4 | Statue that activates on touch | Item/Nil |

### Dungeon Enemies

| Enemy | HP | Sword Hits | Damage | Behavior | Drop |
|---|---|---|---|---|---|
| Keese | 1 | 1 | 1 | Bat, erratic flutter toward player | Random |
| Stalfos | 2 | 2 | 2 | Skeleton, random walk in dungeon | Random |
| Gel | 1 | 1 | 1 | Small slime, splits from Zol | Random |
| Zol | 2 | 2 | 2 | Large slime, splits into 2 Gels on death | Random |
| Rope | 2 | 2 | 2 | Charges in a straight line at player | Random |
| Goriya (red) | 4 | 4 | 2 | Throws boomerang, mirrors player | Boomerang |
| Goriya (blue) | 8 | 8 | 4 | As red, longer boomerang range | Random |
| Darknut (red) | 4 | 4 | 4 | Shielded front — immune to frontal hits | Random |
| Darknut (blue) | 8 | 8 | 8 | As red, faster movement | Random |
| Wizzrobe (red) | 4 | 4 | 4 | Teleports, fires magic beams | Random |
| Wizzrobe (blue) | 8 | 8 | 8 | As red, more frequent shots | Random |
| Wallmaster | 4 | 4 | 8 | Grabs from walls, returns Link to entrance | Nil |
| Blade Trap | ∞ | — | 8 | Invincible, charges when aligned | Nil |
| Like Like | 4 | 4 | 4 | Engulfs Link, steals Magic Shield | Random |
| Bubble | ∞ | — | 0 | Contact disables sword temporarily | Nil |
| Patra | 4+8 | — | 4 | Orbiting eyes around a core; kill eyes first | Key |

### Boss Enemies

| Boss | Dungeon | HP | Damage | Attack Pattern | Drop |
|---|---|---|---|---|---|
| Aquamentus | 1 (Eagle) | 6 | 4 | 3-way fireball spread + forward charge | Bow |
| Dodongo | 2 (Moon) | 3 bombs | 4 | Only killed by bombs in mouth | Magical Boomerang |
| Manhandla | 3 (Manji) | 4 hands | 4 | 4-way fireballs, kill all hands | Raft |
| Gleeok (2-head) | 4 (Snake) | 4 | 4 | 2 serpent heads fire at player | Step Ladder |
| Digdogger | 5 (Lizard) | 2 | 4 | Invincible until whistle used; splits into 3 | Whistle |
| Gohma | 6 (Dragon) | 1 arrow | 4 | One-eyed crab; only vulnerable when eye opens | Magical Key |
| Aquamentus (2nd) | 7 (Demon) | 6 | 8 | As Dungeon 1 but faster shots | Red Candle |
| Manhandla (2nd) | 8 (Lion) | 4 hands | 8 | Faster than Dungeon 3 version | Book of Magic |
| Gleeok (4-head) | 9 (Death Mountain) | 8 | 8 | 4 serpent heads, detached heads persist | — |
| Ganon | 9 (Death Mountain) | 16 | 8 | Invisible, throws trident; Silver Arrows req'd | Princess Zelda |

---

## Items & Equipment

### Permanent Items (Quest 1)

| Item | Location | Effect |
|---|---|---|
| Wooden Sword | Old Man cave (starting area) | Basic sword attack, no beam |
| White Sword | Waterfall cave (requires 5 hearts) | 2× damage |
| Magical Sword | Graveyard cave (requires 12 hearts) | 4× damage, longest beam |
| Blue Ring | Shop (250 rupees) | Halves all damage taken |
| Red Ring | Dungeon 9 | Quarters all damage taken |
| Power Bracelet | Armos statue (Dungeon 1 area) | Pushes heavy blocks in dungeons |
| Ladder | Dungeon 4 boss drop | Cross water/gaps in dungeons |
| Raft | Dungeon 3 boss drop | Cross docks on overworld |
| Recorder (Whistle) | Dungeon 5 boss drop | Reveals dungeons, drains Digdogger |
| Magical Key | Dungeon 6 boss drop | Infinite keys (opens all locked doors) |
| Red Candle | Dungeon 7 boss drop | Permanent fire, unlimited uses |
| Book of Magic | Dungeon 8 | Enables Wand to fire magic projectiles |
| Silver Arrows | Dungeon 9 | Required to deal final blow to Ganon |
| Bow | Dungeon 1 boss drop | Fires arrows (costs 1 rupee each) |
| Magical Boomerang | Dungeon 2 boss drop | Longer range than wooden boomerang |
| Bombs | Shops, drops, pickups | Destroys bombable walls; kills Dodongo |
| Blue Candle | Shop (60 rupees) | Single-use fire per screen, lights dark rooms |
| Wooden Boomerang | Dungeon 1 area (Goriya) | Stuns enemies, retrieves items |
| Wand | Dungeon 6 | Fires magic beams (with Book of Magic) |

### Consumables / Pickups

| Item | Value | Spawn |
|---|---|---|
| Heart | +½ heart | Grass, enemies, pots |
| Blue Rupee | 5 rupees | Enemies, bushes, secrets |
| Yellow Rupee | 1 rupee | Enemies, bushes |
| Red Rupee | — (unused in Q1) | — |
| Key | Unlocks 1 door | Enemies, chests |
| Bomb | +4 to stock | Enemies, chests |
| Fairy | Full HP restore | Fairy ponds (respawn), fountains |
| Heart Container | +1 max heart | Boss drops (1 per dungeon) |
| Clock | Freezes enemies | Enemies |
| Magical Shield | Replaces stolen shield | Shop |

---

## Overworld Key Locations — Quest 1

### Starting Area (Screen 7,7 in grid notation)
Link spawns on middle-left area of the overworld. Dungeon 1 is far to the east.

| Location | Direction from Start | Notes |
|---|---|---|
| Old Man cave (wooden sword) | 1 screen north | Enter cave, old man gives sword |
| Dungeon 1 — Eagle | Far east (cross 2 screens right, 1 down) | Requires no items |
| White Sword waterfall | North, requires 5 heart containers | Cave behind waterfall |
| Blue Candle shop | Various screens | Costs 60 rupees |
| Armos statue area | East of starting area | Walk into Armos to get Power Bracelet |
| Lost Hills | North area (screen loops if wrong path) | Go north 4× to break loop |
| Lost Woods | West area (screen loops if wrong path) | Go west 4× to break loop |
| Graveyard | South-west area | Push gravestones; contains cave secrets |
| Lake Hylia | Large lake, central map | Raft dock to Dungeon 3 |
| Dungeon 5 | Northern area (near Death Mountain) | Requires Ladder |
| Dungeon 6 | Southern coast area | Requires Raft |
| Dungeon 7 | Graveyard area | Requires Recorder |
| Dungeon 8 | South-east, Lion shape | Requires Magical Key |
| Dungeon 9 — Death Mountain | North-east corner | Requires all 8 Triforce pieces |
| Secret shop (letter required) | Various caves | Must show old woman's letter |

### Overworld Secrets (Bomb / Candle / Push)

| Type | Location | Reward |
|---|---|---|
| Bomb wall | East shore, various | Rupees, hearts, or passage |
| Candle burn bush | Various bushes | Stairs to underground shop/info |
| Push gravestone | Graveyard | Staircase to cave |
| Walk into waterfall | North-central | White Sword cave (5 hearts required) |
| Armos touch | East area | Power Bracelet or rupees |
| Bomb wall | Dungeon 1 entrance area | Shortcut |

---

## Dungeon 1 — Eagle (Level 1)

**Shape:** Eagle silhouette (roughly)
**Total rooms:** 16 rooms (map + boss + triforce)
**Boss:** Aquamentus
**Boss item:** Bow
**Heart Container:** 1
**Triforce Piece:** 1st piece

### Room-by-Room Walkthrough

| Room | Enemies | Items / Notes |
|---|---|---|
| Entrance (south) | 2 Stalfos | Door to north only |
| Corridor E | 3 Stalfos | Water corridor east |
| Water hall | Zola | Fires fireballs from water |
| Water room 2 | Zola ×2 | Continue north |
| 4-Stalfos room | 4 Stalfos | Must kill all to proceed |
| Old Man room | None | "EASTMOST PENNINSULA IS THE SECRET" |
| 6 Gels room | 6 Gel | Kill to unlock door |
| Keese room | 4 Keese | Compass chest here |
| Stalfos + Map | 4 Stalfos | Map chest here |
| Key room | 2 Stalfos | Small key |
| Locked door north | — | Use key here |
| Pre-boss hall | 3 Stalfos | Leads to boss |
| Aquamentus room | Aquamentus | 3-way fireballs; 6 hits to kill |
| Item room | — | Bow acquired here |
| Triforce room | — | Collect Triforce Piece 1 |

### Boss — Aquamentus

- **Sprite:** Green dragon-head, faces left
- **Size:** 32×32 px (NES) — 2×2 tiles
- **Attack:** 3-way fireball spread (left, left-down, straight left)
- **Movement:** Rocks side to side slowly, occasionally charges forward
- **HP:** 6 hits (wooden sword)
- **Weakness:** Repeated sword hits or arrows
- **Phase 2:** Moves faster and charges more aggressively at low HP
- **Death:** Explodes, drops Bow, Heart Container appears north
- **NES Color:** Teal-green body (`#008888`), red eyes (`#F83800`)

---

## Dungeon 2 — Moon (Level 2)

**Shape:** Crescent moon
**Boss:** Dodongo
**Boss item:** Magical Boomerang
**Special mechanic:** Dodongo only killed by bombs placed in its path

### Boss — Dodongo

- **Sprite:** Large two-headed dinosaur
- **Attack:** Charges in straight lines
- **HP:** 2 bombs (must walk into bomb)
- **Weakness:** Bomb placed in its path (walks into it)
- **NES Color:** Dark grey body, red outline

---

## Dungeon 3 — Manji (Level 3)

**Shape:** Manji (swastika-rotated symbol)
**Boss:** Manhandla
**Boss item:** Raft
**Special mechanic:** Manhandla has 4 attackable heads; kill all 4

### Boss — Manhandla

- **Sprite:** 4 clawed hands around a central spike ball
- **Attack:** 4-way fireballs from each hand
- **HP:** 1 hit per hand (×4 = 4 total)
- **Weakness:** Hit all 4 hands (Boomerang can multi-hit)
- **NES Color:** Tan/beige body, red claws

---

## Dungeon 4 — Snake (Level 4)

**Shape:** Snake
**Boss:** Gleeok (2-head)
**Boss item:** Step Ladder

### Boss — Gleeok (2-head)

- **Sprite:** 2 serpent necks rising from a base
- **Attack:** Each head independently fires fireballs
- **HP:** 2 hits per head (×2); detached heads fly free
- **Special:** Cutting a head detaches it — it continues flying and shooting

---

## Dungeon 5 — Lizard (Level 5)

**Shape:** Lizard
**Boss:** Digdogger
**Boss item:** Recorder (Whistle)
**Special mechanic:** Must use Recorder to shrink Digdogger before it can be damaged

### Boss — Digdogger

- **Sprite:** Spiked eyeball
- **Invincible until:** Recorder played (shrinks into 3 tiny Digdoggers)
- **After shrink:** Small versions take 1 hit each (×3)

---

## Dungeon 6 — Dragon (Level 6)

**Shape:** Dragon head
**Boss:** Gohma
**Boss item:** Magical Key
**Special mechanic:** Only vulnerable when eye is open; Bow + Arrow one-shots it

### Boss — Gohma

- **Sprite:** Large crab with single eye
- **Attack:** Fires from eye when open
- **HP:** 1 Arrow (or 2 sword hits in the brief open window)
- **Pattern:** Eye opens/closes; shoot immediately when it opens
- **NES Color:** Red-orange body, blue eye

---

## Dungeon 7 — Demon (Level 7)

**Shape:** Demon face
**Boss:** Aquamentus (2nd appearance)
**Boss item:** Red Candle
**Notable:** Requires Recorder to locate on overworld

---

## Dungeon 8 — Lion (Level 8)

**Shape:** Lion face
**Boss:** Manhandla (2nd appearance, 4 heads)
**Boss item:** Book of Magic
**Notable:** Darknut-heavy dungeon; many Like Likes

---

## Dungeon 9 — Death Mountain (Level 9)

**Shape:** Complex skull/death mountain
**Boss 1:** Gleeok (4-head variant)
**Final Boss:** Ganon
**Required:** All 8 Triforce pieces + Silver Arrows

### Final Boss — Ganon

- **Sprite:** Invisible during fight (shadow/sparks only)
- **Attack:** Throws flaming trident in spread patterns; fire bats circle arena
- **Phase 1:** Player must survive trident throws and locate Ganon by hit sparks
- **Phase 2:** Set Ganon on fire with Silver Arrow to make him visible, then kill
- **Required items:** Silver Arrows (final blow only); any weapon for HP
- **Death:** Disintegrates; Princess Zelda appears; game ends
- **NES Color:** Shadow form (invisible); glimpses show blue-grey

---

## HUD Layout — NES Reference

```
┌──────────────────────────────────────────────────────────────────┐
│ -LIFE-                                                           │
│ ♥♥♥♥♥♥♥♥  (8 hearts max shown; more hearts = extra rows)       │
│                                                                  │
│ ★000  KEY:0  BOMB:08   B:[ITEM]  A:[SWORD]                      │
└──────────────────────────────────────────────────────────────────┘
```

| Element | NES Position | Size | Color |
|---|---|---|---|
| "LIFE" label | Top-left area | Small caps | White |
| Heart row | Below label | 8 hearts × 8px | Red / Dark |
| Rupee (★) icon | Left of counter | 8×8 px | Flashing blue/yellow |
| Rupee count | Next to icon | 3 digits | White |
| Key icon | Center-left | 8×8 px | Yellow |
| Key count | Next to icon | 2 digits | White |
| Bomb icon | Center | 8×8 px | Dark |
| Bomb count | Next to icon | 2 digits | White |
| B item icon | Right area | 16×16 px | Varies |
| A sword icon | Far right | 16×16 px | — |
| Map area | Right strip | 64×88 px | See minimap colors |

---

## Minimap Colors (NES Dungeon)

| State | Color |
|---|---|
| Unexplored room | Dark brown / `#503000` (off) |
| Explored room | Teal-blue / `#008888` |
| Current room | Flashing white / `#FCFCFC` |
| Boss room | Flashing red / `#F83800` |
| Triforce room | Flashing yellow / `#F8B800` |

---

## Screen Transition Reference

| Type | Duration | Effect |
|---|---|---|
| Overworld scroll | Instant wipe | Screen snaps to next room (no slide animation on NES) |
| Dungeon room enter | Slide wipe | ~20 frames pan; black border visible |
| Staircase / cave warp | Fade to black | ~30 frames fade out, ~30 frames fade in |
| Game Over | Fade to red | Red flash then "GAME OVER" text |
| Name Entry | — | 8-character name entry screen |
| Triforce collect | Flash cycle | Rainbow flash + fanfare |
| Zelda rescue | Fade to white | Ending cutscene begins |

---

## Sound Effects Reference

| Event | NES Sound |
|---|---|
| Sword swing | Short high buzz |
| Enemy hit | Medium-pitched ding |
| Enemy die | Descending electronic crunch |
| Link damaged | Low buzz/thump |
| Item pickup | Rising arpeggio |
| Rupee pickup | Short high ping |
| Heart pickup | Short warm tone |
| Key pickup | Ascending tones |
| Bomb place | Short hiss |
| Bomb explode | Loud burst + rumble |
| Boomerang | Oscillating pitch (rises and falls with travel) |
| Locked door open | Low click |
| Staircase descend | Short descending arpeggio |
| Boss entry | Dramatic stinger |
| Triforce collect | Multi-octave ascending arpeggio |

---

## NES Overworld Screen Grid (Partial — Quest 1)

The NES overworld is 16 columns × 8 rows = 128 screens total.
Link starts at approximately column 7, row 7 (0-indexed).

| Col | Row | Notable Content |
|---|---|---|
| 7 | 7 | Link start / Old Man cave above |
| 7 | 6 | Old Man cave (Wooden Sword) |
| 12 | 7 | Dungeon 1 entrance |
| 2 | 3 | Lost Woods (loops west) |
| 5 | 0 | Lost Hills (loops north) |
| 3 | 7 | Graveyard |
| 6 | 5 | Lake Hylia region |
| 15 | 5 | Dungeon 6 dock area |
| 4 | 0 | Dungeon 5 area |
| 15 | 0 | Dungeon 9 (Death Mountain) |

---

## Sprite Dimensions (NES Native)

All sprites are 8×8 px or 16×16 px (2×2 tile) in hardware.
The game canvas pixel-doubles to effective 16×16 or 32×32.

| Sprite | NES Size | Game Size |
|---|---|---|
| Link | 16×24 px (3 tiles tall) | 16×16 (cropped to hitbox) |
| Octorok | 16×16 px | 16×16 |
| Lynel | 16×16 px | 16×16 |
| Aquamentus | 32×32 px | 32×32 |
| Manhandla | 32×32 px (center) + 4× 8×16 | 32×32 |
| Ganon | 32×32 px | 32×32 |
| Heart | 8×8 px | 8×8 |
| Rupee | 8×8 px | 8×8 |
| Sword beam | 8×8 px | 8×8 |
| Bomb | 8×8 px | 8×8 |

---

## Animation Frame Counts (NES)

| Sprite | Frames | Frame Rate |
|---|---|---|
| Link walk | 2 frames | Alternates every 8 game frames |
| Link attack | 1 frame (hold sword out) | — |
| Octorok walk | 2 frames | Alternates every 8 frames |
| Keese flutter | 2 frames | Alternates every 4 frames |
| Candle flame | 2 frames | Alternates every 8 frames |
| Aquamentus | 2 frames | Alternates every 16 frames |
| Fairy | 2 frames | Alternates every 8 frames |
| Rupee | 3 frames | Rotates every 8 frames |
| Explosion | 3 frames | 8 frames each |

---

## File Reference Map

| File | Contents |
|---|---|
| `reference/download.bat` | Windows batch script to fetch all web assets |
| `reference/walkthrough.html` | Zeldadungeon.net walkthrough (run download.bat) |
| `reference/dungeon1_map.png` | Eagle dungeon room map (run download.bat) |
| `reference/overworld_map.png` | Full overworld map (run download.bat) |
| `reference/sprites/link_forward.gif` | Link facing down (run download.bat) |
| `reference/sprites/octorok_red.gif` | Red Octorok sprite (run download.bat) |
| `reference/sprites/tektite_red.gif` | Red Tektite sprite (run download.bat) |
| `reference/sprites/lynel_red.gif` | Red Lynel sprite (run download.bat) |
| `reference/sprites/moblin_red.gif` | Red Moblin sprite (run download.bat) |
| `reference/sprites/leever_green.gif` | Green Leever sprite (run download.bat) |
| `reference/sprites/peahat.gif` | Peahat sprite (run download.bat) |
| `reference/sprites/zola.gif` | Zola sprite (run download.bat) |
| `reference/sprites/keese.gif` | Keese sprite (run download.bat) |
| `reference/sprites/stalfos.gif` | Stalfos sprite (run download.bat) |
| `reference/sprites/darknut_red.gif` | Red Darknut sprite (run download.bat) |
| `reference/sprites/wizzrobe_red.gif` | Red Wizzrobe sprite (run download.bat) |
| `reference/sprites/wallmaster.gif` | Wallmaster sprite (run download.bat) |
| `reference/sprites/aquamentus.gif` | Aquamentus boss sprite (run download.bat) |
| `reference/sprites/sword.gif` | Sword item sprite (run download.bat) |
| `reference/sprites/boomerang.gif` | Boomerang item sprite (run download.bat) |
| `reference/sprites/bomb.gif` | Bomb item sprite (run download.bat) |
| `reference/sprites/candle_blue.gif` | Blue Candle sprite (run download.bat) |
| `reference/sprites/heart.gif` | Heart pickup sprite (run download.bat) |
| `reference/sprites/rupee_blue.gif` | Blue Rupee sprite (run download.bat) |
| `reference/sprites/triforce_piece.gif` | Triforce Piece sprite (run download.bat) |
| `reference/GAME_DB.md` | This file — master game database |
| `VISUAL_REFERENCE.md` | Implementation visual spec (colors, sprites, HUD) |
| `SESSION1_REPORT.md` | Session 1 completed work log |
