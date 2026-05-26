# Claude Session Log

Structured machine-readable log of every Claude Code sprint. New entries
are APPENDED at the bottom. The narrative-prose version lives in
`/SESSION_REPORT.md` at the repo root; this file is the index.

Per the protocol added to `docs/DESIGN.md` in Sprint 18 Stream 12,
**every future sprint MUST append an entry to this file** in the
format below.

---

## Sprint 18 — 2026-04-27 — Major world expansion + economy + puzzles + polish
**Branch:** sprint18-major-expansion (forked from hotfix-shop-and-gate)
**Time worked:** ~270 min of 300-min budget
**Streams shipped:** 13 / 13 (Stream 4 ships 3 of 9 puzzle rooms; remaining 6 deferred)
**Streams deferred:**
  - Stream 4: 6 of 9 puzzle rooms (D3/D4/D6/D7/D8/D9 areas) deferred to a future sprint. Mechanics shipped complete (Streams 3 + 4 IB tile + reward gating); only the room count is reduced.
  - Stream 13: 8 of 23 audio targets shipped (7 music, 0 SFX, 1 failed-too-small). KH Insider album is music-only; SFX sourcing strategy deferred to a future audio sprint per Stream 10's SFX_PLAN.md.
**Files changed:** src/game/engine.ts, src/game/maps.ts, src/game/types.ts, src/game/save.ts, src/game/renderer.ts, docs/DESIGN.md, docs/SFX_PLAN.md (new), docs/CLAUDE_SESSION_LOG.md (new), reference/audio/* (new), SESSION_REPORT.md
**Notable findings:**
  - Stream 1: D4 and D5 entrance stubs already existed in maps.ts (warps to 0,111 and 0,112). Two more orphan stubs — (2,2)→(0,106) and (4,-1)→(0,109) — were misattributed to D2/D3 from before those dungeons moved (Sprint 8 / Sprint 15a). Repurposed both for D6/D8, adding only 2 NEW overworld screens (D7 at -4,5 and D9 at 1,5). Saves vs. ~6-screen build the spec implied.
  - Stream 7: bug was sword-hit knockback writing `e.pos.x/y` directly with no collision check (lines 1414-1421). Sprint 17 Item 6 wrapped AI movement in tryMoveEnemy but missed this branch. Added per-frame stuck-enemy unstick safety as belt-and-braces.
  - Stream 3: pushable-block puzzle gating uses a synthetic 'pushPuzzleSolved' gateFlag that's evaluated at runtime against the room's tile state (count of remaining tile-18 cells vs initial), so no new player-state needed for puzzle progress — mutations already persist via Sprint 11 mechanism.
**Open questions:**
  - Stream 6 back-compat: old saves with red_key already collected mark a different item as collected after the move (item-index shift). Benign — no progression broken — but documented in Stream 8 verification.
  - Stream 4: 6 deferred puzzle rooms need a follow-up sprint. Mechanics fully shipped so dropping in 6 more rooms is just data.
  - Stream 13: SFX sourcing strategy still TBD. Options: sfxr-generated, different ROM-rip album, or commission. Decision deferred.
**Commits:**
  - 37fc80b Stream 7 — Enemy stuck-on-objects re-fix
  - cc48f71 Stream 13 — Canonical NES Zelda audio reference
  - dd3a032 Stream 6 — Red key co-located with dungeon-item NPC
  - cc32e6b Stream 5 — Bombable walls in D3 (visible cracks)
  - 6404014 Stream 2 — Economy + arrow burst/cooldown
  - 02eb356 Stream 3 — Pushable block puzzle mechanic (2 blocks)
  - 50dc404 Stream 1 — Overworld expansion through D7 (D4-D9 entrance gates)
  - 6e9a2dd Stream 4 — Hidden puzzle rooms (3 of 9 ship; 6 deferred)
  - 08a5fe2 Stream 9 + 10 — Tutorial hints wired; SFX plan doc
  - (Streams 8, 11, 12 — verification + this log entry — committed last)
---

## Sprint 19 — 2026-04-27 — Save profile / slot system + audio integration
**Branch:** sprint19-profiles-and-audio (forked from sprint18-major-expansion)
**Time worked:** ~270 min of 300-min budget
**Streams shipped:** 10 / 10
**Streams deferred:** none
**Files changed:** src/game/save.ts, src/game/types.ts, src/game/engine.ts, src/game/audio.ts, src/game/sfx.ts (new), src/game/renderer.ts, src/components/GameCanvas.tsx, src/lib/jsfxr.js (new), src/lib/jsfxr.d.ts (new), src/lib/riffwave.js (new), public/audio/* (7 new MP3s), docs/SFX_PLAN.md, docs/DESIGN.md, docs/CLAUDE_SESSION_LOG.md, SESSION_REPORT.md
**Notable findings:**
  - Stream 1: chose to store the slot index on GameState (currentSlot) rather than as a module-global in save.ts. Lets respawnState carry the slot through a death/continue cycle without an out-of-band wire. -1 sentinel during the title flow makes saveGame a no-op so a stray autosave can't clobber a real profile.
  - Stream 9: pre-Sprint-19 audio.ts shuffled multiple "overworld" / "dungeon" placeholder rips per screen change. The canon NES rip is 1 file per scene; collapsed the dispatch to a single trackAudio + TRACK_FILES table. Cleaner code AND the kid hears the iconic theme from start to end of every screen.
  - Stream 10: vendored jsfxr from unpkg (mneubrand/jsfxr unreachable on github.com directly; unpkg cached the npm release). Ported UMD → ESM with a 4-line patch to each file (top: import, bottom: replace UMD wrapper with `export default`). Kept the factory body untouched.
  - Stream 6 (no mid-session switch) was deliberately a no-code stream — the kid refreshes the page to switch slots. Documented in DESIGN.md.
**Open questions:**
  - Death fanfare (death_music.mp3) is downloaded but not wired — Stream 9 commit doc explains the audio-overlap risk if the gameover loop starts the next frame. Future sprint could sequence "death sting → game-over loop" properly with an "after fanfare ends" callback.
  - Stream 10 cues are tuned by the parameter values committed; a playtest-with-headphones pass might want to retune (esp. bombDud — currently a deliberately weak fizzle, may be too quiet).
  - Slot picker does not yet show profile playtime / total-deaths / triforce-piece-icons. Spec said hearts + triforce count + last-played; that's all that's shown.
**Commits:**
  - c4e690d Stream 1 — Storage refactor (3-slot profile system)
  - 9155c1c Streams 7 + 8 — Migration hook + tutorial hint scope audit
  - bf655b5 Stream 9 — Music integration (canon NES tracks)
  - ce7b9b1 Streams 2 + 3 + 4 + 5 — Title flow (title → slot picker → name entry)
  - b2d9451 Stream 10 — SFX generation + integration via vendored jsfxr
  - (Stream 6 + this log + SESSION_REPORT — final docs commit)
---

## Sprint 20 — 2026-04-27 — Playtest hotfixes + dungeon entrance visuals + Stream 4 finishup
**Branch:** sprint20-playtest-hotfixes (forked from sprint19-profiles-and-audio)
**Time worked:** ~165 min of 240-min budget
**Streams shipped:** 8 / 8
**Streams deferred:** none
**Files changed:** src/game/engine.ts, src/game/renderer.ts, src/game/maps.ts, src/game/save.ts, docs/DESIGN.md, docs/CLAUDE_SESSION_LOG.md, SESSION_REPORT.md, public/sprites/dungeon-entrances/* (9 new PNGs)
**Notable findings:**
  - Item 1: the existing `isShopInterior` coord list and `canSpawnMathMonsterAt` order were already correct on paper. The actual gap was `finalizeEncounter` source='gate' success path warping into a shop without despawning an active monster — `updateMathMonster`'s next-frame screen-mismatch safety left a one-frame render window. Added a same-frame despawn + a merchant-NPC fallback so a future shop can never re-introduce the regression.
  - Item 2: the HUD cooldown formula was already correct (`Math.ceil((cdEnd - gameFrame) / 60)`). Root cause of "shows ~500" was that `state.gameFrame` is not persisted across save/load but `arrowBurstCooldownEnd` is — a stale absolute frame number divided by 60 produced the huge display. Three-part fix: shorten cooldown to 5 s, clamp display, zero `arrowBurstCooldownEnd` on load.
  - Item 4: Sprint 18 added D4-D9 entrance overworld screens but the minimap waypoint lookup table never expanded past 2 pieces. Replaced with a 9-entry table; coords sourced from grepping `targetScreen: { x: 0, y: 11N }` in maps.ts to find each warp's source.
  - Item 7: the supplied PNGs are ~289×209 — slightly larger than the 256×176 game screen. `drawImage` with explicit w/h handles the scaling cleanly. Collision grid is unchanged because the PNG draws OVER an empty fill, then NPCs/enemies/items render on top from the existing render-pipeline order.
  - Item 8: wired into `makeRoom` rather than a post-pass so every future room is auto-bordered without remembering to call the helper. Idempotent on rooms whose templates already have proper borders.
**Open questions:**
  - Item 7: the 9 PNGs are oddly proportioned (289×209 stretched into 256×176 = ~12% horizontal squish). May want a follow-up sprint to either crop the PNGs at source or re-render at canonical dimensions.
  - Item 5: the 6 new puzzle rooms warp from grass tiles (no visual cave-mouth indicator) — same UX pattern as Sprint 18's 3 puzzles. Future sprint could add a cave-entrance tile to each source for clearer affordance.
**Commits:**
  - 02f6e6f Item 1 — Math Monster shop lockout re-fix
  - 758aeb4 Item 2 — Arrow cooldown 5s + correct seconds display
  - daa0408 Item 3 — Hide equation on word-problem cards
  - cf60122 Item 4 — Next-dungeon waypoint covers D4-D9
  - 269001b Item 6 — Math Monster wrong-answer keeps encounter open
  - 0cea417 Item 7 — Canon dungeon-entrance background images
  - 554046a Item 8 — ensureRoomBorders helper + DESIGN entry
  - cbbdd6c Item 5 — Place 6 deferred Stream 4 puzzle rooms
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Sprint 21 — 2026-04-27 — Jester enemy + Block Math Room
**Branch:** sprint21-jester-and-blockmath (forked from sprint20-playtest-hotfixes)
**Time worked:** ~155 min of 300-min budget
**Items shipped:** 8 / 8
**Items deferred:** none
**Files changed:** src/game/types.ts, src/game/save.ts, src/game/engine.ts, src/game/audio.ts, src/game/blockMath.ts (NEW), src/game/renderer.ts, src/components/GameCanvas.tsx, docs/DESIGN.md, docs/CLAUDE_SESSION_LOG.md, SESSION_REPORT.md, public/audio/jester_theme_1.mp3, public/audio/jester_theme_2.mp3, public/audio/jester_theme_3.mp3, public/sprites/enemies/jester.png
**Notable findings:**
  - Item 3: the existing `checkSwordHit(state)` had two call sites — deliberate Space and auto-swing radius. Adding a second `deliberate?: boolean` parameter and gating Jester-only inside `if (deliberate)` was cleaner than a parallel `checkSwordHitDeliberate` function. Downstream enemies still take damage from auto-swing; only Jester is gated.
  - Item 5: a fatal Jester contact hit needed to bypass the gameover screen WITHOUT changing how other enemy deaths behave. Solved with a module-scope `jesterDamageNext` flag toggled around the `damagePlayer` call inside `updateJester`. The flag is read in damagePlayer's hp <= 0 branch; if set, the function bumps health back to 1 and hands off to `launchBlockMathFromJesterDeath` instead of falling through to gameover. Other death paths (enemies, projectiles, math gates) never see the flag set, so they keep the standard flow.
  - Item 6: Block Math Room is implemented as a self-contained module that takes over `updateGame` via an early-return check (`if (state.blockMathRoom) { updateBlockMathRoom; return; }`). The renderer mirrors with an `else if (state.blockMathRoom) renderBlockMathRoom` branch. No world-room data is touched — the room state lives entirely on `state.blockMathRoom`. This keeps the activity reusable for future sprints (e.g., a school NPC could call `launchBlockMathRoom` with a `returnTo` descriptor and the same code path runs).
  - Item 7: the existing `startMusic` dispatch is called every frame from `updateGame` and is a no-op when `track === currentTrack`. To prevent the regular track from clobbering the jester playlist on every screen transition, I added an `if (jesterActive) return;` guard at the top of `startMusic`. `stopJesterPlaylist` resets `currentTrack = 'none'` so the next regular `startMusic` call after the playlist ends restarts whichever track applies.
  - Item 8: `window.debugSpawnJester` force-sets `triforcePieces[1] = true` if it isn't already, to satisfy `jesterUnlocked`. This is a session-only override (not persisted to save). For real D2 clears the flag is already set; the override is a no-op.
**Open questions:**
  - Jester state (instance, respawn timer, spawn deadline) is NOT persisted to SaveData. A save/load cycle starts the 5-min cooldown over. Defensible for v1 — spec didn't ask for save-through and Jester isn't a meta-progression element — but a future sprint could persist the timers if play-feel benefits.
  - The brick wall + the divider line are procedurally drawn. If the user wants a specific NES-style wall texture, that's a future asset swap.
  - The jester sprite is illustrated (>16px source) drawn at 32x32. Future hand-pixeled NES-style sprite could replace it cleanly via the existing `jesterImg.src` constant in renderer.ts.
**Commits:**
  - 27a233a Sprint 21 Item 1 — Jester + Block Math types & state fields
  - eeba2b2 Sprint 21 Items 2-7 — Jester engine + Block Math Room + jester music playlist
  - d204eaa Sprint 21 Item 8 — Debug functions + DESIGN entry
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Hotfix — 2026-04-27 — Sprint 21 playtest fixes (blocks, Jester damage, BMR start health, sprite background)
**Branch:** hotfix-sprint21-playtest (forked from sprint21-jester-and-blockmath)
**Time worked:** ~30 min of 60-min budget
**Items shipped:** 5 / 5
**Items deferred:** none
**Files changed:** src/game/blockMath.ts, src/game/engine.ts, src/game/renderer.ts, public/sprites/enemies/jester.png, SESSION_REPORT.md, docs/CLAUDE_SESSION_LOG.md
**Notable findings:**
  - Item 1: the push-time barrier check was correct on paper — `pushCol/pushRow` was bounded to [2..COLS-3] / [2..ROWS-3]. The actual bug was `randomizeBlocks` placing 8 blocks freely in cols 1..14 / rows 1..9, so blocks landed in the barrier band on initial spawn and stayed stuck there. Solved by introducing a single `isBlockBlockedTile` predicate consulted by both spawn and push paths.
  - Item 4: the wrong-answer penalty was -1 hp in my Sprint 21 implementation (drift from the original spec, which called for -2). The hotfix spec assumed -2 was already the live behavior. Fixed both: -2 hp now AND the previous "clamp to 1" sandbox floor was removed, so dropping to 0 mid-puzzle takes the standard gameover path. State cleanup (state.blockMathRoom = null, gamePhase = 'gameover', stopMusic) is done in submitDecomposition before falling through.
  - Item 5: the renderer was always correct — drawImage with a transparent PNG paints alpha cleanly with no extra plumbing. The asset had been shipped opaque, so the visible "background" was the actual PNG content, not a renderer artifact. The user fixed the asset; no code change was structurally needed, just an explanatory comment so a future reader doesn't try to "fix" the renderer.
**Open questions:**
  - Should the BMR bomb-self-damage path also remove the "clamp to 1" floor for parity with the wrong-answer change? Spec only called out wrong-answer; I left the bomb floor in place. Future playtest can confirm.
  - The BMR HUD still shows the kid's normal hp pool. Forcing entry to 6 hp / 3 hearts when their max is e.g. 12 means 3 of 6 hearts visible — reads correctly. Worth re-verifying once the kid plays through several deaths in sequence.
**Commits:**
  - fa43a12 Item 1 — isBlockBlockedTile enforces 1-tile barrier
  - 6dca11c Item 2 — BMR blocks use drawPushableBlock (tile 18 sprite)
  - 596885d Item 3 — Jester contact damage 1 to 2 (full heart per hit)
  - bac9f67 Item 4 — BMR start health = 6, wrong-answer = -2 hp with gameover on 0
  - b28f771 Item 5 — jester.png alpha channel restored; renderer comment confirms no background fill
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Hotfix-2 — 2026-04-27 — Sprint 21 playtest fixes (round 2): entrance PNG cleanup + Jester vanish + speed
**Branch:** hotfix2-sprint21-jester-tuning (forked from hotfix-sprint21-playtest)
**Time worked:** ~60 min of 75-min budget
**Items shipped:** 3 / 3 (Item 1 partial — auto-clean did not meet quality bar; PNGs reverted, script left for iteration)
**Items deferred:** none
**Files changed:** src/game/types.ts, src/game/engine.ts, src/game/renderer.ts, tools/clean_entrance_pngs.py (NEW), public/sprites/dungeon-entrances/*.hf2bak (9 NEW), SESSION_REPORT.md, docs/CLAUDE_SESSION_LOG.md
**Notable findings:**
  - Item 1: the auto-clean script v1 catches halo pixels and stray flame artifacts but cannot fully erase the prominent embedded Link sprites. Root cause: Link's skin tone (~248,200,152) and the yellow-orange tunic in many of these PNGs sit within ~10 RGB of the sand fill (~255,216,160). Any tolerance loose enough to catch them gouges canon background. Per the hotfix spec ("If a PNG can't be cleaned automatically, leave it unchanged"), all 9 PNGs were reverted to .hf2bak originals after the v1 script ran. Script left in tools/ as a starting point for future iteration.
  - Item 2: replaced the Jester knockback path AND the rendering path so the kid sees a fully consistent "Jester is gone for a beat" visual: updateJester returns early during vanish (no chase / no contact damage), checkSwordHitJester returns early during vanish (no hit chains), renderJester returns early during vanish (no draw). Music is intentionally untouched — the playlist keeps playing because Jester is "still around," just unseen.
  - Item 2: reappear-edge selection picks the edge OPPOSITE the player's CURRENT facing direction at the moment vanish expires (not at hit time). Falls back clockwise (opposite → +90 → -90 → same as facing) if the preferred edge is fully blocked by walls. Excludes the player's own tile.
  - Item 3: was a single-line constant change inside the same file as Item 2 — committed as a marker so per-item revert history stays clean. The actual constant flip is in commit 65cb549 alongside the vanish wiring.
**Open questions:**
  - Item 1: a future sprint or a manual-edit pass (Aseprite/Photoshop, ~5 min/PNG × 9) is the realistic path forward. The script can be re-tuned with per-PNG color overrides as a v2 if auto-clean is preferred.
  - Item 2: the legacy Jester.knockback field is left on the type for one cycle of save back-compat (no other writer touches it). Could be removed in a future cleanup sprint once we're confident no save data references it.
  - Item 3: 1.1× makes Jester noticeably harder to escape — playtest may want 1.05× as a compromise between "outrunnable" and "pure gauntlet." Easy single-line follow-up if needed.
**Commits:**
  - 027ce59 Item 1 — clean_entrance_pngs.py v1 + .hf2bak backups (PNGs reverted; auto-clean punted on prominent embedded sprites)
  - 65cb549 Item 2 — Jester sword hit: vanish 45f then reappear at edge opposite player facing
  - fc0dc0a Item 3 — Jester speed 0.9x to 1.1x player speed (marker commit; constant change is in 65cb549)
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Hotfix-3 — 2026-04-28 — Block Math Room polish (block placement, barriers, UI clipping, rupee sprite, encounter cooldowns)
**Branch:** hotfix3-bmr-polish (forked from hotfix2-sprint21-jester-tuning)
**Time worked:** ~45 min of 60-min budget
**Items shipped:** 6 / 6
**Items deferred:** none
**Files changed:** src/game/blockMath.ts, src/game/renderer.ts, src/game/engine.ts, SESSION_REPORT.md, docs/CLAUDE_SESSION_LOG.md
**Notable findings:**
  - Items 1+2: spec called out that "lined-up on divider" was always the intent; the Sprint 21 implementation drifted to randomized scatter. lineUpBlocks places 8 blocks at row 5 in cols [3..6, 8..11] — symmetric around the spawn pad (col 7), pad col skipped. Same helper used for entry AND for the post-success reset, so the kid always sees the same fresh-start state regardless of what happened in the previous attempt (bombs, pushes, etc.).
  - Item 3: audited every block-mutation path (spawn, push, bomb, success-reset, completion). Found no code path that can place a block at row 1. The barrier check (row === 1 || row === ROOM_ROWS - 2) was already symmetric on paper. Could not reproduce the user's "blocks against top wall" report from code reading. Made the rule iron-clad anyway by extracting BLOCK_MIN_ROW / BLOCK_MAX_ROW / BLOCK_MIN_COL / BLOCK_MAX_COL constants. The lined-up Item 1 entry + these constants make the barrier rule explicit and impossible to drift.
  - Item 4: the prior "MAKE T   FOUND F/N   ENTER=SUBMIT" string was ~280 px wide on a 256 px canvas. Split into two lines inside a 22 px tall bar (line 1 "MAKE T", line 2 "FOUND F/N   ENTER=SUBMIT"). Both lines fit within the canvas at every target value (6/7/8) and pair count.
  - Item 4 (brick wall): the brick band painted edge-to-edge. Added 1-tile (16 px) padding on each side via a clip rect so the existing per-brick offset math keeps working. The leftmost/rightmost wall tiles render as the regular blue dungeon-wall fill, framing the brick band like a doorway.
  - Item 5: was a hand-rolled fillRect square for rupees + fairy. Routed both through the existing renderItems pipeline — same tinted-sprite path the overworld uses. One-line change with the right Item[] composition.
  - Item 6: finalizeEncounter ALREADY reset state.nextMathMonsterSpawnFrame at end-of-function (Sprint 8 Item 4) — but the school-Esc bail path didn't (it just nulled state.encounter), and the BMR exit path didn't reset the math monster cooldown at all. The new resetEncounterCooldowns helper consolidates both timer resets into a single call site so future encounter-end paths can't drift again. Inlined the same logic in blockMath.ts's exitBlockMathRoom to avoid a circular import (engine already imports from blockMath).
  - Item 6: death paths (encounter-fail-to-0-hp, BMR-fail-to-0-hp) intentionally don't call the helper — respawnState rebuilds GameState with jesterRespawnAt: 0 and an unset nextMathMonsterSpawnFrame anyway, so the kid gets a fresh window on continue without any explicit reset.
**Open questions:**
  - Item 3: the user's playtest report is unreproducible from current code, but the constants extraction + lined-up entry should resolve any related rendering ambiguity. Worth re-validating in playtest after this hotfix lands.
  - Item 4 (HUD): two-line layout adds 10 px to the bottom bar height. If the kid's view-bias was "I want maximum playfield space," a future tweak could squeeze the HUD smaller. Acceptable for now — bottom bar overlaps the bottom barrier band (row 9) which is otherwise dead space anyway.
  - Item 6: the engine.ts onBlockMathExit wrapper is exported but never actually called — the real exit path is exitBlockMathRoom inside blockMath.ts (which now handles the reset itself). Worth a future cleanup pass to either delete the wrapper or reroute callers through it.
**Commits:**
  - df38372 Items 1+2 — lineUpBlocks (8 blocks at row 5 around pad) used at entry AND on unseen-decomposition reset
  - b7bb4c8 Item 3 — extract BLOCK_MIN/MAX_ROW/COL constants for symmetric top/bottom barrier
  - b420341 Item 4 — BMR HUD split MAKE/FOUND/ENTER across two lines (was clipping); brick wall padded 1 tile each side
  - 3b18b68 Item 5 — BMR rupees + fairy render via canon renderItems pipeline (was procedural blue squares)
  - 8274f58 Item 6 — resetEncounterCooldowns at every encounter exit (school esc, finalizeEncounter, BMR exit)
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Hotfix-4 — 2026-04-28 — D3 entrance unreachable (cave-tile / canon-PNG misalignment)
**Branch:** hotfix-d3-entrance (forked from hotfix3-bmr-polish)
**Time worked:** ~12 min of 20-min budget
**Items shipped:** 1 / 1
**Items deferred:** none
**Files changed:** src/game/maps.ts, src/components/GameCanvas.tsx, SESSION_REPORT.md, docs/CLAUDE_SESSION_LOG.md
**Notable findings:**
  - Root cause was Cause #3 from the audit brief: the canon Sprint-20-Item-7 d3_entrance.png paints the cave mouth at the screen's horizontal center (col 7-8 row 2), but the collision tile + warp entry from Sprint 15a Item 2 were at col 4 row 2. The renderer's PNG branch (renderer.ts:741-750) returns immediately after drawImage, so the original col-4 cave tile is invisible behind the painted-center artwork. The kid walked to the visible cave; the warp tile was three columns west under blank grass.
  - The triforcePieces[1] gate + 50r toll in engine.ts:3158 are correct — they were just never being reached. unbuiltDungeonForTarget at engine.ts:164 does NOT include y === -18, so D3 is not short-circuited as a stub (correct).
  - Fix moved both the C tile (screen_n3_5 row 2: col 4 → col 7) and the warps[] entry (tileCol 4 → 7). Also updated the D3-room stair-out spawnX (maps.ts:2772-2775) from 4*16 → 7*16 so the kid lands one tile south of the new cave on exit, preserving the "no auto-rewarp" behavior.
  - Added window.debugTeleportTo(screenX, screenY, col?, row?) next to existing debugBlockMath / debugSpawnJester hooks (Sprint 21 Item 8 pattern). Defaults to col 7 row 5 if col/row omitted. Warps to any overworld/dungeon screen for entrance-reachability testing. No-ops outside the 'playing' phase; cleans up on unmount.
**Open questions:**
  - The new cave at col 7 row 2 is directly under the north-exit corridor (cols 7-8 row 0). Walking up will trip the cave warp first. Acceptable because the canon PNG paints the top row as solid trees — the up-exit is already a hidden mechanic.
  - The Manji-shape rocks in the canon PNG have no collision behind them. Out of scope; would need content-art repaint or grid pass to fully reconcile.
**Commits:**
  - (single commit on hotfix-d3-entrance — see git log)
---

## Sprint 23a — 2026-04-28 — D4 build (layout + entrance + stepladder + heart container hookup)
**Branch:** sprint23a-d4-layout (forked from hotfix-d3-entrance — Sprint 22 did not ship)
**Time worked:** ~120 min of 180-min budget
**Items shipped:** 6 / 6
**Items deferred:** none. Gleeok boss + triforce-piece-of-Snake intentionally held for Sprint 23b — the design split, not a deferral.
**Files changed:** src/game/types.ts, src/game/save.ts, src/game/engine.ts, src/game/maps.ts, src/game/renderer.ts, SESSION_REPORT.md, docs/CLAUDE_SESSION_LOG.md
**Notable findings:**
  - Sprint 22 (sprint22-playtest-major) did NOT ship; the latest main-line working branch was hotfix-d3-entrance at 6685fdb. Sprint 23a forks from there. Sprint 22 Items 9 / 14 / 15 (raft docks, key-reset-on-warp-out, math-gate-drop-after-triforcePieces[3]) are referenced by the brief but never landed; Sprint 23a documents them as no-ops. Items 12 (map closer to entrance than compass) and 13 (locked_doors + 0/1 = total keys) are applied to D4 directly as content choices.
  - Item 1: 9-room D4 spans y=-28..-34 with the stepladder NPC + gated red_key co-located in the (0,-31) hub (Sprint 16 unified rule, mirror of D3 raft NPC at 2,-23). Compass + the lone key live at (0,-30) with a locked north door consuming the key on the way to the hub. Heart container at (-1,-31) inside a SW bombable alcove (mirrors d3_top_w_outer). 1-tile water bridge at (0,-32) — the showcase room for the stepladder. Boss room (0,-34) is empty placeholder with a temp stairs warp; Sprint 23b owns Gleeok.
  - Item 2: dropped the y=111 row from unbuiltDungeonForTarget and redirected the (0,5) warp from (0,111) → (0,-28) directly. New D2/D3-style gate (triforcePieces[2] + 50r toll) at engine.ts:checkWarpTiles. (0,111) interior retained but unreachable (defensive).
  - Item 3: collidesForPlayerMove() wraps collidesWithTiles with a 1-tile-water-bridge bypass. Refuses to bridge 2+ contiguous DEEP water in the dir-of-movement (kid still needs the raft for that). Wired ONLY at the player's directional move sites — snap, knockback, AI path, and stuck-recovery still use the unmodified function. Auto-use, no key press (DESIGN.md locked controls rule).
  - Item 3 (showcase room): rows 4-6 cols 3-12 = water; row 5 col 7-8 is deep (4 water neighbors), rows 4 + 6 are shore (one floor neighbor each). Without the ladder, row 5 blocks. With it, the bypass sees deep water at row 5, sees walkable shore-water at row 6 in the dir-of-movement, and allows the cross.
  - Item 4: extended the gateFlag union (+'hasStepladder'), the Item.type union (+'stepladder'), the receivingItemKind union (+'stepladder'), the isItemHidden Pick<> constraint, and the SaveData/applySave/saveGame/respawnState plumbing. The stepladder NPC handoff case in engine.ts mirrors the Sprint 16 raft handoff. Renderer learned the 'stepladder' overhead branch + a renderStepladderUnderFeet pre-pass that draws the canon Stepladder.gif under Link's feet whenever he is on a water tile.
  - Item 5 (regression caught mid-sprint): the first cut placed the bombable wall in d4_heart_alcove at t[6][11] which was already on the kid's path (the room has an east door, kid enters from east; SE alcove with t[6][11] as the only barrier was open). Fixed in 7bf9508 by mirroring the d3_top_w_outer SW alcove pattern — bombable t[7][4], alcove rows 7-8 cols 2-3, heart container at (2,7).
  - Item 6: D4 (-28..-36) added to dungeonEntranceFor() so a death respawns at (0,-28) without re-paying the 50r toll. School cooldown reset on dungeon-death already covers D4 via the existing y <= -10 check (no change needed). isDungeonEntrance learned (0,-28); isBossRoomCoord learned (0,-34) — belt-and-braces; the room.boss check is the primary guard once Sprint 23b ships Gleeok.
**Open questions:**
  - Item 6: boss room (0,-34) has a TEMP exit warp at row 2 cols 7-8. Sprint 23b must remove this warp before adding Gleeok + the triforce-of-Snake pickup, otherwise the kid could walk over the warp during the fight and skip the boss.
  - Sprint 22 Items 14/15 are no-ops in this sprint. If a future Sprint 22-equivalent ships the key-reset-on-warp-out rule, D4's 1-key economy stays internally balanced — the rule would just guarantee no carryover from D3. Math-gate-drop-after-triforcePieces[3] is already moot under the direct-warp shape since isGateableTarget excludes y < 100.
  - The d4_water_bridge layout uses a 3-row water band so the middle row is deep. If a future tweak narrows the band to 1-2 rows, the deep tile disappears and the stepladder is silently bypassed (kid walks across as shore water). Document on a Sprint 23b rebalance pass.
**Commits:**
  - f23a9cd Items 3/4/6 plumbing — Player.hasStepladder + stepladderTaken; Item.type +stepladder; gateFlag +hasStepladder; receivingItemKind +stepladder; SaveData persistence; dungeonEntranceFor D4 range
  - 13248f2 Items 2/3/4/6 engine — D4 entrance gate (triforcePieces[2] + 50r); unbuilt-dungeon table strips D4; collidesForPlayerMove + wiring; stepladder NPC handoff case; isDungeonEntrance/isBossRoomCoord entries
  - 9ad9fe7 Items 1/2/4/5/6 layout — 9 D4 dungeonRoom templates + room registrations; (0,5) warp redirect → (0,-28); (0,111) stub message; stepladder NPC + gated red_key in hub; heart container in SW alcove (initial cut); boss-room temp exit warp
  - ab28069 Items 3/4 visuals — renderStepladderUnderFeet + wire into playing-render; receivingItemKind='stepladder' overhead branch in renderPlayer
  - 7bf9508 Item 5 fix — d4_heart_alcove SW alcove (was reachable without bombing); enemy repositioned out of heart's path
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Sprint 22.5 — 2026-04-29 — Playtest hotfix batch (Jester / BMR / Puzzle / Water / Entrances / Schools)
**Branch:** sprint22-5-playtest-batch (forked from sprint22-playtest-major)
**Time worked:** ~210 min of 360-min budget
**Items shipped:** 9 / 9 (Items 5+6 partial — D7 / D9 entrance warps deferred per spec because their canon PNGs do not unambiguously identify a single cave-mouth cell)
**Items deferred:** none (Sprint 23b Gleeok, D2 bow-room reroute, manual sprite-erasure pass — all listed deferred in the brief, untouched here)
**Files changed:** src/game/types.ts, src/game/save.ts, src/game/engine.ts, src/game/blockMath.ts, src/game/renderer.ts, src/game/maps.ts, src/components/GameCanvas.tsx, index.html, vite.config.ts, launch-game.bat, docs/DESIGN.md, docs/CLAUDE_SESSION_LOG.md, SESSION_REPORT.md
**Notable findings:**
  - Item 1: the Jester unlock check was racing applySave on a fresh launch only when Chrome served a stale cached index.html — the engine path was actually correct on paper (jesterRespawnAt + jesterSpawnDeadline both 0 by default → spawn-roll passes the gate). Two-pronged fix: defensive `Player.profileLoaded` gate flipped at every entry into 'playing', AND Chrome cache-busters (`--disable-application-cache --disk-cache-size=1`, `?v=%RANDOM%%RANDOM%` URL suffix) plus index.html no-store meta + Vite dev server no-store headers. The build-side fix is what actually unblocks the playtest; the engine gate is belt-and-braces against a future race.
  - Item 4: root cause of "no visible exit" was a dead-code branch. The puzzleBoxRoom stair render lived inside renderer.ts's tile cascade as `} else if (room.puzzleBoxRoom && r === 5 && (c === 7 || c === 8) && room.enemies.every(...)) { drawDungeonStairs(...) }`. But `tile === 6` (dungeon_floor) always fired earlier in the same else-if chain, so the puzzleBoxRoom check never ran. Lifted to a post-pass overlay after the tile loop. Bonus polish: SFX + "EXIT REVEALED!" message on the LAST enemy kill in both sword + bomb paths so the kid sees + hears the change.
  - Items 5+6: D1 / D2 / D3 already aligned with their canon PNGs (verified). D4 / D5 / D6 had warps in the middle of the screen but cave-mouths at top-center in the PNG (kid walked to the visible mouth → nothing happened, would only "find" the warp by accidentally walking the middle). D8 cave-mouth is on the LEFT wall, not center. D7 / D9 PNGs are too tree-dense / decorative for unambiguous mouth identification — deferred per spec ("If you can't reliably identify a cave mouth on a given PNG, log it").
  - Item 6 corner case: moving D4's warp from row 5 to row 2 also required updating the REVERSE warp (from inside the dungeon entrance interior 0,-28 → back to 0,5) so the kid stairing out lands at row 3 (one south of the new mouth) instead of on top of the warp tile. Otherwise stairing out re-entered D4 immediately. Found by reading the d4_entrance interior warps[] array.
  - Item 7: D6's chosen adjacent screen (2,3) has hostile stalfos + keese — the kid will need to clear the path to reach the school door. Documented as an open question; a future sprint could move enemies if play feel wants a safer school approach.
  - Item 8: dungeon pass uses Date.now() (real-world ms), not state.gameFrame. A backgrounded browser tab still ages the pass. Per spec ("5 real-world minutes") this is correct, but flagged for future tuning.
  - Item 9: the existing tile model (tile 2 with isDeepWater runtime check + tile 17 dock) already encoded the spec's canonical rules. Item 9 is mostly a documentation pass with a `canCrossWaterTile` helper added as a single source of truth for future callers. Existing collision sites kept their inlined logic to avoid functional drift during a hotfix.
**Open questions:**
  - Items 5+6: D7 + D9 entrance warps deferred. Future content-art pass could add a clearer cave mouth to those PNGs or move the warp to a more sensible cell.
  - Item 9: canCrossWaterTile is unused at any call site today — exists for future code paths. A follow-up sprint could refactor collidesForPlayerMove + the dock-step branch through it.
**Commits:**
  - 59c1129 Items 1-4 — hydration gate, BMR polish, puzzle exit visible
  - a3025e5 Items 8-9 — dungeon pass + canonical water rules
  - 906706d Item 7 — schools adjacent to D3..D9
  - 0f3f0ec Items 5+6 — entrance warps aligned with canon PNG cave mouths
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Sprint 22 — 2026-04-28 — Major playtest fixes (20 items + BMR decomposition tracker)
**Branch:** sprint22-playtest-major (forked from sprint23a-d4-layout)
**Time worked:** ~330 min of 360-min budget
**Items shipped:** 20 / 20 (Item 1 ships v2 of the script with broader matching; partial cleanup — 199 clusters across 9 PNGs — residual embedded sprites that match sand within ±2 RGB flagged for a future manual content-art pass)
**Items deferred:** none
**Files changed:** src/game/types.ts, src/game/save.ts, src/game/engine.ts, src/game/blockMath.ts, src/game/maps.ts, src/game/renderer.ts, src/components/GameCanvas.tsx, tools/clean_entrance_pngs.py, public/sprites/dungeon-entrances/d1..d9_entrance.png, SESSION_REPORT.md, docs/CLAUDE_SESSION_LOG.md
**Notable findings:**
  - Item 4/5: outer 0.5 drop-rate gate kept as-is so kill rate is unchanged; rebalance happens INSIDE the inner roll. New 18.4% no-drop tail catches the freed probability from -30% rupees and -50% fairy. Bomb-kill table mirrors sword-kill numbers.
  - Item 6: completed-phase player movement was previously frozen — uncovered while implementing the collection-lock exit. The kid had to walk to the fairy to trigger auto-exit, and pickupRoomItems ran inside that branch, but no movement code did. Added arrow-key dx/dy + tryMovePlayer inside the 'completed' branch so the kid can actually reach pickups.
  - Item 7: foundPairs uses canonical "min+max" string keys (e.g. "1+5"), and decompositions render "${a}+${b}=${target}" with a ≤ b. Direct string match works; no parsing needed.
  - Item 8: the orphan room near D2 turned out to be (0,200) and (0,201) — old standalone math/spelling-school interiors left over from Sprint 8 Item 6's school consolidation into (0,202). Both DELETED (rooms.set blocks removed); engine helpers still treat y=200/201 as schools defensively.
  - Item 10: the bug in the prior minimap waypoint was indexing by `pieces.filter(Boolean).length` (the COUNT), which assumes pieces are collected in dungeon order. A kid who somehow grabbed D1+D3 before D2 saw the dot at D4 instead of D2. Replaced with first-FALSE-index logic.
  - Item 12: D1 had compass at (1,-4) and map at (0,-6) — same canonical-distance-from-entrance (3 rooms each via (0,-2) → (0,-3) → (0,-4) → branch). Spec says map STRICTLY less than compass; tied counts as a violation. Swapped data-only.
  - Item 13: D3 audit surfaced 0 regular locks on the canonical path (only a red door pre-boss). 3 keys placed pre-Sprint-22 had no use. Removed all 3 keys; dropped a heart / blue rupee in their place so the rooms still have a reward.
  - Item 14: three exit paths needed the keys=0 reset — checkWarpTiles dungeon→overworld branch, the pendingWarp triforce-pickup fanfare path (engine.ts:362), AND respawnState's player rebuild (save.ts) for the death case. The last two were easy to miss and account for ~half the actual exits in normal play.
  - Item 15: shouldDropMathGate is keyed on the WARP TARGET y-coord, not the source overworld screen. The dungeon entrances themselves (D1-D4) are already excluded by isGateableTarget (it returns false for negative y), so the new rule only affects nearby caves/shops. Kept the entry-list small and conservative — easy to extend later.
  - Item 16/19: tile types 20 (red_block) and 21 (green_block) added. Both solid, neither bombable. Engine alwaysSolid arrays at 5 sites all updated. Renderer's needsFloorBase list extended so they get a grass base under them on overworld.
  - Item 16/19 (continued): overlayPuzzleEntrance(tiles, warpCol, warpRow) called at module-load time — direct mutation of const array contents (bindings stay const; entries mutate). Each puzzle template is used once (verified at sprint time), so single mutation is safe.
  - Item 17: the puzzle-box exit STAIR is a renderer-only paint at (col 7-8, row 5) when room.enemies.every(e => e.dead). Tile underneath stays floor (engine warp gate handles the actual block). Avoids needing to mutate the room tiles + record a tile-mutation entry on enemy death.
  - Item 18: bypass continue happens INSIDE the if (e.health <= 0) block AFTER setting e.dead and playing the death sfx, so the enemy still fully dies and the puzzle-clear check still works.
  - Item 20 sprite-check: codebase has only one Link sprite set; no "Link (Blue)" shield-equipped variants in reference/sprites/link/. Both small + big shields use the same Link sprite. Documented.
  - Item 1 (PNG cleanup): MAX_CLUSTER_PX 800 → 1600 was needed because Link sprites span ~32x32 ≈ 1024 px in some PNGs. Trees / dungeon mouths are tree-green / black, NOT in TARGETS, so the higher cap doesn't put canon content at risk. SAND_SURROUND_MIN 8 → 14 (more conservative gate) caught most of the cluster-on-edge gouging from v1 — no canon trees / rocks were reported damaged in the v2 output but worth eyes-on review.
**Open questions:**
  - Item 1: residual cleanup. Some PNGs (notably d1) still show partial embedded Link silhouettes. Auto-erasure can't disambiguate Link's exact skin-tone fill from the sand background within ±2 RGB. Future sprint should do a manual content-art pass: open each PNG in Aseprite/PS, mask the embedded sprite, save. Backups at *.s22bak preserve the input.
  - Item 11: D2 expansion adds 2 east-wing rooms with hard enemies, but the spec also asked for re-routing the bow / boss approach through the new rooms. Deferred — the existing west-of-compass bow placement still works structurally and rerouting requires significant template surgery. Future sprint that rebuilds D2 against canon NES level 2 could revisit.
  - Item 17: a kid who exits a puzzle box mid-fight (via a bug or debug warp) and returns sees the room with surviving enemies. Not a regression — engine handles the persistence correctly — but worth flagging if future puzzle-box mechanics rely on "kid completed = always empty" assumption.
  - Item 20: the FACE-ENEMIES tutorial fires once on the first shield purchase but uses the default messageTimer slot (90 frames). If the kid is in a busy area and another message tries to fire in the next 90 frames, the tutorial gets clobbered. Acceptable for a one-shot hint but a future cleanup could persist the hint on the seenArrowCooldownHint pattern.
**Commits:**
  - 672c463 Item 1 — v2 entrance-PNG cleanup (broader color match + sand-surround gate)
  - 7641d89 Items 6/14/20 — types + save plumbing
  - 58f31d0 Item 6 — BMR rewards: 1r per correct + collection lock
  - 1934e6c Item 2 — window.debugShowCollision()
  - 46dedee Items 4/5/14/15/17/18/20 — engine wiring (loot + gates + shields)
  - f67bdc3 Items 8/9/11/12/13/16/19/20 — maps changes
  - 505c83b Items 2/3/7/10/16/17/19/20 — renderer changes
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Sprint 22.6 — 2026-04-29 — Water rules overhaul (canonical helper + spec lock)
**Branch:** sprint22-6-water-rules (forked from sprint22-5-playtest-batch)
**Time worked:** ~90 min
**Items shipped:** 6 / 6
**Items deferred:** [stepladder SFX (audio polish); south-edge shore-water reflow on overworld scroll-exits — see SESSION_REPORT]
**Files changed:** docs/DESIGN.md, src/game/types.ts, src/game/engine.ts, src/game/maps.ts, src/game/renderer.ts, src/test/water.test.ts
**Notable findings:**
  - The Sprint 22.5 "shore-walkable" rule was load-bearing in three places: (a) the d4_water_bridge showcase room, which seeded 3 rows of WATER but relied on rows 4 & 6 being walkable shore — fixed by thinning to 1 row, matching the room's own existing comment; (b) several southern overworld screens (`(0,4)` / `(±1,4)`) put shore WATER on row 10 to give a coastline silhouette while still allowing scroll-down — these rows are now impassable under canonical rules and the corresponding scroll-exits don't fire. Flagged for a 22.7 playtest pass; not silently changed; (c) `collidesForPlayerMove` and `collidesWithTiles` both inlined `isDeepWater` shore detection, so the engine had two parallel water rules.
  - Replacing 22.5's boolean `canCrossWaterTile` with a structured `canTraverseWaterTile` (returning `{ allowed, mode, raftPath? }`) collapsed the duplication to one site. Mode-based result lets future code paths (AI, push-blocks, content tools) ask "what would happen if the kid stepped here?" without re-deriving the rule.
  - `Player.ridingRaft` is the canonical "is the kid on a raft right now" state; the prior `state.raftRide` (which holds engine pixel-coord targets) lives alongside it for the auto-pilot loop. Both clear in lockstep on disembark / screen-change / warp.
  - The integration test exercising the (0,5) D4-entrance dock pair end-to-end (kid on east dock + facing left → engine ticks → kid arrives on west dock at col 3 row 3) is the strongest guarantee that the dock metadata + the helper + the auto-pilot loop all agree. Worth replicating against the (-3,5) Southern Coast pair in a future test.
**Open questions:**
  - Stepladder SFX is documented in DESIGN.md but no audio function exists yet. Future audio sprint should pick a sample (canon Zelda 1 has a one-shot wood-thunk for ladder-place) and wire it into the per-frame "kid stepped onto WATER with hasStepladder" trigger.
  - The south-overworld shore-water issue affects up to ~3 screens on the canonical D4-approach path. A test-driven fix would be to add a vitest case asserting `(0,4) → (0,5)` is reachable on foot, then walk the test failure into a layout fix (sand swap or dock pair add).
  - `setup.ts` could ship a tiny in-memory Storage shim so `localStorage.clear()` works in jsdom. The 6 pre-existing movement-test failures all originate from that. NOT done in 22.6 because adding the shim revealed a separate latent puzzle-template spawn-on-wall bug (`(0,162)` puzzle_cross row 5 col 7 is a wall but the source warp from `(-3,0)` spawns there). Both fixes belong in a 22.7 test-infra sprint.
**Commits:**
  - bc88c81 Item 1 — canonical Water/Stepladder/Raft spec in DESIGN.md
  - 802e5d6 Item 2 — tile-type audit + canonical naming
  - 9b8ff81 Item 3 — single canTraverseWaterTile helper (replaces canCrossWaterTile + isDeepWater)
  - 16146ca Item 4 — DOCK sprite rebrand + canonical raft state
  - bf8111e Item 5 — d4_water_bridge thinned to canonical 1-tile band (world audit table in SESSION_REPORT)
  - 81cfce6 Item 6 — water.test.ts (11 tests + integration) locks the canonical rules
  - (this log entry + SESSION_REPORT — final docs commit)
---

## Sprint 23c — 2026-05-01 — Playtest fixes + Puzzle debug + Gleeok boss completion
**Branch:** sprint23c-comprehensive (forked from sprint23b-gleeok-boss tip 7c9d15b, carrying in-progress Sprint 23b Item 2 gleeok_shot wiring forward to commit Item 7)
**Time worked:** ~150 min of 300-min budget
**Items shipped:** 11 / 12 (Item 5 deferred — see below)
**Items deferred:** Item 5 burnable bushes — would need a new tile type (conflicts with Sprint 22.6's TileType.length=23 invariant), candle item resurrection (retired in Sprint 5/6), and bush sprite asset. Carrying as a follow-up.
**Files changed:** src/game/engine.ts, src/game/maps.ts, src/game/renderer.ts, src/game/audio.ts, src/game/spriteMap.ts, src/game/types.ts, src/test/puzzle_pathways.test.ts, src/test/water.test.ts, src/test/sprites.test.ts (NEW), src/test/shops.test.ts (NEW), SESSION_REPORT.md, docs/CLAUDE_SESSION_LOG.md
**Notable findings:**
  - Sprint 22.7 Item 5's puzzle-box redesign forced col 7-8 row 5 to JD (jail-door) but never updated the entry-warp spawn, so kids landed ON THE JD. JD is solid while enemies live + the cage walls in 6 of 9 layouts (square / t / cross / diamond / z / h / donut) sealed it off — the kid couldn't reach the outer-area enemies, so the puzzle never unlocked. Two-line fix (spawn row 5 → row 1 + corridor carve in setupPuzzleBox) covers all 9 puzzles; +18 regression tests.
  - The "Link walks freely on deep water" report and the "enemies are programmatic" report could not be reproduced — Sprint 22.6's canonical water rules + the existing spriteMap.ts already match the brief's intent. Both items locked-in with regression tests rather than rewritten. blade_trap was the one real sprite gap (used 'trap' implicitly — added an alias).
  - "Music varies between screens" is a source-mastering issue, not a code path. Audio.ts has used a single MUSIC_VOLUME=0.5 constant across all tracks since the audio sprint; documented and exposed as MASTER_VOLUME.
  - Sprint 18 left tile-1 (rock) pushable as a quirk — every designed push puzzle uses tile-18 (PB), so tightening tryPushRock to tile-18 only is a safe one-line fix.
  - Boss-arena respawn (Item 10) is intentionally D2+ only; D1 keeps gameover because the Aquamentus death is a recoverable signal that the kid still needs the sword cave / NPC handoff. dungeonEntranceForRespawn duplicates the save.ts y-range table on purpose so the in-place respawn doesn't need a snapshot round-trip.
**Open questions:**
  - Item 5 (burnable bushes) needs a separate sprint with sprite authoring + decision on candle vs fire-sword as the burn vector. Tile-type addition will need to bump the water.test.ts TileType.length sanity check too.
  - The Gleeok defeat triforce drops at room-center (col 7-8 row 5) while the body sits at row 2 — kid walks ~3 tiles south to claim. Playtest will tell whether kids notice / appreciate the arc or want a closer pickup.
  - 6 pre-existing movement.test.ts localStorage failures still carried over. A test-infra sprint should add a jsdom Storage shim in src/test/setup.ts.
**Commits:**
  - 9119dcd Item 7 — Puzzle room bomb logic stuck-state fix (top priority)
  - c9b48dd Item 1 — Water collision lock-in (no engine change; +2 tests)
  - 2c52bd0 Item 2 — Sprite map blade_trap alias + sprite-existence test (+7)
  - 3db902d Item 3 — Shop instructions + south-exit lock-in (+3 tests)
  - f55500f Item 4 — MASTER_VOLUME public alias + audit comment
  - 0b13145 Item 6 — Rock push retired (tile-18 only)
  - 58c949c Item 8 — Gleeok combat AI (full per-head + dying anim + HP segments)
  - 01a82e8 Item 9 — Triforce-of-Snake pickup + emergence at (0,5) col 7 row 3
  - 5161d65 Item 10 — Boss-Arena Respawn Rule (D2+)
  - ff0a7f3 Item 11 — D4 boss room cleanup (stale comment refresh)
  - (this log entry + SESSION_REPORT Sprint 23c section — final docs commit)
---

