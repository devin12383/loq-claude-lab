import {
  GameState, Player, Enemy, Projectile, Direction, Bomb, Boomerang, Boss, Jester, Room,
  TILE_SIZE, SCREEN_COLS, SCREEN_ROWS, TileType, EducationalEncounter,
} from './types';
import { buildWorldMap } from './maps';
import { saveGame } from './save';
import {
  playSwordSfx, playHitSfx, playEnemyDieSfx, playDamageSfx,
  playItemSfx, playRupeeSfx, playHeartSfx, playKeySfx,
  playTriforceSfx, playGameOverSfx, playScreenTransitionSfx,
  playBombPlaceSfx, playBombExplodeSfx, playBoomerangSfx,
  playShieldPlinkSfx,
  startMusic, stopMusic, playFanfare, MusicTrack,
  startJesterPlaylist, stopJesterPlaylist, isJesterPlaylistActive,
} from './audio';
import {
  updateBlockMathRoom, launchBlockMathRoom, exitBlockMathRoom,
} from './blockMath';
// Sprint 19 Stream 10: jsfxr-generated cues for new Sprint 18 mechanics.
import {
  playBombSecretSfx, playBombDudSfx, playPuzzleSolvedSfx,
  playArrowReadySfx, playRedDoorSfx,
} from './sfx';
import {
  makeEncounter, checkAnswer,
  MATH_MONSTER_SPAWN_RATE, MATH_MONSTER_GRACE_FRAMES,
} from './education';
import { JESTER_ENABLED } from '../config/grade';

const PLAYER_SPEED = 1.5;
const ENEMY_SPEED = 0.7;       // FIX 9: -30% from original 1.0
const PROJECTILE_SPEED = 3;
const ENEMY_PROJ_SPEED = 1.8;  // FIX 9: -40% from original 3.0
const ATTACK_DURATION = 12;
const INVINCIBLE_DURATION = 180; // FIX 9: 3 seconds at 60fps (was 48 = ~0.8s)
const KNOCKBACK_DISTANCE = 16;
const KNOCKBACK_FRAMES = 8;
const GRID_SNAP = 8; // NES Zelda 8px grid alignment
const AUTO_SWING_RADIUS = 1.1 * 16; // Sprint 7: retuned from 0.9 to 1.1 tiles

// Sprint 28.9.2 Item A — D4 toll accessibility. Sprint 28.6's global rupee
// halving made the 50r D4 toll (0,5) feel impossible to bank for younger
// kids. Bump rupee drops by ×1.5 on overworld screens within 2 of the D4
// entrance (so rupee/blue/red drop bands grow ~50%). Other zones keep the
// 28.6 reduction. Zone is rectangular x∈[-2,2], y∈[3,7] (all overworld;
// dungeons live at y<-1 per maps.ts comment).
function isInD4RupeeZone(screenX: number, screenY: number): boolean {
  return screenX >= -2 && screenX <= 2 && screenY >= 3 && screenY <= 7;
}
const D4_RUPEE_BUMP = 1.5;

// Sprint 8 Item 7: school battery = 5 questions per NPC, 5-min cooldown after.
const SCHOOL_BATTERY_LENGTH = 5;
const SCHOOL_COOLDOWN_FRAMES = 5 * 60 * 60; // 5 minutes at 60 fps
const AUTO_FACE_RADIUS = 2 * 16;    // FIX 7: auto-face when enemy within 2 tiles
// Sprint 18 Stream 2 set this to 480 (8 s) — Sprint 20 Item 2 retuned to 5 s
// after playtest. Sprint 28.5 retuned again: cooldown now scales with the
// kid's purchased burst capacity. cap=3 (bow pickup default) → 5 s; each
// +1 capacity adds 1 s, so cap=9 (max) → 11 s. Re-exported as a function
// so the renderer can clamp the HUD display against a stale cooldown end
// (gameFrame doesn't survive save/load).
export function arrowBurstCooldownFrames(capacity: number): number {
  return 60 * (5 + Math.max(0, capacity - 3));
}

/** Sprint 28.5: arrow burst capacity ceiling. Kid can buy +1 upgrades up
 *  to (highest dungeon cleared) + 1, hard-capped at 9. Floor at 3 — once
 *  the kid owns the bow they always have at least 3 shots/burst, even if
 *  no dungeon is cleared yet. `triforcePieces` is the 9-slot save array;
 *  index 0 = D1, index 8 = D9. */
export function arrowBurstCapacityCeiling(triforcePieces: boolean[] | undefined): number {
  if (!Array.isArray(triforcePieces)) return 3;
  let highestCleared = 0;
  for (let i = 0; i < triforcePieces.length; i++) {
    if (triforcePieces[i]) highestCleared = i + 1;
  }
  return Math.max(3, Math.min(9, highestCleared + 1));
}

// FIX 9: Damage reduced by 50% for kid-friendly difficulty
const ENEMY_DAMAGE: Record<string, number> = {
  octorok: 1,    // half heart (was 1, rounded down from 0.5)
  moblin: 1,     // half heart
  keese: 1,      // half heart
  stalfos: 1,    // half heart
  leever: 1,     // half heart
  darknut: 1,    // half heart (was 2, halved)
  wizzrobe: 1,   // half heart (was 2, halved)
  lynel: 1,      // half heart (was 2, halved)
  blade_trap: 1, // half heart (was 2, halved)
  wallmaster: 1, // half heart
};
const warpLockByState = new WeakMap<GameState, string | null>();
// Sprint 3: track last frame's keys per state so we can detect single-press edges
// for encounter input (digits, choices, Enter) without holding-to-repeat issues.
const prevKeysByState = new WeakMap<GameState, Set<string>>();
// Sprint 3: per-session set of gate keys that have already been passed, so a cave/shop
// only asks once per session. Cleared on each fresh state.
const passedGatesByState = new WeakMap<GameState, Set<string>>();

// Continue-safety-fix: per-state record of tile mutations made during the
// CURRENT dungeon visit (locked-door unlocks, red-door unlocks, bombable-wall
// breaks). Replayed onto a freshly-built rooms map after Continue so the
// player isn't trapped by re-locked doors or rebuilt walls.
//   key   = "screenX,screenY"  → array of { row, col, newType }
//   reset = on full dungeon→overworld exit (in checkScreenTransition).
type TileMutation = { row: number; col: number; newType: number };
const dungeonMutationsByState = new WeakMap<GameState, Map<string, TileMutation[]>>();
function getDungeonMutations(state: GameState): Map<string, TileMutation[]> {
  let m = dungeonMutationsByState.get(state);
  if (!m) { m = new Map(); dungeonMutationsByState.set(state, m); }
  return m;
}
export function recordTileMutation(state: GameState, screenKey: string, row: number, col: number, newType: number): void {
  const mut = getDungeonMutations(state);
  let arr = mut.get(screenKey);
  if (!arr) { arr = []; mut.set(screenKey, arr); }
  arr.push({ row, col, newType });
}
export function applyDungeonMutationsToRooms(state: GameState, rooms: Map<string, import('./types').Room>): void {
  const mut = dungeonMutationsByState.get(state);
  if (!mut) return;
  for (const [key, arr] of mut) {
    const room = rooms.get(key);
    if (!room) continue;
    for (const m of arr) {
      if (m.row >= 0 && m.row < room.tiles.length && m.col >= 0 && m.col < room.tiles[m.row].length) {
        room.tiles[m.row][m.col] = m.newType as import('./types').TileType;
      }
    }
  }
}
export function copyDungeonMutationsTo(srcState: GameState, dstState: GameState): void {
  const src = dungeonMutationsByState.get(srcState);
  if (!src) return;
  const dst = new Map<string, TileMutation[]>();
  for (const [k, arr] of src) dst.set(k, arr.map(m => ({ ...m })));
  dungeonMutationsByState.set(dstState, dst);
}
// Sprint 28.9.6 Item 1: drop mutations for a single room key. Used by
// respawnState to re-lock the dungeon's red door on boss-room death-respawn:
// without dropping, applyDungeonMutationsToRooms re-applies the floor-6
// override and the door stays open after the kid has walked back to the
// entrance.
export function clearMutationsForRoom(state: GameState, screenKey: string): void {
  dungeonMutationsByState.get(state)?.delete(screenKey);
}
export function clearDungeonMutations(state: GameState): void {
  dungeonMutationsByState.delete(state);
  redDoorOpenedByState.delete(state);
  // Sprint 17 Item 9: full dungeon exit also clears per-dungeon map/compass
  // pickup state. Re-entering the dungeon means re-picking up the items.
  state.player.mapPickedUpForDungeon = {};
  state.player.compassPickedUpForDungeon = {};
}

// Sprint 27-pre.1 Item 7: refillable bombable bricks regenerate on every
// screen entry. Walks the current room's snapshotted brick cells (filled by
// makeRoom from any tile-23 cell in the template) and resets each cell to
// 23 unconditionally. If the brick was bombed last visit (now floor 6) it
// becomes 23 again; if it was never touched (still 23) the assignment is a
// no-op. Called from every site that mutates state.currentScreen — edge
// transition, warp-tile, gate warp, and respawn.
function restoreRefillableBricks(state: GameState): void {
  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  if (!room || !room.refillableBrickCells || room.refillableBrickCells.length === 0) return;
  for (const cell of room.refillableBrickCells) {
    if (cell.row >= 0 && cell.row < room.tiles.length && cell.col >= 0 && cell.col < room.tiles[cell.row].length) {
      room.tiles[cell.row][cell.col] = 23;
    }
  }
}

// Sprint 17 Item 9: map a dungeon-room screen y to a dungeon id.
// D1: y in [-8..-2], D2: [-16..-10], D3: [-25..-18]. Overworld + non-dungeon
// returns null. The renderer uses this to hide the D2+ minimap until MAP is
// picked up and to locate the boss room cell when COMPASS is active.
export function getDungeonId(screenY: number): 'D1' | 'D2' | 'D3' | null {
  if (screenY >= -8  && screenY <= -2)  return 'D1';
  if (screenY >= -16 && screenY <= -10) return 'D2';
  if (screenY >= -25 && screenY <= -18) return 'D3';
  return null;
}

// Sprint 28.9.9: full-range dungeon resolver. Y-band → dungeon id. Used by
// the redDoorsOpened flag (red_key respawn override) to figure out which
// dungeon a red_key item / red_door consumption belongs to. Ranges match
// the actual room layouts in maps.ts (post-Sprint-30 D5 expansion and
// post-Sprint-31 D6 placement). D1-D3 are the same bands as getDungeonId
// but typed for the wider DungeonId union; D4-D8 round out the set.
export type DungeonId = 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7' | 'D8';
export function roomToDungeon(_screenX: number, screenY: number): DungeonId | undefined {
  if (screenY <= -2  && screenY >= -8)  return 'D1';
  if (screenY <= -10 && screenY >= -16) return 'D2';
  if (screenY <= -18 && screenY >= -25) return 'D3';
  if (screenY <= -28 && screenY >= -34) return 'D4';
  if (screenY <= -35 && screenY >= -46) return 'D5'; // Sprint 30 expansion
  if (screenY <= -47 && screenY >= -54) return 'D7';
  if (screenY <= -55 && screenY >= -60) return 'D8';
  if (screenY <= -61 && screenY >= -72) return 'D6'; // Sprint 31 placement
  return undefined;
}

// Sprint 34 Item 4: dungeon → triforce-piece slot mapping. The triforce
// piece is granted by the dungeon's triforce-pickup branch, so a true
// value at the slot means the kid has BOTH defeated the boss AND claimed
// the piece — the durable, save-resilient signal that the dungeon is
// "done." Used by maybeStripDungeonKeysOnExit to gate the key-strip on
// post-boss exits (mid-dungeon exits preserve keys so the kid can return
// and resume).
const DUNGEON_PIECE_SLOT: Record<DungeonId, number> = {
  D1: 0, D2: 1, D3: 2, D4: 3, D5: 4, D6: 5, D7: 6, D8: 7,
};

/** Sprint 34 Item 4: when the kid leaves a dungeon to anywhere outside
 *  that dungeon's screen band, AND that dungeon's triforce piece has been
 *  claimed, clear `player.keys` and persist immediately. Mid-dungeon exits
 *  (before the boss is down) preserve keys so the kid can come back and
 *  resume with what they had. Replaces the Sprint 22 Item 14 always-reset
 *  rule, which both over-cleared (mid-dungeon stair-outs lost keys) and
 *  under-covered (only fired for dungeons whose overworld entrance had
 *  y in [-1, 0]).
 *
 *  Caller passes both the from-screen and to-screen so this helper can
 *  decide based on dungeon-band membership, not on string-matched coord
 *  bands. Hooked into:
 *    * the pending-warp resolution (triforce-fanfare auto-warp out),
 *    * checkWarpTiles (voluntary stair-out warp),
 *    * checkScreenTransition (edge-walk out, if any future dungeon adds
 *      a south-edge connecting to overworld).
 *
 *  Red key is not touched here; hasRedKey is consumed at the red-door
 *  walk-through and persists per-profile via redDoorsOpened.
 */
export function maybeStripDungeonKeysOnExit(
  state: GameState,
  fromScreenX: number, fromScreenY: number,
  toScreenX: number, toScreenY: number,
): boolean {
  const fromD = roomToDungeon(fromScreenX, fromScreenY);
  if (!fromD) return false;
  const toD = roomToDungeon(toScreenX, toScreenY);
  if (toD === fromD) return false; // moving WITHIN the same dungeon
  const slot = DUNGEON_PIECE_SLOT[fromD];
  if (!state.player.triforcePieces[slot]) return false;
  state.player.keys = 0;
  saveGame(state);
  return true;
}

/** Sprint 35 Item 7: aggression scaling — true while the kid owns the
 *  second fairy bottle AND both bottles currently hold a fairy. While
 *  active, enemy AI ticks at +25% pursue speed and rolls a 15% dodge
 *  chance against incoming player projectiles. The active window is
 *  intentionally narrow: once a fairy is consumed (auto-revive) or filled
 *  (fairy pickup) the flag toggles immediately, so the kid feels a
 *  perceptible difficulty bump only when they're at peak resource. The
 *  signal cleanly inverts: surviving with both fairies = harder world.
 */
export function aggressionActive(player: Player): boolean {
  return !!player.hasSecondFairyBottle &&
         !!player.fairyBottleHasFairy &&
         !!player.secondFairyBottleHasFairy;
}

/** Sprint 35 Item 7: stored fairy count, 0..2. */
export function storedFairyCount(player: Player): number {
  return (player.fairyBottleHasFairy ? 1 : 0) +
         (player.secondFairyBottleHasFairy ? 1 : 0);
}

/** Sprint 35 Item 7: kid's fairy storage capacity — 1 by default, 2 once
 *  the second bottle is owned. */
export function fairyBottleCapacity(player: Player): number {
  return 1 + (player.hasSecondFairyBottle ? 1 : 0);
}

/** Sprint 35 Item 2: deal damage to a room's egg if the hit rect overlaps
 *  it. Returns true if the hit registered (caller can use this to swallow
 *  projectile despawn / etc). On hp<=0 the egg hatches immediately —
 *  spawning red_key + purple_rupee at the egg position and flagging
 *  hatched=true so re-entry never re-spawns it. The egg is only damageable
 *  while active (post-old-man-dialogue) and not yet hatched. */
export function tryDamageEgg(
  state: GameState,
  room: import('./types').Room,
  hx: number, hy: number, hw: number, hh: number,
  damage: number,
): boolean {
  const e = room.egg;
  if (!e || !e.active || e.hatched) return false;
  if (!rectsOverlap(hx, hy, hw, hh, e.pos.x, e.pos.y, e.width, e.height)) return false;
  e.hp -= damage;
  playHitSfx();
  if (e.hp <= 0) {
    e.hp = 0;
    e.hatched = true;
    // Sprint 35 default hatch: red_key (the dungeon item the egg
    // replaces) + a purple_rupee bonus (100r tier — the kid has earned
    // it). Both spawn at the egg position; pickup is by walk-over per
    // the standard flow.
    // Sprint 36 Item 17: when egg.hatchItems is set the parameterised
    // payload overrides the default — the D5 (-2,-37) dino egg uses
    // hatchItems=['key'] to drop a regular yellow key.
    const hatch = e.hatchItems ?? ['red_key', 'purple_rupee'];
    for (const t of hatch) {
      room.items.push({
        type: t,
        pos: { x: e.pos.x, y: e.pos.y },
        width: 16, height: 16, collected: false,
      });
    }
    state.activeMessage = 'THE EGG HATCHES!';
    state.messageTimer = 36;
  }
  return true;
}

// Sprint 28.9.9: per-dungeon red-door screen coords. The kid CONSUMES the
// red_key by walking into the red-door tile cluster on these screens; that
// consumption sets redDoorsOpened[dungeonId] = true permanently for the
// profile. Keyed as 'screenX,screenY' to match state.currentScreen string
// formatting at the consumption site. Pulled directly from the room layouts
// in maps.ts (mirrors save.ts DUNGEON_RESPAWN_RESET red-door rooms).
export const RED_DOOR_TO_DUNGEON: Record<string, DungeonId> = {
  '2,-6':  'D1',
  '0,-14': 'D2',
  '0,-24': 'D3',
  '0,-33': 'D4',
  '0,-45': 'D5', // Sprint 30 D5 rebuild — pre-boss
  '0,-71': 'D6', // Sprint 31 D6 — pre-boss (range -61..-72)
  '0,-53': 'D7',
  '0,-59': 'D8',
};

// Sprint 17 Item 9: boss-room screen for each D2+ dungeon (used by the compass
// dot on the minimap). D1 doesn't show this dot (D1 is unchanged).
// Sprint 36 Item 9: Patra hit indicator. Picks which head the kid
// should aim at — the lowest-HP alive head, ties broken by lowest
// spawn-order index. Returns -1 when no head is alive (all dead, or
// boss not present). The renderer draws a blinking arrow above the
// returned head's offset so a 5-year-old can find the target without
// having to read the 3-segment HP bar.
export function getPatraTargetHeadIndex(
  boss: import('./types').Boss | null | undefined,
): number {
  if (!boss || boss.type !== 'patra' || !boss.heads) return -1;
  let best = -1;
  let bestHp = Infinity;
  for (let i = 0; i < boss.heads.length; i++) {
    const h = boss.heads[i];
    if (h.dead || h.health <= 0) continue;
    if (h.health < bestHp) {
      best = i;
      bestHp = h.health;
    }
  }
  return best;
}

export function bossRoomForDungeon(dungeonId: 'D1' | 'D2' | 'D3'): { x: number; y: number } | null {
  if (dungeonId === 'D2') return { x: 0, y: -15 }; // Dodongo
  if (dungeonId === 'D3') return { x: 0, y: -25 }; // Manhandla
  return null;
}

// Continue-safety-fix Item 2: per-state flag that turns true when ANY red
// door has been unlocked during the current dungeon visit. Reset alongside
// the mutation map on full dungeon exit. Used by respawnState to decide
// whether re-granting the red key is safe (if a red door is already open
// for this visit, no re-grant needed; the kid walks through).
const redDoorOpenedByState = new WeakSet<GameState>();
export function markRedDoorOpened(state: GameState): void { redDoorOpenedByState.add(state); }
export function hasRedDoorBeenOpened(state: GameState): boolean { return redDoorOpenedByState.has(state); }
export function copyRedDoorFlagTo(srcState: GameState, dstState: GameState): void {
  if (redDoorOpenedByState.has(srcState)) redDoorOpenedByState.add(dstState);
}

// Sprint 18 Stream 1: unbuilt dungeons. Each has a cave mouth on the
// overworld, but the dungeons themselves are not yet built. The warp target
// y-coords below are used by checkWarpTiles to short-circuit before the warp
// executes — show a triforce-aware message and never enter the stub interior.
//
//   D9 (Skull)   → (1, 5)   warp 0,115  requires triforcePieces[7]   (final-dungeon msg)
//
// Sprint 23a Item 2: D4 entry removed. D4 is now built.
// Sprint 25 Items 1-3: D5/D6/D7 entries removed. D5/D6/D7 are now built
// (cave-mouth warps point directly at the dungeon entrance screens; the
// (0,106)/(0,112)/(0,114) stub interiors are no longer reachable).
// Sprint 26 Item 1: D8 entry removed. D8 is now built and (4,-1) warps
// directly to (0,-55); the (0,109) stub interior is no longer reachable.
function unbuiltDungeonForTarget(target: { x: number; y: number }):
  { idx: number; requiredPiece: number; isLast: boolean } | null {
  if (target.x !== 0) return null;
  switch (target.y) {
    case 115: return { idx: 9, requiredPiece: 7, isLast: true };
    default:  return null;
  }
}

/** A warp targets a "gateable" location (cave or shop) that should ask for a number bond.
 *  Excludes Dungeon 1 (0,-2), Dungeon 2 (0,-10), Dungeon 3 (0,-18), Dungeon 4 (0,-28),
 *  and the two schools (0,200/0,201). */
function isGateableTarget(target: { x: number; y: number }): boolean {
  if (target.x === 0 && target.y === -2) return false;   // D1
  if (target.x === 0 && target.y === -10) return false;  // D2
  if (target.x === 0 && target.y === -18) return false;  // D3
  if (target.x === 0 && target.y === -28) return false;  // D4 (Sprint 23a)
  if (target.x === 0 && (target.y === 200 || target.y === 201)) return false; // schools
  // Sprint 22.5 Item 7: per-dungeon schools (203..209) are also schools — no
  // math gate fires when the kid walks through their door.
  if (target.x === 0 && target.y >= 203 && target.y <= 209) return false;
  // Caves use y in [100..199]; shops use (-2,0). Anything else is normal screen-to-screen.
  if (target.y >= 100 && target.y < 200) return true;
  if (target.x === -2 && target.y === 0) return true;    // first shop
  return false;
}

// Sprint 22 Item 15: once a dungeon's triforce piece is collected, the math
// gate at its associated overworld cave entry no longer fires. The gate at
// the dungeon entrance itself is already excluded by isGateableTarget above
// (D1-D4 dungeon entrance coords are explicitly returned false), so this
// helper is consulted on the OVERWORLD-CAVE warp targets that share an
// area with each dungeon. Keyed off `triforcePieces[i]`.
//
// Mapping of dungeon → overworld cave-entry warp targets:
//   D1 (idx 0): (0,1) overworld old-man cave + the broader y=1 cave biome.
//   D2 (idx 1): the math/spelling schools at (0,200)/(0,201) — already
//               excluded — and any (-2,*) shop cluster around D2's screen.
//   D3 (idx 2): the (-3,*) southern coast caves.
//   D4 (idx 3): the (0,5) and (1,5) southern peninsula caves.
// We conservatively zero out caves whose y matches each dungeon's
// "associated overworld cave warp" — the spec calls out D1's (0,-1), D2's
// (-2,3), D3's (-3,5), D4's (0,5) etc. but the dungeon entrance itself is
// the warp target screening against isGateableTarget, not the overworld
// screen the kid stands on. Implementation here ONLY drops gates on
// overworld-cave warps that target the cave-interior y-range associated
// with each dungeon area. Empty list per dungeon keeps the rule conservative
// (drop ONLY the well-known "screen the kid would come back to after
// clearing"); a future sprint can expand.
function shouldDropMathGate(target: { x: number; y: number }, p: Player): boolean {
  // Each entry: { areaCaveYs: y-coords of cave INTERIORS associated with that
  // dungeon }. The kid clearing the dungeon should free those caves of math
  // gates as they re-explore the area. Dungeon ENTRANCES themselves are
  // already excluded by isGateableTarget so they don't appear here.
  // (No current cave-interior y-coord is uniquely associated with D1's
  // overworld zone — D1's only nearby cave is (0,1) at y=1 which is the
  // sword cave, traversed once and not re-entered for a math gate.)
  if (p.triforcePieces[1] && target.x === 0 && target.y === 102) return true; // D2-area mid shop
  if (p.triforcePieces[1] && target.x === 0 && target.y === 200) return true; // (already excluded; defensive)
  if (p.triforcePieces[1] && target.x === 0 && target.y === 201) return true; // (already excluded; defensive)
  if (p.triforcePieces[2] && target.x === 0 && target.y === 103) return true; // D3-area shop
  if (p.triforcePieces[3] && target.x === 0 && target.y === 113) return true; // D4-area hidden shop
  return false;
}

// Pending delayed warp (used by the D2 triforce room fanfare: play message for N frames,
// then warp the player back to the overworld without a manual screen transition).
type PendingWarp = { screenX: number; screenY: number; spawnX: number; spawnY: number; framesRemaining: number };
const pendingWarpByState = new WeakMap<GameState, PendingWarp | null>();

// Sprint 25 Item 4: pending win-screen transition. Set by the 'triforce'
// pickup branch when triforcePieces[0..7] are all true. Counts down the
// fanfare frames (same pacing as pendingWarp) and then flips gamePhase
// to 'win' instead of executing a dungeon-exit warp.
type PendingWin = { framesRemaining: number };
const pendingWinByState = new WeakMap<GameState, PendingWin | null>();

export function createInitialState(): GameState {
  const state: GameState = {
    player: {
      pos: { x: 7 * TILE_SIZE, y: 3 * TILE_SIZE },
      width: 16, height: 16,
      direction: 'down',
      health: 8, maxHealth: 8, // FIX 9: 8 starting heart containers
      attacking: false, attackTimer: 0,
      invincible: false, invincibleTimer: 0,
      // Sprint 28.9: fresh games start with 3 bombs (was 0) so the kid can
      // engage with bombable walls / Dodongo from the opening minutes
      // without a forced bomb-pickup detour. Rupees + arrows remain at 0.
      // Existing saves keep their stored values via applySave back-compat.
      rupees: 0, keys: 0, bombs: 3,
      hasSword: false,
      hasFireSword: false,
      hasBoomerang: true,
      hasIceBoomerang: false,         // Sprint 9 Item 4: deprecated, kept for save back-compat
      hasMediumIceBoomerang: false,   // Sprint 9 Item 4: deprecated
      // Sprint 22 Item 20: kid starts with NO shield. Buy 'small_shield' at
      // the early shop (50r) and 'big_shield' at the late shop (100r,
      // requires small first). Legacy hasShield/hasUpgradedShield stay
      // false to match the new "default = no shield" rule.
      hasShield: false,
      hasUpgradedShield: false,
      hasShieldUpgrade: false,
      hasSmallShield: false,
      hasBigShield: false,
      // Sprint 27.7: single shield slot. The kid owns at most ONE shield
      // at a time and it's automatically equipped. Buy at shops:
      //   wood_shield  — Shop 1 (-2,0),  30r,  20 hp dur, 10%/5%   reduction
      //   magic_shield — Shop 2 (0,103), 80r,  40 hp dur, 15%/7.5% reduction
      //   mirror_shield — Shop 3 (0,113), 150r, 80 hp dur, 25%/12.5% reduction
      // Buying same tier refills durability at full price. Higher tier
      // upgrades. Lower tier is blocked. See applyShieldReduction +
      // tryBuyShield.
      shield_tier: null,
      shield_durability: 0,
      hasRedKey: false,               // Sprint 9 Item 2
      hasBlueRing: false,             // Sprint 9 Item 7
      // Sprint 28.9.9: per-profile per-dungeon flag, true once the kid has
      // consumed a red_key on this dungeon's red door. Empty at fresh state.
      redDoorsOpened: {},
      hasBow: false,
      arrows: 0,
      // Sprint 18 Stream 2: arrow burst rule (5 per burst, 8-second cooldown).
      arrowBurstCount: 0,
      arrowBurstCooldownEnd: 0,
      // Sprint 16 Item 6: dungeon-item NPC handoff flags (default false).
      fireSwordTaken: false,
      bowTaken: false,
      raftTaken: false,
      stepladderTaken: false,           // Sprint 23a Item 4
      hasStepladder: false,              // Sprint 23a Item 3
      triforcePieces: [false, false, false, false, false, false, false, false, false],
      shieldDurability: 99, // FIX 6: shield is passive and effectively unbreakable
      shieldMaxDurability: 99,
      moveTimer: 0,
      selectedItem: 'boomerang',
      knockback: null,
      swordBeamCooldown: 0,
      knowsNumberBonds: false,
      knowsSpelling: false,
      spelledWords: [],
      encounterGrace: 0,
      // Sprint 21: Block Math Room target progression (cycles 6→7→8).
      blockMathTargetIndex: 0,
      blockMathCompletions: { 6: 0, 7: 0, 8: 0 },
    },
    currentScreen: { x: 0, y: 0 },
    rooms: buildWorldMap(),
    projectiles: [],
    bombs: [],
    boomerang: null,
    gamePhase: 'title',
    // Sprint 19 Stream 5: -1 means "no slot chosen yet." The slot picker
    // sets this to 0/1/2 when the kid picks. Saves with currentSlot < 0
    // are no-ops so a stray autosave during the title flow can't clobber
    // a profile.
    currentSlot: -1,
    screenTransition: null,
    warpEmerge: null,
    activeMessage: null,
    messageTimer: 0,
    exploredRooms: new Set(['0,0']),
    encounter: null,
    mathMonster: null,
    raftRide: null,
    jester: null,
    jesterRespawnAt: 0,
    jesterSpawnDeadline: 0,
    blockMathRoom: null,
  };

  // Sprint 19 Stream 1: createInitialState no longer auto-loads a save.
  // The slot-picker flow (Stream 3) explicitly calls applySave with the
  // chosen slot's data when the kid picks. This avoids the old race
  // where every fresh state silently picked up the legacy single-key
  // save before the kid had a chance to see the slot picker.

  warpLockByState.set(state, null);
  return state;
}

// Auto-save periodically during gameplay
let saveTimer = 0;

export function updateGame(state: GameState, keys: Set<string>): void {
  // Sprint 19 Stream 9: phase-based music dispatch for non-playing screens.
  // The 'playing' branch below has its own startMusic call (overworld /
  // dungeon / boss). Title-flow phases share the title theme; the
  // gameover screen has its own track. The 'win' screen is reached
  // briefly after the final triforce — we leave whatever is playing
  // (typically the triforce fanfare → overworld).
  if (state.gamePhase === 'title' || state.gamePhase === 'slot_picker' ||
      state.gamePhase === 'name_entry' || state.gamePhase === 'continue_screen') {
    startMusic('title');
    return;
  }
  if (state.gamePhase === 'gameover') {
    startMusic('gameover');
    return;
  }
  if (state.gamePhase !== 'playing') return;

  // Sprint 8: monotonic frame counter (path recompute, spawn deadlines, cooldowns).
  state.gameFrame = (state.gameFrame ?? 0) + 1;

  // Sprint 21: Block Math Room takes over input + rendering. The room handles
  // its own movement, push/spawn/bomb/submit mechanics, and exit conditions.
  if (state.blockMathRoom) {
    updateBlockMathRoom(state, keys);
    rememberKeys(state, keys);
    return;
  }

  // Handle screen transition animation
  if (state.screenTransition && state.screenTransition.active) {
    state.screenTransition.progress += 4;
    const totalPixels = state.screenTransition.direction === 'left' || state.screenTransition.direction === 'right'
      ? SCREEN_COLS * TILE_SIZE
      : SCREEN_ROWS * TILE_SIZE;
    if (state.screenTransition.progress >= totalPixels) {
      state.screenTransition = null;
    }
    return;
  }

  // Handle warp emerge animation (player walks out of cave entrance)
  if (state.warpEmerge && state.warpEmerge.active) {
    state.warpEmerge.progress += 1;
    const t = state.warpEmerge.progress;
    const total = state.warpEmerge.endY - state.warpEmerge.startY;
    if (t >= total) {
      state.player.pos.y = state.warpEmerge.endY;
      state.player.direction = 'down';
      state.warpEmerge = null;
    } else {
      state.player.pos.y = state.warpEmerge.startY + t;
      state.player.direction = 'down';
    }
    return;
  }

  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  if (!room) return;

  // Track explored rooms
  const screenKey = `${state.currentScreen.x},${state.currentScreen.y}`;
  state.exploredRooms.add(screenKey);

  // Update music based on screen
  const isDungeon = state.currentScreen.y <= -2;
  const isCave = state.currentScreen.y === -1 || state.currentScreen.x < -1;
  const hasBoss = room.boss && !room.boss.dead;
  const track: MusicTrack = hasBoss ? 'boss' : (isDungeon || isCave) ? 'dungeon' : 'overworld';
  startMusic(track);

  // Message timer
  if (state.messageTimer > 0) {
    state.messageTimer--;
    if (state.messageTimer <= 0) state.activeMessage = null;
  }

  // Sprint 25 Item 4: pending win transition takes priority over a
  // pendingWarp (only one is set at a time per pickup, but check this
  // first so the 'win' phase swap is clean).
  const pendingWinTrans = pendingWinByState.get(state);
  if (pendingWinTrans) {
    pendingWinTrans.framesRemaining--;
    if (pendingWinTrans.framesRemaining <= 0) {
      state.gamePhase = 'win';
      state.activeMessage = null;
      state.projectiles = [];
      state.bombs = [];
      state.boomerang = null;
      pendingWinByState.set(state, null);
      stopMusic();
      return;
    }
    return;
  }

  // Pending delayed warp (D2 triforce fanfare → overworld -2,3)
  const pending = pendingWarpByState.get(state);
  if (pending) {
    pending.framesRemaining--;
    if (pending.framesRemaining <= 0) {
      const fromX = state.currentScreen.x;
      const fromY = state.currentScreen.y;
      state.currentScreen = { x: pending.screenX, y: pending.screenY };
      state.player.pos.x = pending.spawnX;
      state.player.pos.y = pending.spawnY;
      state.player.direction = 'down';
      state.projectiles = [];
      state.bombs = [];
      state.boomerang = null;
      // Sprint 28.9.2 Item D: clear raft state so a fanfare-mid-ride can't
      // leak ridingRaft.active onto the destination screen.
      state.raftRide = null;
      state.player.ridingRaft = null;
      pendingWarpByState.set(state, null);
      // Sprint 34 Item 4: post-boss key strip via maybeStripDungeonKeysOnExit
      // — covers triforce-fanfare warp (always fires here since the piece is
      // freshly true), voluntary stair-out (only fires if the kid had already
      // beaten the boss earlier), AND every dungeon (no y-band restriction).
      // Replaces the Sprint 22 Item 14 always-reset rule. Red key is left
      // alone; it persists per-profile via redDoorsOpened.
      maybeStripDungeonKeysOnExit(state, fromX, fromY, pending.screenX, pending.screenY);
      restoreRefillableBricks(state);
      playScreenTransitionSfx();
      return;
    }
    // While fanfare is playing, freeze input — return early, but still update message timer above
    return;
  }

  // Auto-save every ~10 seconds
  saveTimer++;
  if (saveTimer >= 600) {
    saveTimer = 0;
    saveGame(state);
  }

  // Sprint 3: educational encounter takes over input/rendering until resolved.
  if (state.encounter) {
    handleEncounterInput(state, keys);
    rememberKeys(state, keys);
    return;
  }

  // Math Monster random spawn check (overworld only, after grace period).
  maybeSpawnMathMonster(state);
  updateMathMonster(state);

  // Sprint 21: Jester. Persistent post-D2 enemy. Spawn check + chase + contact.
  maybeSpawnJester(state);
  updateJester(state);

  updatePlayer(state, keys, room);
  updateEnemies(state, room);
  updateBoss(state, room);
  updateProjectiles(state, room);
  updateBombs(state, room);
  updateBoomerang(state, room);
  updateFairyRespawns(state);
  checkItemPickup(state, room);
  checkNPCInteraction(state, room, keys);
  // Sprint 28.6 Item 3: anti-soft-lock for the D3 sealed boss room.
  // Spawns a 4-bomb pickup at the boss's death position whenever the kid
  // is in the sealed room with 0 bombs and the bottle isn't found yet.
  maybeReplenishBombs(state, room);
  checkWarpTiles(state, room);
  checkScreenTransition(state, room);

  // Tick down encounter grace last so it always advances on overworld frames
  if ((state.player.encounterGrace ?? 0) > 0) {
    state.player.encounterGrace = (state.player.encounterGrace ?? 0) - 1;
  }
  rememberKeys(state, keys);
}

function rememberKeys(state: GameState, keys: Set<string>): void {
  prevKeysByState.set(state, new Set(keys));
}

function pressed(state: GameState, keys: Set<string>, key: string): boolean {
  const prev = prevKeysByState.get(state);
  return keys.has(key) && !(prev?.has(key) ?? false);
}

// Sprint 3: drive the active encounter from keyboard input.
// Number bond:  digits 0-9 build inputBuffer; Enter submits; Backspace clears one.
// Spelling:     digits 1-4 select a choice; Enter submits.
// Wrong answer: lose 1/2 heart (1 health unit), encounter clears, grace timer set.
// Correct:      sets relevant flag, plays SFX, queues warp if source==='gate'.
function handleEncounterInput(state: GameState, keys: Set<string>): void {
  const enc = state.encounter;
  if (!enc) return;
  const p = state.player;

  // Sprint 8 Item 7: Esc dismisses school encounters (rupees + battery
  // questionsAnswered preserved, no cooldown). Other sources keep the
  // existing flow.
  if (enc.source === 'school' && pressed(state, keys, 'escape')) {
    state.encounter = null;
    // Hotfix-3 Sprint 21 Item 6: re-arm spawn cooldowns so the kid
    // doesn't immediately face a Math Monster / Jester after escaping
    // the school.
    resetEncounterCooldowns(state);
    return;
  }

  // Sprint 8 Item 9: clear the wrong-letter X flash after ~12 frames.
  if (enc.wrongLetterFlashAt && enc.wrongLetterFlashAt > 0) {
    const age = (state.gameFrame ?? 0) - enc.wrongLetterFlashAt;
    if (age > 12) enc.wrongLetterFlashAt = 0;
  }

  // Feedback hold (no further input until it expires)
  if (enc.feedback !== 'idle') {
    enc.feedbackTimer--;
    if (enc.feedbackTimer <= 0) {
      finalizeEncounter(state, enc.feedback === 'correct');
    }
    return;
  }

  if (enc.question.kind === 'number_bond' || enc.question.kind === 'word_problem') {
    // Sprint 17 Finishup Item 4: word_problem shares the digit-input flow
    // (0..9 build buffer, backspace deletes, enter submits via checkAnswer).
    for (let d = 0; d <= 9; d++) {
      const k = String(d);
      if (pressed(state, keys, k)) {
        const buf = (enc.inputBuffer ?? '') + k;
        enc.inputBuffer = buf.slice(-2); // max 2 digits (0..10)
      }
    }
    if (pressed(state, keys, 'backspace')) {
      enc.inputBuffer = (enc.inputBuffer ?? '').slice(0, -1);
    }
    if (pressed(state, keys, 'enter')) {
      const buf = enc.inputBuffer ?? '';
      if (buf.length === 0) return;
      const ok = checkAnswer(enc, buf);
      enc.hasSubmitted = true;
      enc.feedback = ok ? 'correct' : 'wrong';
      enc.feedbackTimer = 60;
      if (ok) playRupeeSfx(); else playDamageSfx();
    }
  } else if (enc.question.kind === 'spelling') {
    // Sprint 8 Item 9: school spelling = free-typed letter input. Other
    // spelling sources keep the legacy 1-4 multiple-choice flow.
    if (enc.source === 'school') {
      const target = enc.question.data.word;
      const typed = enc.typedLetters ?? '';
      if (typed.length < target.length) {
        for (let code = 97; code <= 122; code++) { // 'a'..'z'
          const ch = String.fromCharCode(code);
          if (pressed(state, keys, ch)) {
            const expected = target[typed.length];
            if (ch === expected) {
              enc.typedLetters = typed + ch;
              if ((enc.typedLetters as string).length >= target.length) {
                enc.hasSubmitted = true;
                enc.feedback = 'correct';
                enc.feedbackTimer = 30;
                playRupeeSfx();
              }
            } else {
              enc.wrongLetterFlashAt = state.gameFrame ?? 1;
              playDamageSfx();
            }
            break; // one keypress per frame
          }
        }
      }
      return;
    }
    for (let i = 1; i <= 4; i++) {
      if (pressed(state, keys, String(i))) {
        enc.selectedChoice = i - 1;
      }
    }
    if (pressed(state, keys, 'enter')) {
      const idx = enc.selectedChoice ?? -1;
      if (idx < 0 || idx >= enc.question.data.choices.length) return;
      const ok = checkAnswer(enc, enc.question.data.choices[idx]);
      enc.hasSubmitted = true;
      enc.feedback = ok ? 'correct' : 'wrong';
      enc.feedbackTimer = 60;
      if (ok) playRupeeSfx(); else playDamageSfx();
    }
  }
}

function finalizeEncounter(state: GameState, correct: boolean): void {
  const enc = state.encounter;
  if (!enc) return;
  const p = state.player;

  // Sprint 8 Item 7: school wrong-answer = reset slot and let the kid retry
  // the SAME question. No dismiss, no penalty, no battery advance, no rupee.
  if (!correct && enc.source === 'school') {
    enc.inputBuffer = '';
    enc.typedLetters = '';
    enc.feedback = 'idle';
    enc.feedbackTimer = 0;
    return;
  }

  // Hotfix BUG 2: wrong answer at a math gate stays ON the gate. Apply -2
  // health (mirrors the math-monster wrong-answer penalty + blue-ring
  // halving), reroll a fresh question, leave the encounter live. The kid
  // can't escape the gate by failing — they either pass or die. If health
  // hits 0 it's a normal gameover; the post-respawn flow lands them past
  // the gate's source room and the gate just re-fires on next attempt.
  if (!correct && enc.source === 'gate') {
    if (!p.invincible) {
      // Sprint 35 Items 3+4: cap model. Math gate / monster wrong answer
      // is 2 dmg base; blue caps at 2 (no change for this path), red caps
      // at 3 (also no change at base 2). Kept as a centralised expression
      // so future damage tuning still flows through the cap rules.
      const dmg = p.hasBlueRing ? Math.min(2, 2)
                : p.hasRedRing  ? Math.min(2, 3)
                : 2;
      p.health = Math.max(0, p.health - dmg);
      p.invincible = true;
      p.invincibleTimer = INVINCIBLE_DURATION;
    }
    state.activeMessage = 'OUCH! TRY ANOTHER PROBLEM.';
    state.messageTimer = 36;
    if (p.health <= 0) {
      state.gamePhase = 'gameover';
      stopMusic();
      playGameOverSfx();
      state.encounter = null;
      return;
    }
    // Reroll a fresh gate question; preserve the pendingWarp so a later
    // correct answer still warps to the right place. Skip the encounter=null
    // dismissal at the bottom of this function.
    state.encounter = makeEncounter('math', 'gate', { pendingWarp: enc.pendingWarp });
    return;
  }

  // Sprint 27.1: Math Monster wrong answer keeps the SAME problem on screen.
  // Apply -2 health (with blue-ring halving) but do NOT re-sample — letting
  // the kid skip a hard problem by failing it defeats the educational point
  // and makes the heart penalty meaningless. Reset only the typed input and
  // feedback so the kid can take another swing at the same number bond.
  // Death from accumulated wrong answers takes the standard gameover path.
  if (!correct && enc.source === 'monster') {
    if (!p.invincible) {
      // Sprint 35 Items 3+4: cap model. Math gate / monster wrong answer
      // is 2 dmg base; blue caps at 2 (no change for this path), red caps
      // at 3 (also no change at base 2). Kept as a centralised expression
      // so future damage tuning still flows through the cap rules.
      const dmg = p.hasBlueRing ? Math.min(2, 2)
                : p.hasRedRing  ? Math.min(2, 3)
                : 2;
      p.health = Math.max(0, p.health - dmg);
      p.invincible = true;
      p.invincibleTimer = INVINCIBLE_DURATION;
    }
    state.activeMessage = 'OUCH! TRY AGAIN.';
    state.messageTimer = 36;
    if (p.health <= 0) {
      state.gamePhase = 'gameover';
      stopMusic();
      playGameOverSfx();
      state.encounter = null;
      return;
    }
    enc.inputBuffer = '';
    enc.hasSubmitted = false;
    enc.feedback = 'idle';
    enc.feedbackTimer = 0;
    return;
  }

  if (correct) {
    if (enc.subject === 'spelling' && enc.question.kind === 'spelling') {
      const w = enc.question.data.word;
      p.spelledWords = p.spelledWords ?? [];
      if (!p.spelledWords.includes(w)) p.spelledWords.push(w);
    }
    if (enc.source === 'gate' && enc.pendingWarp) {
      const w = enc.pendingWarp;
      const gates = passedGatesByState.get(state) ?? new Set<string>();
      gates.add(`${w.screenX},${w.screenY}`);
      passedGatesByState.set(state, gates);
      state.currentScreen = { x: w.screenX, y: w.screenY };
      p.pos.x = w.spawnX;
      p.pos.y = w.spawnY;
      state.projectiles = [];
      state.bombs = [];
      state.boomerang = null;
      // Sprint 28.9.2 Item D: gate-success warp must clear raft state too.
      state.raftRide = null;
      p.ridingRaft = null;
      // Sprint 20 Item 1: gate-success warp may land the kid in a no-spawn
      // room (any shop, school, dungeon entrance). Despawn an active monster
      // immediately so it can't render for a single frame on the new screen.
      if (state.mathMonster) {
        const targetRoom = state.rooms.get(`${w.screenX},${w.screenY}`);
        if (!targetRoom || !canSpawnMathMonsterAt(w.screenX, w.screenY, targetRoom)) {
          state.mathMonster = null;
        }
      }
      restoreRefillableBricks(state);
      playScreenTransitionSfx();
    } else if (enc.source === 'monster') {
      // Sprint 8 Item 5: Math Monster correct answer = full heart restoration.
      // Sprint 27.1: wrong answers no longer dismiss — they keep the same
      // problem live — so a "correct" here may follow N wrong attempts on
      // the same number bond. Full restoration still applies; the -2-per-miss
      // penalty already balances the eventual reward.
      p.health = p.maxHealth;
      state.activeMessage = 'CORRECT! HEARTS RESTORED!';
      state.messageTimer = 36;
      playRupeeSfx();
    } else if (enc.source === 'school') {
      // Sprint 8 Item 7: school correct → +10 rupees + advance battery.
      // If 5/5 reached, set 5-min cooldown and close encounter. Otherwise
      // auto-advance with a fresh question (encounter stays open).
      p.rupees += 10;
      playRupeeSfx();
      const now = state.gameFrame ?? 0;
      let answered: number;
      if (enc.schoolNpcKey === 'woman') {
        p.womanSchoolQuestionsAnswered = (p.womanSchoolQuestionsAnswered ?? 0) + 1;
        answered = p.womanSchoolQuestionsAnswered;
      } else {
        p.manSchoolQuestionsAnswered = (p.manSchoolQuestionsAnswered ?? 0) + 1;
        answered = p.manSchoolQuestionsAnswered;
      }
      if (answered >= SCHOOL_BATTERY_LENGTH) {
        if (enc.schoolNpcKey === 'woman') {
          p.womanSchoolCooldownEnd = now + SCHOOL_COOLDOWN_FRAMES;
          p.womanSchoolQuestionsAnswered = 0;
        } else {
          p.manSchoolCooldownEnd = now + SCHOOL_COOLDOWN_FRAMES;
          p.manSchoolQuestionsAnswered = 0;
        }
        state.activeMessage = 'BATTERY COMPLETE! +10 RUPEES';
        state.messageTimer = 36;
        // fall through to encounter dismissal below
      } else {
        // Auto-advance: replace the question, leave encounter open.
        const subject = enc.subject;
        const npcKey = enc.schoolNpcKey;
        state.encounter = makeEncounter(subject, 'school');
        state.encounter.schoolNpcKey = npcKey;
        state.encounter.batteryQuestionIndex = answered;
        if (subject === 'spelling') state.encounter.typedLetters = '';
        state.activeMessage = '+10 RUPEES';
        state.messageTimer = 18;
        return; // skip the encounter=null below
      }
    }
  } else {
    // Wrong-answer penalty:
    //   Math Monster: handled by the Sprint 27.1 early-return branch above —
    //                 keeps the encounter alive on the SAME problem.
    //   Math gate:    handled by the Hotfix BUG 2 early-return branch above.
    //   School:       NO health change per Sprint 8 Item 7 (kid retries).
    // This block is defensive: any future source type that wants the legacy
    // "damage + dismiss" behavior falls through here.
    if (enc.source !== 'school') {
      if (!p.invincible) {
        // Sprint 35 Items 3+4: cap model — see damagePlayer for the rule.
        const dmg = p.hasBlueRing ? Math.min(2, 2)
                  : p.hasRedRing  ? Math.min(2, 3)
                  : 2;
        p.health = Math.max(0, p.health - dmg);
        p.invincible = true;
        p.invincibleTimer = INVINCIBLE_DURATION;
      }
      state.activeMessage = enc.subject === 'math'
        ? 'OUCH! TRY ANOTHER PROBLEM SOON.'
        : 'KEEP PRACTICING YOUR SPELLING!';
      state.messageTimer = 36;
      if (p.health <= 0) {
        // Sprint 8 Item 10: D2+ death cooldown reset (mirror of damagePlayer).
        const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
        if (room?.roomType === 'dungeon' && state.currentScreen.y <= -10) {
          p.manSchoolCooldownEnd = 0;
          p.womanSchoolCooldownEnd = 0;
        }
        state.gamePhase = 'gameover';
      }
    }
  }

  p.encounterGrace = MATH_MONSTER_GRACE_FRAMES;
  // Hotfix-3 Sprint 21 Item 6: re-arm BOTH spawn cooldowns so a kid
  // who just resolved a math gate / monster / school question gets the
  // full breathing window before the next threat (was just the math
  // monster cooldown — Jester kept ticking through encounter screens).
  resetEncounterCooldowns(state);
  state.encounter = null;
}

// Sprint 6 Item 10: the Math Monster is now a visible roaming creature that
// chases Link. It spawns as state.mathMonster (NOT an encounter) — the
// encounter overlay only appears on contact. Despawns when Link changes
// screen. At most one monster alive at a time.
// Sprint 8 set this to PLAYER_SPEED * 1.2 (faster than Link). Combined with
// the new A* pathfinding and the cross-screen "respawn behind player" rule,
// the overall pressure became too strong — Link couldn't shake the monster
// even briefly. Tuned down to 1.0× so the kid can buy a few seconds of
// breathing room by running, but the monster still catches up over distance.
const MATH_MONSTER_SPEED = PLAYER_SPEED * 1.0;
const PATH_RECOMPUTE_INTERVAL = 30; // Sprint 8 Item 3: A* every 30 frames

/** Sprint 8 Item 3: A* on the overworld tile grid (16 cols x 11 rows).
 *  Treats solids + WATER as impassable for AI (enemies don't have
 *  stepladders or rafts). Sprint 22.6 dropped the shore-walkable
 *  exception — WATER is binary impassable per the canonical rules.
 *  Returns the path as a queue of { col, row } cells starting AT the
 *  next step (not the current cell). Returns null if no path exists.
 */
function aStarPath(
  tiles: TileType[][],
  startCol: number, startRow: number,
  goalCol: number, goalRow: number,
): { col: number; row: number }[] | null {
  if (startCol === goalCol && startRow === goalRow) return [];
  const solid: TileType[] = [1, 2, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24, 25];
  const passable = (c: number, r: number) => {
    if (c < 0 || c >= SCREEN_COLS || r < 0 || r >= SCREEN_ROWS) return false;
    const t = tiles[r][c];
    if (solid.includes(t)) return false;
    return true;
  };
  const key = (c: number, r: number) => r * SCREEN_COLS + c;
  const h = (c: number, r: number) => Math.abs(c - goalCol) + Math.abs(r - goalRow);
  const open: { col: number; row: number; f: number; g: number }[] = [];
  const cameFrom = new Map<number, number>(); // childKey -> parentKey
  const gScore = new Map<number, number>();
  const startK = key(startCol, startRow);
  gScore.set(startK, 0);
  open.push({ col: startCol, row: startRow, f: h(startCol, startRow), g: 0 });
  const popLowestF = () => {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
    return open.splice(best, 1)[0];
  };
  while (open.length) {
    const cur = popLowestF();
    if (cur.col === goalCol && cur.row === goalRow) {
      // Reconstruct
      const path: { col: number; row: number }[] = [];
      let k = key(cur.col, cur.row);
      while (cameFrom.has(k)) {
        const c = k % SCREEN_COLS, r = Math.floor(k / SCREEN_COLS);
        path.unshift({ col: c, row: r });
        k = cameFrom.get(k)!;
      }
      return path;
    }
    for (const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
      const nc = cur.col + dc, nr = cur.row + dr;
      if (!passable(nc, nr)) continue;
      const tentativeG = cur.g + 1;
      const nk = key(nc, nr);
      if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, key(cur.col, cur.row));
        gScore.set(nk, tentativeG);
        const f = tentativeG + h(nc, nr);
        // Replace existing open entry (if any) by skipping dedup — open is small
        open.push({ col: nc, row: nr, f, g: tentativeG });
      }
    }
    // Safety cap so a degenerate map can't hang the loop
    if (gScore.size > 256) break;
  }
  return null;
}

// Sprint 13: dungeon entrance rooms — player warps into these from the overworld.
// No spawns here so the first room of each dungeon isn't immediately hostile.
// Sprint 15a Item 6: D3 entrance (0,-18) added.
// Sprint 23a Item 6: D4 entrance (0,-28) added.
// Add future Dx entrances to this list.
function isDungeonEntrance(x: number, y: number): boolean {
  return (x === 0 && y === -2) || (x === 0 && y === -10) ||
         (x === 0 && y === -18) || (x === 0 && y === -28);
}

// Sprint 13: school interiors share roomType 'cave' with shops/caves,
// so we hard-code their coordinates to exclude them from spawning.
// Sprint 22.5 Item 7: y=203..209 added for the per-dungeon adjacent
// schools (D3..D9 each get their own interior so the exit warp lands at
// the correct source screen).
function isSchoolInterior(x: number, y: number): boolean {
  return x === 0 && (y === 200 || y === 201 || y === 202 ||
                     (y >= 203 && y <= 209));
}

// Hotfix BUG 3 + Sprint 20 Item 1: shops share roomType 'cave' with hint caves
// and fairy ponds, but no math monster should ever spawn inside (or be carried
// into) a shop. Coord list mirrors the four shop room.set entries in maps.ts;
// Sprint 20 also detects shops by `merchant` NPC presence so a future shop can
// never re-introduce this regression.
function isShopInterior(x: number, y: number): boolean {
  if (x === -2 && y === 0) return true;     // early shop
  if (x === 0 && y === 103) return true;    // mid shop
  if (x === 0 && y === 110) return true;    // late shop
  if (x === 0 && y === 113) return true;    // hidden shop
  return false;
}
function roomHasShopMerchant(room: import('./types').Room): boolean {
  return room.npcs?.some((n) => n.type === 'merchant') ?? false;
}

// Sprint 15a Item 6: explicit coords of dungeon boss rooms. The room.boss
// check in canSpawnMathMonsterAt catches D1/D2/D3/D4 boss rooms via maps.ts
// (Manhandla in Sprint 15b, Gleeok in Sprint 23b), so this function is
// now redundant. Kept as belt-and-braces — costs nothing and protects
// against a future boss-removal regression.
// Sprint 23b Item 4: Boss-Arena Respawn Rule (D2+) also consults this
// list. Death on a coord listed here, when y <= -10, restores from the
// boss-room snapshot instead of triggering gameover.
function isBossRoomCoord(x: number, y: number): boolean {
  return (x === 2 && y === -7)  ||  // D1 boss (Aquamentus)
         (x === 0 && y === -15) ||  // D2 boss (Dodongo)
         (x === 0 && y === -25) ||  // D3 boss (Manhandla)
         (x === 0 && y === -34) ||  // D4 boss (Gleeok)
         (x === 0 && y === -46) ||  // D5 boss (Gohma) — Sprint 30 moved -40 → -46
         (x === 0 && y === -54) ||  // D7 boss (Patra)
         (x === 0 && y === -60) ||  // D8 boss (Lion)
         (x === 0 && y === -72);    // Sprint 31: D6 boss (Lanmola)
}

// Sprint 13: returns true for any screen where the Math Monster may spawn.
// Overworld yes; dungeon rooms yes (except boss + entrance); caves yes;
// shops yes (they share roomType 'cave'); schools no.
function canSpawnMathMonsterAt(
  x: number, y: number,
  room: import('./types').Room,
): boolean {
  if (isSchoolInterior(x, y)) return false;
  if (isShopInterior(x, y)) return false;
  if (roomHasShopMerchant(room)) return false; // Sprint 20 Item 1: merchant-presence belt-and-braces
  if (isDungeonEntrance(x, y)) return false;
  if (isBossRoomCoord(x, y)) return false;
  if (room.boss) return false;
  return room.roomType === 'overworld' ||
         room.roomType === 'dungeon' ||
         room.roomType === 'cave';
}

function canSpawnMathMonster(state: GameState): boolean {
  const sc = state.currentScreen;
  const room = state.rooms.get(`${sc.x},${sc.y}`);
  if (!room) return false;
  return canSpawnMathMonsterAt(sc.x, sc.y, room);
}

// Sprint 13 Item 5: find a passable spawn position on a screen edge.
// Prefers the edge(s) opposite the player; falls back along the same axis,
// then the remaining two edges. Returns null if all edges are fully solid.
function findEdgeSpawn(
  tiles: TileType[][],
  playerX: number,
  playerY: number,
): { x: number; y: number } | null {
  const SOLID: TileType[] = [1, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24, 25];
  const screenW = SCREEN_COLS * TILE_SIZE;
  const screenH = SCREEN_ROWS * TILE_SIZE;
  const passable = (col: number, row: number) =>
    col >= 0 && col < SCREEN_COLS && row >= 0 && row < SCREEN_ROWS &&
    !SOLID.includes(tiles[row][col]);

  // Preferred: col/row opposite to player; fallbacks: the other col/row on each axis.
  const prefCol  = playerX < screenW / 2 ? SCREEN_COLS - 1 : 0;
  const altCol   = prefCol === 0 ? SCREEN_COLS - 1 : 0;
  const prefRow  = playerY < screenH / 2 ? SCREEN_ROWS - 1 : 0;
  const altRow   = prefRow === 0 ? SCREEN_ROWS - 1 : 0;

  // Try preferred vertical edge, preferred horizontal, then alternates.
  for (const col of [prefCol, altCol]) {
    for (let row = 0; row < SCREEN_ROWS; row++) {
      if (passable(col, row)) return { x: col * TILE_SIZE, y: row * TILE_SIZE };
    }
  }
  for (const row of [prefRow, altRow]) {
    for (let col = 0; col < SCREEN_COLS; col++) {
      if (passable(col, row)) return { x: col * TILE_SIZE, y: row * TILE_SIZE };
    }
  }
  return null;
}

function nextMathMonsterSpawnDelay(): number {
  // Sprint 8 Item 4 set this to 50–120 s (3000–7200 frames at 60 fps).
  // Hotfix (post-Sprint 12): both bounds reduced 25% to make the math
  // pressure feel meaningful at a young-player pace.
  // Sprint 27-pre.1 Item 11: pacing felt aggressive in playtest — kid was
  // hit with another monster within seconds of clearing one. Loosened to
  // 90–180 s (5400–10800 frames at 60 fps). Roughly doubles the cooldown
  // and gives the kid breathing room between encounters. The 600-frame
  // post-encounter grace (MATH_MONSTER_GRACE_FRAMES) on Player is
  // unchanged — it covers the immediate post-answer no-spawn window only.
  return 5400 + Math.floor(Math.random() * 5400);
}

/** Hotfix-3 Sprint 21 Item 6: reset both spawn cooldowns when an encounter
 *  ends. Prior behavior was that timers ticked through encounter screens
 *  (math gate, math monster question, school NPC battery, BMR), so the kid
 *  finishing a 30s+ math interface immediately faced the next threat
 *  because the cooldown ran in the background while they were typing.
 *  Now: every "encounter ended, kid is back to normal play" transition
 *  re-arms both timers from scratch. Spawn rates and initial timer values
 *  are unchanged; only the reset moment moves.
 *
 *  Call this at every place state.encounter transitions from non-null to
 *  null AND at the BMR launch + exit boundaries. Safe to call multiple
 *  times in a frame — it's idempotent in effect (just a fresh window). */
export function resetEncounterCooldowns(state: GameState): void {
  const now = state.gameFrame ?? 0;
  state.jesterRespawnAt = now + JESTER_RESPAWN_DELAY;
  state.nextMathMonsterSpawnFrame = now + nextMathMonsterSpawnDelay();
}

function maybeSpawnMathMonster(state: GameState): void {
  const p = state.player;
  if (state.encounter) return;
  if (state.mathMonster) return;
  if ((p.encounterGrace ?? 0) > 0) return;

  // Sprint 13: spawn in overworld, dungeons (non-boss, non-entrance), caves, and shops.
  if (!canSpawnMathMonster(state)) return;
  const sc = state.currentScreen;

  // Sprint 8 Item 4: spawn timing is now a frame deadline, not a per-frame coin flip.
  const now = state.gameFrame ?? 0;
  if (state.nextMathMonsterSpawnFrame === undefined) {
    state.nextMathMonsterSpawnFrame = now + nextMathMonsterSpawnDelay();
    return;
  }
  if (now < state.nextMathMonsterSpawnFrame) return;

  // Spawn at the screen edge OPPOSITE to where Link is (visible approach).
  // findEdgeSpawn scans for a passable tile so dungeon-wall edges are avoided.
  const room = state.rooms.get(`${sc.x},${sc.y}`);
  if (!room) { state.nextMathMonsterSpawnFrame = now + nextMathMonsterSpawnDelay(); return; }
  const spawnPos = findEdgeSpawn(room.tiles, p.pos.x, p.pos.y);
  if (!spawnPos) { state.nextMathMonsterSpawnFrame = now + nextMathMonsterSpawnDelay(); return; }
  state.mathMonster = {
    pos: { x: spawnPos.x, y: spawnPos.y },
    width: 14, height: 14,
    direction: 'down',
    screenX: sc.x, screenY: sc.y,
    path: null,
    pathRecomputeAt: 0,
  };
}

/** Sprint 8 Item 4 / Sprint 13 Item 3: when the player crosses screens with an
 *  active monster, respawn it at the entry edge of the new screen (catch-from-
 *  behind feel). Now works in dungeons/caves/shops too. Called from
 *  checkScreenTransition after the player position is reset.
 *  Despawns if the new screen doesn't allow spawning (boss, entrance, school). */
export function respawnMathMonsterAfterScreenChange(state: GameState): void {
  const m = state.mathMonster;
  if (!m) return;
  const sc = state.currentScreen;
  // Despawn if the new screen is a no-spawn zone (boss room, dungeon entrance, school).
  if (!canSpawnMathMonster(state)) {
    state.mathMonster = null;
    return;
  }
  const room = state.rooms.get(`${sc.x},${sc.y}`);
  if (!room) { state.mathMonster = null; return; }
  const screenW = SCREEN_COLS * TILE_SIZE;
  const screenH = SCREEN_ROWS * TILE_SIZE;
  // Player just entered from `entryDir` — spawn monster at the entry edge so it
  // chases from behind. Use findEdgeSpawn to avoid solid tiles (dungeon walls).
  // The preferred spawn is dictated by entry direction; findEdgeSpawn handles fallbacks.
  let prefX: number, prefY: number;
  switch (state.lastScreenEntryDir) {
    case 'up':    prefX = Math.round(state.player.pos.x); prefY = 0; break;
    case 'down':  prefX = Math.round(state.player.pos.x); prefY = screenH; break;
    case 'left':  prefX = 0;        prefY = Math.round(state.player.pos.y); break;
    case 'right': prefX = screenW;  prefY = Math.round(state.player.pos.y); break;
    default:
      prefX = state.player.pos.x < screenW / 2 ? screenW : 0;
      prefY = state.player.pos.y < screenH / 2 ? screenH : 0;
  }
  // findEdgeSpawn treats prefX/prefY as "player position" and places monster opposite;
  // for respawn we flip it so the preferred edge is the entry edge.
  const flippedX = screenW - prefX;
  const flippedY = screenH - prefY;
  const spawnPos = findEdgeSpawn(room.tiles, flippedX, flippedY);
  if (!spawnPos) { state.mathMonster = null; return; }
  m.pos.x = spawnPos.x;
  m.pos.y = spawnPos.y;
  m.screenX = sc.x;
  m.screenY = sc.y;
  m.path = null;
  m.pathRecomputeAt = 0;
}

/** Chase Link via A* and trigger the math encounter on contact. */
function updateMathMonster(state: GameState): void {
  const m = state.mathMonster;
  if (!m) return;
  const p = state.player;
  // If the screen mismatches (e.g. player warped, monster wasn't repositioned),
  // bail to avoid pathing on the wrong tile grid.
  if (m.screenX !== state.currentScreen.x || m.screenY !== state.currentScreen.y) {
    state.mathMonster = null;
    return;
  }
  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  if (!room) return;
  const now = state.gameFrame ?? 0;

  // Recompute path every PATH_RECOMPUTE_INTERVAL frames (or when no path).
  if (!m.path || now >= (m.pathRecomputeAt ?? 0)) {
    const startCol = Math.floor((m.pos.x + m.width / 2) / TILE_SIZE);
    const startRow = Math.floor((m.pos.y + m.height / 2) / TILE_SIZE);
    const goalCol  = Math.floor((p.pos.x + p.width / 2) / TILE_SIZE);
    const goalRow  = Math.floor((p.pos.y + p.height / 2) / TILE_SIZE);
    m.path = aStarPath(room.tiles, startCol, startRow, goalCol, goalRow);
    m.pathRecomputeAt = now + PATH_RECOMPUTE_INTERVAL;
  }

  // Move toward the next step, or fall back to a beeline tick if no path.
  let targetX: number, targetY: number;
  if (m.path && m.path.length > 0) {
    const step = m.path[0];
    targetX = step.col * TILE_SIZE;
    targetY = step.row * TILE_SIZE;
    // If we've reached this step's center, advance to the next one.
    const reachedX = Math.abs(m.pos.x - targetX) < MATH_MONSTER_SPEED;
    const reachedY = Math.abs(m.pos.y - targetY) < MATH_MONSTER_SPEED;
    if (reachedX && reachedY) {
      m.pos.x = targetX; m.pos.y = targetY;
      m.path.shift();
    }
  } else {
    // Beeline fallback (no path or unreachable goal)
    targetX = p.pos.x;
    targetY = p.pos.y;
  }
  const dx = targetX - m.pos.x;
  const dy = targetY - m.pos.y;
  const dist = Math.hypot(dx, dy) || 1;
  m.pos.x += (dx / dist) * MATH_MONSTER_SPEED;
  m.pos.y += (dy / dist) * MATH_MONSTER_SPEED;
  if (Math.abs(dx) > Math.abs(dy)) m.direction = dx > 0 ? 'right' : 'left';
  else m.direction = dy > 0 ? 'down' : 'up';

  // Contact triggers the math encounter
  if (rectsOverlap(m.pos.x, m.pos.y, m.width, m.height, p.pos.x, p.pos.y, p.width, p.height)) {
    state.encounter = makeEncounter('math', 'monster', {
      monsterPos: { x: m.pos.x, y: m.pos.y },
    });
    state.mathMonster = null;
  }
}

// ---------------------------------------------------------------------------
// Sprint 21: Jester — persistent semi-aggressive enemy that hunts the player
// after D2 is cleared. Single global instance on state.jester. HP=7, speed
// 0.9× player, contact damage = 1HP. Sword hit detection ONLY engages on
// deliberate Space presses (auto-swing skips Jester). Killing the kid
// launches Block Math Room instead of the standard gameover screen.
// ---------------------------------------------------------------------------
// Hotfix-2 Sprint 21 Item 3: Jester speed 0.9× → 1.1× player speed. The kid
// can no longer outrun him on open ground; the only post-hit breathing room
// is the Item 2 vanish-and-reappear (45 frames of intangibility).
const JESTER_SPEED = PLAYER_SPEED * 1.1;
const JESTER_MAX_HEALTH = 7;
// Hotfix Sprint 21 Item 3: Jester contact damage bumped from 1 (half heart)
// to 2 (one full heart). Knockback + i-frames unchanged. Fatal hits still
// route to Block Math Room via jesterDamageNext (no change there).
const JESTER_CONTACT_DAMAGE = 2;
// Hotfix-2 Sprint 21 Item 2: vanish duration on sword hit. 45 frames =
// 0.75s at 60fps. During vanish, Jester is invisible + intangible. After
// vanish, he reappears at a random tile on the screen edge OPPOSITE the
// player's facing direction at hit time, then resumes A* chase.
const JESTER_VANISH_FRAMES = 45;
const JESTER_SPAWN_INITIAL_DELAY = 30 * 60;     // 30s after D2 clear
const JESTER_RESPAWN_DELAY = 5 * 60 * 60;       // 5 min after defeat / death-penalty exit
const JESTER_RENDER_SIZE = 32;                  // illustrated source > 16x16

/** True when the kid has cleared D2 (the Jester activation gate). Sprint 27
 *  also gates on JESTER_ENABLED so post-K builds never arm the Jester:
 *  Block Math Room is a kindergarten concept-mastery activity, and past K
 *  the kid doesn't need decomposition drilling. The Jester + Block Math
 *  Room code stays intact and reachable via debugSpawnJester() in any
 *  build — only the automatic spawn is suppressed. */
function jesterUnlocked(state: GameState): boolean {
  if (!JESTER_ENABLED) return false;
  return !!state.player.triforcePieces?.[1];
}

/** Where Jester is allowed to be present. He despawns on title-flow phases,
 *  during encounters, during Block Math Room, and during raft rides (the
 *  raft would carry him to weird places). */
function jesterCanExist(state: GameState): boolean {
  if (state.gamePhase !== 'playing') return false;
  if (state.encounter) return false;
  if (state.blockMathRoom) return false;
  if (state.raftRide) return false;
  return true;
}

/** Find a passable spawn tile on the screen edge OPPOSITE the player.
 *  Reuses the math monster's findEdgeSpawn helper. */
function jesterSpawnPos(room: import('./types').Room, p: Player): { x: number; y: number } | null {
  return findEdgeSpawn(room.tiles, p.pos.x, p.pos.y);
}

function maybeSpawnJester(state: GameState): void {
  if (state.jester) return;
  // Sprint 22.5 Item 1: defensive hydration gate. profileLoaded flips true
  // at the end of applySave / slot-picker / submitName / respawnState, so
  // the first-frame spawn-roll after a fresh launch never reads a default
  // (false) triforcePieces[1] before the saved state has been merged in.
  if (!state.player.profileLoaded) return;
  if (!jesterUnlocked(state)) return;
  if (!jesterCanExist(state)) return;
  const now = state.gameFrame ?? 0;
  // Honor the initial 30s delay after D2 clear and the 5-min post-defeat delay.
  if (state.jesterSpawnDeadline && now < state.jesterSpawnDeadline) return;
  if (state.jesterRespawnAt && now < state.jesterRespawnAt) return;

  const sc = state.currentScreen;
  const room = state.rooms.get(`${sc.x},${sc.y}`);
  if (!room) return;
  const spawnPos = jesterSpawnPos(room, state.player);
  if (!spawnPos) return;
  state.jester = {
    pos: { x: spawnPos.x, y: spawnPos.y },
    width: JESTER_RENDER_SIZE, height: JESTER_RENDER_SIZE,
    direction: 'down',
    health: JESTER_MAX_HEALTH,
    screenX: sc.x, screenY: sc.y,
    path: null,
    pathRecomputeAt: 0,
    knockback: null,
  };
  startJesterPlaylist();
}

/** When the player crosses screens with an active Jester, respawn him on the
 *  entry edge of the new screen (catch-from-behind feel). Mirrors the math
 *  monster screen-change handler. */
export function respawnJesterAfterScreenChange(state: GameState): void {
  const j = state.jester;
  if (!j) return;
  const sc = state.currentScreen;
  const room = state.rooms.get(`${sc.x},${sc.y}`);
  if (!room) { state.jester = null; return; }
  const screenW = SCREEN_COLS * TILE_SIZE;
  const screenH = SCREEN_ROWS * TILE_SIZE;
  let prefX: number, prefY: number;
  switch (state.lastScreenEntryDir) {
    case 'up':    prefX = Math.round(state.player.pos.x); prefY = 0; break;
    case 'down':  prefX = Math.round(state.player.pos.x); prefY = screenH; break;
    case 'left':  prefX = 0;        prefY = Math.round(state.player.pos.y); break;
    case 'right': prefX = screenW;  prefY = Math.round(state.player.pos.y); break;
    default:
      prefX = state.player.pos.x < screenW / 2 ? screenW : 0;
      prefY = state.player.pos.y < screenH / 2 ? screenH : 0;
  }
  const flippedX = screenW - prefX;
  const flippedY = screenH - prefY;
  const spawnPos = findEdgeSpawn(room.tiles, flippedX, flippedY);
  if (!spawnPos) { state.jester = null; return; }
  j.pos.x = spawnPos.x;
  j.pos.y = spawnPos.y;
  j.screenX = sc.x;
  j.screenY = sc.y;
  j.path = null;
  j.pathRecomputeAt = 0;
  j.knockback = null;
}

/** Chase Link via A*. Apply contact damage on overlap (deferred via
 *  state.jesterDealtDeath flag). */
function updateJester(state: GameState): void {
  const j = state.jester;
  if (!j) return;
  if (!jesterCanExist(state)) {
    // Stash the instance away on encounter/Block Math entry — but the
    // launchBlockMathRoom path explicitly nulls state.jester, so this is
    // mostly a defensive "freeze" during transient encounters.
    return;
  }
  if (j.screenX !== state.currentScreen.x || j.screenY !== state.currentScreen.y) {
    state.jester = null;
    return;
  }
  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  if (!room) return;
  const p = state.player;
  const now = state.gameFrame ?? 0;

  // Hotfix-2 Sprint 21 Item 2: vanish-and-reappear replaces the legacy
  // 3-tile sword-knockback. While vanishUntil > 0 and not yet expired,
  // Jester is invisible (renderer skips draw) + intangible (no contact
  // damage to player, no sword hit detection — both gated below). When
  // the timer expires, reposition along the screen edge opposite the
  // player's current facing and resume chase.
  if (j.vanishUntil && j.vanishUntil > 0) {
    if (now >= j.vanishUntil) {
      reappearJesterOppositeFacing(state, j, room);
      j.vanishUntil = 0;
      j.path = null;            // force fresh A* on next frame from new pos
      j.pathRecomputeAt = 0;
    } else {
      return; // still vanished — skip chase + contact damage
    }
  }

  // Recompute A* path every PATH_RECOMPUTE_INTERVAL frames.
  if (!j.path || now >= (j.pathRecomputeAt ?? 0)) {
    const startCol = Math.floor((j.pos.x + j.width / 2) / TILE_SIZE);
    const startRow = Math.floor((j.pos.y + j.height / 2) / TILE_SIZE);
    const goalCol  = Math.floor((p.pos.x + p.width / 2) / TILE_SIZE);
    const goalRow  = Math.floor((p.pos.y + p.height / 2) / TILE_SIZE);
    j.path = aStarPath(room.tiles, startCol, startRow, goalCol, goalRow);
    j.pathRecomputeAt = now + PATH_RECOMPUTE_INTERVAL;
  }

  let targetX: number, targetY: number;
  if (j.path && j.path.length > 0) {
    const step = j.path[0];
    targetX = step.col * TILE_SIZE;
    targetY = step.row * TILE_SIZE;
    const reachedX = Math.abs(j.pos.x - targetX) < JESTER_SPEED;
    const reachedY = Math.abs(j.pos.y - targetY) < JESTER_SPEED;
    if (reachedX && reachedY) {
      j.pos.x = targetX; j.pos.y = targetY;
      j.path.shift();
    }
  } else {
    // Beeline fallback (path null / unreachable).
    targetX = p.pos.x;
    targetY = p.pos.y;
  }
  const dx = targetX - j.pos.x;
  const dy = targetY - j.pos.y;
  const dist = Math.hypot(dx, dy) || 1;
  j.pos.x += (dx / dist) * JESTER_SPEED;
  j.pos.y += (dy / dist) * JESTER_SPEED;
  if (Math.abs(dx) > Math.abs(dy)) j.direction = dx > 0 ? 'right' : 'left';
  else j.direction = dy > 0 ? 'down' : 'up';

  // Sprint 36 Item 16: contact mechanic rebuilt. NO heart damage on
  // contact; knockback + i-frames apply via damagePlayer(0,…). Each
  // contact increments j.contactCount. On the 3rd contact the kid is
  // teleported into the Jester minigame (Block Math Room); position
  // and screen are restored on minigame exit. Sword damage path is
  // unchanged — the kid can still chip Jester to 0 HP and skip the
  // minigame mechanic entirely.
  if (!p.invincible && !p.attacking) {
    if (rectsOverlap(j.pos.x, j.pos.y, j.width, j.height, p.pos.x, p.pos.y, p.width, p.height)) {
      const edx = p.pos.x - j.pos.x;
      const edy = p.pos.y - j.pos.y;
      const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
        ? (edx > 0 ? 'left' : 'right')
        : (edy > 0 ? 'up' : 'down');
      // Knockback + i-frames only — zero damage.
      damagePlayer(state, 0, hitDir);
      j.contactCount = (j.contactCount ?? 0) + 1;
      if (j.contactCount >= 3) {
        // Teleport to the jester minigame. launchBlockMathFromJester
        // captures the current screen + position into the BMR's
        // returnTo descriptor and despawns this Jester instance, so
        // contactCount implicitly resets when a new Jester spawns later.
        launchBlockMathFromJesterDeath(state);
      }
    }
  }
}

// Sprint 21 Item 5: when this flag is true at the moment damagePlayer is
// called, a fatal hit launches Block Math Room instead of the gameover
// screen. Set true ONLY for jester-contact and jester-knockback frames.
let jesterDamageNext = false;

/** Sprint 21 Item 3: sword-hit detection for Jester. Called from
 *  checkSwordHit ONLY on deliberate space-press swings. Auto-swing skips
 *  this path so the kid can't accidentally chip Jester from a distance.
 *  Hotfix-2 Sprint 21 Item 2: 3-tile knockback replaced with a 45-frame
 *  vanish. Jester goes invisible + intangible immediately and reappears
 *  at the opposite screen edge (relative to player facing) when the
 *  timer expires (handled in updateJester). */
function checkSwordHitJester(state: GameState): void {
  const j = state.jester;
  if (!j) return;
  // While vanished, no sword hit registers either — the kid can't chain
  // hits during the safety window.
  if (j.vanishUntil && j.vanishUntil > 0) return;
  const p = state.player;
  let sx = p.pos.x, sy = p.pos.y;
  switch (p.direction) {
    case 'up':    sy -= 16; break;
    case 'down':  sy += 16; break;
    case 'left':  sx -= 16; break;
    case 'right': sx += 16; break;
  }
  if (!rectsOverlap(sx, sy, 16, 16, j.pos.x, j.pos.y, j.width, j.height)) return;

  j.health--;
  playHitSfx();
  if (j.health <= 0) {
    handleJesterDefeat(state);
    return;
  }
  // Vanish for JESTER_VANISH_FRAMES. Reappear logic runs in updateJester
  // when the timer expires. Music + global state untouched — the playlist
  // keeps playing because Jester is "still around," just unseen.
  const now = state.gameFrame ?? 0;
  j.vanishUntil = now + JESTER_VANISH_FRAMES;
  j.knockback = null;          // clear any legacy state
  j.path = null;
  j.pathRecomputeAt = 0;
}

/** Hotfix-2 Sprint 21 Item 2: pick a reappear tile along the screen edge
 *  opposite the player's CURRENT facing direction. Reappear position is
 *  random along that edge but skips solid tiles + the player's own tile.
 *  Falls back clockwise (opposite → +90 → -90 → same as facing) if the
 *  preferred edge is fully blocked. */
function reappearJesterOppositeFacing(
  state: GameState,
  j: Jester,
  room: import('./types').Room,
): void {
  const facing = state.player.direction;
  // Edge opposite the player's facing.
  const opposites: Record<Direction, Direction> = {
    right: 'left', left: 'right', up: 'down', down: 'up',
  };
  const edgeOrder: Direction[] = [
    opposites[facing],
    rotateCw(opposites[facing]),
    rotateCw(rotateCw(opposites[facing])),
    facing,
  ];
  for (const edge of edgeOrder) {
    const pos = pickEdgeReappearTile(room.tiles, edge, state.player);
    if (pos) {
      j.pos.x = pos.x;
      j.pos.y = pos.y;
      return;
    }
  }
  // All edges fully blocked (degenerate). Stay where Jester was.
}

function rotateCw(d: Direction): Direction {
  switch (d) {
    case 'up':    return 'right';
    case 'right': return 'down';
    case 'down':  return 'left';
    case 'left':  return 'up';
  }
}

function pickEdgeReappearTile(
  tiles: TileType[][],
  edge: Direction,
  player: { pos: { x: number; y: number }; width: number; height: number },
): { x: number; y: number } | null {
  const SOLID: TileType[] = [1, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24, 25];
  const passable = (col: number, row: number) =>
    col >= 0 && col < SCREEN_COLS && row >= 0 && row < SCREEN_ROWS &&
    !SOLID.includes(tiles[row][col]);

  const candidates: { col: number; row: number }[] = [];
  if (edge === 'up') {
    for (let c = 0; c < SCREEN_COLS; c++) if (passable(c, 0)) candidates.push({ col: c, row: 0 });
  } else if (edge === 'down') {
    for (let c = 0; c < SCREEN_COLS; c++) if (passable(c, SCREEN_ROWS - 1)) candidates.push({ col: c, row: SCREEN_ROWS - 1 });
  } else if (edge === 'left') {
    for (let r = 0; r < SCREEN_ROWS; r++) if (passable(0, r)) candidates.push({ col: 0, row: r });
  } else {
    for (let r = 0; r < SCREEN_ROWS; r++) if (passable(SCREEN_COLS - 1, r)) candidates.push({ col: SCREEN_COLS - 1, row: r });
  }
  if (candidates.length === 0) return null;
  // Avoid landing on the player's own tile.
  const playerCol = Math.floor((player.pos.x + player.width / 2) / TILE_SIZE);
  const playerRow = Math.floor((player.pos.y + player.height / 2) / TILE_SIZE);
  const filtered = candidates.filter(c => !(c.col === playerCol && c.row === playerRow));
  const pool = filtered.length > 0 ? filtered : candidates;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return { x: pick.col * TILE_SIZE, y: pick.row * TILE_SIZE };
}

/** Sprint 21 Item 4: Jester defeat. Drops 1 fairy at the last position,
 *  stops jester music, sets respawn deadline, despawns the instance. */
function handleJesterDefeat(state: GameState): void {
  const j = state.jester;
  if (!j) return;
  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  // Drop a fairy at jester's last position so the kid can heal up.
  if (room) {
    room.items.push({
      type: 'fairy',
      pos: { x: j.pos.x, y: j.pos.y },
      width: 16, height: 16, collected: false,
    });
  }
  playEnemyDieSfx();
  stopJesterPlaylist();
  const now = state.gameFrame ?? 0;
  state.jesterRespawnAt = now + JESTER_RESPAWN_DELAY;
  console.log(`Jester defeated. Respawn at frame ${state.jesterRespawnAt}`);
  state.jester = null;
}

/** Sprint 21 Item 5: launch Block Math Room when Jester contact damage
 *  takes the kid to 0 HP. Suspend gameover, despawn jester, stop music,
 *  hand off to the blockMath module.
 *  Hotfix Sprint 21 Item 4: BMR opens with player health forced to 6 hp
 *  (3 full hearts) regardless of maxHealth. Wrong-answer penalties inside
 *  BMR can chip this back down; reaching 0 mid-puzzle takes the standard
 *  gameover path (handled in blockMath.ts). On successful exit, hp is
 *  restored to maxHealth. */
export function launchBlockMathFromJesterDeath(state: GameState): void {
  stopJesterPlaylist();
  stopMusic();
  state.jester = null;
  // Build the return-to descriptor BEFORE the room swap so the kid lands
  // back on the same screen they died on with full HP.
  const returnTo = {
    screen: { x: state.currentScreen.x, y: state.currentScreen.y },
    pos: { x: state.player.pos.x, y: state.player.pos.y },
    entryDir: state.lastScreenEntryDir ?? null,
  };
  launchBlockMathRoom(state, /* targetOverride */ undefined, returnTo);
  // After launchBlockMathRoom resets player invincibility / attack state,
  // override health to the BMR-specific 6 hp starting value.
  state.player.health = Math.min(6, state.player.maxHealth);
}

/** Hook for Block Math Room exit: restore player HP, respawn jester timer,
 *  return to the saved screen. Called from blockMath.ts when the kid wraps
 *  up the puzzle. */
export function onBlockMathExit(state: GameState): void {
  exitBlockMathRoom(state);
  // Hotfix-3 Sprint 21 Item 6: re-arm BOTH cooldowns post-BMR — was
  // jester-only. The kid spent 30+ seconds in the puzzle while the math
  // monster cooldown was ticking; without this reset they'd often pop
  // into a math monster encounter on the very screen they returned to.
  resetEncounterCooldowns(state);
}

function updatePlayer(state: GameState, keys: Set<string>, room: { tiles: TileType[][] }) {
  const p = state.player;

  // BUG 8: Sword receive animation — freeze all movement/combat for 1.5s
  if (p.receivingItem) {
    if (p.receivingItemTimer !== undefined && p.receivingItemTimer > 0) {
      p.receivingItemTimer--;
    }
    if (!p.receivingItemTimer || p.receivingItemTimer <= 0) {
      p.receivingItem = false;
      p.receivingItemTimer = 0;
      p.receivingItemKind = undefined; // Sprint 17 Item 10: reset overlay kind
      state.activeMessage = "IT'S DANGEROUS TO GO ALONE! TAKE THIS.";
      state.messageTimer = 72;
    }
    return; // freeze all input/movement/combat during animation
  }

  // FIX 3: Gravestone push-out — resolve overlap with tile 11 by pushing to the nearest edge.
  // For each overlapping gravestone tile, compute the minimum displacement on all four axes and
  // apply the smallest one, matching the same push-out contract that wall tiles use.
  {
    const margin = 2;
    const playerLeft   = p.pos.x + margin;
    const playerRight  = p.pos.x + p.width - margin;
    const playerTop    = p.pos.y + margin;
    const playerBottom = p.pos.y + p.height - margin;
    const colLeft   = Math.floor(playerLeft  / TILE_SIZE);
    const colRight  = Math.floor((playerRight  - 1) / TILE_SIZE);
    const rowTop    = Math.floor(playerTop   / TILE_SIZE);
    const rowBottom = Math.floor((playerBottom - 1) / TILE_SIZE);

    for (let r = rowTop; r <= rowBottom; r++) {
      for (let c = colLeft; c <= colRight; c++) {
        if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
        if (room.tiles[r][c] !== 11) continue;

        // Tile world bounds
        const tileLeft   = c * TILE_SIZE;
        const tileRight  = (c + 1) * TILE_SIZE;
        const tileTop    = r * TILE_SIZE;
        const tileBottom = (r + 1) * TILE_SIZE;

        // Overlap on each axis — positive means the player edge penetrates this side of the tile
        const overlapPushLeft  = playerRight - tileLeft;   // push player to the left  of tile
        const overlapPushRight = tileRight  - playerLeft;  // push player to the right of tile
        const overlapPushUp    = playerBottom - tileTop;   // push player above the tile
        const overlapPushDown  = tileBottom  - playerTop;  // push player below the tile

        // Choose the axis with the smallest penetration depth
        const minPush = Math.min(overlapPushLeft, overlapPushRight, overlapPushUp, overlapPushDown);
        if (minPush <= 0) continue;

        if (minPush === overlapPushLeft) {
          p.pos.x = tileLeft - p.width + margin;   // snap right edge to tile left edge
        } else if (minPush === overlapPushRight) {
          p.pos.x = tileRight - margin;             // snap left edge to tile right edge
        } else if (minPush === overlapPushUp) {
          p.pos.y = tileTop - p.height + margin;    // snap bottom edge to tile top edge
        } else {
          p.pos.y = tileBottom - margin;            // snap top edge to tile bottom edge
        }
      }
    }
  }

  // Handle knockback (NES Zelda: player pushed back on damage)
  if (p.knockback) {
    p.knockback.timer--;
    if (p.knockback.timer <= 0) {
      p.knockback = null;
    } else {
      const kbSpeed = KNOCKBACK_DISTANCE / KNOCKBACK_FRAMES;
      const newX = p.pos.x + p.knockback.dx * kbSpeed;
      const newY = p.pos.y + p.knockback.dy * kbSpeed;
      if (!collidesWithTiles(newX, newY, p.width, p.height, room.tiles)) {
        p.pos.x = newX;
        p.pos.y = newY;
      }
      return; // can't act during knockback
    }
  }

  // Sprint 36 Item 14: ice-laser freeze. Decrement timer; while > 0,
  // suppress all movement / action input by returning early. The kid
  // can still be hit by enemy contact + projectiles during the freeze
  // (this is the punishment for getting hit by Gohma's laser); the
  // hit-detection loops above this block already ran.
  if (p.frozenTimer && p.frozenTimer > 0) {
    p.frozenTimer--;
    if (p.frozenTimer <= 0) {
      p.frozen = false;
      p.frozenTimer = 0;
    } else {
      p.frozen = true;
      return;
    }
  }

  // Sword beam cooldown
  if (p.swordBeamCooldown > 0) p.swordBeamCooldown--;

  // Sprint 28.9.2 Item D: belt-and-suspenders ridingRaft sync. The two
  // raft-state vars (state.raftRide, p.ridingRaft) MUST stay in lockstep.
  // If raftRide is null but ridingRaft.active is true, the kid would be
  // treated as on-water on a normal land screen — onValidWater fires,
  // collision-with-water lifts, and the kid walks freely through water.
  // Three rare paths previously cleared raftRide but not ridingRaft:
  // (1) pending delayed warp (D2 triforce fanfare),
  // (2) gate-success warp,
  // (3) boss-drag death respawn.
  // Each is fixed at its source below; this guard catches any future
  // path that forgets to clear ridingRaft.
  if (!state.raftRide && p.ridingRaft?.active) {
    p.ridingRaft = null;
  }

  // Sprint 15a Item 3: raft auto-pilot. While riding, the player input
  // is ignored — Link slides toward the destination dock at PLAYER_SPEED
  // and the ride clears on arrival. Skips collision so deep water is
  // traversable for the duration. Returns early so attack/movement input
  // below is suppressed.
  if (state.raftRide) {
    const ride = state.raftRide;
    const targetX = ride.endX;
    const targetY = ride.endY;
    const dxR = targetX - p.pos.x;
    const dyR = targetY - p.pos.y;
    const distR = Math.hypot(dxR, dyR);
    if (distR <= PLAYER_SPEED) {
      p.pos.x = targetX;
      p.pos.y = targetY;
      state.raftRide = null;
      // Sprint 22.6: clear canonical raft state alongside the engine pixel-
      // coord ride so canTraverseWaterTile flips back to land/dock rules.
      p.ridingRaft = null;
      // Mark the destination dock as the "just-rode" tile so the dock-
      // detection block at the end of updatePlayer doesn't immediately
      // fire a return ride. Cleared once the player steps to any other
      // tile.
      raftJustRodeTile.set(state, `${Math.round(targetX / TILE_SIZE)},${Math.round(targetY / TILE_SIZE)}`);
    } else {
      p.pos.x += Math.sign(dxR) * Math.min(Math.abs(dxR), PLAYER_SPEED);
      p.pos.y += Math.sign(dyR) * Math.min(Math.abs(dyR), PLAYER_SPEED);
      p.direction = ride.dir;
      // Keep remainingTiles fresh for the canonical state.
      if (p.ridingRaft) {
        p.ridingRaft.remainingTiles = Math.ceil(distR / TILE_SIZE);
      }
    }
    return;
  }

  // Attack
  if (p.attacking) {
    p.attackTimer--;
    if (p.attackTimer <= 0) p.attacking = false;
  }

  // FIX 7 helper: find nearest enemy in the current room within given radius
  const getNearestEnemy = (radius: number) => {
    const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
    if (!room) return null;
    let best: { e: typeof room.enemies[0], dist: number } | null = null;
    const px = p.pos.x + 8, py = p.pos.y + 8;
    for (const e of room.enemies) {
      if (e.dead) continue;
      const ex = e.pos.x + e.width / 2, ey = e.pos.y + e.height / 2;
      const dist = Math.sqrt((px - ex) ** 2 + (py - ey) ** 2);
      if (dist <= radius && (!best || dist < best.dist)) best = { e, dist };
    }
    return best?.e ?? null;
  };

  // FIX 7: Auto-face nearest enemy within 2 tiles when spacebar is pressed
  // FIX 8: Spacebar = sword always
  if ((keys.has('space') || keys.has(' ')) && !p.attacking && p.hasSword) {
    // Auto-face nearest enemy before swinging
    const nearest = getNearestEnemy(AUTO_FACE_RADIUS);
    if (nearest) {
      const dx = (nearest.pos.x + nearest.width / 2) - (p.pos.x + 8);
      const dy = (nearest.pos.y + nearest.height / 2) - (p.pos.y + 8);
      if (Math.abs(dx) > Math.abs(dy)) p.direction = dx > 0 ? 'right' : 'left';
      else p.direction = dy > 0 ? 'down' : 'up';
    }
    p.attacking = true;
    p.attackTimer = ATTACK_DURATION;
    playSwordSfx();
    // Sprint 21 Item 3: deliberate space-press swings hit Jester.
    checkSwordHit(state, /* deliberate */ true);
    checkBushCut(state);
    // NES Zelda: Sword beam at full health
    // BUG 4: Speed must be 6 (was PROJECTILE_SPEED+1 = 4)
    if (p.health >= p.maxHealth && p.swordBeamCooldown <= 0) {
      state.projectiles.push({
        pos: { x: p.pos.x, y: p.pos.y },
        width: 8, height: 8,
        direction: p.direction,
        speed: 6,
        fromPlayer: true,
        lifetime: 80,
        projectileType: 'sword_beam',
      });
      p.swordBeamCooldown = 30;
    }
  }

  // FIX 9: Auto-swing sword when enemy within 1.5 tiles (no key needed)
  if (!p.attacking && p.hasSword) {
    const veryClose = getNearestEnemy(AUTO_SWING_RADIUS);
    if (veryClose) {
      const dx = (veryClose.pos.x + veryClose.width / 2) - (p.pos.x + 8);
      const dy = (veryClose.pos.y + veryClose.height / 2) - (p.pos.y + 8);
      if (Math.abs(dx) > Math.abs(dy)) p.direction = dx > 0 ? 'right' : 'left';
      else p.direction = dy > 0 ? 'down' : 'up';
      p.attacking = true;
      p.attackTimer = ATTACK_DURATION;
      playSwordSfx();
      checkSwordHit(state);
    }
  }

  // FIX 8: Left Shift = boomerang always (no item swap needed).
  // Sprint 9 Item 4: ice / freeze logic removed. Plain boomerang behaviour
  // only — flight + return + stun on hit.
  if (keys.has('shift') || keys.has('leftshift')) {
    if (p.hasBoomerang && !state.boomerang) {
      state.boomerang = {
        pos: { x: p.pos.x, y: p.pos.y },
        width: 8, height: 8,
        direction: p.direction,
        speed: 4,
        returning: false,
        lifetime: 40,
        spinFrame: 0,
      };
      playBoomerangSfx();
    }
    keys.delete('shift');
    keys.delete('leftshift');
  }

  // FIX 8: Left Ctrl = bombs always
  if (keys.has('control') || keys.has('ctrl')) {
    if (p.bombs > 0 && state.bombs.length === 0) {
      p.bombs--;
      state.bombs.push({
        pos: { x: p.pos.x, y: p.pos.y },
        width: 16, height: 16,
        timer: 120,
        exploding: false,
        explosionTimer: 0,
      });
      playBombPlaceSfx();
    }
    keys.delete('control');
    keys.delete('ctrl');
  }

  // Bow: press '0' to fire an arrow. Sprint 18 Stream 2: arrows are now
  // free, gated by a 5-shot burst + 8-second cooldown rule. The legacy
  // arrows / rupees consumption path is retired; the `arrows` field is
  // kept for save back-compat but no longer read here.
  // Sprint 19 Stream 10: arrow-ready cue fires the moment the cooldown
  // expires (independent of '0' press). Per-frame check at the top of
  // the bow section so the cue plays even if the kid wasn't pressing.
  // Detect transition: cooldownEnd > 0 AND gameFrame >= cooldownEnd.
  // After firing, reset cooldownEnd to 0 so we don't re-fire next frame.
  {
    const now = state.gameFrame ?? 0;
    const cooldownEnd = p.arrowBurstCooldownEnd ?? 0;
    if (p.hasBow && cooldownEnd > 0 && now >= cooldownEnd) {
      p.arrowBurstCooldownEnd = 0;
      p.arrowBurstCount = 0;
      playArrowReadySfx();
    }
  }

  if (keys.has('0')) {
    if (p.hasBow) {
      const now = state.gameFrame ?? 0;
      const cooldownEnd = p.arrowBurstCooldownEnd ?? 0;
      // Cooldown just cleared → reset burst count so the next press fires.
      // (Redundant with the per-frame check above but harmless.)
      if (cooldownEnd > 0 && now >= cooldownEnd) {
        p.arrowBurstCooldownEnd = 0;
        p.arrowBurstCount = 0;
      }
      const onCooldown = (p.arrowBurstCooldownEnd ?? 0) > now;
      const count = p.arrowBurstCount ?? 0;
      // Sprint 28.5: burst cap reads from arrowBurstCapacity (3 on pickup,
      // up to 9 via shop upgrades). Legacy saves with hasBow=true but no
      // capacity field migrate to 5 in applySave.
      const cap = p.arrowBurstCapacity ?? 5;
      if (!onCooldown && count < cap) {
        p.arrowBurstCount = count + 1;
        if (p.arrowBurstCount >= cap) {
          // Final shot of the burst consumed → start cooldown.
          p.arrowBurstCooldownEnd = now + arrowBurstCooldownFrames(cap);
        }
        state.projectiles.push({
          pos: { x: p.pos.x + 4, y: p.pos.y + 4 },
          width: 8, height: 8,
          direction: p.direction,
          speed: 4,
          fromPlayer: true,
          lifetime: 20,
          projectileType: 'arrow',
        });
        playBoomerangSfx();
      } else {
        // Sprint 18 Stream 9: first time the kid hits the cooldown lockout,
        // show a one-line tutorial hint.
        if (!p.seenArrowCooldownHint) {
          p.seenArrowCooldownHint = true;
          state.activeMessage = 'ARROWS RECHARGE';
          state.messageTimer = 54;
        }
      }
    }
    keys.delete('0');
  }

  // Sprint 5/6: candle removed. Fire sword burns border trees via direct
  // hitbox check in checkSwordHit (no projectile, no visible flame).

  // FIX 8: No tab/item swapping — items are on fixed keys
  // (boomerang=Shift, bombs=Ctrl)

  // Invincibility
  if (p.invincible) {
    p.invincibleTimer--;
    if (p.invincibleTimer <= 0) p.invincible = false;
  }

  // Movement — NES Zelda grid-aligned (8px snap on perpendicular axis)
  if (!p.attacking) {
    let dx = 0, dy = 0;
    if (keys.has('arrowup') || keys.has('w')) { dy = -PLAYER_SPEED; p.direction = 'up'; }
    else if (keys.has('arrowdown') || keys.has('s')) { dy = PLAYER_SPEED; p.direction = 'down'; }
    else if (keys.has('arrowleft') || keys.has('a')) { dx = -PLAYER_SPEED; p.direction = 'left'; }
    else if (keys.has('arrowright') || keys.has('d')) { dx = PLAYER_SPEED; p.direction = 'right'; }

    if (dx !== 0 || dy !== 0) {
      // NES grid snap: align perpendicular axis to 8px grid.
      // Sprint 7 Item 8: only apply the snap if it doesn't push the player
      // into a solid tile — previously a bad snap could create a one-frame
      // overlap that left the player wedged against a wall edge.
      if (dx !== 0) {
        const snapY = Math.round(p.pos.y / GRID_SNAP) * GRID_SNAP;
        const snapDiff = snapY - p.pos.y;
        if (Math.abs(snapDiff) > 0.5) {
          const step = Math.sign(snapDiff) * Math.min(Math.abs(snapDiff), PLAYER_SPEED);
          if (!collidesWithTiles(p.pos.x, p.pos.y + step, p.width, p.height, room.tiles)) {
            p.pos.y += step;
          }
        }
      } else if (dy !== 0) {
        const snapX = Math.round(p.pos.x / GRID_SNAP) * GRID_SNAP;
        const snapDiff = snapX - p.pos.x;
        if (Math.abs(snapDiff) > 0.5) {
          const step = Math.sign(snapDiff) * Math.min(Math.abs(snapDiff), PLAYER_SPEED);
          if (!collidesWithTiles(p.pos.x + step, p.pos.y, p.width, p.height, room.tiles)) {
            p.pos.x += step;
          }
        }
      }

      const newX = p.pos.x + dx;
      const newY = p.pos.y + dy;
      // Sprint 7 Item 8: stuck-recovery escape valve. If the player's current
      // position already overlaps a solid tile (possible after grid snap or a
      // bad spawn), let any movement input slide them out — collision only
      // blocks moves that would WORSEN an already-stuck state.
      const currentlyStuck = collidesWithTiles(p.pos.x, p.pos.y, p.width, p.height, room.tiles);
      let moved = false;
      // Sprint 23a Item 3: use stepladder-aware collision for the directional
      // move only. Snap/stuck/knockback paths still use the plain function.
      if (currentlyStuck || !collidesForPlayerMove(state, newX, newY, p.width, p.height, room.tiles, dx, dy)) {
        p.pos.x = newX;
        p.pos.y = newY;
        moved = true;
      } else {
        tryPushRock(p, dx, dy, room.tiles, state);
        if (dx !== 0) {
          if (!collidesForPlayerMove(state, newX, p.pos.y, p.width, p.height, room.tiles, dx, 0)) {
            p.pos.x = newX;
            moved = true;
          }
        } else if (dy !== 0) {
          if (!collidesForPlayerMove(state, p.pos.x, newY, p.width, p.height, room.tiles, 0, dy)) {
            p.pos.y = newY;
            moved = true;
          }
        }
      }
      if (moved) p.moveTimer++;
    }
  }

  // Bug-fix v2 Item 4: defensive auto-unstick. The Sprint 7 Item 8 stuck-
  // recovery only fires on a movement-key press; if the player ends a frame
  // overlapping a solid tile (post-screen-transition repositioning, post-
  // bomb-explosion shifts, etc.), they could remain stuck until they pressed
  // a direction. Safer: each frame, if currentlyStuck, nudge ±2 px in any
  // safe cardinal direction. Cheap, idempotent, no perceptible drift.
  // Sprint 22.6: skip the unstick if the kid is mid-stepladder (standing on
  // a WATER tile with the bridge item) — collidesWithTiles now treats WATER
  // as solid for everyone, so the kid would be flagged "stuck" mid-bridge
  // and nudged backward off it.
  {
    const p2 = state.player;
    const pcol = Math.floor((p2.pos.x + p2.width / 2) / TILE_SIZE);
    const prow = Math.floor((p2.pos.y + p2.height / 2) / TILE_SIZE);
    const onWater =
      prow >= 0 && prow < SCREEN_ROWS && pcol >= 0 && pcol < SCREEN_COLS &&
      room.tiles[prow][pcol] === 2;
    const onValidWater = onWater && (p2.hasStepladder || p2.ridingRaft?.active);
    if (!onValidWater && collidesWithTiles(p2.pos.x, p2.pos.y, p2.width, p2.height, room.tiles)) {
      const NUDGE = 2;
      const tries: Array<[number, number]> = [
        [-NUDGE, 0], [NUDGE, 0], [0, -NUDGE], [0, NUDGE],
        [-NUDGE, -NUDGE], [NUDGE, -NUDGE], [-NUDGE, NUDGE], [NUDGE, NUDGE],
      ];
      for (const [dx, dy] of tries) {
        const nx = p2.pos.x + dx, ny = p2.pos.y + dy;
        if (!collidesWithTiles(nx, ny, p2.width, p2.height, room.tiles)) {
          p2.pos.x = nx; p2.pos.y = ny;
          break;
        }
      }
    }
  }

  // Sprint 15a Item 3: dock-step detection. If the player's tile-aligned
  // position lands on a dock tile and the screen has a dock entry for that
  // tile, start the raft auto-pilot. Without hasRaft, the dock is just a
  // walkable wood tile.
  //
  // raftJustRodeTile guards against an immediate return ride on the
  // destination dock — cleared as soon as the player steps off.
  {
    const fullRoom = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
    if (fullRoom && fullRoom.docks && fullRoom.docks.length > 0 && p.hasRaft && !state.raftRide) {
      const pcol = Math.round(p.pos.x / TILE_SIZE);
      const prow = Math.round(p.pos.y / TILE_SIZE);
      const tileKey = `${pcol},${prow}`;
      const just = raftJustRodeTile.get(state);
      if (just && just !== tileKey) {
        raftJustRodeTile.delete(state);
      }
      if ((!just || just !== tileKey)) {
        const dock = fullRoom.docks.find(d => d.tileCol === pcol && d.tileRow === prow);
        if (dock) {
          state.raftRide = {
            dir: dock.rideDir,
            endX: dock.endCol * TILE_SIZE,
            endY: dock.endRow * TILE_SIZE,
          };
          // Sprint 22.6: canonical raft state — single source of truth for
          // canTraverseWaterTile to know "this kid is mid-raft."
          const remaining = Math.abs(dock.endCol - dock.tileCol) + Math.abs(dock.endRow - dock.tileRow);
          p.ridingRaft = {
            active: true,
            direction: dock.rideDir,
            remainingTiles: remaining,
          };
          playItemSfx();
        }
      }
    }
  }
}

// Sprint 15a Item 3: per-state guard so a completed raft ride doesn't
// instantly fire a return ride on the destination dock. Lives in a
// WeakMap (out-of-band of GameState) so it survives respawn / state
// rebuilds without cluttering the save shape.
const raftJustRodeTile: WeakMap<GameState, string> = new WeakMap();

function checkBushCut(state: GameState) {
  // Sprint 7 Item 9: tree-clearing on a sword swing now requires the fire
  // sword. Wooden sword no longer cuts trees on contact (regression from
  // Sprint 6 Item 6 where the sword_flame projectile path was retired but
  // checkBushCut was left ungated). The Sprint 6 rare-drop mechanic moved
  // entirely to tryBurnBorderTree (called separately under hasFireSword).
  const p = state.player;
  if (!p.hasFireSword) return;
  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  if (!room) return;

  // Get tile in front of player
  let cx = p.pos.x + p.width / 2;
  let cy = p.pos.y + p.height / 2;
  switch (p.direction) {
    case 'up': cy -= TILE_SIZE; break;
    case 'down': cy += TILE_SIZE; break;
    case 'left': cx -= TILE_SIZE; break;
    case 'right': cx += TILE_SIZE; break;
  }

  const col = Math.floor(cx / TILE_SIZE);
  const row = Math.floor(cy / TILE_SIZE);

  if (row >= 0 && row < SCREEN_ROWS && col >= 0 && col < SCREEN_COLS) {
    if (room.tiles[row][col] === 4) { // tree
      // Sprint 28.7 Item 7: border trees (outer 2-tile band, matching
      // the tryBurnBorderTree gate) are permanently uncuttable — they
      // frame the screen and shouldn't disappear under fire-sword
      // contact. Sprint 27-pre.1 Item 10 added this rule to
      // tryBurnBorderTree; this block was the gap.
      const isBorder = row <= 1 || row >= SCREEN_ROWS - 2 || col <= 1 || col >= SCREEN_COLS - 2;
      if (isBorder) return;
      room.tiles[row][col] = 0; // burn to grass
      playHitSfx();
      // Bonus drop chance — tryBurnBorderTree handles the canonical
      // border-tree drop table; this covers interior trees the player
      // chose to torch with the fire sword.
      if (Math.random() < 0.3) {
        room.items.push({
          type: Math.random() < 0.5 ? 'rupee' : 'heart',
          pos: { x: col * TILE_SIZE, y: row * TILE_SIZE },
          width: 16, height: 16, collected: false,
        });
      }
    }
  }
}

function tryPushRock(p: Player, dx: number, dy: number, tiles: TileType[][], state?: GameState) {
  // Determine which tile the player is pushing against
  let cx = p.pos.x + p.width / 2;
  let cy = p.pos.y + p.height / 2;

  if (dx > 0) cx += p.width / 2 + 2;
  else if (dx < 0) cx -= p.width / 2 + 2;
  if (dy > 0) cy += p.height / 2 + 2;
  else if (dy < 0) cy -= p.height / 2 + 2;

  const rockCol = Math.floor(cx / TILE_SIZE);
  const rockRow = Math.floor(cy / TILE_SIZE);

  if (rockRow < 0 || rockRow >= SCREEN_ROWS || rockCol < 0 || rockCol >= SCREEN_COLS) return;
  // Sprint 18 Stream 3 + Sprint 23c Item 6: only tile 18 (pushable_block)
  // is pushable. Rocks (tile 1) used to be pushable as a legacy quirk —
  // playtest report flagged that "too many rocks are pushable" because
  // the kid could shove any boulder in the overworld. All designed push
  // puzzles use the dedicated tile 18; rocks now stay put. If a future
  // sprint needs a context-specific pushable rock (e.g., gating a hidden
  // staircase), use tile 18 with the standard push-puzzle plumbing
  // rather than re-enabling the tile-1 path.
  const sourceType = tiles[rockRow][rockCol];
  if (sourceType !== 18) return;

  // Check if the tile behind the rock is free
  const dirCol = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const dirRow = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const destCol = rockCol + dirCol;
  const destRow = rockRow + dirRow;

  if (destRow < 0 || destRow >= SCREEN_ROWS || destCol < 0 || destCol >= SCREEN_COLS) return;

  const destTile = tiles[destRow][destCol];
  // Can only push rock onto grass (0), sand (3), or dungeon floor (6)
  if (destTile === 0 || destTile === 3 || destTile === 6) {
    // Source tile becomes the same kind of floor that was at the destination
    // (so a dungeon-floor push leaves a dungeon-floor cell, an overworld
    // push leaves grass).
    const newSourceType: TileType = destTile === 6 ? 6 : 0;
    tiles[destRow][destCol] = sourceType; // tile moves there
    tiles[rockRow][rockCol] = newSourceType; // old spot becomes floor/grass
    playHitSfx();

    // Sprint 18 Stream 3: record both mutations so the push persists across
    // save/respawn (Sprint 11 mutation tracking). Stream 9 tutorial hint
    // fires on the first pushable_block push the kid ever does.
    if (state && sourceType === 18) {
      const screenKey = `${state.currentScreen.x},${state.currentScreen.y}`;
      recordTileMutation(state, screenKey, rockRow, rockCol, newSourceType);
      recordTileMutation(state, screenKey, destRow, destCol, sourceType);
      if (!state.player.seenPushHint) {
        state.player.seenPushHint = true;
        state.activeMessage = 'PUSH BOTH BLOCKS';
        state.messageTimer = 54;
      }

      // Sprint 19 Stream 10: detect "this push just solved the 2-block
      // puzzle" — fire the success sting once, on the transition from
      // 1-pushed (i.e. (initial - 1) tile-18 cells remaining) to
      // 2-pushed-or-more. Re-counts after the push above so the
      // post-push tile state is what we read.
      const room = state.rooms.get(screenKey);
      if (room && room.pushPuzzleInitialBlocks !== undefined) {
        let remaining = 0;
        for (const tr of room.tiles) for (const t of tr) if (t === 18) remaining++;
        const justSolvedThreshold = room.pushPuzzleInitialBlocks - 2;
        // Fire when we cross from above-threshold to exactly-or-below.
        if (remaining === justSolvedThreshold) {
          playPuzzleSolvedSfx();
        }
      }
    }
  }
}

// Sprint 18 Stream 3: gating check for items with gateFlag set. Returns
// true when the item is hidden/un-pickupable. Centralizes the synthetic
// 'pushPuzzleSolved' gate so all 3 call sites (renderer, pickup, magnet)
// behave consistently. Boolean gates fall back to a Player flag lookup.
export function isItemHidden(
  item: import('./types').Item,
  player: Pick<Player, 'hasFireSword' | 'hasBow' | 'hasRaft' | 'hasStepladder'> | undefined,
  room: import('./types').Room | undefined,
): boolean {
  if (!item.gateFlag) return false;
  if (item.gateFlag === 'pushPuzzleSolved') {
    if (!room || room.pushPuzzleInitialBlocks === undefined) return true;
    let remaining = 0;
    for (const tr of room.tiles) for (const t of tr) if (t === 18) remaining++;
    return remaining > room.pushPuzzleInitialBlocks - 2;
  }
  if (!player) return true;
  return !player[item.gateFlag];
}

// Sprint 28.9.5 hotfix: collected-state regenerate override. Returns true
// when the item carries `regenerateUnless` AND the player lacks that flag —
// in which case visibility / pickup logic should treat `collected: true` as
// `collected: false`. Used to defeat the D2 red_key lock-out where the save
// persists collectedItems but hasRedKey somehow drops to false.
//
// Sprint 28.9.9: extended for ALL red_key items based on redDoorsOpened.
// While the dungeon containing the item has not yet had its red door opened
// (flag false / undefined for that dungeon), the red_key respawns even if
// collectedItems persisted. Once the door has been opened, collected-state
// semantics resume (the kid doesn't need the key anymore — door is open).
// Falls back to the existing regenerateUnless check when screen coords
// aren't supplied (legacy call sites that only matter for non-red_key items).
export function shouldRegenerateCollected(
  item: import('./types').Item,
  player: Pick<Player, 'hasRedKey' | 'redDoorsOpened'> | undefined,
  screen?: { x: number; y: number },
): boolean {
  if (!player) return false;
  if (item.type === 'red_key' && screen) {
    const dungeonId = roomToDungeon(screen.x, screen.y);
    if (dungeonId) {
      const doorOpened = player.redDoorsOpened?.[dungeonId] ?? false;
      // Sprint 33 Item 1: also gate respawn on !hasRedKey. The respawn
      // semantic is "the kid still needs to grab this key" — true on
      // dungeon re-entry without the key, false within-session right
      // after pickup. Without this, the D2 (-1,-13) red_key sprite
      // stayed visible after pickup until the door was opened (D5..D8
      // hid the same latent bug behind the wall-pillar render).
      return !doorOpened && !player.hasRedKey;
    }
  }
  if (!item.regenerateUnless) return false;
  return !player[item.regenerateUnless];
}

function checkSwordHit(state: GameState, deliberate: boolean = false) {
  const p = state.player;
  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  if (!room) return;
  // Sprint 21 Item 3: Jester is ONLY hittable on deliberate Space presses.
  // Auto-swing skips the jester-hit path so the kid can't accidentally chip
  // him from a distance just because he wandered into auto-swing range.
  if (deliberate) checkSwordHitJester(state);

  let sx = p.pos.x, sy = p.pos.y;
  switch (p.direction) {
    case 'up': sy -= 16; break;
    case 'down': sy += 16; break;
    case 'left': sx -= 16; break;
    case 'right': sx += 16; break;
  }

  for (const e of room.enemies) {
    if (e.dead) continue;
    if (rectsOverlap(sx, sy, 16, 16, e.pos.x, e.pos.y, e.width, e.height)) {
      // NES Zelda: Darknuts are invulnerable from the front (shielded)
      if (e.type === 'darknut') {
        const opposites: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
        if (p.direction === opposites[e.direction]) {
          // Hitting darknut's front — deflected!
          playHitSfx();
          continue;
        }
      }

      e.health--;
      e.stunTimer = 15;
      playHitSfx();
      if (e.health <= 0) {
        e.dead = true;
        playEnemyDieSfx();
        // Sprint 22 Item 18: puzzle-box rooms drop a deterministic 5-rupee
        // pickup per kill (4 enemies × 5 = 20r/box). Bypasses the global
        // loot table.
        if (room.puzzleBoxRoom) {
          room.items.push({
            type: 'blue_rupee',
            pos: { x: e.pos.x, y: e.pos.y },
            width: 16, height: 16, collected: false,
          });
          // Sprint 22.5 Item 4: when the LAST enemy dies, fire a one-shot
          // SFX + on-screen cue so the kid knows the center stair just
          // appeared. Without this the kid kills the last enemy and just
          // sees nothing change — they'd often walk to the room edges
          // looking for an exit before noticing the stair.
          if (room.enemies.every(en => en.dead)) {
            playPuzzleSolvedSfx();
            state.activeMessage = 'EXIT REVEALED!';
            state.messageTimer = 60;
          }
          continue;
        }
        // Sprint 36 Item 17: enemies with `guaranteedDrop` bypass the
        // random drop table and always drop the specified item. Used
        // by the hard-blue darknut in D5 (-2,-37) so the kid is
        // guaranteed bombs to crack the dino egg.
        if (e.guaranteedDrop) {
          room.items.push({
            type: e.guaranteedDrop,
            pos: { x: e.pos.x, y: e.pos.y },
            width: 16, height: 16, collected: false,
          });
        } else
        // BUG 7 + Sprint 22 Items 4+5: drop table rebalanced. Rupee drops
        // (rupee/blue_rupee/red_rupee) reduced ~30%; fairy reduced ~50%;
        // freed probability moves to a "no drop" band so the outer 0.5
        // gate stays visible. Was 35/25/15/15/5/3/2 across the inner roll;
        // now 24.5/25/15/10.5/2.5/2.1/2.0 with 18.4% no-drop tail.
        // Sprint 28.6: rupee + heart drop probabilities halved (Items 1+2).
        // Was 24.5/25/.../10.5/.../2.1; now 12.25/12.5/.../5.25/.../1.05.
        // Freed probability moves to the "no drop" tail (now ~50% no-drop).
        // Sprint 28.9.2 Item A: rupee bands ×1.5 in D4 zone (no-drop tail
        // shrinks to absorb the extra; non-rupee bands unchanged).
        if (Math.random() < 0.5) {
          const roll = Math.random();
          const bump = isInD4RupeeZone(state.currentScreen.x, state.currentScreen.y) ? D4_RUPEE_BUMP : 1;
          const rupeeBand   = 0.1225 * bump;
          const heartEnd    = rupeeBand + 0.125;
          const bombEnd     = heartEnd + 0.15;
          const blueEnd     = bombEnd + 0.0525 * bump;
          const fairyEnd    = blueEnd + 0.025;
          const redEnd      = fairyEnd + 0.0105 * bump;
          const clockEnd    = redEnd + 0.02;
          let dropType: import('./types').Item['type'] | null;
          if (roll < rupeeBand)      dropType = 'rupee';
          else if (roll < heartEnd)  dropType = 'heart';
          else if (roll < bombEnd)   dropType = 'bomb_pickup';
          else if (roll < blueEnd)   dropType = 'blue_rupee';
          else if (roll < fairyEnd)  dropType = 'fairy';
          else if (roll < redEnd)    dropType = 'red_rupee';
          else if (roll < clockEnd)  dropType = 'clock';
          else dropType = null;
          if (dropType) {
            room.items.push({
              type: dropType,
              pos: { x: e.pos.x, y: e.pos.y },
              width: 16, height: 16, collected: false,
            });
          }
        }
      }
      // Knockback enemy — Sprint 18 Stream 7: must be collision-checked.
      // Sprint 17 Item 6 wrapped enemy AI movement in tryMoveEnemy but the
      // sword-hit knockback path still wrote e.pos.x/y directly, so a sword
      // swing against a wall could shove the enemy INTO that wall and leave
      // it permanently stuck. Use tryMoveEnemy so the kb shove is suppressed
      // when the destination tile is solid (the enemy still takes damage,
      // it just doesn't get pushed into geometry).
      const kb = 8;
      let kbX = e.pos.x, kbY = e.pos.y;
      switch (p.direction) {
        case 'up':    kbY -= kb; break;
        case 'down':  kbY += kb; break;
        case 'left':  kbX -= kb; break;
        case 'right': kbX += kb; break;
      }
      tryMoveEnemy(e, kbX, kbY, room.tiles);
    }
  }

  // Boss hit detection
  if (room.boss && !room.boss.dead) {
    const b = room.boss;
    if (b.type === 'manhandla') {
      // Sprint 15b Item 1: per-head hitbox. The first overlapping live
      // head takes 1 dmg per swing.
      // Sprint 28.9.6 Item 2: 50/50 coin flip per swing. Half the swings
      // pass right through (no damage, just a hit-feedback plink); the
      // other half deal the normal 1. The hit-detection path still runs
      // (overlap counts as a "swing on Manhandla") so the kid hears the
      // tink even on a missed roll.
      const swordHits = Math.random() < 0.5;
      damageManhandlaHead(state, room, b, sx, sy, 16, 16, swordHits ? 1 : 0);
    } else if (b.type === 'gleeok') {
      // Sprint 23c Item 8: same per-head model. Sword does 1 dmg per swing
      // — matches Manhandla — so each head (4 HP) takes 4 hits to drop. Body
      // is invulnerable: a swing that misses every head plinks but does
      // nothing to b.health.
      damageGleeokHead(state, room, b, sx, sy, 16, 16, 1);
    } else if (b.type === 'patra') {
      // Sprint 25 Item 3: Patra heads share the heads[] shape with
      // Manhandla — re-use damageManhandlaHead for sword damage. Body
      // invulnerable; only heads register hits. 1 dmg per swing.
      damageManhandlaHead(state, room, b, sx, sy, 16, 16, 1);
    } else if (b.type === 'gohma') {
      // Sprint 30 rebuild: Gohma is fully invulnerable to the sword. The
      // ONLY damage path is an arrow striking the eye while open
      // (gohma_eye_state === 'open'). Sword on Gohma plinks (visual
      // feedback only — kid hears it's a no-go).
      if (rectsOverlap(sx, sy, 16, 16, b.pos.x, b.pos.y, b.width, b.height)) {
        playHitSfx();
      }
    } else if (b.type === 'dodongo') {
      // Sprint 33 Item 3a — Dodongo damage spec:
      //   - arrows ONLY damage (perpendicular axis)
      //   - bombs stun (no damage)
      //   - sword 0 damage (this branch — tink SFX only)
      if (rectsOverlap(sx, sy, 16, 16, b.pos.x, b.pos.y, b.width, b.height)) {
        playHitSfx();
      }
    } else if (b.type === 'lanmola') {
      // Sprint 36 Item 15: Lanmola is the D6 dragon — canonical kill is
      // ARROWS. Sword melee + sword_beam (light beam from fire_sword) =
      // 0 damage; tink SFX only. Arrow path below still does normal dmg.
      if (rectsOverlap(sx, sy, 16, 16, b.pos.x, b.pos.y, b.width, b.height)) {
        playHitSfx();
      }
    } else if (rectsOverlap(sx, sy, 16, 16, b.pos.x, b.pos.y, b.width, b.height)) {
      b.health--;
      b.hurtTimer = 15;
      playHitSfx();
      if (b.health <= 0) handleBossDefeat(state, room);
    }
  }

  // Sprint 6 Item 6: fire sword burns border trees directly under the swing
  // hitbox. Replaces the sword_flame projectile mechanism so there's no
  // visible flame/particle — just a crimson sword doing the work on contact.
  if (p.hasFireSword) {
    tryBurnBorderTree(room, sx, sy, 16, 16);
  }

  // Sprint 35 Item 2: D5 egg takes 1 damage per sword swing. Helper handles
  // active/hatched gating and the hatch reward spawn.
  tryDamageEgg(state, room, sx, sy, 16, 16, 1);
}

function updateEnemies(state: GameState, room: { tiles: TileType[][], enemies: Enemy[] }) {
  // Sprint 35 Item 7: aggression scaling. While the kid holds two stored
  // fairies, every enemy in the live room advances at +25% pursue rate
  // (extra +1 to moveTimer once every four frames) and rolls a 15% dodge
  // each tick — when triggered, the enemy nudges 1 tile away from the
  // nearest player projectile or the active sword swing. The check is
  // O(enemies) once per frame; cheap enough to drop unconditionally
  // because aggro is a rare state in normal play.
  const aggro = aggressionActive(state.player);
  const playerProjectiles = aggro ? state.projectiles.filter(pr => pr.fromPlayer) : [];
  for (const e of room.enemies) {
    if (e.dead) continue;

    // Sprint 9 Item 4: ice-boomerang freeze logic removed. The frozenTimer
    // field stays on Enemy for save back-compat (no current writer).
    if (e.stunTimer > 0) { e.stunTimer--; continue; }

    // Sprint 28.7 Item 2: aggressive enemies advance their moveTimer at
    // 2x rate. Every timer-modulo AI check below (movement, shoot, dart,
    // attack burst) consequently fires twice as often without per-check
    // tuning.
    e.moveTimer += e.aggressive ? 2 : 1;
    // Sprint 35 Item 7: aggression scaling pursue bump (+25% effective
    // tick rate via one extra moveTimer increment every 4 frames).
    if (aggro && (state.gameFrame ?? 0) % 4 === 0) e.moveTimer += 1;
    if (aggro && Math.random() < 0.15) {
      // Dodge: pick the closest threat (projectile or active sword swing
      // hitbox) and step ~6 px directly away from it. tryMoveEnemy gates
      // the move on tile collision so we never shove the enemy into a
      // wall — the dodge silently fizzles in cramped geometry.
      let threatX: number | null = null;
      let threatY: number | null = null;
      let bestDist = Infinity;
      for (const pr of playerProjectiles) {
        const dx = (pr.pos.x + pr.width / 2) - (e.pos.x + e.width / 2);
        const dy = (pr.pos.y + pr.height / 2) - (e.pos.y + e.height / 2);
        const d = dx * dx + dy * dy;
        if (d < bestDist) { bestDist = d; threatX = pr.pos.x; threatY = pr.pos.y; }
      }
      if (state.player.attacking) {
        // Sword swing front-of-player rect, mirrors checkSwordHit.
        let swx = state.player.pos.x, swy = state.player.pos.y;
        switch (state.player.direction) {
          case 'up':    swy -= 16; break;
          case 'down':  swy += 16; break;
          case 'left':  swx -= 16; break;
          case 'right': swx += 16; break;
        }
        const dx = swx - e.pos.x;
        const dy = swy - e.pos.y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) { bestDist = d; threatX = swx; threatY = swy; }
      }
      if (threatX !== null && threatY !== null) {
        const ddx = e.pos.x - threatX;
        const ddy = e.pos.y - threatY;
        const mag = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        const step = 6;
        const nx = e.pos.x + (ddx / mag) * step;
        const ny = e.pos.y + (ddy / mag) * step;
        tryMoveEnemy(e, nx, ny, room.tiles);
      }
    }

    // AI movement
    if (e.type === 'keese') {
      // Keese: erratic flutter — pauses, then darts in random directions
      // Only move ~40% of frames, and direction is semi-random
      if (Math.random() < 0.4) {
        const towardPlayer = Math.random() < 0.3; // only sometimes chase
        let mx: number, my: number;
        if (towardPlayer) {
          const dx = state.player.pos.x - e.pos.x;
          const dy = state.player.pos.y - e.pos.y;
          mx = Math.sign(dx) * ENEMY_SPEED * 0.7;
          my = Math.sign(dy) * ENEMY_SPEED * 0.7;
        } else {
          mx = (Math.random() - 0.5) * ENEMY_SPEED * 2;
          my = (Math.random() - 0.5) * ENEMY_SPEED * 2;
        }
        const newX = e.pos.x + mx;
        const newY = e.pos.y + my;
        tryMoveEnemy(e, newX, newY, room.tiles);
      }
    } else if (e.type === 'leever') {
      // Leever: circles around, pops up from sand
      const angle = e.moveTimer * 0.03;
      const cx = e.pos.x + Math.cos(angle) * ENEMY_SPEED * 1.5;
      const cy = e.pos.y + Math.sin(angle) * ENEMY_SPEED * 1.5;
      tryMoveEnemy(e, cx, cy, room.tiles);
    } else if (e.type === 'lynel') {
      // Lynel: aggressive, fast, charges at player and shoots swords
      if (e.moveTimer % 40 === 0) {
        const dx = state.player.pos.x - e.pos.x;
        const dy = state.player.pos.y - e.pos.y;
        e.direction = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? 'right' : 'left')
          : (dy > 0 ? 'down' : 'up');
      }
      const spd = ENEMY_SPEED + 1;
      if (e.moveTimer % 2 === 0) {
        let nx = e.pos.x, ny = e.pos.y;
        switch (e.direction) {
          case 'up': ny -= spd; break;
          case 'down': ny += spd; break;
          case 'left': nx -= spd; break;
          case 'right': nx += spd; break;
        }
        tryMoveEnemy(e, nx, ny, room.tiles);
      }
      // Shoot sword beams — FIX 9: use ENEMY_PROJ_SPEED (-40%)
      // Sprint 22 Item 20: tagged 'lynel_shot' so the BIG shield can block.
      if (e.moveTimer % 70 === 0) {
        state.projectiles.push({
          pos: { x: e.pos.x, y: e.pos.y },
          width: 8, height: 8,
          direction: e.direction,
          speed: ENEMY_PROJ_SPEED,
          fromPlayer: false,
          lifetime: 100,
          projectileType: 'lynel_shot',
        });
      }
    } else if (e.type === 'wizzrobe') {
      // Wizzrobe: teleports periodically and shoots
      // Sprint 28.7 Item 6: smarter warp targeting. The wizzrobe aligns
      // with the kid's current row or column (whichever the wizzrobe
      // is already closer to) and picks a tile along that line. The
      // kid feels real threat — the wizzrobe shows up where the kid is,
      // not at random pixel coords. Random fallback used if no aligned
      // tile is passable after 12 attempts.
      if (e.moveTimer % 120 === 0) {
        const px = state.player.pos.x;
        const py = state.player.pos.y;
        const dxAbs = Math.abs(px - e.pos.x);
        const dyAbs = Math.abs(py - e.pos.y);
        // If wizzrobe is more aligned vertically already (smaller dy),
        // keep that alignment — set ty = py and randomize x. Otherwise
        // set tx = px and randomize y.
        const alignToPlayerRow = dyAbs <= dxAbs;
        let placed = false;
        for (let attempt = 0; attempt < 12; attempt++) {
          let tx: number, ty: number;
          if (alignToPlayerRow) {
            ty = py;
            tx = (Math.floor(Math.random() * (SCREEN_COLS - 4)) + 2) * TILE_SIZE;
          } else {
            tx = px;
            ty = (Math.floor(Math.random() * (SCREEN_ROWS - 4)) + 2) * TILE_SIZE;
          }
          if (!collidesWithTiles(tx, ty, e.width, e.height, room.tiles)) {
            e.pos.x = tx;
            e.pos.y = ty;
            placed = true;
            break;
          }
        }
        if (!placed) {
          // Fallback to the original random-tile pick if every aligned
          // candidate was blocked (rare — happens in tightly walled
          // rooms with the kid in a corner).
          for (let attempt = 0; attempt < 20; attempt++) {
            const tx = (Math.floor(Math.random() * (SCREEN_COLS - 4)) + 2) * TILE_SIZE;
            const ty = (Math.floor(Math.random() * (SCREEN_ROWS - 4)) + 2) * TILE_SIZE;
            if (!collidesWithTiles(tx, ty, e.width, e.height, room.tiles)) {
              e.pos.x = tx;
              e.pos.y = ty;
              break;
            }
          }
        }
      }
      // Shoot at player
      // Sprint 22 Item 20: tagged 'wizzrobe_shot' so the BIG shield can block.
      if (e.moveTimer % 60 === 30) {
        const dx = state.player.pos.x - e.pos.x;
        const dy = state.player.pos.y - e.pos.y;
        const dir: Direction = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? 'right' : 'left')
          : (dy > 0 ? 'down' : 'up');
        state.projectiles.push({
          pos: { x: e.pos.x, y: e.pos.y },
          width: 8, height: 8,
          direction: dir,
          speed: ENEMY_PROJ_SPEED, // FIX 9: -40%
          fromPlayer: false,
          lifetime: 120,
          projectileType: 'wizzrobe_shot',
        });
      }
    } else if (e.type === 'blade_trap') {
      // Blade Trap: sits still until player crosses its line, then charges fast
      if (e.originX === undefined) { e.originX = e.pos.x; e.originY = e.pos.y; e.bladeTrapState = 'idle'; }
      const px = state.player.pos.x, py = state.player.pos.y;
      const CHARGE_SPEED = 4;
      const RETURN_SPEED = 1.5;
      
      const DETECTION_RANGE = 3 * TILE_SIZE; // 3 tiles
      if (e.bladeTrapState === 'idle') {
        // Check if player is aligned horizontally or vertically AND within 3 tiles
        if (Math.abs(py - e.pos.y) < 8 && Math.abs(px - e.pos.x) <= DETECTION_RANGE) {
          e.direction = px > e.pos.x ? 'right' : 'left';
          e.bladeTrapState = 'charging';
        } else if (Math.abs(px - e.pos.x) < 8 && Math.abs(py - e.pos.y) <= DETECTION_RANGE) {
          e.direction = py > e.pos.y ? 'down' : 'up';
          e.bladeTrapState = 'charging';
        }
      } else if (e.bladeTrapState === 'charging') {
        let nx = e.pos.x, ny = e.pos.y;
        switch (e.direction) {
          case 'up': ny -= CHARGE_SPEED; break;
          case 'down': ny += CHARGE_SPEED; break;
          case 'left': nx -= CHARGE_SPEED; break;
          case 'right': nx += CHARGE_SPEED; break;
        }
        if (collidesWithTiles(nx, ny, e.width, e.height, room.tiles) ||
            nx < 0 || nx > (SCREEN_COLS - 1) * TILE_SIZE || ny < 0 || ny > (SCREEN_ROWS - 1) * TILE_SIZE) {
          e.bladeTrapState = 'returning';
        } else {
          e.pos.x = nx; e.pos.y = ny;
        }
      } else if (e.bladeTrapState === 'returning') {
        const dx = e.originX! - e.pos.x;
        const dy = e.originY! - e.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 2) {
          e.pos.x = e.originX!; e.pos.y = e.originY!;
          e.bladeTrapState = 'idle';
        } else {
          e.pos.x += (dx / dist) * RETURN_SPEED;
          e.pos.y += (dy / dist) * RETURN_SPEED;
        }
      }
    } else if (e.type === 'wallmaster') {
      // Wallmaster: appears from edges, grabs toward player
      if (e.moveTimer % 180 < 60) {
        // Lurk near wall
        if (e.moveTimer % 180 === 0) {
          // Sprint 17 Item 6: validate the teleport landing tile is passable.
          // Try each side (random start order) and accept the first that
          // doesn't drop the wallmaster inside a solid tile. If all 4 are
          // solid (e.g. tightly walled room), keep current pos rather than
          // burying the enemy.
          const sides = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
          for (const side of sides) {
            let tx = e.pos.x, ty = e.pos.y;
            switch (side) {
              case 0: tx = TILE_SIZE * 2;                  ty = state.player.pos.y; break;
              case 1: tx = (SCREEN_COLS - 3) * TILE_SIZE;  ty = state.player.pos.y; break;
              case 2: ty = TILE_SIZE * 2;                  tx = state.player.pos.x; break;
              case 3: ty = (SCREEN_ROWS - 3) * TILE_SIZE;  tx = state.player.pos.x; break;
            }
            if (!collidesWithTiles(tx, ty, e.width, e.height, room.tiles)) {
              e.pos.x = tx; e.pos.y = ty;
              break;
            }
          }
        }
      } else {
        // Charge toward player — Sprint 17 Item 6: respect tile collisions.
        const dx = state.player.pos.x - e.pos.x;
        const dy = state.player.pos.y - e.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 2) {
          const spd = ENEMY_SPEED + 1;
          const nx = e.pos.x + (dx / dist) * spd;
          const ny = e.pos.y + (dy / dist) * spd;
          if (!tryMoveEnemy(e, nx, ny, room.tiles)) {
            // axis-separated retry — slide along walls
            tryMoveEnemy(e, nx, e.pos.y, room.tiles) ||
              tryMoveEnemy(e, e.pos.x, ny, room.tiles);
          }
        }
      }
    } else {
      // Walk in direction, change periodically
      if (e.moveTimer % 60 === 0) {
        const dirs: Direction[] = ['up', 'down', 'left', 'right'];
        e.direction = dirs[Math.floor(Math.random() * 4)];
      }

      const spd = e.type === 'darknut' ? ENEMY_SPEED + 0.5 : ENEMY_SPEED;
      if (e.moveTimer % 2 === 0) {
        let nx = e.pos.x, ny = e.pos.y;
        switch (e.direction) {
          case 'up': ny -= spd; break;
          case 'down': ny += spd; break;
          case 'left': nx -= spd; break;
          case 'right': nx += spd; break;
        }
        if (!tryMoveEnemy(e, nx, ny, room.tiles)) {
          const dirs: Direction[] = ['up', 'down', 'left', 'right'];
          e.direction = dirs[Math.floor(Math.random() * 4)];
        }
      }

      // Shooting (octorok and moblin) — FIX 9: use ENEMY_PROJ_SPEED (-40%)
      if ((e.type === 'octorok' || e.type === 'moblin') && e.moveTimer % 90 === 0) {
        state.projectiles.push({
          pos: { x: e.pos.x, y: e.pos.y },
          width: 8, height: 8,
          direction: e.direction,
          speed: ENEMY_PROJ_SPEED,
          fromPlayer: false,
          lifetime: 120,
          projectileType: 'enemy_shot', // Sprint 5 Item 8: blockable by shield upgrade
        });
      }
    }

    // Damage player on contact — NES variable damage per enemy type
    if (!state.player.invincible && !state.player.attacking) {
      if (rectsOverlap(e.pos.x, e.pos.y, e.width, e.height,
        state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
        const dmg = ENEMY_DAMAGE[e.type] || 1;
        // Infer hit direction from enemy position relative to player
        const edx = state.player.pos.x - e.pos.x;
        const edy = state.player.pos.y - e.pos.y;
        const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
          ? (edx > 0 ? 'left' : 'right')
          : (edy > 0 ? 'up' : 'down');
        damagePlayer(state, dmg, hitDir);
      }
    }

    // Clamp to screen bounds
    e.pos.x = Math.max(0, Math.min(e.pos.x, (SCREEN_COLS - 1) * TILE_SIZE));
    e.pos.y = Math.max(0, Math.min(e.pos.y, (SCREEN_ROWS - 1) * TILE_SIZE));

    // Sprint 18 Stream 7: per-frame stuck-enemy safety. If after this frame's
    // AI/knockback updates an enemy AABB overlaps a solid tile (bad spawn,
    // edge case in tryMoveEnemy, blade-trap return clipped, etc.), nudge it
    // toward the nearest free cell. Mirror of the player auto-unstick in
    // updatePlayer (Bug-fix v2 Item 4). Cheap, idempotent, fires only when
    // the enemy is actually stuck.
    if (collidesWithTiles(e.pos.x, e.pos.y, e.width, e.height, room.tiles)) {
      const NUDGE = 2;
      const tries: Array<[number, number]> = [
        [-NUDGE, 0], [NUDGE, 0], [0, -NUDGE], [0, NUDGE],
        [-NUDGE, -NUDGE], [NUDGE, -NUDGE], [-NUDGE, NUDGE], [NUDGE, NUDGE],
        [-NUDGE * 4, 0], [NUDGE * 4, 0], [0, -NUDGE * 4], [0, NUDGE * 4],
      ];
      const startOverlap = countTileOverlapCorners(e.pos.x, e.pos.y, e.width, e.height, room.tiles);
      for (const [dx, dy] of tries) {
        const nx = e.pos.x + dx, ny = e.pos.y + dy;
        if (!collidesWithTiles(nx, ny, e.width, e.height, room.tiles)) {
          e.pos.x = nx; e.pos.y = ny;
          break;
        }
        const ov = countTileOverlapCorners(nx, ny, e.width, e.height, room.tiles);
        if (ov < startOverlap) {
          e.pos.x = nx; e.pos.y = ny;
          break;
        }
      }
    }
  }
}

function updateBoss(state: GameState, room: import('./types').Room) {
  const boss = room.boss;
  if (!boss || boss.dead) return;

  if (boss.hurtTimer > 0) boss.hurtTimer--;
  if (boss.stunTimer !== undefined && boss.stunTimer > 0) {
    boss.stunTimer--;
    // Stunned: still take contact damage check but no movement/attack
    if (!state.player.invincible) {
      if (rectsOverlap(boss.pos.x, boss.pos.y, boss.width, boss.height,
        state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
        damagePlayer(state, 1);
      }
    }
    return;
  }

  boss.moveTimer++;

  if (boss.type === 'manhandla') {
    // Sprint 15b Item 1: 4-head plant boss. Body drifts; heads each fire
    // a boss_fireball every ~120 frames (staggered per head); a head
    // stops firing once its HP reaches 0.
    // Sprint 28.9.6 Item 5: speed +10% (0.4 → 0.44) and bomb attraction.
    // When a non-exploding bomb sits in the room, the body re-orients
    // toward it at the same magnitude — gives the kid a lure-onto-bomb
    // strategy and makes the +50% bomb damage (Item 2) more usable.
    const drift = 0.44;
    if (boss.driftDx === undefined) boss.driftDx = drift;
    if (boss.driftDy === undefined) boss.driftDy = drift;
    const liveBomb = state.bombs.find(bm => !bm.exploding);
    if (liveBomb) {
      const bcx = boss.pos.x + boss.width / 2;
      const bcy = boss.pos.y + boss.height / 2;
      const tcx = liveBomb.pos.x + liveBomb.width / 2;
      const tcy = liveBomb.pos.y + liveBomb.height / 2;
      const ddx = tcx - bcx;
      const ddy = tcy - bcy;
      const len = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      boss.driftDx = (ddx / len) * drift;
      boss.driftDy = (ddy / len) * drift;
    }
    const minX = TILE_SIZE * 2;
    const maxX = (SCREEN_COLS - 2) * TILE_SIZE - boss.width;
    const minY = TILE_SIZE * 2;
    const maxY = (SCREEN_ROWS - 2) * TILE_SIZE - boss.height;
    let nx = boss.pos.x + (boss.driftDx ?? 0);
    let ny = boss.pos.y + (boss.driftDy ?? 0);
    if (nx < minX || nx > maxX) {
      boss.driftDx = -(boss.driftDx ?? 0);
      nx = boss.pos.x + boss.driftDx;
    }
    if (ny < minY || ny > maxY) {
      boss.driftDy = -(boss.driftDy ?? 0);
      ny = boss.pos.y + boss.driftDy;
    }
    boss.pos.x = nx;
    boss.pos.y = ny;

    // Per-head fire timers + projectile spawn.
    if (boss.heads) {
      for (const head of boss.heads) {
        if (head.dead) continue;
        head.fireTimer--;
        if (head.fireTimer <= 0) {
          // Stagger next fire 90-150 frames out (1.5-2.5s at 60fps).
          head.fireTimer = 90 + Math.floor(Math.random() * 60);
          const hx = boss.pos.x + head.offsetX + 4;
          const hy = boss.pos.y + head.offsetY + 4;
          state.projectiles.push({
            pos: { x: hx, y: hy },
            width: 8, height: 8,
            direction: head.fireDir,
            speed: 1.5,
            fromPlayer: false,
            lifetime: 200,
            projectileType: 'boss_fireball',
          });
        }
      }
    }

    // Contact damage (per-head): if any alive head's hitbox overlaps the
    // player, deal 2 damage.
    if (!state.player.invincible && boss.heads) {
      const px = state.player.pos.x;
      const py = state.player.pos.y;
      const pw = state.player.width;
      const ph = state.player.height;
      for (const head of boss.heads) {
        if (head.dead) continue;
        const hx = boss.pos.x + head.offsetX;
        const hy = boss.pos.y + head.offsetY;
        if (rectsOverlap(px, py, pw, ph, hx, hy, 16, 16)) {
          const edx = px - hx;
          const edy = py - hy;
          const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
            ? (edx > 0 ? 'left' : 'right')
            : (edy > 0 ? 'up' : 'down');
          damagePlayer(state, 2, hitDir);
          break;
        }
      }
    }
    return;
  }

  if (boss.type === 'gleeok') {
    // Sprint 23c Item 8: full Gleeok combat AI. Body is stationary at the
    // top of the room and immune to direct sword/bomb damage. The 4 heads
    // each track the player, sinusoidally bob, and fire a 3-projectile
    // volley of 'gleeok_shot' (2-HP, big-shield blockable) on a staggered
    // 120-180 frame cycle. Sword/projectile/bomb damage routes through
    // damageGleeokHead — when a head's HP reaches 0, it goes silent +
    // hidden. Last-head death flips gleeokPhase to 'dying' (90-frame
    // collapse), then 'dead', then handleBossDefeat fires.
    if (boss.gleeokPhase === 'dying') {
      boss.gleeokDyingTimer = (boss.gleeokDyingTimer ?? 0) + 1;
      if (boss.gleeokDyingTimer >= 90) {
        boss.gleeokPhase = 'dead';
        handleBossDefeat(state, room);
      }
      return;
    }
    if (boss.gleeokPhase === 'dead') return;

    // Per-head visual loop (bobbing + facing). Firing has been moved to
    // the boss-level cadence below — heads no longer fire individually.
    if (boss.heads) {
      for (const head of boss.heads) {
        if (head.dead) continue;
        head.bobPhase = (head.bobPhase ?? 0) + 0.06;
        const hx = boss.pos.x + head.offsetX + 8;
        const hy = boss.pos.y + head.offsetY + 8;
        const dxToP = state.player.pos.x + state.player.width / 2 - hx;
        const dyToP = state.player.pos.y + state.player.height / 2 - hy;
        head.fireDir = Math.abs(dxToP) > Math.abs(dyToP)
          ? (dxToP > 0 ? 'right' : 'left')
          : (dyToP > 0 ? 'down' : 'up');
      }
    }

    // Sprint 28.9.3 hotfix: Gleeok cadence state-machine. Pre-hotfix the
    // 4 heads each ran an independent random fireTimer + 3-way spread,
    // producing 6-7 untelegraphed volleys per cycle that effectively
    // pinned the kid in place. Replace with a learnable rotating cycle:
    //   A — vertical 1-2-3 burst (3 shots, 13 frames apart)
    //   B — horizontal 1-2-3 burst (3 shots, 13 frames apart)
    //   C — cardinal cross, then 18 frames later a second cardinal cross
    //       (8 shots in 2 waves)
    // Cycle: A → B → C → A → … with a 90-frame cooldown between
    // patterns. Direction for A/B is picked at pattern start based on
    // player position. Projectile origin is the boss body center (not
    // per-head) so the player can learn the spawn point. NO UI telegraph
    // (per design): pattern recognition comes from playtime.
    if (boss.heads && boss.heads.some(h => !h.dead)) {
      boss.attackTimer = (boss.attackTimer ?? 0) + 1;
      const t = boss.attackTimer;
      const fx = boss.pos.x + boss.width / 2;
      const fy = boss.pos.y + boss.height / 2;
      if (t === 90) {
        boss.gleeokPattern = boss.gleeokPattern ?? 'A';
        boss.gleeokPatternStep = 0;
      }
      if (t >= 90) {
        const fireProjectile = (dir: Direction) => {
          const sx = fx - 4;
          const sy = fy - 4;
          state.projectiles.push({
            pos: { x: sx, y: sy },
            width: 8, height: 8,
            direction: dir,
            speed: 1.5,
            fromPlayer: false,
            lifetime: 220,
            projectileType: 'gleeok_shot',
          });
        };
        const playerCx = state.player.pos.x + state.player.width / 2;
        const playerCy = state.player.pos.y + state.player.height / 2;
        const stepInPattern = t - 90;
        const ps = boss.gleeokPatternStep ?? 0;
        if (boss.gleeokPattern === 'A' || boss.gleeokPattern === 'B') {
          // Lock the firing direction at pattern start (step 0). Reusing
          // the existing boss.direction slot — Gleeok body is stationary
          // so direction is otherwise unused.
          if (ps === 0 && stepInPattern === 0) {
            boss.direction = boss.gleeokPattern === 'A'
              ? (playerCy > fy ? 'down' : 'up')
              : (playerCx > fx ? 'right' : 'left');
          }
          const dir: Direction = boss.direction;
          if (ps < 3 && stepInPattern === ps * 13) {
            fireProjectile(dir);
            boss.gleeokPatternStep = ps + 1;
          }
          if ((boss.gleeokPatternStep ?? 0) >= 3 && stepInPattern >= 2 * 13 + 1) {
            boss.gleeokPattern = boss.gleeokPattern === 'A' ? 'B' : 'C';
            boss.gleeokPatternStep = 0;
            boss.attackTimer = 0;
          }
        } else if (boss.gleeokPattern === 'C') {
          if (ps === 0 && stepInPattern === 0) {
            fireProjectile('up');
            fireProjectile('down');
            fireProjectile('left');
            fireProjectile('right');
            boss.gleeokPatternStep = 1;
          } else if (ps === 1 && stepInPattern === 18) {
            fireProjectile('up');
            fireProjectile('down');
            fireProjectile('left');
            fireProjectile('right');
            boss.gleeokPatternStep = 2;
          } else if ((boss.gleeokPatternStep ?? 0) >= 2 && stepInPattern > 18) {
            boss.gleeokPattern = 'A';
            boss.gleeokPatternStep = 0;
            boss.attackTimer = 0;
          }
        }
      }
    }

    // Per-head contact damage. 2 HP on overlap (matches gleeok_shot).
    if (!state.player.invincible && boss.heads) {
      const px = state.player.pos.x;
      const py = state.player.pos.y;
      const pw = state.player.width;
      const ph = state.player.height;
      for (const head of boss.heads) {
        if (head.dead) continue;
        const hx = boss.pos.x + head.offsetX;
        const hy = boss.pos.y + head.offsetY;
        if (rectsOverlap(px, py, pw, ph, hx, hy, 16, 16)) {
          const edx = px - hx;
          const edy = py - hy;
          const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
            ? (edx > 0 ? 'left' : 'right')
            : (edy > 0 ? 'up' : 'down');
          damagePlayer(state, 2, hitDir);
          break;
        }
      }
    }
    return;
  }

  if (boss.type === 'dodongo') {
    // Sprint 17 Item 7: Dodongo only patrols along his current facing axis.
    // Default direction is horizontal; arrow hits can rotate him to vertical.
    // Patrol when not stunned.
    // Sprint 28.7 Item 4: walk speed doubled (0.3 → 0.6) for tougher D2
    // boss tuning. HP unchanged from Sprint 28.6 (5 → 8).
    // Sprint 28.9: doubled again (0.6 → 1.2). Per-frame step still well
    // under TILE_SIZE so the bounds-flip pattern at the 2-tile border
    // does not tunnel through walls.
    boss.moveTimer++;
    const dSpeed = 1.2;
    if (boss.stunTimer > 0) boss.stunTimer--;
    if (boss.stunTimer <= 0) {
      const facingAxis = (boss.direction === 'up' || boss.direction === 'down') ? 'v' : 'h';
      if (facingAxis === 'h') {
        const dx = boss.direction === 'right' ? dSpeed : -dSpeed;
        const nx = boss.pos.x + dx;
        if (nx < TILE_SIZE * 2) boss.direction = 'right';
        else if (nx + boss.width > (SCREEN_COLS - 2) * TILE_SIZE) boss.direction = 'left';
        else boss.pos.x = nx;
      } else {
        const dy = boss.direction === 'down' ? dSpeed : -dSpeed;
        const ny = boss.pos.y + dy;
        if (ny < TILE_SIZE * 2) boss.direction = 'down';
        else if (ny + boss.height > (SCREEN_ROWS - 2) * TILE_SIZE) boss.direction = 'up';
        else boss.pos.y = ny;
      }
    }

    // Sprint 17 Item 7: fireball burst every ~11 s (660 frames). 5 fireballs
    // in a half-fan (N, NE, E, SE, S equivalents using cardinal projectiles
    // since the projectile system is direction-based, not vector-based; we
    // pick 5 staggered directions for a threatening volley).
    // Sprint 28.7 Item 4: fire rate doubled (660 → 330 frames, ~5.5 s).
    // Sprint 28.9: doubled again (330 → 165 frames, ~2.75 s).
    // Sprint 33 Item 3d: fire rate +10% (165 → 148 frames, ~2.47 s).
    boss.attackTimer++;
    if (boss.attackTimer >= 148 && boss.stunTimer <= 0) {
      boss.attackTimer = 0;
      const bx = boss.pos.x + boss.width / 2 - 4;
      const by = boss.pos.y + boss.height / 2 - 4;
      const speed = 1.5;
      const fanDirs: Direction[] = ['up', 'right', 'down', 'left', 'right'];
      // 5 fireballs: N, E, S, W, plus a second E so it looks like a fan toward
      // the player. Each fireball is its own projectile (cardinal direction).
      const lifetimes = [200, 200, 200, 200, 220];
      for (let i = 0; i < 5; i++) {
        state.projectiles.push({
          pos: { x: bx, y: by },
          width: 8, height: 8,
          direction: fanDirs[i],
          speed: speed,
          fromPlayer: false,
          lifetime: lifetimes[i],
          projectileType: 'boss_fireball',
        });
      }
    }

    // Contact damage — 1 heart
    if (!state.player.invincible) {
      if (rectsOverlap(boss.pos.x, boss.pos.y, boss.width, boss.height,
        state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
        const edx = state.player.pos.x - boss.pos.x;
        const edy = state.player.pos.y - boss.pos.y;
        const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
          ? (edx > 0 ? 'left' : 'right')
          : (edy > 0 ? 'up' : 'down');
        damagePlayer(state, 1, hitDir);
      }
    }
    return;
  }

  // Sprint 25 Item 1: Gohma — single-eye stationary boss. phase=0 closed
  // (invulnerable, fires 4-cardinal fireball burst every 90 frames),
  // phase=1 open (vulnerable to sword/arrow/bomb, no projectiles). Cycle
  // 240 frames closed → 90 frames open. Damage gating happens in
  // checkSwordHit / projectile / bomb handlers (b.phase===1 required).
  // Sprint 27-pre.1 Item 13: three targeted improvements, no redesign.
  //   (a) HP bumped 8 → 12 in maps.ts (+50%).
  //   (b) Burst pattern alternates cardinal vs. diagonal each volley
  //       (driven by `boss.driftDx` repurposed as a 0/1 toggle — the
  //       boss doesn't move so the field is otherwise unused). Cardinal
  //       hits the kid on the cross axes; diagonal punishes corner-camping.
  //   (c) Low-HP rage: when health drops at or below maxHealth/3, the
  //       burst interval tightens 90 → 60 frames AND the open-phase
  //       (vulnerable) window shortens 90 → 60 frames. Closed-phase length
  //       (240 frames) is unchanged to preserve attack cadence pacing.
  if (boss.type === 'gohma') {
    // Sprint 30 rebuild + Sprint 36 Item 14 buff: Gohma vulnerable ONLY
    // to arrows while the eye is in the 'open' state. 4 HP total. Eye
    // cycle unchanged (closed 70 / opening 10 / open 30 / closing 10).
    //
    // Sprint 36 Item 14 changes the rest of the fight:
    //   * Movement is ERRATIC — direction re-rolls every 0.5-1.5s.
    //   * When the eye OPENS, Gohma fires an ICE LASER once in her
    //     facing direction. Hit → player.frozen = true, 2s lockout.
    //   * Contact damage is distance-gated: kid more than 5 tiles
    //     away takes NO damage from contact (Gohma's pursuit is too
    //     slow to threaten distant kids; rewards skilled positioning).
    if (boss.gohma_eye_state === undefined) boss.gohma_eye_state = 'closed';
    if (boss.gohma_eye_timer === undefined) boss.gohma_eye_timer = 0;
    if (boss.gohma_laser_fired_this_open === undefined) boss.gohma_laser_fired_this_open = false;
    if (boss.gohma_dir_change_frames === undefined) boss.gohma_dir_change_frames = 30;

    boss.gohma_eye_timer++;
    const prevState = boss.gohma_eye_state;
    switch (boss.gohma_eye_state) {
      case 'closed':
        if (boss.gohma_eye_timer >= 70) { boss.gohma_eye_state = 'opening'; boss.gohma_eye_timer = 0; }
        break;
      case 'opening':
        if (boss.gohma_eye_timer >= 10) { boss.gohma_eye_state = 'open';    boss.gohma_eye_timer = 0; }
        break;
      case 'open':
        if (boss.gohma_eye_timer >= 30) { boss.gohma_eye_state = 'closing'; boss.gohma_eye_timer = 0; }
        break;
      case 'closing':
        if (boss.gohma_eye_timer >= 10) { boss.gohma_eye_state = 'closed';  boss.gohma_eye_timer = 0; }
        break;
    }
    // Mirror eye state into legacy phase field — 1=open=vulnerable.
    boss.phase = boss.gohma_eye_state === 'open' ? 1 : 0;

    // Sprint 36 Item 14: reset the per-open-phase laser fire flag when
    // the eye leaves 'open' (so the next open-phase fires a fresh shot).
    if (prevState === 'open' && boss.gohma_eye_state !== 'open') {
      boss.gohma_laser_fired_this_open = false;
    }

    // Sprint 36 Item 14: erratic movement. Decrement the direction
    // countdown; on hit-zero, re-roll direction (random of 4 cardinals)
    // and re-randomise the next change interval (30-90 frames = 0.5-1.5s).
    boss.gohma_dir_change_frames--;
    if (boss.gohma_dir_change_frames <= 0) {
      const dirs: Direction[] = ['up', 'down', 'left', 'right'];
      boss.direction = dirs[Math.floor(Math.random() * 4)];
      boss.gohma_dir_change_frames = 30 + Math.floor(Math.random() * 61); // 30..90
    }
    const ERRATIC_SPEED = 0.5;
    const minX = TILE_SIZE * 2;
    const maxX = (SCREEN_COLS - 2) * TILE_SIZE - boss.width;
    const minY = TILE_SIZE * 2;
    const maxY = (SCREEN_ROWS - 2) * TILE_SIZE - boss.height;
    let nx = boss.pos.x;
    let ny = boss.pos.y;
    if (boss.direction === 'left')  nx -= ERRATIC_SPEED;
    if (boss.direction === 'right') nx += ERRATIC_SPEED;
    if (boss.direction === 'up')    ny -= ERRATIC_SPEED;
    if (boss.direction === 'down')  ny += ERRATIC_SPEED;
    // Wall clamps — when clamped, force a new direction roll on the
    // next tick so we don't stick on a wall.
    if (nx < minX) { nx = minX; boss.gohma_dir_change_frames = 0; }
    if (nx > maxX) { nx = maxX; boss.gohma_dir_change_frames = 0; }
    if (ny < minY) { ny = minY; boss.gohma_dir_change_frames = 0; }
    if (ny > maxY) { ny = maxY; boss.gohma_dir_change_frames = 0; }
    boss.pos.x = nx;
    boss.pos.y = ny;

    // Sprint 36 Item 14: ice laser. Fires ONCE per open-phase window
    // straight in boss.direction. Cyan beam, 1 HP damage, freezes
    // player on hit (2s lockout).
    if (boss.gohma_eye_state === 'open' && !boss.gohma_laser_fired_this_open) {
      boss.gohma_laser_fired_this_open = true;
      const cx = boss.pos.x + boss.width / 2;
      const cy = boss.pos.y + boss.height / 2;
      state.projectiles.push({
        pos: { x: cx - 4, y: cy - 4 }, width: 8, height: 8,
        direction: boss.direction,
        speed: 3,
        fromPlayer: false,
        lifetime: 240,
        projectileType: 'ice_laser',
      });
    }

    // Sprint 36 Item 14: contact damage with 5-tile distance gate.
    // Kid more than 5 tiles from Gohma's centre (in either axis) takes
    // no contact damage — the slow erratic pursuit can't reach them
    // anyway, so the rule rewards "stay back, time the eye, fire arrows."
    if (!state.player.invincible) {
      if (rectsOverlap(boss.pos.x, boss.pos.y, boss.width, boss.height,
        state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
        const bcx = boss.pos.x + boss.width / 2;
        const bcy = boss.pos.y + boss.height / 2;
        const pcx = state.player.pos.x + state.player.width / 2;
        const pcy = state.player.pos.y + state.player.height / 2;
        const distTiles = Math.max(Math.abs(pcx - bcx), Math.abs(pcy - bcy)) / TILE_SIZE;
        if (distTiles <= 5) {
          const edx = state.player.pos.x - boss.pos.x;
          const edy = state.player.pos.y - boss.pos.y;
          const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
            ? (edx > 0 ? 'left' : 'right')
            : (edy > 0 ? 'up' : 'down');
          damagePlayer(state, 2, hitDir);
        }
      }
    }
    return;
  }

  // Sprint 31: Lanmola — D6 "Dragon" boss at (0,-72). Fast segmented worm,
  // 8 HP, sword-vulnerable always (no eye-cycle / no head gating). Pure
  // dodge-and-hit: NO projectiles fired. Contact = 2 HP since fast.
  // On hit: hurtTimer=15 set by checkSwordHit + arrow/bomb default branches;
  // we use phase as a "stun handled" flag so we reverse direction exactly
  // once per stun cycle and freeze movement until hurtTimer drains.
  if (boss.type === 'lanmola') {
    // Sprint 31: 1.5 speed; Sprint 36 Item 15: +30% pursue speed.
    const SPD = 1.5 * 1.3; // 1.95
    // Stun: frozen + flash (renderer reads hurtTimer for flash). Reverse
    // direction once on stun start so the kid's hit knocks the worm back.
    if (boss.hurtTimer > 0) {
      if (boss.phase !== 1) {
        boss.direction =
          boss.direction === 'up'    ? 'down'  :
          boss.direction === 'down'  ? 'up'    :
          boss.direction === 'left'  ? 'right' : 'left';
        boss.phase = 1;
      }
      // Contact damage still applies during stun — kid can't camp the body.
      if (!state.player.invincible) {
        if (rectsOverlap(boss.pos.x, boss.pos.y, boss.width, boss.height,
          state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
          const edx = state.player.pos.x - boss.pos.x;
          const edy = state.player.pos.y - boss.pos.y;
          const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
            ? (edx > 0 ? 'left' : 'right')
            : (edy > 0 ? 'up' : 'down');
          damagePlayer(state, 2, hitDir);
        }
      }
      return;
    }
    boss.phase = 0; // stun ended — re-arm for the next reversal

    // Direction churn: every ~72 frames pick a fresh cardinal so movement
    // stays unpredictable but isn't spazzy.
    // Sprint 31 was 90 frames; Sprint 36 Item 15 tightens to 72 (+25%
    // direction-change rate, the brief's "attack frequency" interpretation
    // for a non-projectile boss).
    if (boss.moveTimer === 1 || boss.moveTimer >= 72) {
      boss.moveTimer = 0;
      const dirs: Direction[] = ['up', 'down', 'left', 'right'];
      boss.direction = dirs[Math.floor(Math.random() * 4)];
    }

    let nx = boss.pos.x;
    let ny = boss.pos.y;
    switch (boss.direction) {
      case 'up':    ny -= SPD; break;
      case 'down':  ny += SPD; break;
      case 'left':  nx -= SPD; break;
      case 'right': nx += SPD; break;
    }
    const minX = TILE_SIZE * 2;
    const maxX = (SCREEN_COLS - 2) * TILE_SIZE - boss.width;
    const minY = TILE_SIZE * 2;
    const maxY = (SCREEN_ROWS - 2) * TILE_SIZE - boss.height;
    // Wall bounce — the renderer's tail reads boss.direction so the body
    // visibly snaps to the new heading on a clamp.
    if (nx < minX) { nx = minX; boss.direction = 'right'; }
    else if (nx > maxX) { nx = maxX; boss.direction = 'left'; }
    if (ny < minY) { ny = minY; boss.direction = 'down'; }
    else if (ny > maxY) { ny = maxY; boss.direction = 'up'; }
    boss.pos.x = nx;
    boss.pos.y = ny;

    if (!state.player.invincible) {
      if (rectsOverlap(boss.pos.x, boss.pos.y, boss.width, boss.height,
        state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
        const edx = state.player.pos.x - boss.pos.x;
        const edy = state.player.pos.y - boss.pos.y;
        const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
          ? (edx > 0 ? 'left' : 'right')
          : (edy > 0 ? 'up' : 'down');
        damagePlayer(state, 2, hitDir);
      }
    }
    return;
  }

  // Sprint 25 Item 3: Patra — 3-head floating boss using the heads[]
  // structure. Body drifts; heads each fire boss_fireballs at the player on
  // staggered timers. Body invulnerable; only heads damageable (routed
  // through damageManhandlaHead — same shape as Manhandla).
  if (boss.type === 'patra') {
    const drift = 0.35;
    if (boss.driftDx === undefined) boss.driftDx = drift;
    if (boss.driftDy === undefined) boss.driftDy = drift;
    const minX = TILE_SIZE * 2;
    const maxX = (SCREEN_COLS - 2) * TILE_SIZE - boss.width;
    const minY = TILE_SIZE * 2;
    const maxY = (SCREEN_ROWS - 2) * TILE_SIZE - boss.height;
    let nx = boss.pos.x + (boss.driftDx ?? 0);
    let ny = boss.pos.y + (boss.driftDy ?? 0);
    if (nx < minX || nx > maxX) {
      boss.driftDx = -(boss.driftDx ?? 0);
      nx = boss.pos.x + boss.driftDx;
    }
    if (ny < minY || ny > maxY) {
      boss.driftDy = -(boss.driftDy ?? 0);
      ny = boss.pos.y + boss.driftDy;
    }
    boss.pos.x = nx;
    boss.pos.y = ny;

    if (boss.heads) {
      for (const head of boss.heads) {
        if (head.dead) continue;
        // Track player for fire direction.
        const hx = boss.pos.x + head.offsetX + 8;
        const hy = boss.pos.y + head.offsetY + 8;
        const dx = state.player.pos.x + state.player.width / 2 - hx;
        const dy = state.player.pos.y + state.player.height / 2 - hy;
        head.fireDir = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? 'right' : 'left')
          : (dy > 0 ? 'down' : 'up');
        head.fireTimer--;
        if (head.fireTimer <= 0) {
          head.fireTimer = 110 + Math.floor(Math.random() * 60);
          state.projectiles.push({
            pos: { x: hx - 4, y: hy - 4 },
            width: 8, height: 8,
            direction: head.fireDir,
            speed: 1.6,
            fromPlayer: false,
            lifetime: 200,
            projectileType: 'boss_fireball',
          });
        }
      }
    }

    // Per-head contact damage — 2 HP.
    if (!state.player.invincible && boss.heads) {
      const px = state.player.pos.x;
      const py = state.player.pos.y;
      const pw = state.player.width;
      const ph = state.player.height;
      for (const head of boss.heads) {
        if (head.dead) continue;
        const hx = boss.pos.x + head.offsetX;
        const hy = boss.pos.y + head.offsetY;
        if (rectsOverlap(px, py, pw, ph, hx, hy, 16, 16)) {
          const edx = px - hx;
          const edy = py - hy;
          const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
            ? (edx > 0 ? 'left' : 'right')
            : (edy > 0 ? 'up' : 'down');
          damagePlayer(state, 2, hitDir);
          break;
        }
      }
    }
    return;
  }

  // Sprint 26 Item 1: Lion — stalk-and-charge predator. Two phases driven by
  // moveTimer:
  //   phase 0 (stalk):   100 frames of slow drift toward the player center
  //                      (0.5 px/frame). Faces the player.
  //   phase 1 (charge):  50 frames of fast cardinal dash (3 px/frame) locked
  //                      to the cardinal closest to the player at phase entry.
  // Walls clamp position; bumping a wall during charge cancels the rest of
  // that charge but the cycle continues. attackTimer fires a 3-fireball
  // roar fan toward the player every 200 frames regardless of phase.
  // Always vulnerable — sword/arrow/bomb damage routes through the default
  // boss branch in checkSwordHit / projectile / bomb handlers.
  if (boss.type === 'lion') {
    const minX = TILE_SIZE * 2;
    const maxX = (SCREEN_COLS - 2) * TILE_SIZE - boss.width;
    const minY = TILE_SIZE * 2;
    const maxY = (SCREEN_ROWS - 2) * TILE_SIZE - boss.height;

    const px = state.player.pos.x + state.player.width / 2;
    const py = state.player.pos.y + state.player.height / 2;
    const bcx = boss.pos.x + boss.width / 2;
    const bcy = boss.pos.y + boss.height / 2;

    boss.moveTimer++;
    if (boss.phase === 0) {
      // Stalk: gentle drift toward player.
      const dx = px - bcx;
      const dy = py - bcy;
      const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const stalkSpd = 0.5;
      let nx = boss.pos.x + (dx / len) * stalkSpd;
      let ny = boss.pos.y + (dy / len) * stalkSpd;
      if (nx < minX) nx = minX; else if (nx > maxX) nx = maxX;
      if (ny < minY) ny = minY; else if (ny > maxY) ny = maxY;
      boss.pos.x = nx;
      boss.pos.y = ny;
      boss.direction = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up');
      if (boss.moveTimer >= 100) {
        boss.moveTimer = 0;
        boss.phase = 1;
        // Lock charge direction to the cardinal closest to the player.
        const dx2 = px - bcx;
        const dy2 = py - bcy;
        boss.direction = Math.abs(dx2) > Math.abs(dy2)
          ? (dx2 > 0 ? 'right' : 'left')
          : (dy2 > 0 ? 'down' : 'up');
      }
    } else {
      // Charge: locked cardinal dash.
      const chargeSpd = 3;
      let nx = boss.pos.x;
      let ny = boss.pos.y;
      switch (boss.direction) {
        case 'up':    ny -= chargeSpd; break;
        case 'down':  ny += chargeSpd; break;
        case 'left':  nx -= chargeSpd; break;
        case 'right': nx += chargeSpd; break;
      }
      if (nx < minX) nx = minX;
      else if (nx > maxX) nx = maxX;
      if (ny < minY) ny = minY;
      else if (ny > maxY) ny = maxY;
      boss.pos.x = nx;
      boss.pos.y = ny;
      if (boss.moveTimer >= 50) {
        boss.moveTimer = 0;
        boss.phase = 0;
      }
    }

    // Roar — 3-fireball fan toward the player every ~200 frames, independent
    // of phase. Center fireball aims at the player; flanking shots offset by
    // 90° so the fan covers a quarter-circle.
    boss.attackTimer++;
    if (boss.attackTimer >= 200) {
      boss.attackTimer = 0;
      const cx = bcx - 4;
      const cy = bcy - 4;
      const dx = px - bcx;
      const dy = py - bcy;
      const center: Direction = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up');
      const flanks: Direction[] = (center === 'left' || center === 'right')
        ? ['up', 'down']
        : ['left', 'right'];
      for (const d of [center, flanks[0], flanks[1]]) {
        state.projectiles.push({
          pos: { x: cx, y: cy },
          width: 8, height: 8,
          direction: d,
          speed: 1.8,
          fromPlayer: false,
          lifetime: 180,
          projectileType: 'boss_fireball',
        });
      }
    }

    // Contact damage — 2 HP (charging mass).
    if (!state.player.invincible) {
      if (rectsOverlap(boss.pos.x, boss.pos.y, boss.width, boss.height,
        state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
        const edx = state.player.pos.x - boss.pos.x;
        const edy = state.player.pos.y - boss.pos.y;
        const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
          ? (edx > 0 ? 'left' : 'right')
          : (edy > 0 ? 'up' : 'down');
        damagePlayer(state, 2, hitDir);
      }
    }
    return;
  }

  // Aquamentus AI: moves up and down slowly, periodically shoots 3-way fireball spread
  const moveSpeed = 0.5;
  if (boss.moveTimer % 120 < 60) {
    const ny = boss.pos.y - moveSpeed;
    if (ny >= TILE_SIZE * 2) boss.pos.y = ny;
  } else {
    const ny = boss.pos.y + moveSpeed;
    if (ny <= (SCREEN_ROWS - 3) * TILE_SIZE) boss.pos.y = ny;
  }

  // Attack: fire 3 fireballs in a spread pattern
  boss.attackTimer++;
  if (boss.attackTimer >= 90) {
    boss.attackTimer = 0;
    const bx = boss.pos.x;
    const by = boss.pos.y + boss.height / 2;
    state.projectiles.push(
      { pos: { x: bx, y: by }, width: 8, height: 8, direction: 'left', speed: 2, fromPlayer: false, lifetime: 200, projectileType: 'boss_fireball' },
    );
    state.projectiles.push(
      { pos: { x: bx, y: by - 8 }, width: 8, height: 8, direction: 'left', speed: 1.5, fromPlayer: false, lifetime: 200, projectileType: 'boss_fireball' },
    );
    state.projectiles.push(
      { pos: { x: bx, y: by + 8 }, width: 8, height: 8, direction: 'left', speed: 1.5, fromPlayer: false, lifetime: 200, projectileType: 'boss_fireball' },
    );
  }

  // Contact damage with player
  if (!state.player.invincible) {
    if (rectsOverlap(boss.pos.x, boss.pos.y, boss.width, boss.height,
      state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
      const edx = state.player.pos.x - boss.pos.x;
      const edy = state.player.pos.y - boss.pos.y;
      const hitDir: Direction = Math.abs(edx) > Math.abs(edy)
        ? (edx > 0 ? 'left' : 'right')
        : (edy > 0 ? 'up' : 'down');
      damagePlayer(state, 2, hitDir); // Boss deals 2 damage
    }
  }
}

function updateProjectiles(state: GameState, room: import('./types').Room) {
  state.projectiles = state.projectiles.filter(p => {
    p.lifetime--;
    if (p.lifetime <= 0) return false;

    switch (p.direction) {
      case 'up': p.pos.y -= p.speed; break;
      case 'down': p.pos.y += p.speed; break;
      case 'left': p.pos.x -= p.speed; break;
      case 'right': p.pos.x += p.speed; break;
    }

    // Out of bounds
    if (p.pos.x < 0 || p.pos.x > SCREEN_COLS * TILE_SIZE ||
        p.pos.y < 0 || p.pos.y > SCREEN_ROWS * TILE_SIZE) return false;

    // Sprint 6 Item 6: sword_flame projectile retired; tree-burn now fires
    // directly in checkSwordHit() on fire sword swing.

    // Sprint 28.9.5: bullseye is a shootable tile, not a flag. An arrow from
    // the kid colliding with a BE tile (25) on any screen mutates that tile
    // to floor (6) via recordTileMutation, persisting the change like a
    // bombed wall or unlocked door. The arrow despawns on the standard
    // tile-collision check below — BE is still in alwaysSolid until mutated.
    if (p.fromPlayer && p.projectileType === 'arrow') {
      const margin = 2;
      const left = Math.floor((p.pos.x + margin) / TILE_SIZE);
      const right = Math.floor((p.pos.x + p.width - margin - 1) / TILE_SIZE);
      const top = Math.floor((p.pos.y + margin) / TILE_SIZE);
      const bottom = Math.floor((p.pos.y + p.height - margin - 1) / TILE_SIZE);
      bullseyeScan: for (let r = top; r <= bottom; r++) {
        for (let c = left; c <= right; c++) {
          if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
          if (room.tiles[r][c] === 25) {
            room.tiles[r][c] = 6;
            recordTileMutation(state, `${state.currentScreen.x},${state.currentScreen.y}`, r, c, 6);
            // Reuse the puzzle-solved cue — same affordance as a 2-block
            // push puzzle reveal: kid hears the world acknowledge the hit.
            playPuzzleSolvedSfx();
            break bullseyeScan;
          }
        }
      }
    }

    // Tile collision
    if (collidesWithTiles(p.pos.x, p.pos.y, p.width, p.height, room.tiles)) return false;

    // Sprint 7 Item 7: damage block now covers BOTH arrow and sword_beam
    // projectiles. Previously only 'arrow' was checked, so the full-health
    // sword beam flew through enemies harmlessly and only despawned on tile
    // collision. Sword beam does the same 1 dmg as a sword swing.
    if (p.fromPlayer && (p.projectileType === 'arrow' || p.projectileType === 'sword_beam')) {
      const bossDmg = p.projectileType === 'arrow' ? 2 : 1;
      // Sprint 35 Item 2: arrows damage the D5 egg (1 hp per arrow). Sword
      // beam is also a player projectile but the egg only takes arrow-type
      // hits in the scope of this check — gate explicitly so a stray sword
      // beam doesn't crack the egg from outside the room's arrow puzzle.
      if (p.projectileType === 'arrow' &&
          tryDamageEgg(state, room, p.pos.x, p.pos.y, p.width, p.height, 1)) {
        return false; // arrow consumed by the egg
      }
      for (const e of room.enemies) {
        if (e.dead) continue;
        if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height, e.pos.x, e.pos.y, e.width, e.height)) {
          e.health--;
          e.stunTimer = 15;
          playHitSfx();
          if (e.health <= 0) {
            e.dead = true;
            playEnemyDieSfx();
          }
          return false;
        }
      }
      if (room.boss && !room.boss.dead) {
        const b = room.boss;
        if (b.type === 'manhandla') {
          if (damageManhandlaHead(state, room, b, p.pos.x, p.pos.y, p.width, p.height, bossDmg)) {
            return false;
          }
        } else if (b.type === 'gleeok') {
          // Sprint 23c Item 8: arrows + sword beams hit Gleeok heads.
          if (damageGleeokHead(state, room, b, p.pos.x, p.pos.y, p.width, p.height, bossDmg)) {
            return false;
          }
        } else if (b.type === 'patra') {
          // Sprint 25 Item 3: Patra heads take arrow + sword-beam damage
          // through the same Manhandla helper.
          if (damageManhandlaHead(state, room, b, p.pos.x, p.pos.y, p.width, p.height, bossDmg)) {
            return false;
          }
        } else if (b.type === 'gohma') {
          // Sprint 30 rebuild: Gohma is vulnerable ONLY to ARROWS while the
          // eye is in the 'open' state. Sword beams + any other player
          // projectile plink off (visual feedback) and despawn. 1 dmg per
          // arrow (4 HP → 4 hits to defeat).
          if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height, b.pos.x, b.pos.y, b.width, b.height)) {
            if (p.projectileType === 'arrow' && b.gohma_eye_state === 'open') {
              b.health -= 1;
              b.hurtTimer = 15;
              playHitSfx();
              if (b.health <= 0) handleBossDefeat(state, room);
            } else {
              playHitSfx();
            }
            return false;
          }
        } else if (b.type === 'dodongo') {
          // Sprint 33 Item 3a — Dodongo damage spec: arrows ONLY damage
          // (perpendicular axis); bombs stun (no damage); sword 0.
          // Arrows damage on the axis PERPENDICULAR to his current facing.
          // He rotates to face the arrow's direction on a damaging hit so
          // the next hit on the same axis is a no-damage front/back.
          if (p.projectileType === 'arrow' &&
              rectsOverlap(p.pos.x, p.pos.y, p.width, p.height, b.pos.x, b.pos.y, b.width, b.height)) {
            const arrowAxis = (p.direction === 'up' || p.direction === 'down') ? 'v' : 'h';
            const facingAxis = (b.direction === 'up' || b.direction === 'down') ? 'v' : 'h';
            if (arrowAxis !== facingAxis) {
              b.health -= 1;
              b.hurtTimer = 15;
              b.direction = p.direction;
              playHitSfx();
              if (b.health <= 0) handleBossDefeat(state, room);
            } else {
              playHitSfx(); // tink — no damage on front/back
            }
            return false;
          }
        } else if (b.type === 'lanmola') {
          // Sprint 36 Item 15: only ARROWS damage Lanmola. Sword beam
          // (fire_sword light beam) plinks for 0 dmg.
          if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height, b.pos.x, b.pos.y, b.width, b.height)) {
            if (p.projectileType === 'arrow') {
              b.health -= bossDmg;
              b.hurtTimer = 15;
              playHitSfx();
              if (b.health <= 0) handleBossDefeat(state, room);
            } else {
              playHitSfx(); // sword_beam plink — no damage
            }
            return false;
          }
        } else if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height, b.pos.x, b.pos.y, b.width, b.height)) {
          b.health -= bossDmg;
          b.hurtTimer = 15;
          playHitSfx();
          if (b.health <= 0) handleBossDefeat(state, room);
          return false;
        }
      }
    }

    // Hit player
    if (!p.fromPlayer && !state.player.invincible) {
      if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height,
        state.player.pos.x, state.player.pos.y, state.player.width, state.player.height)) {
        // Sprint 22 Item 20: two-tier shield. Small (50r early) blocks
        // 'enemy_shot' (Octorok rocks + Moblin arrows). Big (100r late,
        // requires small) ALSO blocks 'lynel_shot' (Lynel sword beam) and
        // 'wizzrobe_shot' (Wizzrobe magic). Boss fireballs ('boss_fireball')
        // remain unblockable. Player must FACE the projectile origin for
        // the block to fire.
        // Sprint 23b Item 2: 'gleeok_shot' is also big-shield-blockable
        // (counterplay for the kid who came prepared) and deals a full
        // heart (2 HP) on a non-blocked hit. Other boss fireballs
        // ('boss_fireball' from Aquamentus / Manhandla / Dodongo) keep
        // their unblockable + 1 HP behavior.
        const ptype = p.projectileType;
        const smallBlocks = ptype === 'enemy_shot';
        const bigBlocks = smallBlocks || ptype === 'lynel_shot' || ptype === 'wizzrobe_shot' || ptype === 'gleeok_shot';
        const playerFacing = isProjectileFrontal(p.direction, state.player.direction);
        const canBlock =
          (state.player.hasBigShield && bigBlocks && playerFacing) ||
          (state.player.hasSmallShield && smallBlocks && playerFacing);
        if (canBlock) {
          playShieldPlinkSfx();
          // Sprint 27.6: full-block also drains the equipped tier's
          // durability by the would-be-incoming damage. A wood shield
          // takes ~20 facing-blocked rocks before it breaks. The
          // legacy hasShield/hasSmallShield flags clear automatically
          // inside drainEquippedShield → syncLegacyShieldFlags on break.
          const blockedDmg = ptype === 'gleeok_shot' ? 2 : 1;
          drainEquippedShield(state, blockedDmg);
          return false;
        }
        const hitDmg = ptype === 'gleeok_shot' ? 2 : 1;
        damagePlayer(state, hitDmg, p.direction);
        // Sprint 36 Item 14: ice_laser freezes player for 2s on hit
        // (120 frames at 60fps). Damage still applies; the freeze
        // suppresses movement input so the kid can be touched again.
        if (ptype === 'ice_laser') {
          state.player.frozen = true;
          state.player.frozenTimer = 120;
        }
        return false;
      }
    }

    return true;
  });
}

function updateBombs(state: GameState, room: import('./types').Room) {
  state.bombs = state.bombs.filter(bomb => {
    if (bomb.exploding) {
      bomb.explosionTimer--;
      return bomb.explosionTimer > 0;
    }

    bomb.timer--;
    if (bomb.timer <= 0) {
      bomb.exploding = true;
      bomb.explosionTimer = 30;
      playBombExplodeSfx();

      const cx = bomb.pos.x + bomb.width / 2;
      const cy = bomb.pos.y + bomb.height / 2;
      const blastRadius = 24;

      // Damage enemies in blast radius
      for (const e of room.enemies) {
        if (e.dead) continue;
        const ex = e.pos.x + e.width / 2;
        const ey = e.pos.y + e.height / 2;
        const dist = Math.sqrt((cx - ex) ** 2 + (cy - ey) ** 2);
        if (dist < blastRadius) {
          e.health -= 2;
          e.stunTimer = 30;
          if (e.health <= 0) {
            e.dead = true;
            playEnemyDieSfx();
            // Sprint 22 Item 18: puzzle-box rooms drop a deterministic
            // 5-rupee pickup per kill (4 enemies × 5r = 20r/box).
            if (room.puzzleBoxRoom) {
              room.items.push({
                type: 'blue_rupee',
                pos: { x: e.pos.x, y: e.pos.y },
                width: 16, height: 16, collected: false,
              });
              // Sprint 22.5 Item 4: bomb-kill path — same exit-reveal cue
              // as the sword-kill path. Both code paths can be the LAST
              // hit, so both need the announcement.
              if (room.enemies.every(en => en.dead)) {
                playPuzzleSolvedSfx();
                state.activeMessage = 'EXIT REVEALED!';
                state.messageTimer = 60;
              }
              continue;
            }
            // BUG 7 + Sprint 22 Items 4+5: same rebalanced distribution
            // applied to the bomb-kill table. Rupee/blue_rupee/red_rupee
            // reduced ~30%; fairy reduced ~50%; freed probability lands
            // in a "no drop" tail.
            // Sprint 28.6: rupee + heart probabilities halved (Items 1+2).
            // Sprint 28.9.2 Item A: rupee bands ×1.5 in D4 zone.
            if (Math.random() < 0.5) {
              const rollB = Math.random();
              const bumpB = isInD4RupeeZone(state.currentScreen.x, state.currentScreen.y) ? D4_RUPEE_BUMP : 1;
              const rupeeBandB = 0.1225 * bumpB;
              const heartEndB  = rupeeBandB + 0.125;
              const bombEndB   = heartEndB + 0.15;
              const redEndB    = bombEndB + 0.0525 * bumpB;
              const fairyEndB  = redEndB + 0.025;
              const clockEndB  = fairyEndB + 0.01;
              let dropB: import('./types').Item['type'] | null;
              if (rollB < rupeeBandB)      dropB = 'rupee';
              else if (rollB < heartEndB)  dropB = 'heart';
              else if (rollB < bombEndB)   dropB = 'bomb_pickup';
              else if (rollB < redEndB)    dropB = 'red_rupee';
              else if (rollB < fairyEndB)  dropB = 'fairy';
              else if (rollB < clockEndB)  dropB = 'clock';
              else dropB = null;
              if (dropB) {
                room.items.push({
                  type: dropB,
                  pos: { x: e.pos.x, y: e.pos.y },
                  width: 16, height: 16, collected: false,
                });
              }
            }
          }
        }
      }

      // Damage boss with bombs
      if (room.boss && !room.boss.dead) {
        const bx = room.boss.pos.x + room.boss.width / 2;
        const by = room.boss.pos.y + room.boss.height / 2;
        if (Math.sqrt((cx - bx) ** 2 + (cy - by) ** 2) < blastRadius + 8) {
          // Sprint 33 Item 3a — Dodongo damage spec: bombs STUN him (60-frame
          // freeze + 15-frame hurt flash) but apply ZERO damage. Arrows are
          // the only damage source; sword is 0.
          // Manhandla: bomb takes out one whole head (deals 2 dmg). Others: default 2.
          if (room.boss.type === 'dodongo') {
            room.boss.stunTimer = 60;
            room.boss.hurtTimer = 15;
            playHitSfx();
          } else if (room.boss.type === 'manhandla') {
            // Sprint 28.9.6 Item 2: bomb damage × 1.5 (rounded up). Base
            // was 2 → new is ceil(2 * 1.5) = 3. Pairs with the 50% sword
            // path above so bombs become the reliable kill route while
            // sword hits become probabilistic.
            damageManhandlaHead(state, room, room.boss, cx - 8, cy - 8, 16, 16, Math.ceil(2 * 1.5));
          } else if (room.boss.type === 'gleeok') {
            // Sprint 23c Item 8: bombs take out a head in 2 (like Manhandla
            // bomb path). Body unaffected.
            damageGleeokHead(state, room, room.boss, cx - 8, cy - 8, 16, 16, 2);
          } else if (room.boss.type === 'patra') {
            // Sprint 25 Item 3: bombs damage Patra heads (2 dmg per head),
            // routed through the Manhandla helper.
            damageManhandlaHead(state, room, room.boss, cx - 8, cy - 8, 16, 16, 2);
          } else if (room.boss.type === 'gohma') {
            // Sprint 30 rebuild: bombs do NOT damage Gohma. The only
            // damage path is an arrow through the eye while it's open
            // (handled in updateProjectiles). Bomb blasts plink for
            // visual feedback only.
            playHitSfx();
          } else {
            room.boss.health -= 2;
            room.boss.hurtTimer = 15;
            playHitSfx();
            if (room.boss.health <= 0) handleBossDefeat(state, room);
          }
        }
      }

      // Damage player if too close
      const px = state.player.pos.x + state.player.width / 2;
      const py = state.player.pos.y + state.player.height / 2;
      if (Math.sqrt((cx - px) ** 2 + (cy - py) ** 2) < blastRadius && !state.player.invincible) {
        damagePlayer(state, 1);
      }

      // Sprint 35 Item 2: bomb explosion damages the D5 egg for 2. Egg
      // bbox-overlap with the bomb's blast circle is approximated as a
      // 2*blastRadius square centred on the explosion (cheap + matches
      // the existing bomb-bombable-wall blast model below).
      tryDamageEgg(state, room, cx - blastRadius, cy - blastRadius, blastRadius * 2, blastRadius * 2, 2);

      // Destroy bombable walls in blast radius. Tile 10 = visible-crack
      // bombable (D3 walls), tile 19 = Sprint 18 Stream 4 invisible-bombable
      // (looks like normal wall, breaks identically when bombed).
      // Sprint 27-pre.1 Item 7: tile 23 = refillable bombable brick. Same
      // bomb destruction as tile 10 (becomes floor 6), but the mutation is
      // NOT persisted via recordTileMutation — checkScreenTransition
      // restores tile 23 from Room.refillableBrickCells on every screen
      // re-entry, so the brick regenerates between visits.
      let brokeTile19ThisBomb = false;
      // Sprint 28.6 Item 3: tile 24 = multi-hit bombable block. Each cell
      // is destroyed by ONE bomb blast (turns to floor 6); the wall is a
      // 3-cell stack so 3 bombs total are needed to fully clear a column.
      // Persistent via recordTileMutation (unlike tile 23 which regrows).
      // To keep the wall as 3 separate cells (top breaks first while
      // middle+bottom stay solid), we cap destruction at 1 cell per blast
      // by exiting the loop on the first tile-24 break this bomb.
      let brokeMultiHitThisBomb = false;
      for (let r = 0; r < SCREEN_ROWS; r++) {
        for (let c = 0; c < SCREEN_COLS; c++) {
          const t = room.tiles[r][c];
          if (t === 10 || t === 19 || t === 23 || t === 24) {
            // Sprint 28.6: tile 24 — break only ONE cell per bomb so the
            // 3-stack wall takes 3 separate bombs even if all 3 cells sit
            // inside the blast radius.
            if (t === 24 && brokeMultiHitThisBomb) continue;
            const tx = c * TILE_SIZE + TILE_SIZE / 2;
            const ty = r * TILE_SIZE + TILE_SIZE / 2;
            if (Math.sqrt((cx - tx) ** 2 + (cy - ty) ** 2) < blastRadius + 8) {
              const isDungeon = r > 0 && (room.tiles[r-1]?.[c] === 7 || room.tiles[r+1]?.[c] === 7);
              let newType: TileType = isDungeon ? 6 : 0;
              // Sprint 22.7 Item 5: if the bombed cell coincides with a warp
              // pointing at a puzzle interior (y in 160..168), reveal a
              // jail-door tile instead of plain grass/floor — gives the kid
              // a clear visual landing-pad for the warp. Same engine warp
              // logic still fires (warps are coord-keyed, not tile-keyed).
              const matchedPuzzleWarp = (room.warps ?? []).some(w =>
                w.tileCol === c && w.tileRow === r &&
                w.targetScreen.y >= 160 && w.targetScreen.y <= 168
              );
              if (matchedPuzzleWarp) newType = 22;
              room.tiles[r][c] = newType;
              // Sprint 27-pre.1 Item 7: skip recordTileMutation for tile 23
              // so the bomb-break is in-memory only — the brick respawns
              // when the kid re-enters the screen.
              if (t !== 23) {
                recordTileMutation(state, `${state.currentScreen.x},${state.currentScreen.y}`, r, c, newType);
              }
              if (t === 19) {
                brokeTile19ThisBomb = true;
                if (!state.player.seenBombHint) {
                  state.player.seenBombHint = true;
                  state.activeMessage = 'ONE BLOCK CAN BE BOMBED';
                  state.messageTimer = 54;
                }
              }
              if (t === 24) brokeMultiHitThisBomb = true;
              playHitSfx();
            }
          }
        }
      }
      // Sprint 19 Stream 10: bomb-secret success cue fires whenever a
      // tile-19 invisible-bombable was broken. The "wrong block" cue
      // fires when a bomb explodes inside a Stream-4 puzzle room
      // (pushPuzzleInitialBlocks set on the room) but no tile-19 was
      // in range — the kid bombed wrong.
      if (brokeTile19ThisBomb) {
        playBombSecretSfx();
      } else if (room.pushPuzzleInitialBlocks !== undefined) {
        playBombDudSfx();
      }
    }
    return true;
  });
}

function updateBoomerang(state: GameState, room: import('./types').Room) {
  const b = state.boomerang;
  if (!b) return;

  b.spinFrame++;
  b.lifetime--;

  if (!b.returning) {
    // Flying outward
    switch (b.direction) {
      case 'up': b.pos.y -= b.speed; break;
      case 'down': b.pos.y += b.speed; break;
      case 'left': b.pos.x -= b.speed; break;
      case 'right': b.pos.x += b.speed; break;
    }

    // Check if should return (lifetime expired or hit wall)
    if (b.lifetime <= 0 || collidesWithTiles(b.pos.x, b.pos.y, b.width, b.height, room.tiles) ||
        b.pos.x < -8 || b.pos.x > SCREEN_COLS * TILE_SIZE + 8 ||
        b.pos.y < -8 || b.pos.y > SCREEN_ROWS * TILE_SIZE + 8) {
      b.returning = true;
    }
  } else {
    // Returning to player
    const dx = state.player.pos.x + 4 - b.pos.x;
    const dy = state.player.pos.y + 4 - b.pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 8) {
      // Caught!
      state.boomerang = null;
      return;
    }
    const speed = b.speed + 1;
    b.pos.x += (dx / dist) * speed;
    b.pos.y += (dy / dist) * speed;
  }

  // Stun enemies on contact
  for (const e of room.enemies) {
    if (e.dead || e.stunTimer > 0) continue;
    if (rectsOverlap(b.pos.x, b.pos.y, b.width, b.height, e.pos.x, e.pos.y, e.width, e.height)) {
      e.stunTimer = 90; // Long stun
      // Sprint 9 Item 4: ice freeze removed.
      playHitSfx();
      // Boomerang returns after hitting an enemy
      if (!b.returning) b.returning = true;
      // Weak enemies (1hp) die from boomerang
      if (e.type === 'keese') {
        e.health--;
        if (e.health <= 0) {
          e.dead = true;
          playEnemyDieSfx();
        }
      }
    }
  }

  // Magnet items toward player when boomerang touches them
  for (const item of room.items) {
    // Sprint 28.9.5 hotfix: regenerateUnless overrides `collected: true` when
    // the kid lacks the named flag (e.g. D2 red_key when hasRedKey is false).
    // Sprint 28.9.9: red_key items also respawn when the dungeon's red door
    // hasn't been opened yet (flag check inside shouldRegenerateCollected).
    if (item.collected && !shouldRegenerateCollected(item, state.player, state.currentScreen)) continue;
    // Sprint 16: gated floor items (red_key drops) are intangible until the
    // gate flag flips. Skip magnet pull too.
    // Sprint 18 Stream 3: also handles 'pushPuzzleSolved' synthetic gate.
    if (isItemHidden(item, state.player, room as import('./types').Room)) continue;
    if (rectsOverlap(b.pos.x - 4, b.pos.y - 4, b.width + 8, b.height + 8,
      item.pos.x, item.pos.y, item.width, item.height)) {
      // Pull item toward player
      const dx = state.player.pos.x - item.pos.x;
      const dy = state.player.pos.y - item.pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 2) {
        item.pos.x += (dx / dist) * 3;
        item.pos.y += (dy / dist) * 3;
      }
    }
  }
}

// NES Zelda: Fairies in fairy ponds respawn after ~10 seconds.
// Walk every room and tick down each fairy's respawnTimer, restoring it when the timer expires.
function updateFairyRespawns(state: GameState) {
  for (const room of state.rooms.values()) {
    for (const item of room.items) {
      if (item.type === 'fairy' && item.collected && item.respawnTimer !== undefined && item.respawnTimer > 0) {
        item.respawnTimer--;
        if (item.respawnTimer <= 0) {
          item.collected = false;
          item.respawnTimer = undefined;
        }
      }
    }
  }
}

function checkItemPickup(state: GameState, room: import('./types').Room) {
  const p = state.player;
  for (const item of room.items) {
    // Sprint 28.9.5 hotfix: regenerateUnless makes the item pickable again
    // even with collected=true, when the kid lacks the named flag. Used by
    // the D2 (-1,-13) red_key drop so a stale collectedItems save entry
    // can't soft-lock progression if hasRedKey somehow drops to false.
    // Sprint 28.9.9: extended to all red_key drops via redDoorsOpened.
    if (item.collected && !shouldRegenerateCollected(item, p, state.currentScreen)) continue;
    // Sprint 16: gated drops (e.g. red_key gated on hasFireSword) are
    // intangible until the gate flips. Renderer skips them too.
    // Sprint 18 Stream 3: also handles 'pushPuzzleSolved' synthetic gate.
    if (isItemHidden(item, p, room as import('./types').Room)) continue;
    if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height,
      item.pos.x, item.pos.y, item.width, item.height)) {
      item.collected = true;
      switch (item.type) {
        case 'heart':
          p.health = Math.min(p.health + 1, p.maxHealth);
          playHeartSfx();
          break;
        case 'rupee':
          // Sprint 6 Item 8: yellow rupee = 1
          p.rupees++;
          playRupeeSfx();
          break;
        case 'blue_rupee':
          // Sprint 6 Item 8: blue rupee = 5 (new mid tier)
          p.rupees += 5;
          playRupeeSfx();
          break;
        case 'red_rupee':
          // Sprint 6 Item 8: red rupee = 20 (was 5)
          p.rupees += 20;
          playRupeeSfx();
          break;
        case 'purple_rupee':
          // Sprint 35 Item 1: purple rupee = 100 (top tier, awarded by D5
          // egg hatch alongside the red_key — replaces the direct red_key
          // drop the old D5 old man used to give).
          p.rupees += 100;
          playRupeeSfx();
          break;
        case 'key':
          p.keys++;
          playKeySfx();
          break;
        case 'red_key':
          // Sprint 16 Items 1-3: red_key floor pickup. Same hasRedKey flag
          // the (now-removed) D1 NPC handoff used to set. Consumed by the
          // red door flood-fill (Sprint 9 Item 3).
          // Sprint 38: guard against per-frame SFX replay if the respawn
          // logic (Sprint 28.9.5 / 28.9.9 / 33) ever treats this item as
          // re-pickable while hasRedKey is already true. The kid only
          // needs to "get" the key once per pickup event.
          if (p.hasRedKey) break;
          p.hasRedKey = true;
          playKeySfx();
          state.activeMessage = 'YOU GOT THE RED KEY!';
          state.messageTimer = 36;
          break;
        case 'red_ring':
          // Sprint 35 Item 3: damage cap at 1.5 hearts per hit. Floor-item
          // path mirrors the NPC-handoff path for testability — primary
          // canon source is the new D6 second old man.
          p.hasRedRing = true;
          playItemSfx();
          state.activeMessage = 'RED RING! HITS CAP AT 1.5 HEARTS.';
          state.messageTimer = 54;
          break;
        case 'second_fairy_bottle':
          // Sprint 35 Item 7: floor-item version of the D8 OM handoff.
          // Mirror behaviour: capacity 1 → 2, new bottle starts empty.
          p.hasSecondFairyBottle = true;
          p.secondFairyBottleHasFairy = false;
          playItemSfx();
          state.activeMessage = 'SECOND BOTTLE! HOLD TWO FAIRIES.';
          state.messageTimer = 54;
          break;
        case 'blue_ring':
          // Sprint 35 Item 4: blue_ring relocated from the late shop to the
          // D7 second old man. Cap at 1 heart per hit (stricter than red).
          p.hasBlueRing = true;
          playItemSfx();
          state.activeMessage = 'BLUE RING! HITS CAP AT 1 HEART.';
          state.messageTimer = 54;
          break;
        case 'sword':
          // BUG 8: Sword receive animation — 1.5s hold-above-head before dialog
          p.hasSword = true;
          p.receivingItem = true;
          p.receivingItemTimer = 90; // 1.5s at 60fps
          state.activeMessage = null;
          state.messageTimer = 0;
          playItemSfx();
          break;
        case 'fairy': {
          // Sprint 28.6 Item 3 + Sprint 35 Item 7: fairy interaction with
          // up to two bottles.
          //   Capacity: 1 + (hasSecondFairyBottle ? 1 : 0)
          //   Fill order on touch: bottle 1 first, then bottle 2.
          //   - At full HP + any empty bottle → fill the next empty.
          //   - Below full HP and any bottle has space at all → standard
          //     heal-to-full path (kid's HP wins; the bottles only fill
          //     while the kid doesn't need the heal).
          //   - Both bottles full or no bottles → just heal.
          const hadBottle = !!p.hasFairyBottle;
          const slotsAvailable =
            (p.hasFairyBottle && !p.fairyBottleHasFairy) ||
            (p.hasSecondFairyBottle && !p.secondFairyBottleHasFairy);
          const atFullHp = p.health >= p.maxHealth;
          if (hadBottle && slotsAvailable && atFullHp) {
            if (!p.fairyBottleHasFairy) {
              p.fairyBottleHasFairy = true;
            } else if (p.hasSecondFairyBottle && !p.secondFairyBottleHasFairy) {
              p.secondFairyBottleHasFairy = true;
            }
            state.activeMessage = 'A FAIRY FILLS YOUR BOTTLE!';
          } else {
            p.health = p.maxHealth;
            state.activeMessage = 'A FAIRY RESTORED YOUR HEALTH!';
          }
          playItemSfx();
          state.messageTimer = 36;
          // FIX 10: fairies respawn 30s overworld (1800 frames) / 45s dungeon (2700 frames)
          { const curRoom = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
            const isDungeonRoom = curRoom?.roomType === 'dungeon';
            item.respawnTimer = isDungeonRoom ? 2700 : 1800; }
          break;
        }
        case 'fairy_bottle': {
          // Sprint 28.6 Item 3: one-time D3 boss-room secret. Sets the
          // ownership flag (persists across saves) and starts the bottle
          // empty. The room's seal lifts automatically because the seal
          // check derives from `!p.hasFairyBottle`.
          p.hasFairyBottle = true;
          p.fairyBottleHasFairy = false;
          playItemSfx();
          // Sprint 28.7 Item 15C: auto-warp out of D3 on bottle pickup.
          // Pre-fix the kid had to walk back to the boss-room triforce
          // to fire the exit warp; with Sprint 28.6's hidden-room warp
          // tile coinciding with the wall passage, this often re-fired
          // the inbound warp and trapped the kid in a loop. Now the
          // bottle pickup auto-grants the D3 triforce piece (Manhandla
          // is dead by the time the kid reaches the bottle anyway —
          // the bottle is gated behind the boss kill) and queues the
          // canon D3 fanfare warp to (-3, 5).
          if (!p.triforcePieces[2]) {
            p.triforcePieces[2] = true;
          }
          // Mark any uncollected triforce in the D3 boss room as
          // collected so it doesn't re-fire on a future re-entry.
          const bossRoom = state.rooms.get('0,-25');
          if (bossRoom) {
            for (const it of bossRoom.items) {
              if (it.type === 'triforce' && !it.collected) it.collected = true;
            }
          }
          playTriforceSfx();
          playFanfare('triforce');
          state.activeMessage = 'YOU GOT THE FAIRY BOTTLE!\nTHE MANJI IS YOURS!';
          state.messageTimer = 54;
          saveGame(state);
          pendingWarpByState.set(state, {
            screenX: -3, screenY: 5,
            spawnX: 8 * TILE_SIZE, spawnY: 4 * TILE_SIZE,
            framesRemaining: 54,
          });
          stopMusic();
          break;
        }
        case 'triforce': {
          // Triforce pickup: fanfare, autosave, warp back to the dungeon's
          // overworld entrance screen with progress intact. Never triggers
          // the win screen.
          //
          // Sprint 16 Item 4: every dungeon's triforce piece is now spawned
          // by handleBossDefeat inside the boss room (no more pre-placed
          // floor triforces). Routing keys off boss-room screen y, since
          // (boss room y) → (dungeon index) is unique:
          //   y === -7  → D1 (Aquamentus, room 2,-7)
          //   y === -15 → D2 (Dodongo,    room 0,-15)
          //   y === -25 → D3 (Manhandla,  room 0,-25)
          // Older saves whose pre-Sprint-16 triforce was at (0,-16) (D2)
          // still resolve correctly: the D2 case below also accepts y=-16
          // as a back-compat fallback.
          const sc = state.currentScreen;
          // Sprint 36 Item 7: gate the triforce pickup (and its audio) on
          // the room's heart_container being collected. Pre-fix the kid
          // could step onto the triforce immediately on boss-defeat and
          // the fanfare + SFX would fire even though they hadn't yet
          // grabbed the heart container — playtest flagged this as
          // a "horrible" abrupt-audio bug. Now: while a heart_container
          // remains uncollected in the same room, the triforce stays on
          // the floor, no audio plays, no warp fires.
          const triforceRoomKey = `${sc.x},${sc.y}`;
          const triforceRoom = state.rooms.get(triforceRoomKey);
          const hcUncollected = triforceRoom?.items.some(
            i => i.type === 'heart_container' && !i.collected,
          ) ?? false;
          if (hcUncollected) {
            item.collected = false;
            // Silent — no SFX, no fanfare, no message. The kid simply
            // walks over the tile until they grab the heart container,
            // then the triforce becomes "real."
            break;
          }
          // Sprint 19 Stream 9: layer the procedural triforce SFX over the
          // canon triforce_fanfare track. The 54-frame messageTimer +
          // pending warp give the fanfare ~0.9s to breathe before the
          // overworld music resumes.
          playTriforceSfx();
          playFanfare('triforce');
          let pieceIdx: number;
          let warp: { screenX: number; screenY: number; spawnX: number; spawnY: number };
          let label: string;
          if (sc.y === -60) {
            // Sprint 26 Item 1: D8 (Lion) Triforce of Lion. Boss at
            // (0,-60); emerge at the D8 overworld entrance (4,-1) col 7
            // row 3 per the sprint spec.
            // Sprint 27-pre.1 Item 1: spawn (7,3) → (4,6) per playtest
            // (matching the D8 cave-back-and-forth update in maps.ts).
            pieceIdx = 7;
            label = 'YOU GOT THE EIGHTH TRIFORCE!\nTHE LION IS YOURS!';
            warp = { screenX: 4, screenY: -1, spawnX: 4 * TILE_SIZE, spawnY: 6 * TILE_SIZE };
          } else if (sc.y === -54) {
            // Sprint 25 Item 3: D7 (Patra) Triforce of Demon. Boss at
            // (0,-54); emerge at the D7 overworld entrance (-4,5) col 7
            // row 3 (one tile south of the cave mouth at col 7 row 2,
            // matching the D1/D2/D3/D4 pattern of "land at the cave mouth
            // approach tile").
            pieceIdx = 6;
            label = 'YOU GOT THE SEVENTH TRIFORCE!\nTHE DEMON IS YOURS!';
            warp = { screenX: -4, screenY: 5, spawnX: 7 * TILE_SIZE, spawnY: 3 * TILE_SIZE };
          } else if (sc.y === -72) {
            // Sprint 31: D6 (Lanmola) Triforce of Dragon. Boss at the new D6
            // boss room (0,-72); emerge at the D6 overworld entrance
            // (-4,-2) col 7 row 5 (one tile south of the cave-mouth at
            // row 4 col 7).
            pieceIdx = 5;
            label = 'YOU GOT THE SIXTH TRIFORCE!\nTHE DRAGON IS YOURS!';
            warp = { screenX: -4, screenY: -2, spawnX: 7 * TILE_SIZE, spawnY: 5 * TILE_SIZE };
          } else if (sc.y === -46) {
            // Sprint 30: D5 (Gohma) Triforce of Lizard. Boss at the new D5
            // boss room (0,-46); emerge at the D5 overworld entrance
            // (-4,-1) col 7 row 4. Replaces the old D5 (sc.y === -40) and
            // the old D6 (Dragon, formerly here at -46) entries.
            // Sprint 36 Item 11: spawn moved row 4 → row 5. Pre-fix the
            // kid landed exactly on the D5 cave-mouth warp tile (col 7
            // row 4) and the next step in any direction re-triggered
            // the warp into D5 — playtest reported a hard "exit / re-
            // enter" loop. Landing one tile south of the cave mouth
            // matches the D2/D3/D4/D6/D7/D8 convention.
            pieceIdx = 4;
            label = 'YOU GOT THE FIFTH TRIFORCE!\nTHE LIZARD IS YOURS!';
            warp = { screenX: -4, screenY: -1, spawnX: 7 * TILE_SIZE, spawnY: 5 * TILE_SIZE };
          } else if (sc.y === -34) {
            // Sprint 23c Item 9: D4 (Gleeok) Triforce of Snake. Boss room
            // is (0,-34); land the kid at (0,5) one tile south of the D4
            // cave mouth. Same emergence pattern as D1/D2/D3.
            // Sprint 28.9.3 hotfix: cave warp moved row 2 → row 4 (PNG
            // archway alignment). Spawn moved row 4 → row 5 so the kid
            // emerges one tile SOUTH of the new warp tile (col 8 row 4
            // is now a warp; landing there would re-trigger D4 entry).
            pieceIdx = 3;
            label = 'YOU GOT THE FOURTH TRIFORCE!\nTHE SNAKE IS YOURS!';
            warp = { screenX: 0, screenY: 5, spawnX: 8 * TILE_SIZE, spawnY: 5 * TILE_SIZE };
          } else if (sc.y === -25) {
            // Sprint 28.6 Item 3: D3 triforce warp gates on fairy bottle
            // ownership. The boss-room seal makes skipping the bottle
            // practically impossible, but this is the explicit safety
            // net — if the seal has an edge case (e.g. a corrupt save
            // where lockedUntilFairyBottle didn't apply on a re-entry),
            // the kid still can't escape D3 without finding the bottle.
            // NOTE: this means the kid can grab the triforce piece (sets
            // triforcePieces[2]) but the warp + fanfare don't fire. They
            // still need to walk to the hidden room, grab the bottle,
            // then come back and step on the triforce again.
            if (!p.triforcePieces[2] && !p.hasFairyBottle) {
              // Don't grant the piece either — leave it on the floor.
              item.collected = false;
              state.activeMessage = 'YOU MUST FIND IT FIRST';
              state.messageTimer = 54;
              break;
            }
            pieceIdx = 2;
            label = 'YOU GOT THE THIRD TRIFORCE!\nTHE MANJI IS YOURS!';
            // Sprint 22.7 Item 4: spawnX 4 → 7 to track the cave-mouth move
            // applied in Sprint 22.5 Item 6 (D3 cave was at col 4, moved to
            // col 7). Pre-fix the kid would land 3 tiles west of the actual
            // cave mouth on (-3,5) — confusing visual after a triforce
            // pickup. Now lands one tile south of the canon mouth.
            // Sprint 27-pre.1 Item 1: spawn (7,3) → (8,4) per playtest
            // (matching the D3 cave-back-and-forth update in maps.ts).
            warp = { screenX: -3, screenY: 5, spawnX: 8 * TILE_SIZE, spawnY: 4 * TILE_SIZE };
          } else if (sc.y === -15 || sc.y === -16) {
            pieceIdx = 1;
            label = 'YOU GOT THE SECOND TRIFORCE!\nTHE MOON IS YOURS!';
            // Sprint 27-pre.1 Item 1: spawn (7,3) → (6,4) per playtest
            // (matching the D2 cave-back-and-forth update in maps.ts).
            warp = { screenX: -2, screenY: 3, spawnX: 6 * TILE_SIZE, spawnY: 4 * TILE_SIZE };
          } else {
            pieceIdx = 0;
            label = 'YOU GOT THE FIRST TRIFORCE!\nTHE EAGLE IS YOURS!';
            // Sprint 27-pre.1 Item 1: spawn (7,3) → (7,4) per playtest
            // (matching the D1 cave-back-and-forth update in maps.ts).
            warp = { screenX: 0, screenY: -1, spawnX: 7 * TILE_SIZE, spawnY: 4 * TILE_SIZE };
          }
          p.triforcePieces[pieceIdx] = true;
          // Sprint 21 Item 2: claiming the D2 triforce arms the Jester
          // initial-spawn deadline 30s in the future. The kid gets a brief
          // grace period before Jester appears and starts hunting.
          if (pieceIdx === 1) {
            state.jesterSpawnDeadline = (state.gameFrame ?? 0) + JESTER_SPAWN_INITIAL_DELAY;
            state.jesterRespawnAt = 0;
          }
          state.activeMessage = label;
          state.messageTimer = 54;
          saveGame(state);
          // Sprint 25 Item 4: win condition. If the kid has now collected all 8
          // canonical Triforce pieces (D1..D8 → indices 0..7), queue a transition
          // to the 'win' phase instead of the dungeon-exit warp. Fanfare still
          // plays for 54 frames before the win screen takes over.
          if (p.triforcePieces.slice(0, 8).every(Boolean)) {
            pendingWinByState.set(state, { framesRemaining: 54 });
          } else {
            pendingWarpByState.set(state, { ...warp, framesRemaining: 54 });
          }
          stopMusic();
          break;
        }
        case 'bomb_pickup':
          p.bombs += 4;
          playItemSfx();
          break;
        case 'boomerang':
          p.hasBoomerang = true;
          playItemSfx();
          state.activeMessage = 'YOU GOT THE BOOMERANG! PRESS B TO USE.';
          state.messageTimer = 45;
          break;
        case 'fire_sword':
          p.hasFireSword = true;
          p.hasSword = true; // fire sword upgrades the basic sword flag
          // Sprint 16 Item 1: any path that grants the fire sword (NPC,
          // floor, shop) flips fireSwordTaken so the gated red_key appears.
          p.fireSwordTaken = true;
          playItemSfx();
          state.activeMessage = 'YOU GOT THE FIRE SWORD!\nSWING TO BURN TREES.';
          state.messageTimer = 54;
          break;
        // Sprint 9 Item 4: ice_boomerang / medium_ice_boomerang pickups
        // removed. The Item types stay in the union for save back-compat
        // but no item spawns them anymore.
        case 'shield_upgrade':
          p.hasShieldUpgrade = true;
          p.hasShield = true;
          playItemSfx();
          state.activeMessage = 'SHIELD UPGRADE!\nBLOCKS ROCKS AND ARROWS.';
          state.messageTimer = 54;
          break;
        case 'shield':
          p.hasShield = true;
          p.hasUpgradedShield = true;
          p.shieldDurability = 10;
          p.shieldMaxDurability = 10;
          playItemSfx();
          state.activeMessage = 'UPGRADED SHIELD! 10 HIT DURABILITY!';
          state.messageTimer = 45;
          break;
        case 'arrow_bundle':
          p.arrows += 10;
          playItemSfx();
          state.activeMessage = 'GOT 10 ARROWS!';
          state.messageTimer = 36;
          break;
        case 'heart_container':
          // Sprint 14 Item 1: +2 maxHealth = one full heart (renderer shows
          // hearts as ceil(maxHealth/2); +1 left a stray half-heart).
          p.maxHealth += 2;
          p.health = p.maxHealth;
          playItemSfx();
          state.activeMessage = 'HEART CONTAINER! MAX HEALTH UP!';
          state.messageTimer = 45;
          break;
        case 'bow':
          // Sprint 2: Bow pickup — fires with key '0'.
          // Sprint 28.5: pickup also grants the kid the starting burst
          // capacity of 3 (was static 5 prior to this sprint). Shops sell
          // +1 upgrades thereafter.
          p.hasBow = true;
          p.bowTaken = true;
          if (p.arrowBurstCapacity === undefined) p.arrowBurstCapacity = 3;
          state.activeMessage = 'YOU GOT THE BOW!\nPRESS 0 TO FIRE.';
          state.messageTimer = 54;
          playItemSfx();
          break;
        case 'map':
        case 'compass': {
          // Sprint 17 Item 9: D2+ dungeons keep the minimap hidden until MAP
          // is picked up; COMPASS adds a blinking red dot at the boss room
          // (only renders when MAP is also active for this dungeon visit).
          // D1 ignores these flags entirely — minimap renders unconditionally.
          playItemSfx();
          const dId = getDungeonId(state.currentScreen.y);
          if (dId && dId !== 'D1') {
            if (item.type === 'map') {
              p.mapPickedUpForDungeon = { ...(p.mapPickedUpForDungeon ?? {}), [dId]: true };
            } else {
              p.compassPickedUpForDungeon = { ...(p.compassPickedUpForDungeon ?? {}), [dId]: true };
            }
          }
          state.activeMessage = item.type === 'map' ? 'GOT THE MAP!' : 'GOT THE COMPASS!';
          state.messageTimer = 36;
          break;
        }
        case 'clock':
          // BUG 7: Clock freezes all enemies for ~1.5s
          { const clockRoom = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
            if (clockRoom) {
              for (const ce of clockRoom.enemies) {
                if (!ce.dead) ce.stunTimer = Math.max(ce.stunTimer, 90);
              }
            }
          }
          state.activeMessage = 'TIME STOPPED!';
          state.messageTimer = 27;
          playItemSfx();
          break;
        case 'raft':
          // Sprint 15a Item 3: raft is auto-use on dock tiles.
          // Sprint 16 Item 3: D3 floor pickup retired in favor of an NPC
          // handoff at (2,-23). This case stays for back-compat.
          p.hasRaft = true;
          p.raftTaken = true;
          state.activeMessage = 'YOU GOT THE RAFT!\nSTEP ON A DOCK TO RIDE.';
          state.messageTimer = 54;
          playItemSfx();
          break;
      }
    }
  }
}

function checkWarpTiles(state: GameState, room: import('./types').Room) {
  if (!room.warps || room.warps.length === 0) {
    warpLockByState.set(state, null);
    return;
  }

  const p = state.player;
  const pcol = Math.round(p.pos.x / TILE_SIZE);
  const prow = Math.round(p.pos.y / TILE_SIZE);
  const activeWarpKey = `${state.currentScreen.x},${state.currentScreen.y}:${pcol},${prow}`;
  const currentLock = warpLockByState.get(state) ?? null;

  const standingOnWarp = room.warps.find(warp => warp.tileCol === pcol && warp.tileRow === prow);
  if (!standingOnWarp) {
    warpLockByState.set(state, null);
    return;
  }

  if (currentLock === activeWarpKey) {
    return;
  }

  // Sprint 22 Item 17: puzzle-box exit gate. The exit warp at the room's
  // CENTER (col 7-8, row 5) only fires when every enemy in the room is
  // dead. Until then, stepping on the warp tile is a no-op (kid keeps
  // walking around). Once cleared, the room's enemies stay dead via the
  // standard mutation tracking — re-entry shows a permanently empty room.
  if (room.puzzleBoxRoom) {
    const anyAlive = room.enemies.some(e => !e.dead);
    if (anyAlive) {
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 18 Stream 1: unbuilt-dungeon entry gate (D4-D9). Fires before
  // any existing D2/D3 toll check. If the kid stands on a cave mouth that
  // points at an unbuilt-dungeon target, show the triforce-aware message
  // and short-circuit — never warp into the stub interior.
  const unbuilt = unbuiltDungeonForTarget(standingOnWarp.targetScreen);
  if (unbuilt) {
    if (!p.triforcePieces[unbuilt.requiredPiece]) {
      state.activeMessage = `NEED TRIFORCE\nOF DUNGEON ${unbuilt.requiredPiece + 1}`;
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    state.activeMessage = unbuilt.isLast
      ? 'ALMOST THERE'
      : 'COME BACK LATER\nWHEN YOU HAVE\nTHE TREASURE';
    state.messageTimer = 72;
    warpLockByState.set(state, activeWarpKey);
    return;
  }

  // Sprint 22.5 Item 8: 5-minute re-entry pass. Paying 50r at a D2+
  // entrance grants `dungeonPassExpiry[id] = Date.now() + 5*60*1000`. While
  // the timestamp is still in the future, the gate skips the rupee charge
  // entirely. After the window expires the gate re-asks for 50r as before.
  // D1 (no fee) is unaffected. Encoded once via this helper so all three
  // entrance branches share the rule.
  const DUNGEON_PASS_MS = 5 * 60 * 1000;
  function tryUseOrPayDungeonPass(id: 'd2' | 'd3' | 'd4' | 'd5' | 'd6' | 'd7' | 'd8'): boolean {
    const expiry = p.dungeonPassExpiry?.[id] ?? 0;
    if (Date.now() < expiry) return true; // pass active — free entry
    if (p.rupees < 50) return false;
    p.rupees -= 50;
    p.dungeonPassExpiry = { ...(p.dungeonPassExpiry ?? {}), [id]: Date.now() + DUNGEON_PASS_MS };
    playRupeeSfx();
    return true;
  }

  // Dungeon 2 "The Moon" entrance gate — two-stage check, no math gate.
  // 1. Need Dungeon 1 triforce piece. 2. 50-rupee toll charged on EVERY
  //    entry per Sprint 8 Item 11, EXCEPT during an active 5-min pass
  //    (Sprint 22.5 Item 8) — die / exit / re-enter within 5 minutes is
  //    free.
  if (standingOnWarp.targetScreen.x === 0 && standingOnWarp.targetScreen.y === -10) {
    if (!p.triforcePieces[0]) {
      state.activeMessage = 'YOU NEED THE TRIFORCE\nOF DUNGEON 1 FIRST!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    if (!tryUseOrPayDungeonPass('d2')) {
      state.activeMessage = 'YOU NEED 50 RUPEES\nTO ENTER THE MOON!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 15a Item 2: Dungeon 3 entrance gate. Same shape as D2 — Moon
  // triforce required (triforcePieces[1]) + 50-rupee toll on every entry,
  // honoring the Sprint 22.5 Item 8 5-min pass.
  if (standingOnWarp.targetScreen.x === 0 && standingOnWarp.targetScreen.y === -18) {
    if (!p.triforcePieces[1]) {
      state.activeMessage = 'NEED TRIFORCE OF MOON';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    if (!tryUseOrPayDungeonPass('d3')) {
      state.activeMessage = 'YOU NEED 50 RUPEES\nTO ENTER DUNGEON 3!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 23a Item 2: Dungeon 4 entrance gate. Same shape as D2/D3 —
  // Manji triforce (D3 reward, triforcePieces[2]) required + 50-rupee toll
  // honoring the Sprint 22.5 Item 8 5-min pass.
  if (standingOnWarp.targetScreen.x === 0 && standingOnWarp.targetScreen.y === -28) {
    if (!p.triforcePieces[2]) {
      state.activeMessage = 'NEED TRIFORCE OF MANJI';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    if (!tryUseOrPayDungeonPass('d4')) {
      state.activeMessage = 'YOU NEED 50 RUPEES\nTO ENTER DUNGEON 4!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 25 Item 1: Dungeon 5 (Lizard) entrance gate. Requires triforcePieces[3]
  // (D4 Snake) + 50-rupee toll, with 5-min pass via tryUseOrPayDungeonPass('d5').
  if (standingOnWarp.targetScreen.x === 0 && standingOnWarp.targetScreen.y === -35) {
    if (!p.triforcePieces[3]) {
      state.activeMessage = 'NEED TRIFORCE OF SNAKE';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    if (!tryUseOrPayDungeonPass('d5')) {
      state.activeMessage = 'YOU NEED 50 RUPEES\nTO ENTER DUNGEON 5!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 31: Dungeon 6 (Dragon) entrance gate. Requires triforcePieces[4]
  // (D5 Lizard / Gohma) + 50-rupee toll. New D6 lives at y=-61..-72 (Sprint 30
  // emptied -41..-46 by absorbing it into the new D5; Sprint 31 places D6
  // south of the existing D7/D8 band so neither dungeon is disturbed).
  if (standingOnWarp.targetScreen.x === 0 && standingOnWarp.targetScreen.y === -61) {
    if (!p.triforcePieces[4]) {
      state.activeMessage = 'NEED TRIFORCE OF LIZARD';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    if (!tryUseOrPayDungeonPass('d6')) {
      state.activeMessage = 'YOU NEED 50 RUPEES\nTO ENTER DUNGEON 6!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 25 Item 3: Dungeon 7 (Demon) entrance gate. Requires triforcePieces[5]
  // (D6 Dragon) + 50-rupee toll.
  if (standingOnWarp.targetScreen.x === 0 && standingOnWarp.targetScreen.y === -47) {
    if (!p.triforcePieces[5]) {
      state.activeMessage = 'NEED TRIFORCE OF DRAGON';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    if (!tryUseOrPayDungeonPass('d7')) {
      state.activeMessage = 'YOU NEED 50 RUPEES\nTO ENTER DUNGEON 7!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 26 Item 1: Dungeon 8 (Lion) entrance gate. Requires triforcePieces[6]
  // (D7 Demon) + 50-rupee toll.
  if (standingOnWarp.targetScreen.x === 0 && standingOnWarp.targetScreen.y === -55) {
    if (!p.triforcePieces[6]) {
      state.activeMessage = 'NEED TRIFORCE OF DEMON';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
    if (!tryUseOrPayDungeonPass('d8')) {
      state.activeMessage = 'YOU NEED 50 RUPEES\nTO ENTER DUNGEON 8!';
      state.messageTimer = 54;
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  // Sprint 3: math gate on caves and shops (excludes D1, D2, schools).
  // Only kicks in once the player has visited the math school. Each gate is
  // remembered as passed for the rest of the session so caves don't re-ask.
  if (isGateableTarget(standingOnWarp.targetScreen) && p.knowsNumberBonds &&
      !shouldDropMathGate(standingOnWarp.targetScreen, p)) {
    const gates = passedGatesByState.get(state) ?? new Set<string>();
    const gateKey = `${standingOnWarp.targetScreen.x},${standingOnWarp.targetScreen.y}`;
    if (!gates.has(gateKey)) {
      // Trigger gate encounter, defer the warp to encounter resolution.
      // passedGates is added only on a CORRECT answer (in finalizeEncounter).
      // Wrong answer: encounter clears, warpLock stays until player steps off the tile.
      state.encounter = makeEncounter('math', 'gate', {
        pendingWarp: {
          screenX: standingOnWarp.targetScreen.x,
          screenY: standingOnWarp.targetScreen.y,
          spawnX: standingOnWarp.spawnX,
          spawnY: standingOnWarp.spawnY,
        },
      });
      warpLockByState.set(state, activeWarpKey);
      return;
    }
  }

  const fromScreen = { x: state.currentScreen.x, y: state.currentScreen.y };
  state.currentScreen = { x: standingOnWarp.targetScreen.x, y: standingOnWarp.targetScreen.y };
  p.pos.x = standingOnWarp.spawnX;
  p.pos.y = standingOnWarp.spawnY;
  state.projectiles = [];
  state.bombs = [];
  state.boomerang = null;
  // Sprint 15a Item 3: a warp/screen change cancels any active raft ride.
  // Sprint 22.6: clear canonical raft state too.
  state.raftRide = null;
  p.ridingRaft = null;
  restoreRefillableBricks(state);

  // Sprint 28.9.5 hotfix: belt-and-suspenders D2 red_key respawn. If the kid
  // re-enters D2 from outside (overworld → any D2 screen, y in [-16, -10])
  // without hasRedKey, strip the (-1,-13) red_key entry from the live room's
  // collected mark. Path A (regenerateUnless) already covers visibility, but
  // this path also clears the persisted save flag on the next autosave so a
  // future regression that drops hasRedKey via an unknown path can't soft-
  // lock the kid out of D2.
  {
    const tY = state.currentScreen.y;
    const fY = fromScreen.y;
    const enteringD2 = tY <= -10 && tY >= -16;
    const fromOutsideD2 = !(fY <= -10 && fY >= -16);
    if (enteringD2 && fromOutsideD2 && !p.hasRedKey) {
      const bowRoom = state.rooms.get('-1,-13');
      if (bowRoom) {
        for (const it of bowRoom.items) {
          if (it.type === 'red_key' && it.collected) {
            it.collected = false;
          }
        }
      }
    }
  }
  // Sprint 13 Item 3: despawn monster if the warp target is a no-spawn room
  // (boss, dungeon entrance, school). Otherwise it persists and
  // respawnMathMonsterAfterScreenChange will reposition it.
  // Sprint 17 Item 5: also despawn silently when warping into a cave or shop —
  // those have their own math gate, so doubling up would be punitive. Fairy
  // rooms / non-gateable warps still keep the monster (it follows the player).
  if (state.mathMonster) {
    const ts2 = standingOnWarp.targetScreen;
    const targetRoom = state.rooms.get(`${ts2.x},${ts2.y}`);
    const goingToGated = isGateableTarget(ts2);
    if (!targetRoom || !canSpawnMathMonsterAt(ts2.x, ts2.y, targetRoom) || goingToGated) {
      state.mathMonster = null;
    }
  }

  // Sprint 21 Item 2: Jester follows the player through warps too. He's
  // anchored to the kid himself, not the screen — overworld → dungeon →
  // cave → shop, all maintain the chase. Reposition on the entry edge
  // so he doesn't immediately overlap the kid.
  if (state.jester) {
    state.jester.screenX = state.currentScreen.x;
    state.jester.screenY = state.currentScreen.y;
    respawnJesterAfterScreenChange(state);
  }

  // Sprint 3: walking into a school interior triggers the lesson encounter.
  // (0,200) = math school, (0,201) = spelling school.
  // First-time visit unlocks the corresponding flag; later visits are practice.
  const ts = standingOnWarp.targetScreen;
  if (ts.x === 0 && (ts.y === 200 || ts.y === 201)) {
    const subject: 'math' | 'spelling' = ts.y === 200 ? 'math' : 'spelling';
    state.encounter = makeEncounter(subject, 'school');
    if (subject === 'math') p.knowsNumberBonds = true;
    else p.knowsSpelling = true;
    saveGame(state);
  }

  // If exiting an interior (cave y>=1, school y>=200, dungeon y<=-2, or the
  // early shop at -2,0) to the overworld (-1 <= y <= 0), trigger walk-out
  // animation and force Link to face south. Hotfix BUG 4 added the early-shop
  // case after converting that interior from edge-exit to warp; many caves
  // default to roomType 'overworld' in maps.ts so a roomType-based check
  // regresses the emerge animation for those.
  const targetY = standingOnWarp.targetScreen.y;
  const targetIsOverworld = targetY >= -1 && targetY <= 0;
  const fromIsInterior = fromScreen.y >= 1 || fromScreen.y <= -2 ||
                         (fromScreen.x === -2 && fromScreen.y === 0);
  const toOverworld = targetIsOverworld && fromIsInterior;
  if (toOverworld) {
    const emergeStartY = p.pos.y - TILE_SIZE;
    state.warpEmerge = { active: true, startY: emergeStartY, endY: p.pos.y, progress: 0 };
    p.pos.y = emergeStartY;
    p.direction = 'down';
    // Continue-safety-fix: full dungeon exit resets the per-visit mutation
    // tracking. Doors will re-lock and bombable walls will re-form on
    // re-entry. Within-the-dungeon screen transitions don't clear.
    if (fromScreen.y <= -2) {
      clearDungeonMutations(state);
    }
    // Sprint 34 Item 4: post-boss key strip. Voluntary stair-out only
    // strips keys if the kid had already beaten the dungeon's boss
    // (triforcePieces[N] is true). Mid-dungeon stair-outs preserve keys
    // so the kid can come back and resume with what they had — replaces
    // the Sprint 22 Item 14 always-reset, which over-cleared mid-dungeon
    // exits and under-covered post-boss exits whose overworld y wasn't
    // in [-1, 0].
    maybeStripDungeonKeysOnExit(
      state,
      fromScreen.x, fromScreen.y,
      standingOnWarp.targetScreen.x, standingOnWarp.targetScreen.y,
    );
  }

  const destinationCol = Math.round(p.pos.x / TILE_SIZE);
  const destinationRow = Math.round(p.pos.y / TILE_SIZE);
  warpLockByState.set(state, `${state.currentScreen.x},${state.currentScreen.y}:${destinationCol},${destinationRow}`);
  playScreenTransitionSfx();
}

// Pre-sword: only allow these screens (start + 1 screen in each direction + cave)
const PRE_SWORD_ALLOWED = new Set([
  '0,0', '0,-1', '1,0', '-1,0', '0,2', '0,1'
]);

export function isExitBlocked(state: GameState, dir: Direction): boolean {
  if (state.player.hasSword) return false;
  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  if (!room || !room.exits[dir]) return false;
  const exit = room.exits[dir]!;
  return !PRE_SWORD_ALLOWED.has(`${exit.screenX},${exit.screenY}`);
}

function checkScreenTransition(state: GameState, room: import('./types').Room) {
  const p = state.player;
  const maxX = (SCREEN_COLS - 1) * TILE_SIZE;
  const maxY = (SCREEN_ROWS - 1) * TILE_SIZE;

  let dir: Direction | null = null;
  if (p.pos.x < 0) dir = 'left';
  else if (p.pos.x > maxX) dir = 'right';
  else if (p.pos.y < 0) dir = 'up';
  else if (p.pos.y > maxY) dir = 'down';

  if (dir && room.exits[dir]) {
    // Sprint 28.6 Item 3: D3 boss-room seal. Once Manhandla is defeated
    // and the bottle isn't yet found, exits leading OUT of the D3
    // boss-area cluster (y = -25) are sealed until pickup. Derived
    // (not flag) so the seal survives save/respawn — the boss stays
    // dead via the dungeon-mutation tracking, and hasFairyBottle
    // persists in SaveData.
    // Sprint 28.7 Item 15B: scrolls within y = -25 (i.e. into the
    // (1, -25) hidden bottle room) are ALLOWED — only escapes leave
    // the cluster (down to (0, -24)). This lets the kid find the
    // bottle without breaking the seal.
    const inD3BossArea = state.currentScreen.x === 0 && state.currentScreen.y === -25;
    const target = room.exits[dir]!;
    const targetWithinD3BossArea = target.screenY === -25;
    const sealActive = inD3BossArea && !!room.boss?.dead && !p.hasFairyBottle && !targetWithinD3BossArea;
    if (sealActive) {
      switch (dir) {
        case 'left': p.pos.x = 0; break;
        case 'right': p.pos.x = maxX; break;
        case 'up': p.pos.y = 0; break;
        case 'down': p.pos.y = maxY; break;
      }
      // First attempt: show the cue. Subsequent attempts: silent block.
      if (!p.seenD3SealMessage) {
        p.seenD3SealMessage = true;
        state.activeMessage = 'YOU MUST FIND IT FIRST';
        state.messageTimer = 54;
      }
      return;
    }
    // Block if pre-sword boundary
    if (isExitBlocked(state, dir)) {
      // Push player back & clamp
      switch (dir) {
        case 'left': p.pos.x = 0; break;
        case 'right': p.pos.x = maxX; break;
        case 'up': p.pos.y = 0; break;
        case 'down': p.pos.y = maxY; break;
      }
      return;
    }

    // Sprint 17 Item 5: Math Monster evasion lock. If a monster is alive while
    // the player tries to leave via an edge transition, fire the encounter on
    // the CURRENT screen and block the transition until it resolves. Edges
    // never lead into caves/shops/schools (those are warp-only), so no
    // exception path is needed here.
    if (state.mathMonster) {
      const m = state.mathMonster;
      state.encounter = makeEncounter('math', 'monster', {
        monsterPos: { x: m.pos.x, y: m.pos.y },
      });
      state.mathMonster = null;
      switch (dir) {
        case 'left': p.pos.x = 0; break;
        case 'right': p.pos.x = maxX; break;
        case 'up': p.pos.y = 0; break;
        case 'down': p.pos.y = maxY; break;
      }
      return;
    }

    const exit = room.exits[dir]!;
    const prevScreen = { x: state.currentScreen.x, y: state.currentScreen.y };
    state.currentScreen = { x: exit.screenX, y: exit.screenY };
    // Sprint 34 Item 4: post-boss key strip on edge-walk exit too. No
    // current dungeon entrance room scrolls south to overworld (all use
    // stair warps), but a future dungeon could; covering here keeps the
    // rule consistent regardless of exit method.
    maybeStripDungeonKeysOnExit(state, prevScreen.x, prevScreen.y, exit.screenX, exit.screenY);
    state.projectiles = [];
    state.bombs = [];
    state.boomerang = null;
    // Sprint 15a Item 3: edge-scroll out of a screen also cancels any raft ride.
    // Sprint 22.6: clear canonical raft state too.
    state.raftRide = null;
    p.ridingRaft = null;
    // Sprint 27-pre.1 Item 7: refillable bombable bricks regenerate on every
    // screen entry. Walks the destination room's snapshotted brick cells and
    // restores tile 23 unconditionally — covers the case where the kid bombed
    // a brick last visit (now floor 6) AND the case where the brick was
    // never touched (still 23, no-op).
    restoreRefillableBricks(state);
    playScreenTransitionSfx();

    // Start scroll transition
    state.screenTransition = { active: true, direction: dir, progress: 0, prevScreen };

    // Reposition player on opposite side
    switch (dir) {
      case 'left': p.pos.x = maxX - 2; break;
      case 'right': p.pos.x = 2; break;
      case 'up': p.pos.y = maxY - 2; break;
      case 'down': p.pos.y = 2; break;
    }

    // Sprint 8 Item 4: track which edge the player just entered through, then
    // respawn the Math Monster on that same edge so it chases from behind.
    // Player walked OFF in `dir`, so they ENTER the new screen from the
    // opposite-side edge; the monster spawns on that edge to "follow" them.
    const opposite: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
    state.lastScreenEntryDir = opposite[dir];
    if (state.mathMonster) respawnMathMonsterAfterScreenChange(state);
    // Sprint 21 Item 2: Jester follows the player across edge transitions,
    // respawning on the entry edge of the new screen.
    if (state.jester) respawnJesterAfterScreenChange(state);
  } else {
    // Clamp within screen
    p.pos.x = Math.max(0, Math.min(p.pos.x, maxX));
    p.pos.y = Math.max(0, Math.min(p.pos.y, maxY));
  }
}

/** Check if a projectile is coming from the direction the player faces (frontal block) */
function isProjectileFrontal(projDir: Direction, playerDir: Direction): boolean {
  // Player blocks projectiles coming FROM the direction they're facing
  const opposites: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
  return projDir === opposites[playerDir];
}

// Sprint 23c Item 8: same shape as damageManhandlaHead but for Gleeok.
// On last-head death, flip gleeokPhase 'active' → 'dying' so the 90-frame
// collapse animation runs from updateBoss before handleBossDefeat fires.
// Returns true if a head was hit so the caller can swallow projectile /
// bomb side-effects (e.g., projectile despawn).
function damageGleeokHead(
  state: GameState,
  room: import('./types').Room,
  b: import('./types').Boss,
  x: number, y: number, w: number, h: number,
  dmg: number,
): boolean {
  if (!b.heads) return false;
  for (const head of b.heads) {
    if (head.dead) continue;
    const hx = b.pos.x + head.offsetX;
    const hy = b.pos.y + head.offsetY;
    if (rectsOverlap(x, y, w, h, hx, hy, 16, 16)) {
      head.health -= dmg;
      if (head.health <= 0) {
        head.health = 0;
        head.dead = true;
        playEnemyDieSfx();
      } else {
        playHitSfx();
      }
      b.hurtTimer = 15;
      b.health = b.heads.reduce((s, hd) => s + Math.max(0, hd.health), 0);
      const allHeadsDead = b.heads.every((hd) => hd.dead);
      if (allHeadsDead && b.gleeokPhase === 'active') {
        b.gleeokPhase = 'dying';
        b.gleeokDyingTimer = 0;
      }
      // Defensive: if the kid manages to drop b.health to 0 some other way
      // (e.g., a future bomb path that deducts directly), still trigger
      // defeat so the boss doesn't get stuck mid-life.
      if (b.health <= 0 && b.gleeokPhase !== 'dying' && b.gleeokPhase !== 'dead') {
        b.gleeokPhase = 'dying';
        b.gleeokDyingTimer = 0;
      }
      void room; // currently unused; kept for parity with damageManhandlaHead
      return true;
    }
  }
  return false;
}

// Sprint 15b Item 1: apply damage to a Manhandla head whose hitbox overlaps
// the (x,y,w,h) attack rect. Returns true if a head was hit. Aggregates
// boss.health from per-head HP and triggers handleBossDefeat on full kill.
function damageManhandlaHead(
  state: GameState,
  room: import('./types').Room,
  b: import('./types').Boss,
  x: number, y: number, w: number, h: number,
  dmg: number,
): boolean {
  if (!b.heads) return false;
  for (const head of b.heads) {
    if (head.dead) continue;
    const hx = b.pos.x + head.offsetX;
    const hy = b.pos.y + head.offsetY;
    if (rectsOverlap(x, y, w, h, hx, hy, 16, 16)) {
      head.health -= dmg;
      if (head.health <= 0) {
        head.health = 0;
        head.dead = true;
      }
      b.hurtTimer = 15;
      playHitSfx();
      b.health = b.heads.reduce((s, hd) => s + Math.max(0, hd.health), 0);
      if (b.health <= 0) handleBossDefeat(state, room);
      return true;
    }
  }
  return false;
}

function handleBossDefeat(state: GameState, room: import('./types').Room) {
  const b = room.boss;
  if (!b || b.dead) return;
  b.dead = true;
  b.health = 0;
  playEnemyDieSfx();
  startMusic('dungeon');

  if (b.type === 'dodongo') {
    // Unlock R8 north door (tile coords 0,7 and 0,8 may be L from nLocked
    // — turn to floor). The (0,-16) alcove is now empty (Sprint 16 Item 4
    // moved the pre-placed triforce here). Door still opens for parity with
    // canon NES behavior so kid can confirm the path north is clear.
    const screenKey = `${state.currentScreen.x},${state.currentScreen.y}`;
    for (const col of [7, 8]) {
      if (room.tiles[0]?.[col] === 9) {
        room.tiles[0][col] = 6 as TileType;
        recordTileMutation(state, screenKey, 0, col, 6);
      }
      if (room.tiles[1]?.[col] === 9) {
        room.tiles[1][col] = 6 as TileType;
        recordTileMutation(state, screenKey, 1, col, 6);
      }
    }
    // Sprint 16 Item 4: spawn the D2 triforce in the boss room (parity with
    // D1/D3 — every dungeon now drops its piece on boss defeat).
    room.items.push({
      type: 'triforce',
      pos: { x: b.pos.x + b.width / 2 - 8, y: b.pos.y + b.height / 2 - 8 },
      width: 16, height: 16, collected: false,
    });
    state.activeMessage = 'DODONGO DEFEATED!\nCLAIM THE TRIFORCE!';
    state.messageTimer = 54;
    return;
  }

  if (b.type === 'manhandla') {
    // Sprint 15b Items 2 + 3: Manhandla defeat. Spawn the D3 triforce
    // piece in the boss room (canon places it in a separate room north
    // of the boss; we follow D1's "drop in same room" pattern for
    // simplicity and to avoid an extra Manji room). Body bounding box
    // center keeps the pickup centered.
    room.items.push({
      type: 'triforce',
      pos: { x: b.pos.x + b.width / 2 - 8, y: b.pos.y + b.height / 2 - 8 },
      width: 16, height: 16, collected: false,
    });
    // Sprint 28.6 Item 3: D3 boss death seals the room until the kid
    // finds the fairy bottle. Drop a 4-bomb pickup at the boss's death
    // position so the kid has bombs to start on the multi-hit wall, AND
    // spawn a wise-man NPC at a deliberate location with the locked-in
    // hint. The room.lockedUntilFairyBottle flag gates exit transitions
    // (engine reads it in checkScreenTransition / checkWarpTiles). Skip
    // the seal entirely if the kid already has the bottle from a prior
    // visit — they don't need to re-do the tutorial.
    if (!state.player.hasFairyBottle) {
      room.items.push({
        type: 'bomb_pickup',
        pos: { x: b.pos.x + b.width / 2 - 8, y: b.pos.y + b.height / 2 - 8 + 16 },
        width: 16, height: 16, collected: false,
      });
      // Wise-man NPC — deliberate placement at col 7 row 8 (south-center
      // of the arena, away from the triforce + bomb pickup at the boss's
      // death position around the room center). One-time spawn: only
      // pushed if no NPC at this exact tile already exists (idempotent
      // across re-entries).
      const npcAlreadyHere = room.npcs.some(
        n => n.pos.x === 7 * TILE_SIZE && n.pos.y === 8 * TILE_SIZE
      );
      if (!npcAlreadyHere) {
        room.npcs.push({
          type: 'old_man',
          pos: { x: 7 * TILE_SIZE, y: 8 * TILE_SIZE },
          width: 16, height: 16,
          message: 'YOU MUST FIND IT FIRST.',
          given: false,
        });
      }
      room.lockedUntilFairyBottle = true;
    }
    state.activeMessage = 'MANHANDLA SLAIN!\nCLAIM THE TRIFORCE!';
    state.messageTimer = 54;
    return;
  }

  if (b.type === 'gleeok') {
    // Sprint 23c Item 9: Gleeok defeat. Drop the Triforce of Snake (D4
    // piece, triforcePieces[3]) at the room CENTER — the body lives at
    // the top of the room (row 2), so a center-of-body offset would
    // place the pickup near the north wall and the kid would have a
    // long walk back. Center of the room (col 7-8, row 5) reads as the
    // arena focal point.
    const cx = (SCREEN_COLS / 2) * TILE_SIZE - 8;
    const cy = (SCREEN_ROWS / 2) * TILE_SIZE - 8;
    room.items.push({
      type: 'triforce',
      pos: { x: cx, y: cy },
      width: 16, height: 16, collected: false,
    });
    state.activeMessage = 'GLEEOK FALLS!\nCLAIM THE TRIFORCE!';
    state.messageTimer = 54;
    return;
  }

  // Sprint 25 Items 1-3: D5/D6/D7 bosses (Gohma/Lanmola/Patra). Triforce
  // drops at room center; pickup routing in the 'triforce' case below
  // resolves screen y → pieceIdx (D5 y=-40 → idx 4, D6 y=-46 → idx 5,
  // D7 y=-54 → idx 6).
  // Sprint 26 Item 1: D8 boss (Lion) joins the same room-center drop pattern.
  // Routing key: y=-60 → idx 7.
  if (b.type === 'gohma' || b.type === 'lanmola' || b.type === 'patra' || b.type === 'lion') {
    const cx = (SCREEN_COLS / 2) * TILE_SIZE - 8;
    const cy = (SCREEN_ROWS / 2) * TILE_SIZE - 8;
    room.items.push({
      type: 'triforce',
      pos: { x: cx, y: cy },
      width: 16, height: 16, collected: false,
    });
    const label =
      b.type === 'gohma'   ? 'GOHMA SLAIN!\nCLAIM THE TRIFORCE!'
    : b.type === 'lanmola' ? 'LANMOLA FELLED!\nCLAIM THE TRIFORCE!'
    : b.type === 'patra'   ? 'PATRA SCATTERS!\nCLAIM THE TRIFORCE!'
    :                        'LION ROARS NO MORE!\nCLAIM THE TRIFORCE!';
    state.activeMessage = label;
    state.messageTimer = 54;
    return;
  }

  // Default (Aquamentus and friends): drop triforce piece for classic "grab it to win" flow
  room.items.push({
    type: 'triforce',
    pos: { x: b.pos.x + b.width / 2 - 8, y: b.pos.y + b.height / 2 - 8 },
    width: 16, height: 16, collected: false,
  });
  state.activeMessage = 'THE BEAST IS SLAIN! CLAIM THE TRIFORCE!';
  state.messageTimer = 54;
}

// Sprint 28.6 Item 3: anti-soft-lock bomb replenish for the D3 sealed
// boss room. While the kid is in the D3 boss room AND the bottle is not
// found yet, ensure a 4-bomb pickup is always available when the kid
// hits 0 bombs. Only spawns one replacement at a time (waits for the kid
// to grab the existing pickup before queuing another). Cheap: room-id +
// flag + bomb-count check, no per-frame allocations.
function maybeReplenishBombs(
  state: GameState,
  room: import('./types').Room,
): void {
  const p = state.player;
  if (p.hasFairyBottle) return;
  if (state.currentScreen.x !== 0 || state.currentScreen.y !== -25) return;
  // Boss must be dead — the kid can't have softlocked otherwise (Manhandla
  // is still alive and giving them a fight, the seal hasn't engaged).
  if (!room.boss?.dead) return;
  if (p.bombs > 0) return;
  // Already a live (un-collected) bomb pickup waiting? Don't double-spawn.
  const hasPendingBombPickup = room.items.some(
    it => it.type === 'bomb_pickup' && !it.collected,
  );
  if (hasPendingBombPickup) return;
  // Drop at the boss room center — same place handleBossDefeat seeded the
  // first 4-bomb pickup. Manhandla's body sits roughly at room center,
  // so this places the replenish on the kid's expected return path.
  const cx = (SCREEN_COLS / 2) * TILE_SIZE - 8;
  const cy = (SCREEN_ROWS / 2) * TILE_SIZE - 8 + 16;
  room.items.push({
    type: 'bomb_pickup',
    pos: { x: cx, y: cy },
    width: 16, height: 16, collected: false,
  });
}

// Sprint 27.6 + 27.7: shield tier constants. Durability is the cap on
// absorbed damage before the shield breaks. facing/offAxis are the % of
// incoming damage absorbed when the kid is/isn't facing the source
// within ±45° (offAxis is half of facing per the design spec). Wood is
// starter tier; mirror is endgame. All three block the same projectile
// types Sprint 5 blocked (Octorok rocks, Moblin arrows); magic + mirror
// also block Wizzrobe magic, Lynel beams, and Gleeok shots (parity with
// the legacy hasBigShield); none block boss_fireball.
type ShieldTier = 'wood' | 'magic' | 'mirror';
const SHIELD_DURABILITY_MAX: Record<ShieldTier, number> = { wood: 20, magic: 40, mirror: 80 };
const SHIELD_REDUCTION_FACING: Record<ShieldTier, number> = { wood: 0.10, magic: 0.15, mirror: 0.25 };
const SHIELD_REDUCTION_OFFAXIS: Record<ShieldTier, number> = { wood: 0.05, magic: 0.075, mirror: 0.125 };
const SHIELD_TIER_RANK: Record<ShieldTier, number> = { wood: 1, magic: 2, mirror: 3 };

// Sprint 27.7: mirror the equipped tier's block capability into the
// legacy hasSmallShield / hasBigShield flags so the existing
// projectile-block branch (Sprint 22 Item 20) continues to fire
// correctly without a parallel branch. hasShield drives the HUD
// shield-icon visibility.
function syncLegacyShieldFlags(p: Player): void {
  const tier = p.shield_tier ?? null;
  p.hasShield = tier !== null;
  p.hasSmallShield = tier !== null;
  p.hasBigShield = tier === 'magic' || tier === 'mirror';
  p.hasUpgradedShield = tier === 'mirror';
}

// Sprint 27.7: drain durability from the equipped shield by `amount`
// (the absorbed-damage value, ≥1 by caller). If durability hits 0,
// the shield breaks permanently — kid owns nothing until they re-buy.
// Returns absorbed value for telemetry / SFX.
function drainEquippedShield(state: GameState, amount: number): number {
  const p = state.player;
  const tier = p.shield_tier ?? null;
  if (!tier || amount <= 0) return 0;
  const cur = p.shield_durability ?? 0;
  const next = cur - amount;
  p.shield_durability = Math.max(0, next);
  if (next <= 0) {
    const brokenTier = tier;
    p.shield_tier = null;
    p.shield_durability = 0;
    syncLegacyShieldFlags(p);
    state.activeMessage = `${brokenTier.toUpperCase()} SHIELD BROKE!`;
    state.messageTimer = 54;
  }
  return amount;
}

// Sprint 27.6: apply the equipped shield's damage reduction to incoming
// damage. Returns { damage, absorbed } where damage is the post-reduction
// value to subtract from health, and absorbed is the durability cost.
// Reduction = facing% (within ±45° of source) or offAxis% (= facing/2).
// Absorbed rounds UP so a 1-hp hit always drains ≥1 durability when a
// shield is equipped (otherwise wood at 10% on a 1hp hit would be 0,
// which would let the kid coast indefinitely on a free 10% reduction).
function applyShieldReduction(
  state: GameState,
  damage: number,
  fromDirection?: Direction,
): { damage: number; absorbed: number } {
  const p = state.player;
  const tier = p.shield_tier ?? null;
  if (!tier || damage <= 0) return { damage, absorbed: 0 };
  const facing = fromDirection ? isProjectileFrontal(fromDirection, p.direction) : false;
  const pct = facing ? SHIELD_REDUCTION_FACING[tier] : SHIELD_REDUCTION_OFFAXIS[tier];
  const absorbed = Math.min(damage, Math.ceil(damage * pct));
  drainEquippedShield(state, absorbed);
  return { damage: damage - absorbed, absorbed };
}

function damagePlayer(state: GameState, damageAmount = 1, fromDirection?: Direction) {
  const p = state.player;
  // Pre-sword invincibility: take no damage but still get knockback
  if (!p.hasSword) {
    damageAmount = 0;
  }
  // Sprint 35 Items 3+4: rings use a damage CAP model (replaces the legacy
  // Sprint 9 Item 7 "halve damage" rule). Cleaner than fractional halving
  // because half-heart math always rounds and stacking gets murky. Each
  // ring caps any single incoming hit:
  //   red_ring  — cap at 3 half-hearts (1.5 hearts)
  //   blue_ring — cap at 2 half-hearts (1 heart)
  // When both are owned, blue's stricter cap wins (no additive stacking).
  // Pre-sword zero-damage path stays zero.
  if (damageAmount > 0) {
    if (p.hasBlueRing)      damageAmount = Math.min(damageAmount, 2);
    else if (p.hasRedRing)  damageAmount = Math.min(damageAmount, 3);
  }
  // Sprint 27.6: equipped shield absorbs a % of damage and drains its
  // durability by the absorbed amount. Shield breaks at 0 durability.
  // Order: post-Blue-Ring so the shield only absorbs what the ring
  // didn't already halve.
  if (damageAmount > 0) {
    const reduced = applyShieldReduction(state, damageAmount, fromDirection);
    damageAmount = reduced.damage;
  }
  p.health -= damageAmount;
  p.invincible = true;
  p.invincibleTimer = INVINCIBLE_DURATION;
  playDamageSfx();

  // NES Zelda: knockback player away from damage source
  if (fromDirection) {
    const kbDir: Record<Direction, { dx: number; dy: number }> = {
      up: { dx: 0, dy: 1 },    // hit from above, push down
      down: { dx: 0, dy: -1 }, // hit from below, push up
      left: { dx: 1, dy: 0 },  // hit from left, push right
      right: { dx: -1, dy: 0 },
    };
    p.knockback = { ...kbDir[fromDirection], timer: KNOCKBACK_FRAMES };
  } else {
    // Infer knockback direction from player facing
    const opposites: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
    const pushDir = opposites[p.direction];
    const kbDir: Record<Direction, { dx: number; dy: number }> = {
      up: { dx: 0, dy: -1 },
      down: { dx: 0, dy: 1 },
      left: { dx: -1, dy: 0 },
      right: { dx: 1, dy: 0 },
    };
    p.knockback = { ...kbDir[pushDir], timer: KNOCKBACK_FRAMES };
  }

  if (p.health <= 0) {
    p.knockback = null;
    // Sprint 28.6 Item 3 + Sprint 35 Item 7: fairy bottle auto-revive,
    // now consuming bottles in order — bottle 1 first, then bottle 2 if
    // owned. The kid revives once per stored fairy; running out triggers
    // gameover the same as the original single-bottle path. Skip if the
    // kid is dying via the Jester (Block Math Room takes precedence —
    // death penalty stays a teaching moment, can't be skipped with a
    // stored fairy).
    if (!jesterDamageNext) {
      if (p.hasFairyBottle && p.fairyBottleHasFairy) {
        p.health = p.maxHealth;
        p.fairyBottleHasFairy = false;
        p.invincible = true;
        p.invincibleTimer = INVINCIBLE_DURATION;
        playItemSfx();
        state.activeMessage = 'A STORED FAIRY SAVED YOU!';
        state.messageTimer = 54;
        return;
      }
      if (p.hasSecondFairyBottle && p.secondFairyBottleHasFairy) {
        p.health = p.maxHealth;
        p.secondFairyBottleHasFairy = false;
        p.invincible = true;
        p.invincibleTimer = INVINCIBLE_DURATION;
        playItemSfx();
        state.activeMessage = 'A STORED FAIRY SAVED YOU!';
        state.messageTimer = 54;
        return;
      }
    }
    // Sprint 21 Item 5: a fatal Jester contact hit launches Block Math Room
    // INSTEAD of the normal gameover screen. jesterDamageNext is set true by
    // updateJester just before calling damagePlayer, and only on a Jester
    // contact frame, so other death paths (enemies, bosses, projectiles,
    // monsters) keep the standard gameover/continue flow.
    if (jesterDamageNext) {
      // Bring health back up so the post-puzzle return doesn't see hp=0.
      // exitBlockMathRoom restores to maxHealth on the way out, but the
      // intermediate frames need at least 1 HP so the engine doesn't keep
      // re-firing the death path.
      p.health = 1;
      launchBlockMathFromJesterDeath(state);
      return;
    }
    // Sprint 8 Item 10: dying inside Dungeon 2 or later resets BOTH school
    // NPC cooldowns (so the kid can re-grind rupees on a respawn). D1 deaths
    // (y in [-2..-8]) and overworld deaths do NOT trigger this reset.
    // Detection: current screen is roomType 'dungeon' AND y <= -10 (the
    // first y-coord used by D2 in maps.ts is -10; D3+ would be lower still).
    const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
    if (room?.roomType === 'dungeon' && state.currentScreen.y <= -10) {
      p.manSchoolCooldownEnd = 0;
      p.womanSchoolCooldownEnd = 0;
    }
    // Sprint 23c Item 10: Boss-Arena Respawn Rule. Dying inside a D2+ boss
    // arena (room.boss set + y <= -10) refunds the kid back to the dungeon
    // entrance with full HP and ALL inventory preserved, instead of
    // game-over. D1 (Aquamentus, y=-7) keeps the legacy gameover behavior
    // because it's the tutorial dungeon — a hard death there is a
    // recoverable signal that the kid needs the sword cave / NPC handoff
    // before re-engaging. The respawn snapshot is the live state, not a
    // load — items the kid picked up between dungeon entry and boss death
    // (keys, hearts, the heart container in D4's SW alcove, etc.) stay.
    const isBossArena = room?.boss !== undefined && state.currentScreen.y <= -10;
    if (isBossArena) {
      const entrance = dungeonEntranceForRespawn(state.currentScreen.y);
      if (entrance) {
        p.health = p.maxHealth;
        p.invincible = false;
        p.invincibleTimer = 0;
        p.knockback = null;
        state.currentScreen = { ...entrance.screen };
        p.pos.x = entrance.spawnX;
        p.pos.y = entrance.spawnY;
        state.projectiles = [];
        state.bombs = [];
        state.boomerang = null;
        // Sprint 28.9.2 Item D: boss-drag respawn must clear raft state too.
        state.raftRide = null;
        p.ridingRaft = null;
        state.activeMessage = 'BOSS DRAGGED YOU OUT.\nTRY AGAIN!';
        state.messageTimer = 54;
        return;
      }
    }
    state.gamePhase = 'gameover';
    stopMusic();
    playGameOverSfx();
  }
}

// Sprint 23c Item 10: same y-range mapping as save.ts dungeonEntranceFor,
// but lives in engine.ts so the boss-arena respawn path doesn't need a
// save-snapshot round-trip. (save.ts copy is used by the gameover continue
// path; this copy is used by the in-place boss respawn.)
function dungeonEntranceForRespawn(deathScreenY: number): { screen: { x: number; y: number }; spawnX: number; spawnY: number } | null {
  if (deathScreenY <= -2 && deathScreenY >= -8) {
    return { screen: { x: 0, y: -2 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -10 && deathScreenY >= -16) {
    return { screen: { x: 0, y: -10 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -18 && deathScreenY >= -25) {
    return { screen: { x: 0, y: -18 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -28 && deathScreenY >= -36) {
    return { screen: { x: 0, y: -28 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  // Sprint 26 Item 2: D5-D8 boss-arena respawn ranges. Each dungeon's
  // entrance screen sits at the highest y in its range; death anywhere in
  // the range bounces the kid back to that entrance with full HP.
  // Sprint 30: D5 expanded to y=-35..-46 (replaced old D5 + old D6).
  // Old D6 range -41..-46 absorbed into D5; future D6 sprint adds new range.
  if (deathScreenY <= -35 && deathScreenY >= -46) {
    return { screen: { x: 0, y: -35 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -47 && deathScreenY >= -54) {
    return { screen: { x: 0, y: -47 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -55 && deathScreenY >= -60) {
    return { screen: { x: 0, y: -55 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  // Sprint 31: D6 (Dragon) range. Entrance (0,-61), boss (0,-72), wings
  // span x=-1..1, y=-63..-65. Death anywhere in -61..-72 bounces back to
  // the D6 entrance with full HP (boss-arena respawn rule).
  if (deathScreenY <= -61 && deathScreenY >= -72) {
    return { screen: { x: 0, y: -61 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  return null;
}

/** Sprint 22.6: canonical water-traversal helper. Single source of truth
 *  for the rules in docs/DESIGN.md ("Water, Stepladder, and Raft —
 *  Canonical Rules"). Replaces the Sprint 22.5 canCrossWaterTile +
 *  isDeepWater. Water is binary: WATER (2) is impassable to all without
 *  an item, no swimming or wading. The stepladder bridges a 1-tile-wide
 *  WATER band; the raft auto-pilots from one DOCK to the opposite DOCK.
 *
 *  Returns the *mode* the engine should run for stepping into
 *  (targetCol, targetRow), so callers don't have to re-derive the rule:
 *
 *    walk            — land or DOCK target, no raft intent
 *    ladder          — hasStepladder + 1-tile WATER band in `facing`
 *    raft_board      — hasRaft + DOCK from land + paired opposite DOCK
 *    raft_traverse   — kid is in raft mode, target is WATER on the line
 *    raft_disembark  — kid is in raft mode, target is DOCK opposite side
 *    blocked         — anything else (impassable WATER, mis-paired dock, …)
 *
 *  EVERY water-aware code path should consult this helper rather than
 *  re-deriving the rule. Grep for any leftover ad-hoc water checks.
 */
export type WaterTraversalMode =
  | 'walk' | 'ladder' | 'raft_board' | 'raft_traverse' | 'raft_disembark' | 'blocked';

export interface WaterTraversalResult {
  allowed: boolean;
  mode: WaterTraversalMode;
  raftPath?: { col: number; row: number }[];
}

export function canTraverseWaterTile(
  player: Player,
  targetTile: TileType,
  fromTile: TileType,
  facing: Direction,
  room: Room,
  targetCol: number,
  targetRow: number,
): WaterTraversalResult {
  // While riding the raft: only WATER (continue) or DOCK (disembark) is
  // reachable. The raft holds a fixed line — anything else is blocked.
  if (player.ridingRaft?.active) {
    if (targetTile === 2)  return { allowed: true, mode: 'raft_traverse' };
    if (targetTile === 17) return { allowed: true, mode: 'raft_disembark' };
    return { allowed: false, mode: 'blocked' };
  }

  // Land tiles (anything other than WATER/DOCK) — walk normally. Solidity
  // of those tiles (rock, wall, tree, etc.) is the caller's concern; this
  // helper only adjudicates water-related rules.
  if (targetTile !== 2 && targetTile !== 17) {
    return { allowed: true, mode: 'walk' };
  }

  // DOCK target.
  if (targetTile === 17) {
    // Sprint 28.9.2 Item F engine fix — dock-leave soft-lock.
    // Bug: when the kid is leaving a dock onto adjacent land, the bbox
    // straddles the dock/land boundary for a few frames. fromTile is
    // derived from the player CENTER, which has already crossed onto
    // land — but the collision loop still iterates over the dock tile
    // because bbox overlaps it. The boarding branch then fires for the
    // dock tile we're standing on, findRaftPath returns null (no water
    // east of land), the move is blocked, and the kid wiggles ~8 px and
    // halts. Reproduces deterministically at SCREEN (-3, 5) east-bound.
    //
    // Fix: if the player's bbox already overlaps THIS dock tile, the
    // player is on/leaving it — they aren't "stepping onto" it for the
    // first time. Skip the boarding branch and walk. The boarding logic
    // only fires when the player approaches a dock from a tile their
    // bbox doesn't yet touch.
    const bboxLeftCol  = Math.floor((player.pos.x + 2) / TILE_SIZE);
    const bboxRightCol = Math.floor((player.pos.x + player.width - 3) / TILE_SIZE);
    const bboxTopRow   = Math.floor((player.pos.y + 2) / TILE_SIZE);
    const bboxBotRow   = Math.floor((player.pos.y + player.height - 3) / TILE_SIZE);
    const bboxAlreadyOnDock =
      targetCol >= bboxLeftCol && targetCol <= bboxRightCol &&
      targetRow >= bboxTopRow  && targetRow <= bboxBotRow;
    if (bboxAlreadyOnDock) {
      return { allowed: true, mode: 'walk' };
    }
    // hasRaft + stepping onto the dock from land in `facing` direction →
    // attempt to board. Verify a paired opposite-side DOCK exists along
    // the straight line in `facing`. If not, the dock is mis-paired (a
    // level-design bug); refuse to board from this direction.
    if (player.hasRaft && fromTile !== 2 && fromTile !== 17) {
      const path = findRaftPath(room, targetCol, targetRow, facing);
      if (path && path.length > 0) {
        return { allowed: true, mode: 'raft_board', raftPath: path };
      }
      return { allowed: false, mode: 'blocked' };
    }
    // No raft, OR already on a dock — walk normally onto the dock platform.
    return { allowed: true, mode: 'walk' };
  }

  // WATER target. Stepladder bridges if it's a 1-tile-wide band: target
  // is WATER and the cell ONE FURTHER in `facing` is non-WATER (so the
  // kid lands on land/dock the next step). 2+ contiguous WATER in the
  // move direction is NOT a 1-tile band — kid needs the raft for those.
  if (player.hasStepladder) {
    const dCol = facing === 'right' ? 1 : facing === 'left' ? -1 : 0;
    const dRow = facing === 'down'  ? 1 : facing === 'up'   ? -1 : 0;
    if (dCol === 0 && dRow === 0) return { allowed: false, mode: 'blocked' };
    const nc = targetCol + dCol;
    const nr = targetRow + dRow;
    if (nr >= 0 && nr < SCREEN_ROWS && nc >= 0 && nc < SCREEN_COLS) {
      const next = room.tiles[nr][nc];
      if (next === 2) return { allowed: false, mode: 'blocked' };
    }
    return { allowed: true, mode: 'ladder' };
  }
  return { allowed: false, mode: 'blocked' };
}

/** Walk from (startCol, startRow) in `facing` direction across WATER tiles
 *  until reaching a DOCK. Returns the path (excluding the starting dock,
 *  including the destination dock) if found, or null if the line breaks
 *  out of WATER without hitting a DOCK (mis-paired dock). */
function findRaftPath(
  room: Room,
  startCol: number,
  startRow: number,
  facing: Direction,
): { col: number; row: number }[] | null {
  const dCol = facing === 'right' ? 1 : facing === 'left' ? -1 : 0;
  const dRow = facing === 'down'  ? 1 : facing === 'up'   ? -1 : 0;
  if (dCol === 0 && dRow === 0) return null;
  const path: { col: number; row: number }[] = [];
  let c = startCol + dCol;
  let r = startRow + dRow;
  for (let i = 0; i < SCREEN_COLS + SCREEN_ROWS; i++) {
    if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) return null;
    const t = room.tiles[r][c];
    if (t === 17) { path.push({ col: c, row: r }); return path; }
    if (t !== 2)  return null; // non-water non-dock → mis-paired
    path.push({ col: c, row: r });
    c += dCol;
    r += dRow;
  }
  return null;
}

// Sprint 6 Item 6: the Sprint 5 maybeSpawnSwordFlame helper was deleted.
// Fire sword tree-burning now happens directly in checkSwordHit() via
// tryBurnBorderTree called with the sword hitbox — no projectile, no
// visible flame/particle.

function tryBurnBorderTree(room: import('./types').Room, x: number, y: number, w: number, h: number): void {
  if (room.roomType && room.roomType !== 'overworld') return;
  const margin = 2;
  const cols = [
    Math.floor((x + margin) / TILE_SIZE),
    Math.floor((x + w - margin - 1) / TILE_SIZE),
  ];
  const rows = [
    Math.floor((y + margin) / TILE_SIZE),
    Math.floor((y + h - margin - 1) / TILE_SIZE),
  ];
  const seen = new Set<string>();
  for (const r of rows) {
    for (const c of cols) {
      const key = `${r},${c}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
      if (room.tiles[r][c] !== 4) continue;
      // Sprint 27-pre.1 Item 10: INVERTED — only INTERIOR trees burn now.
      // Border trees (outer 2-tile band) are the map-frame and shouldn't
      // disappear under candle fire; previously the gate read `if (!isBorder)
      // continue`, which meant ONLY border trees burned (the function name
      // is now misleading but the call sites are unchanged so renaming
      // would churn unrelated files).
      const isBorder = r <= 1 || r >= SCREEN_ROWS - 2 || c <= 1 || c >= SCREEN_COLS - 2;
      if (isBorder) continue;
      room.tiles[r][c] = 0; // burn → grass
      // Sprint 28.6 Item 3: 10% fairy drop on tree destruction (was 5%
      // — combined with the heart-drop band that's now removed per
      // Item 2). Independent of bottle ownership; the fairy interacts
      // with the bottle on touch (engine.ts case 'fairy' applies the
      // bottle interaction matrix).
      const roll = Math.random();
      if (roll < 0.10) {
        room.items.push({ type: 'fairy', pos: { x: c * TILE_SIZE, y: r * TILE_SIZE }, width: 16, height: 16, collected: false });
      }
    }
  }
}

// Sprint 17 Item 6: count how many AABB corners sit inside a solid tile.
// Used as the "overlap" metric for the unstick safety in tryMoveEnemy.
// Sprint 22.6: WATER (tile 2) is binary-impassable per canonical rules
// (no shore/deep distinction); always counts as solid here.
function countTileOverlapCorners(x: number, y: number, w: number, h: number, tiles: TileType[][]): number {
  const alwaysSolid: TileType[] = [1, 2, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24];
  const margin = 2;
  const corners = [
    [x + margin,         y + margin],
    [x + w - margin - 1, y + margin],
    [x + margin,         y + h - margin - 1],
    [x + w - margin - 1, y + h - margin - 1],
  ];
  let n = 0;
  for (const [cx, cy] of corners) {
    const c = Math.floor(cx / TILE_SIZE);
    const r = Math.floor(cy / TILE_SIZE);
    if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
    const t = tiles[r][c];
    if (alwaysSolid.includes(t)) n++;
  }
  return n;
}

// Sprint 17 Item 6: move an enemy to (nx, ny) only if the destination is
// passable. Safety: if the enemy is already overlapping a solid tile (stuck),
// allow the move when it does NOT increase the overlap — so the enemy can
// un-stick on the next frame instead of being trapped forever.
function tryMoveEnemy(e: Enemy, nx: number, ny: number, tiles: TileType[][]): boolean {
  if (!collidesWithTiles(nx, ny, e.width, e.height, tiles)) {
    e.pos.x = nx; e.pos.y = ny;
    return true;
  }
  const stuck = collidesWithTiles(e.pos.x, e.pos.y, e.width, e.height, tiles);
  if (!stuck) return false;
  const oldOverlap = countTileOverlapCorners(e.pos.x, e.pos.y, e.width, e.height, tiles);
  const newOverlap = countTileOverlapCorners(nx, ny, e.width, e.height, tiles);
  if (newOverlap < oldOverlap) {
    e.pos.x = nx; e.pos.y = ny;
    return true;
  }
  return false;
}

function collidesWithTiles(x: number, y: number, w: number, h: number, tiles: TileType[][]): boolean {
  // Sprint 22.6: canonical water rules — WATER (tile 2) is binary-impassable
  // for everyone (no shore/deep distinction, no swimming, no wading). Player
  // bypasses for stepladder/raft live in collidesForPlayerMove + the dock-step
  // raft auto-pilot. Other consumers (enemies, knockback, snap, stuck checks)
  // see WATER as a hard blocker.
  // Sprint 9 Item 3: tile 16 (red_door) is solid until consumed by hasRedKey.
  // Sprint 28.6: tile 24 (multi_hit_bombable_block) is solid until bombed.
  // Sprint 28.9.4 Item 5: tile 25 (bullseye_target) is solid permanently.
  const alwaysSolid: TileType[] = [1, 2, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24, 25];
  const margin = 2;
  const left = Math.floor((x + margin) / TILE_SIZE);
  const right = Math.floor((x + w - margin - 1) / TILE_SIZE);
  const top = Math.floor((y + margin) / TILE_SIZE);
  const bottom = Math.floor((y + h - margin - 1) / TILE_SIZE);

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
      const t = tiles[r][c];
      if (alwaysSolid.includes(t)) return true;
    }
  }
  return false;
}

/** Sprint 22.6: player-movement collision. Routes WATER and DOCK tiles
 *  through canTraverseWaterTile (the canonical helper) — the single
 *  source of truth for what water-related moves are allowed. Non-water
 *  solids (rock, wall, tree, locked door, etc.) still hard-block.
 *
 *  Auto-use: no key press required (DESIGN.md locked controls rule).
 */
function collidesForPlayerMove(
  state: GameState, x: number, y: number, w: number, h: number,
  tiles: TileType[][], dx: number, dy: number,
): boolean {
  // Sprint 28.6: tile 24 (multi_hit_bombable_block) is solid for the player
  // until bombed.
  // Sprint 28.9.4 Item 5: tile 25 (bullseye_target) is solid for the player.
  const alwaysSolid: TileType[] = [1, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24, 25];
  const margin = 2;
  const left = Math.floor((x + margin) / TILE_SIZE);
  const right = Math.floor((x + w - margin - 1) / TILE_SIZE);
  const top = Math.floor((y + margin) / TILE_SIZE);
  const bottom = Math.floor((y + h - margin - 1) / TILE_SIZE);

  const facing: Direction =
    Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'right' : 'left')
      : (dy !== 0 ? (dy > 0 ? 'down' : 'up') : state.player.direction);

  const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
  const fromCol = Math.floor((state.player.pos.x + state.player.width / 2) / TILE_SIZE);
  const fromRow = Math.floor((state.player.pos.y + state.player.height / 2) / TILE_SIZE);
  const fromTile: TileType =
    fromRow >= 0 && fromRow < SCREEN_ROWS && fromCol >= 0 && fromCol < SCREEN_COLS
      ? tiles[fromRow][fromCol]
      : 0;

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
      const t = tiles[r][c];
      if (alwaysSolid.includes(t)) return true;
      if (t === 2 || t === 17) {
        if (!room) return true;
        const result = canTraverseWaterTile(state.player, t, fromTile, facing, room, c, r);
        if (!result.allowed) return true;
      }
      // Sprint 22.7 Item 5: jail door inside a puzzle box is solid until
      // every enemy is dead. The renderer matches: it paints the cell as a
      // cage wall while the puzzle is unsolved, then reveals the bars once
      // cleared. Outside puzzle interiors (post-bomb overworld), JD is
      // always walkable so the kid can step on it to warp in.
      if (t === 22 && room?.puzzleBoxRoom) {
        const anyAlive = room.enemies.some(e => !e.dead);
        if (anyAlive) return true;
      }
    }
  }
  return false;
}

function checkNPCInteraction(state: GameState, room: import('./types').Room, keys: Set<string>) {
  const p = state.player;

  // Hotfix BUG 1: shops are now "walk onto an item slot, press Z to buy."
  // Each merchant draws a horizontal row of item icons (renderer.ts uses
  // iconSize=16, slotSpacing=48, rowCenter=SCREEN_COLS*TILE_SIZE/2,
  // rowY=npc.pos.y+28). We mirror that exact geometry here so player-rect
  // ↔ slot-rect overlap is the source of truth. No proximity-to-merchant
  // check; standing on a slot tile is the trigger. Z does nothing if the
  // kid isn't standing on any slot.
  for (const npc of room.npcs) {
    if (npc.type !== 'merchant' || !npc.shopItems) continue;
    const iconSize = 16;
    const slotSpacing = 48;
    const rowCenter = SCREEN_COLS * TILE_SIZE / 2;
    const slots = npc.shopItems;
    const totalW = (slots.length - 1) * slotSpacing;
    const firstX = Math.round(rowCenter - totalW / 2 - iconSize / 2);
    const rowY = npc.pos.y + 28;

    let standingSlot = -1;
    for (let i = 0; i < slots.length; i++) {
      const ix = firstX + i * slotSpacing;
      if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height, ix, rowY, iconSize, iconSize)) {
        standingSlot = i;
        break;
      }
    }

    const buyKey = pressed(state, keys, 'z') || pressed(state, keys, 'enter');
    if (!buyKey || standingSlot < 0) continue;
    const si = slots[standingSlot];
    if (si.sold) {
      state.activeMessage = 'SOLD OUT';
      state.messageTimer = 27;
      continue;
    }
    // Gating — Sprint 5 Item 7. fire_sword is no longer in any default shop
    // (Sprint 9 moved it to the D1 NPC handoff) but the rule is preserved
    // so an explicitly-stocked fire_sword still requires Triforce of D1.
    if (si.type === 'fire_sword' && !p.triforcePieces[0]) {
      state.activeMessage = 'NEED TRIFORCE OF D1';
      state.messageTimer = 36;
      continue;
    }
    // Sprint 27.7: shield-tier purchases follow buy-or-refill rules:
    // same tier owned → refill at full price; lower tier owned →
    // upgrade (discard old, full price); higher tier owned → blocked
    // ("YOU DON'T WANT THAT ONE"), no rupee deduction. The legacy
    // alreadyOwned ALREADY-OWNED check below skips shield tiers since
    // ownership now means "this is your one shield" and re-buying is
    // a valid action (refill).
    const tierBuy: ShieldTier | null =
      si.type === 'wood_shield'   ? 'wood'   :
      si.type === 'magic_shield'  ? 'magic'  :
      si.type === 'mirror_shield' ? 'mirror' : null;
    if (tierBuy) {
      const owned = p.shield_tier ?? null;
      if (owned && SHIELD_TIER_RANK[owned] > SHIELD_TIER_RANK[tierBuy]) {
        state.activeMessage = "YOU DON'T WANT THAT ONE";
        state.messageTimer = 36;
        continue;
      }
    }
    const alreadyOwned =
      (si.type === 'fire_sword' && p.hasFireSword) ||
      (si.type === 'shield_upgrade' && p.hasShieldUpgrade) ||
      (si.type === 'small_shield' && p.hasSmallShield) ||
      (si.type === 'big_shield' && p.hasBigShield) ||
      (si.type === 'blue_ring' && p.hasBlueRing);
    if (alreadyOwned) {
      state.activeMessage = 'ALREADY OWNED';
      state.messageTimer = 36;
      continue;
    }
    // Sprint 28.6 Item 3: fairy buy logic. Four cases:
    //   1. No bottle           → blocked, "YOU NEED A BOTTLE"
    //   2. Has bottle, kid below full HP → instant heal to full
    //   3. Has bottle, full HP, bottle empty → bottle goes to 1
    //   4. Has bottle, bottle already full → blocked, "YOUR BOTTLE IS FULL"
    if (si.type === 'fairy') {
      if (!p.hasFairyBottle) {
        state.activeMessage = 'YOU NEED A BOTTLE';
        state.messageTimer = 36;
        continue;
      }
      const atFullHp = p.health >= p.maxHealth;
      const bottleFull = !!p.fairyBottleHasFairy;
      if (atFullHp && bottleFull) {
        state.activeMessage = 'YOUR BOTTLE IS FULL';
        state.messageTimer = 36;
        continue;
      }
      // Falls through to the rupee-cost check + switch (case 'fairy').
    }
    // Sprint 28.5: arrow_capacity_upgrade — block at ceiling. Kid needs
    // the bow first; then each purchase requires their current capacity
    // to be below max(3, min(9, highestDungeonCleared + 1)). At-ceiling
    // attempts surface "YOU NEED MORE TREASURE" (the canon "you can't
    // afford the gating progress yet" message) and don't deduct rupees.
    if (si.type === 'arrow_capacity_upgrade') {
      if (!p.hasBow) {
        state.activeMessage = 'NEED THE BOW FIRST';
        state.messageTimer = 36;
        continue;
      }
      const ceiling = arrowBurstCapacityCeiling(p.triforcePieces);
      const currentCap = p.arrowBurstCapacity ?? 3;
      if (currentCap >= ceiling) {
        state.activeMessage = 'YOU NEED MORE TREASURE';
        state.messageTimer = 36;
        continue;
      }
    }
    if (p.rupees < si.cost) {
      state.activeMessage = 'NOT ENOUGH RUPEES';
      state.messageTimer = 36;
      continue;
    }
    p.rupees -= si.cost;
    // Sprint 27.7: tutorial hint on the kid's first shield purchase
    // (no shield previously owned). Refills + upgrades skip the hint.
    const firstShieldBuy = tierBuy !== null && (p.shield_tier ?? null) === null;
    switch (si.type) {
      case 'heart': p.health = Math.min(p.health + 1, p.maxHealth); playHeartSfx(); break;
      case 'bomb_pickup': p.bombs += 4; playItemSfx(); break;
      case 'key': p.keys++; playKeySfx(); break;
      case 'arrow_bundle': p.arrows += 10; playItemSfx(); break;
      case 'fire_sword': p.hasFireSword = true; p.hasSword = true; playItemSfx(); break;
      case 'shield_upgrade': p.hasShieldUpgrade = true; p.hasShield = true; playItemSfx(); break;
      case 'small_shield':
        p.hasSmallShield = true;
        p.hasShield = true;                // legacy flag mirrored for HUD.
        playItemSfx();
        state.activeMessage = 'SMALL SHIELD! BLOCK ROCKS AND ARROWS.';
        state.messageTimer = 54;
        break;
      case 'big_shield':
        p.hasBigShield = true;
        p.hasShield = true;                // legacy flag mirrored.
        p.hasUpgradedShield = true;        // legacy flag — drives HUD tint.
        playItemSfx();
        state.activeMessage = 'BIG SHIELD! BLOCKS MAGIC TOO.';
        state.messageTimer = 54;
        break;
      // Sprint 27.7: single shield slot. Buy = set tier + reset durability
      // to that tier's full max (refill or upgrade). Discards any old
      // lower-tier shield implicitly.
      case 'wood_shield':
        p.shield_tier = 'wood';
        p.shield_durability = SHIELD_DURABILITY_MAX.wood;
        syncLegacyShieldFlags(p);
        playItemSfx();
        state.activeMessage = 'WOOD SHIELD! 20 HP DURABILITY.';
        state.messageTimer = 54;
        break;
      case 'magic_shield':
        p.shield_tier = 'magic';
        p.shield_durability = SHIELD_DURABILITY_MAX.magic;
        syncLegacyShieldFlags(p);
        playItemSfx();
        state.activeMessage = 'MAGIC SHIELD! 40 HP DURABILITY.';
        state.messageTimer = 54;
        break;
      case 'mirror_shield':
        p.shield_tier = 'mirror';
        p.shield_durability = SHIELD_DURABILITY_MAX.mirror;
        syncLegacyShieldFlags(p);
        playItemSfx();
        state.activeMessage = 'MIRROR SHIELD! 80 HP DURABILITY.';
        state.messageTimer = 54;
        break;
      case 'blue_ring':
        // Sprint 35 Item 4: cap model — any single hit caps at 1 heart
        // (was Sprint 9 Item 7's halve-damage rule). Canonical source is
        // now the D7 second old man (shop slot retired Sprint 35).
        p.hasBlueRing = true; playItemSfx();
        state.activeMessage = 'BLUE RING! HITS CAP AT 1 HEART.';
        state.messageTimer = 54;
        break;
      case 'red_ring':
        // Sprint 35 Item 3: cap at 1.5 hearts. Canonical source: D6
        // second old man.
        p.hasRedRing = true; playItemSfx();
        state.activeMessage = 'RED RING! HITS CAP AT 1.5 HEARTS.';
        state.messageTimer = 54;
        break;
      case 'arrow_capacity_upgrade': {
        // Sprint 28.5: +1 to burst capacity. Resets the active burst
        // count and any pending cooldown so the kid sees the new cap
        // immediately on the HUD instead of carrying mid-burst state
        // from before the purchase.
        const newCap = (p.arrowBurstCapacity ?? 3) + 1;
        p.arrowBurstCapacity = newCap;
        p.arrowBurstCount = 0;
        p.arrowBurstCooldownEnd = 0;
        playItemSfx();
        state.activeMessage = `ARROWS x${newCap}!`;
        state.messageTimer = 54;
        break;
      }
      case 'heart_container': p.maxHealth += 2; p.health = p.maxHealth; playItemSfx(); break;
      case 'fairy': {
        // Sprint 28.6 Item 3: shop fairy purchase. Already gated above on
        // bottle ownership + bottle-not-already-full. Three reachable
        // outcomes here:
        //   - below full HP → heal to full, bottle stays empty
        //   - full HP + empty bottle → bottle goes to 1
        const atFullHp = p.health >= p.maxHealth;
        if (!atFullHp) {
          p.health = p.maxHealth;
          state.activeMessage = 'A FAIRY RESTORED YOUR HEALTH!';
          state.messageTimer = 36;
        } else {
          // Empty bottle (full bottle was blocked above) → fill it.
          p.fairyBottleHasFairy = true;
          state.activeMessage = 'A FAIRY FILLS YOUR BOTTLE!';
          state.messageTimer = 36;
        }
        playItemSfx();
        break;
      }
      case 'shield':
        p.hasShield = true;
        p.shieldDurability = 99;
        p.shieldMaxDurability = 99;
        playItemSfx();
        break;
    }
    // Sprint 22 Item 20: facing-tutorial fires once on first shield buy
    // (drowns out the per-shield message above for a beat). Keeps the
    // canon "FACE ENEMIES TO BLOCK ARROWS AND ROCKS" copy from the spec.
    if (firstShieldBuy) {
      state.activeMessage = 'FACE ENEMIES TO BLOCK\nARROWS AND ROCKS';
      state.messageTimer = 90;
    }
    // One-time items mark sold; consumables stay buyable. Sprint 27.7:
    // the three new shield tiers stay re-buyable (refill / upgrade), so
    // their slots don't permanently expire after a single purchase.
    const reBuyableShield = tierBuy !== null;
    const consumable = si.type === 'heart' || si.type === 'bomb_pickup' ||
                       si.type === 'key' || si.type === 'arrow_bundle' ||
                       si.type === 'arrow_capacity_upgrade' ||
                       si.type === 'fairy' ||  // Sprint 28.6 Item 3: shop fairies are repeatable.
                       reBuyableShield;
    if (!consumable) si.sold = true;
    state.activeMessage = `BOUGHT FOR ${si.cost} RUPEES!`;
    state.messageTimer = 27;
  }

  for (const npc of room.npcs) {
    if (npc.type === 'fire') continue; // decorative, no interaction
    if (npc.type === 'merchant') continue; // handled above (walk-onto-tile)
    if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height,
      npc.pos.x - 8, npc.pos.y - 8, npc.width + 16, npc.height + 16)) {

      // Sprint 8 Item 7: school NPCs trigger a 5-question battery on contact.
      // Walk-into = no key press required. Per-NPC 5-min cooldown after a
      // complete 5/5 battery. Mid-battery walk-out preserves questionsAnswered.
      if (npc.type === 'school_woman' || npc.type === 'school_man') {
        if (state.encounter) continue;
        const isWoman = npc.type === 'school_woman';
        const cooldownEnd = (isWoman ? p.womanSchoolCooldownEnd : p.manSchoolCooldownEnd) ?? 0;
        const now = state.gameFrame ?? 0;
        if (now < cooldownEnd) {
          if (state.messageTimer <= 0) {
            state.activeMessage = 'TRY AGAIN LATER';
            state.messageTimer = 27;
          }
          continue;
        }
        const answered = (isWoman ? p.womanSchoolQuestionsAnswered : p.manSchoolQuestionsAnswered) ?? 0;
        if (answered >= SCHOOL_BATTERY_LENGTH) {
          // Defensive: battery should already have been closed when the 5th
          // correct answer landed. Set cooldown + reset and bail.
          if (isWoman) {
            p.womanSchoolCooldownEnd = now + SCHOOL_COOLDOWN_FRAMES;
            p.womanSchoolQuestionsAnswered = 0;
          } else {
            p.manSchoolCooldownEnd = now + SCHOOL_COOLDOWN_FRAMES;
            p.manSchoolQuestionsAnswered = 0;
          }
          continue;
        }
        const subject: 'math' | 'spelling' = isWoman ? 'spelling' : 'math';
        state.encounter = makeEncounter(subject, 'school');
        state.encounter.schoolNpcKey = isWoman ? 'woman' : 'man';
        state.encounter.batteryQuestionIndex = answered;
        if (subject === 'spelling') state.encounter.typedLetters = '';
        continue;
      }

      // Regular NPC
      // Old men: hint-only old men and the sword-cave old man (sword comes
      // from the floor item, not the NPC) are skipped. Old men with a real
      // gift (Sprint 5 D1 ice boomerang) fall through to the gift flow.
      if (npc.type === 'old_man') {
        // Sprint 35 Item 2: D5 (0,-39) old man uses the spawnsEgg trigger
        // instead of givesItem — the kid receives nothing on dialogue, but
        // the room's egg is flipped from inactive to active so it becomes
        // damageable. Hint-only and sword-cave old men still skip below.
        if (npc.spawnsEgg) {
          if (npc.given) {
            if (state.messageTimer <= 0) {
              state.activeMessage = npc.message;
              state.messageTimer = 18;
            }
            continue;
          }
          npc.given = true;
          if (room.egg) room.egg.active = true;
          state.activeMessage = npc.message;
          state.messageTimer = 54;
          continue;
        }
        if (!npc.givesItem || npc.givesItem === 'sword') continue;
        if (npc.given) {
          if (state.messageTimer <= 0) {
            state.activeMessage = 'IT IS YOURS NOW.';
            state.messageTimer = 18;
          }
          continue;
        }
      }

      if (npc.given) {
        // Show message again but don't give item twice
        if (state.messageTimer <= 0) {
          state.activeMessage = npc.message;
          state.messageTimer = 18;
        }
        continue;
      }
      state.activeMessage = npc.message;
      state.messageTimer = 54;
      if (npc.givesItem) {
        npc.given = true;
        // Actually give the item to the player
        switch (npc.givesItem) {
          case 'sword':
            // BUG 8: Use receive animation for NPC-given sword too
            p.hasSword = true;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            state.activeMessage = null;
            state.messageTimer = 0;
            playItemSfx();
            break;
          case 'boomerang': p.hasBoomerang = true; playItemSfx(); state.activeMessage = 'YOU GOT THE BOOMERANG!'; state.messageTimer = 45; break;
          case 'fire_sword':
            // Sprint 16 Item 1: D1 old man gives ONLY the fire sword. Red
            // key is now a gated floor drop in (1,-6) (gateFlag=hasFireSword)
            // and triggers once fireSwordTaken flips true here.
            p.hasFireSword = true;
            p.hasSword = true;
            p.fireSwordTaken = true;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            playItemSfx();
            state.activeMessage = 'FIRE SWORD!';
            state.messageTimer = 54;
            break;
          case 'bow':
            // Sprint 16 Item 2: D2 NPC handoff at (-1,-14). Sets bowTaken so
            // the gated red_key in (0,-14) appears. Sprint 28.5: handoff
            // also grants the starting arrowBurstCapacity of 3 (was static
            // 5 prior to this sprint) — shops sell +1 upgrades thereafter.
            p.hasBow = true;
            p.bowTaken = true;
            if (p.arrowBurstCapacity === undefined) p.arrowBurstCapacity = 3;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            playItemSfx();
            state.activeMessage = 'YOU GOT THE BOW!\nPRESS 0 TO FIRE.';
            state.messageTimer = 54;
            break;
          case 'raft':
            // Sprint 16 Item 3 + 8: D3 NPC handoff at (2,-23). Sets
            // raftTaken so the gated red_key in (0,-24) appears, AND makes
            // the heart container at (-3,5) island reachable for the
            // first time in normal play (carry-over from Sprint 15a/b).
            // Sprint 17 Item 10: handoff dialogue swapped to "STAY DRY YOUNG
            // MAN" + the receive animation now overlays the raft sprite
            // above Link's head (via receivingItemKind='raft').
            p.hasRaft = true;
            p.raftTaken = true;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            p.receivingItemKind = 'raft';
            playItemSfx();
            state.activeMessage = 'STAY DRY YOUNG MAN';
            state.messageTimer = 54;
            break;
          case 'stepladder':
            // Sprint 23a Item 4: D4 NPC handoff at (0,-31). Sets
            // stepladderTaken so the gated red_key in the same room
            // appears (Sprint 16 unified pattern), AND opens the
            // (0,-32) 1-tile water bridge to the boss approach. Receive
            // animation overlays the canon Stepladder sprite above
            // Link's head (receivingItemKind='stepladder').
            p.hasStepladder = true;
            p.stepladderTaken = true;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            p.receivingItemKind = 'stepladder';
            playItemSfx();
            state.activeMessage = 'CROSS NARROW WATER!';
            state.messageTimer = 54;
            break;
          case 'red_ring':
            // Sprint 35 Item 5: D6 second old man canonical handoff — sets
            // the cap-at-1.5-hearts flag and shows the receive animation
            // with a red-ring overlay above Link's head.
            p.hasRedRing = true;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            p.receivingItemKind = 'red_ring';
            playItemSfx();
            state.activeMessage = 'RED RING! HITS CAP AT 1.5 HEARTS.';
            state.messageTimer = 54;
            break;
          case 'second_fairy_bottle':
            // Sprint 35 Item 7: D8 second old man canonical handoff. Raises
            // fairy storage capacity from 1 to 2; the new bottle starts
            // empty (mirrors the original D3 fairy_bottle pickup behaviour).
            p.hasSecondFairyBottle = true;
            p.secondFairyBottleHasFairy = false;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            p.receivingItemKind = 'second_fairy_bottle';
            playItemSfx();
            state.activeMessage = 'SECOND BOTTLE! HOLD TWO FAIRIES.';
            state.messageTimer = 54;
            break;
          case 'blue_ring':
            // Sprint 35 Item 6: D7 second old man canonical handoff — cap
            // at 1 heart, takes precedence over the red ring's cap if both
            // are owned.
            p.hasBlueRing = true;
            p.receivingItem = true;
            p.receivingItemTimer = 90;
            p.receivingItemKind = 'blue_ring';
            playItemSfx();
            state.activeMessage = 'BLUE RING! HITS CAP AT 1 HEART.';
            state.messageTimer = 54;
            break;
          case 'shield': p.hasShield = true; p.shieldDurability = 3; p.shieldMaxDurability = 3; playItemSfx(); break;
          case 'heart_container': p.maxHealth += 2; p.health = p.maxHealth; playItemSfx(); state.activeMessage = 'HEART CONTAINER! MAX HEALTH UP!'; state.messageTimer = 45; break;
          case 'bomb_pickup': p.bombs += 4; playItemSfx(); break;
          case 'key': p.keys++; playKeySfx(); break;
          default: playItemSfx(); break;
        }
      }
    }
  }

  // Locked door: if player has key and touches any tile of a locked doorway,
  // unlock the entire connected door group (flood-fill) and consume ONE key.
  if (p.keys > 0) {
    const tileCol = Math.floor((p.pos.x + p.width / 2) / TILE_SIZE);
    const checkRows = [
      Math.floor(p.pos.y / TILE_SIZE) - 1,
      Math.floor(p.pos.y / TILE_SIZE),
      Math.floor((p.pos.y + p.height) / TILE_SIZE),
    ];
    let seed: [number, number] | null = null;
    outer: for (const row of checkRows) {
      for (let dc = -1; dc <= 1; dc++) {
        const col = tileCol + dc;
        if (row >= 0 && row < SCREEN_ROWS && col >= 0 && col < SCREEN_COLS) {
          if (room.tiles[row][col] === 9) { seed = [row, col]; break outer; }
        }
      }
    }
    if (seed) {
      const stack: [number, number][] = [seed];
      const screenKey = `${state.currentScreen.x},${state.currentScreen.y}`;
      while (stack.length) {
        const [r, c] = stack.pop()!;
        if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
        if (room.tiles[r][c] !== 9) continue;
        room.tiles[r][c] = 6;
        // Continue-safety-fix: record so respawn can re-apply.
        recordTileMutation(state, screenKey, r, c, 6);
        stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
      }
      p.keys--;
      playKeySfx();
    }
  }

  // Sprint 9 Item 3: red door (tile 16). Consumes hasRedKey, opens the
  // entire connected red-door cluster to floor (same flood-fill pattern as
  // the regular locked door). If the player touches a red door without the
  // red key, show "NEEDS A SPECIAL KEY" briefly.
  {
    const tileCol = Math.floor((p.pos.x + p.width / 2) / TILE_SIZE);
    const checkRows = [
      Math.floor(p.pos.y / TILE_SIZE) - 1,
      Math.floor(p.pos.y / TILE_SIZE),
      Math.floor((p.pos.y + p.height) / TILE_SIZE),
    ];
    let touchedRed: [number, number] | null = null;
    outer: for (const row of checkRows) {
      for (let dc = -1; dc <= 1; dc++) {
        const col = tileCol + dc;
        if (row >= 0 && row < SCREEN_ROWS && col >= 0 && col < SCREEN_COLS) {
          if (room.tiles[row][col] === 16) { touchedRed = [row, col]; break outer; }
        }
      }
    }
    if (touchedRed) {
      if (p.hasRedKey) {
        const stack: [number, number][] = [touchedRed];
        const screenKey = `${state.currentScreen.x},${state.currentScreen.y}`;
        while (stack.length) {
          const [r, c] = stack.pop()!;
          if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
          if (room.tiles[r][c] !== 16) continue;
          room.tiles[r][c] = 6;
          // Continue-safety-fix: record red-door unlock for respawn replay
          // and mark the per-visit flag so the red-key re-grant skips.
          recordTileMutation(state, screenKey, r, c, 6);
          stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
        }
        markRedDoorOpened(state);
        p.hasRedKey = false;
        // Sprint 28.9.9: mark this dungeon's red door permanently opened
        // for the profile. Stops the red_key respawn override at the
        // gated-NPC room — once the door is open the kid no longer needs
        // the key, so collected-state semantics resume.
        const rdKey = `${state.currentScreen.x},${state.currentScreen.y}`;
        const dungeonForDoor = RED_DOOR_TO_DUNGEON[rdKey];
        if (dungeonForDoor) {
          if (!p.redDoorsOpened) p.redDoorsOpened = {};
          p.redDoorsOpened[dungeonForDoor] = true;
        }
        // Sprint 19 Stream 10: distinct cue for the red door (was: regular
        // key.wav). Layered with the procedural key SFX — the red-door
        // chime has a longer tail to feel "important."
        playKeySfx();
        playRedDoorSfx();
      } else if (state.messageTimer <= 0) {
        state.activeMessage = 'NEEDS A SPECIAL KEY';
        state.messageTimer = 27;
      }
    }
  }
}

function rectsOverlap(x1: number, y1: number, w1: number, h1: number,
  x2: number, y2: number, w2: number, h2: number): boolean {
  return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}
