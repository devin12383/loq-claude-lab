// Sprint 21 Item 6: Block Math Room.
// A self-contained number-decomposition activity launched as the Jester
// death penalty. Layout: 16x11 enclosed room split by a horizontal divider.
// Mechanics: PUSH (walk into a block), SPAWN (Space on pad), BOMB (B,
// unlimited), SUBMIT (Enter — counts blocks above vs below the divider
// against a target sum). Decompositions found this session reset only
// when the room is re-entered next time.
//
// This module does NOT touch the world map. The room exists purely on
// state.blockMathRoom and the renderer/input dispatchers branch when it's
// non-null. Reusable: other call sites (debug functions in Item 8) can
// launch the room with any 6/7/8 target.

import {
  GameState, Position, BlockMathRoomState, Direction, Bomb, Item,
  TILE_SIZE, SCREEN_COLS, SCREEN_ROWS,
} from './types';
import {
  playBombPlaceSfx, playBombExplodeSfx, playHitSfx, playRupeeSfx,
  playItemSfx, playDamageSfx, playSwordSfx, stopMusic,
} from './audio';

// Layout constants. The room is 16 cols × 11 rows, all enclosed by walls.
// Spawn pad sits at col 7, row 5 (top half, just above the divider).
// Destination tile is one row above the pad (col 7, row 4).
// Divider line is drawn between rows 5 and 6 → "above" = rows 0..5,
// "below" = rows 6..10. The pad itself counts as part of "above".
const ROOM_COLS = SCREEN_COLS;
const ROOM_ROWS = SCREEN_ROWS;
const DIVIDER_ROW = 6; // the divider sits between row 5 and row 6
const PAD_COL = 7;
const PAD_ROW = 5;
const DEST_COL = 7;
const DEST_ROW = 4;
const PUSH_BLOCK_COUNT = 8;

const TARGET_BY_INDEX: Record<number, 6 | 7 | 8> = { 0: 6, 1: 7, 2: 8 };
const TARGETS: (6 | 7 | 8)[] = [6, 7, 8];

// Decomposition pairs as canonical "smaller+larger" strings.
const DECOMPOSITIONS: Record<6 | 7 | 8, string[]> = {
  6: ['1+5', '2+4', '3+3'],
  7: ['1+6', '2+5', '3+4'],
  8: ['1+7', '2+6', '3+5', '4+4'],
};

const PLAYER_SPEED = 1.5;
const COMPLETION_EXIT_FRAMES = 240; // ~4s after fairy spawned

// Track previous keys per state so press-edge detection works (mirror of
// engine.ts prevKeysByState pattern; isolated here so blockMath doesn't
// have to import that private map).
const prevKeysByState = new WeakMap<GameState, Set<string>>();
function pressed(state: GameState, keys: Set<string>, k: string): boolean {
  const prev = prevKeysByState.get(state);
  return keys.has(k) && !(prev?.has(k) ?? false);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Launch the room. If targetOverride is set (debug path), use it directly
 *  WITHOUT touching the player's progression index. Otherwise pick the
 *  target from player.blockMathTargetIndex (and the index advances on
 *  successful completion via exitBlockMathRoom). */
export function launchBlockMathRoom(
  state: GameState,
  targetOverride: 6 | 7 | 8 | undefined,
  returnTo: BlockMathRoomState['returnTo'],
): void {
  const idx = state.player.blockMathTargetIndex ?? 0;
  const target = targetOverride ?? TARGET_BY_INDEX[idx % 3];
  const dividerY = DIVIDER_ROW * TILE_SIZE;
  const spawnPad: Position = { x: PAD_COL * TILE_SIZE, y: PAD_ROW * TILE_SIZE };
  const destPad: Position = { x: DEST_COL * TILE_SIZE, y: DEST_ROW * TILE_SIZE };
  // Hotfix-3 Sprint 21 Item 1: lined-up placement (was randomizeBlocks
  // scatter — Sprint 21 Item 6 spec drift). 8 blocks in a row immediately
  // above the divider, evenly spaced left/right, pad col skipped.
  // Sprint 28.7 Item 5: starting count + spacing now driven by target.
  const blocks = lineUpBlocks(target);

  state.blockMathRoom = {
    target,
    foundPairs: [],
    blocks,
    spawnPad,
    destPad,
    dividerY,
    bombs: [],
    rupees: [],
    fairy: null,
    state: 'active',
    completionTimer: 0,
    returnTo,
    isDebug: targetOverride !== undefined,
  };

  // Place player just inside the south wall, facing up. Avoids landing on
  // a block / on the pad on entry.
  state.player.pos.x = (PAD_COL) * TILE_SIZE;
  state.player.pos.y = (ROOM_ROWS - 2) * TILE_SIZE;
  state.player.direction = 'up';
  state.player.invincible = false;
  state.player.invincibleTimer = 0;
  state.player.attacking = false;
  state.player.attackTimer = 0;
  state.player.knockback = null;
  // Clear stale gameplay state (bombs/projectiles/boomerang from the
  // pre-death frame). The room manages its own bombs on room.bombs.
  state.projectiles = [];
  state.bombs = [];
  state.boomerang = null;
  state.encounter = null;
  state.activeMessage = `MAKE ${target}!`;
  state.messageTimer = 90;
}

/** Per-frame update for the active room. Handles movement, push, spawn,
 *  bomb, submit, completion. */
export function updateBlockMathRoom(state: GameState, keys: Set<string>): void {
  const room = state.blockMathRoom;
  if (!room) return;

  if (state.messageTimer > 0) {
    state.messageTimer--;
    if (state.messageTimer <= 0) state.activeMessage = null;
  }

  // Update bomb timers + explosion handling (always runs, including in the
  // 'completed' phase so any in-flight fuses resolve cleanly before exit).
  updateRoomBombs(state, room);

  if (room.state === 'completed') {
    room.completionTimer++;
    // Sprint 22 Item 6: kid must walk over every dropped rupee + the
    // fairy before the exit fires. Allow normal movement during the
    // completed phase so they can collect everything (the prior auto-
    // exit timeout is gone — the kid is in control).
    const pp = state.player;
    let dxC = 0, dyC = 0;
    if (keys.has('arrowup')   || keys.has('w')) { dyC -= PLAYER_SPEED; pp.direction = 'up'; }
    if (keys.has('arrowdown') || keys.has('s')) { dyC += PLAYER_SPEED; pp.direction = 'down'; }
    if (keys.has('arrowleft') || keys.has('a')) { dxC -= PLAYER_SPEED; pp.direction = 'left'; }
    if (keys.has('arrowright')|| keys.has('d')) { dxC += PLAYER_SPEED; pp.direction = 'right'; }
    if (dxC !== 0) tryMovePlayer(room, pp, dxC, 0);
    if (dyC !== 0) tryMovePlayer(room, pp, 0, dyC);

    pickupRoomItems(state, room);
    const allRupeesGone = room.rupees.length === 0;
    const fairyGone = !room.fairy || room.fairy.collected;
    if (allRupeesGone && fairyGone) {
      exitBlockMathRoom(state);
    }
    rememberKeys(state, keys);
    return;
  }

  // Player movement (rectangle-vs-rectangle vs blocks; blocks slide on
  // contact). No combat in this room — sword stays disabled, attack key
  // does nothing.
  const p = state.player;
  let dx = 0, dy = 0;
  if (keys.has('arrowup')   || keys.has('w')) { dy -= PLAYER_SPEED; p.direction = 'up'; }
  if (keys.has('arrowdown') || keys.has('s')) { dy += PLAYER_SPEED; p.direction = 'down'; }
  if (keys.has('arrowleft') || keys.has('a')) { dx -= PLAYER_SPEED; p.direction = 'left'; }
  if (keys.has('arrowright')|| keys.has('d')) { dx += PLAYER_SPEED; p.direction = 'right'; }

  if (dx !== 0) tryMovePlayer(room, p, dx, 0);
  if (dy !== 0) tryMovePlayer(room, p, 0, dy);

  // Pickup any floor rupees in the kid's path (e.g. during a debug-launched
  // session that still has stale rupees from the previous round). Mostly a
  // no-op during 'active'.
  pickupRoomItems(state, room);

  // SPAWN: kid stands on the spawn pad, presses Space. Sword key is reused
  // for spawn here — the room intentionally has no sword combat so it's a
  // safe rebind.
  if (pressed(state, keys, ' ') || pressed(state, keys, 'space')) {
    if (playerOnTile(p, room.spawnPad)) {
      const destOccupied = blockAt(room, room.destPad) !== -1;
      if (!destOccupied) {
        room.blocks.push({ x: room.destPad.x, y: room.destPad.y });
        playItemSfx();
      }
    }
  }

  // BOMB: B drops a bomb at the kid's feet. UNLIMITED — does NOT decrement
  // p.bombs. Only one bomb in flight at a time (matches the regular bomb
  // mechanic limit).
  if (pressed(state, keys, 'b')) {
    if (room.bombs.length === 0) {
      room.bombs.push({
        pos: { x: p.pos.x, y: p.pos.y },
        width: 16, height: 16,
        timer: 120,
        exploding: false,
        explosionTimer: 0,
      });
      playBombPlaceSfx();
    }
  }

  // SUBMIT: Enter. Count blocks above vs below divider, evaluate.
  if (pressed(state, keys, 'enter')) {
    submitDecomposition(state, room);
  }

  rememberKeys(state, keys);
}

/** Restore player HP, return to the saved screen, advance progression
 *  index if this was a real Jester death (not a debug call). */
export function exitBlockMathRoom(state: GameState): void {
  const room = state.blockMathRoom;
  if (!room) return;
  // Bump target index ONLY on a non-debug exit AND only if the kid actually
  // completed the puzzle (state==='completed'). A debug-launched session
  // doesn't change the kid's progression — it's a test harness.
  if (!room.isDebug && room.state === 'completed') {
    const target = room.target;
    state.player.blockMathCompletions = state.player.blockMathCompletions ?? { 6: 0, 7: 0, 8: 0 };
    state.player.blockMathCompletions[target] = (state.player.blockMathCompletions[target] ?? 0) + 1;
    state.player.blockMathTargetIndex = ((state.player.blockMathTargetIndex ?? 0) + 1) % 3;
  }
  // Restore HP, return to the saved screen + position (or screen center
  // when no anchor is recorded — the spec says "one tile inside the screen
  // edge they entered from, or the screen center if no entry direction").
  state.player.health = state.player.maxHealth;
  state.player.invincible = false;
  state.player.invincibleTimer = 0;
  state.player.attacking = false;
  state.player.attackTimer = 0;
  state.player.knockback = null;
  state.currentScreen = { x: room.returnTo.screen.x, y: room.returnTo.screen.y };
  let rx = room.returnTo.pos.x;
  let ry = room.returnTo.pos.y;
  if (room.returnTo.entryDir) {
    switch (room.returnTo.entryDir) {
      case 'up':    ry = TILE_SIZE; break;
      case 'down':  ry = (SCREEN_ROWS - 2) * TILE_SIZE; break;
      case 'left':  rx = TILE_SIZE; break;
      case 'right': rx = (SCREEN_COLS - 2) * TILE_SIZE; break;
    }
  } else if (rx === undefined || ry === undefined) {
    rx = (SCREEN_COLS / 2) * TILE_SIZE;
    ry = (SCREEN_ROWS / 2) * TILE_SIZE;
  }
  state.player.pos.x = rx;
  state.player.pos.y = ry;

  state.blockMathRoom = null;
  state.activeMessage = null;
  state.messageTimer = 0;
  state.projectiles = [];
  state.bombs = [];
  state.boomerang = null;
  state.encounter = null;
  state.mathMonster = null;
  // Hotfix-3 Sprint 21 Item 6: re-arm spawn cooldowns on BMR exit so the
  // kid doesn't immediately face a Math Monster / Jester after wrapping
  // up the puzzle (timers ticked through the entire BMR session). Inlined
  // rather than imported from engine.ts to avoid a circular dep — engine
  // already imports exitBlockMathRoom from this module. Values match the
  // engine's resetEncounterCooldowns helper: 5-min jester cooldown +
  // 37.5-90s math monster window (Sprint 8 Item 4 range, post-Sprint 12
  // hotfix tightening).
  const now = state.gameFrame ?? 0;
  state.jesterRespawnAt = now + 5 * 60 * 60;
  state.nextMathMonsterSpawnFrame = now + 2250 + Math.floor(Math.random() * 3150);
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

function rememberKeys(state: GameState, keys: Set<string>): void {
  prevKeysByState.set(state, new Set(keys));
}

// Hotfix-3 Sprint 21 Item 3: explicit row/col band constants so the top
// and bottom barriers are visibly symmetric in the code (the prior helper
// inlined the math and a top-barrier playtest report flagged what looked
// like an asymmetry — auditing the inlined code didn't surface a bug, but
// extracting the bounds removes any chance of a future off-by-one).
//
// Block-allowed tile range = [BLOCK_MIN_COL .. BLOCK_MAX_COL] x
//                            [BLOCK_MIN_ROW .. BLOCK_MAX_ROW].
// Anything outside (or on the spawn pad) is a wall, a barrier band, or
// the spawn pad itself — all off-limits for blocks.
const BLOCK_MIN_COL = 2;                     // walls=col 0, barrier=col 1
const BLOCK_MAX_COL = ROOM_COLS - 3;         // ROOM_COLS=16 → 13 (barrier=14, wall=15)
const BLOCK_MIN_ROW = 2;                     // walls=row 0 (brick wall painted on top), barrier=row 1
const BLOCK_MAX_ROW = ROOM_ROWS - 3;         // ROOM_ROWS=11 → 8 (barrier=9, wall=10)

/** Hotfix Sprint 21 Item 1 (revised in Hotfix-3 Item 3): the canonical
 *  "is this tile off-limits for blocks?" predicate. A block can't
 *  OCCUPY or be PUSHED ONTO a tile that:
 *    - sits outside the [BLOCK_MIN_ROW..BLOCK_MAX_ROW] x
 *      [BLOCK_MIN_COL..BLOCK_MAX_COL] interior (covers walls AND the
 *      1-tile barrier band on every side, top and bottom symmetric), OR
 *    - is the spawn pad (must stay clear so spawning works).
 *  The kid (player movement) is unaffected — they can walk into the barrier
 *  band freely. Used by tryMovePlayer's push path so the rule fires in
 *  every code path that places a block. */
function isBlockBlockedTile(room: BlockMathRoomState, col: number, row: number): boolean {
  if (col < BLOCK_MIN_COL || col > BLOCK_MAX_COL) return true;
  if (row < BLOCK_MIN_ROW || row > BLOCK_MAX_ROW) return true;
  // Spawn pad must always be clear — it's where the kid stands to spawn.
  const padCol = Math.round(room.spawnPad.x / TILE_SIZE);
  const padRow = Math.round(room.spawnPad.y / TILE_SIZE);
  if (col === padCol && row === padRow) return true;
  return false;
}

/** Hotfix-3 Sprint 21 Item 1+2: lined-up block placement. Replaces the
 *  prior randomizeBlocks scatter. 8 blocks in a single row immediately
 *  above the divider line (DIVIDER_ROW - 1 = row 5 = the pad row).
 *  Symmetric around the pad column: 4 blocks at cols 3..6, 4 blocks at
 *  cols 8..11. Skips the pad column (col 7) so the spawn pad remains
 *  walk-onto-able. Used both at room launch (Item 1) AND on a successful
 *  unseen decomposition (Item 2 — same lineup so the kid always sees the
 *  same starting position regardless of how they got there). */
function lineUpBlocks(target?: number): Position[] {
  const row = DIVIDER_ROW - 1; // row 5 — sits on top of the divider line
  // Sprint 28.7 Item 5: Jester math UI tuning.
  //   * Spacing: blocks now sit on every-OTHER tile (cols 2, 4, 6, 9,
  //     11, 13) instead of adjacent (was cols 3-6, 8-11). 50% more
  //     horizontal gap means a single push moves only the intended
  //     block — no more accidental two-block shoves.
  //   * Starting count: matches the puzzle's `target` (6/7/8) so the
  //     kid pre-loaded with the right number of blocks. They push
  //     blocks ACROSS the divider to find decompositions; no need
  //     to bomb away a wrong-count starting set.
  // For target=8 we extend the layout to cols 1, 3, 5, 9, 11, 13, 14
  // (7 cols on row 5) plus 1 spillover at col 4 row 4 — the +1 sits
  // just above the row-5 line so the kid can still tell it's part of
  // the puzzle. Targets 6 and 7 fit on row 5 alone.
  const candidate6 = [2, 4, 6, 9, 11, 13];
  const candidate7 = [2, 4, 6, 8, 9, 11, 13];
  if (target === 8) {
    const cols = [1, 3, 5, 9, 11, 13, 14];
    const out = cols.map(c => ({ x: c * TILE_SIZE, y: row * TILE_SIZE }));
    out.push({ x: 4 * TILE_SIZE, y: (row - 1) * TILE_SIZE });
    return out;
  }
  if (target === 7) return candidate7.map(c => ({ x: c * TILE_SIZE, y: row * TILE_SIZE }));
  // Default (target=6 or unspecified — debug paths)
  return candidate6.map(c => ({ x: c * TILE_SIZE, y: row * TILE_SIZE }));
}

/** Returns block index at the given tile, or -1 if none. */
function blockAt(room: BlockMathRoomState, pos: Position): number {
  for (let i = 0; i < room.blocks.length; i++) {
    if (room.blocks[i].x === pos.x && room.blocks[i].y === pos.y) return i;
  }
  return -1;
}

/** True if the player AABB sits on the given tile (approximate — within 4 px). */
function playerOnTile(p: { pos: Position; width: number; height: number }, tile: Position): boolean {
  const cx = p.pos.x + p.width / 2;
  const cy = p.pos.y + p.height / 2;
  const tcx = tile.x + TILE_SIZE / 2;
  const tcy = tile.y + TILE_SIZE / 2;
  return Math.abs(cx - tcx) < TILE_SIZE / 2 && Math.abs(cy - tcy) < TILE_SIZE / 2;
}

/** Player movement w/ block collision. Collision with a block triggers a
 *  push attempt. The push moves the block one tile in the direction the
 *  player is moving, IF the destination tile is empty, within bounds, and
 *  not in the 1-tile barrier band. */
function tryMovePlayer(room: BlockMathRoomState, p: { pos: Position; width: number; height: number }, dx: number, dy: number): void {
  const newX = p.pos.x + dx;
  const newY = p.pos.y + dy;
  // Wall collision: walls are row 0, row ROOM_ROWS-1, col 0, col ROOM_COLS-1.
  // Player is 16x16; clamp so the AABB sits between rows 1..ROOM_ROWS-2.
  if (newX < TILE_SIZE || newX > (ROOM_COLS - 2) * TILE_SIZE) return;
  if (newY < TILE_SIZE || newY > (ROOM_ROWS - 2) * TILE_SIZE) return;

  // AABB-overlap with each block. A push only fires for the first
  // overlapping block (cardinal movement makes that unambiguous).
  for (let i = 0; i < room.blocks.length; i++) {
    const blk = room.blocks[i];
    if (!rectsOverlap(newX, newY, p.width, p.height, blk.x, blk.y, TILE_SIZE, TILE_SIZE)) continue;
    // Push attempt. Direction = sign of player motion.
    const sgnX = Math.sign(dx);
    const sgnY = Math.sign(dy);
    const blockCol = Math.round(blk.x / TILE_SIZE);
    const blockRow = Math.round(blk.y / TILE_SIZE);
    const pushCol = blockCol + sgnX;
    const pushRow = blockRow + sgnY;
    // Hotfix Sprint 21 Item 1: single-source-of-truth barrier check.
    // Blocks can't be pushed onto walls, the 1-tile barrier band, or the
    // spawn pad. Player remains free to walk into the barrier band.
    if (isBlockBlockedTile(room, pushCol, pushRow)) return;
    const pushTarget = { x: pushCol * TILE_SIZE, y: pushRow * TILE_SIZE };
    if (blockAt(room, pushTarget) >= 0) return;          // can't push into another block
    room.blocks[i] = pushTarget;
    playHitSfx();
    return; // don't advance player this frame; they'll catch up next frame
  }
  p.pos.x = newX;
  p.pos.y = newY;
}

function updateRoomBombs(state: GameState, room: BlockMathRoomState): void {
  for (let i = room.bombs.length - 1; i >= 0; i--) {
    const b = room.bombs[i];
    if (!b.exploding) {
      b.timer--;
      if (b.timer <= 0) {
        b.exploding = true;
        b.explosionTimer = 18;
        playBombExplodeSfx();
        // Destroy adjacent blocks (4-neighborhood + the bomb tile itself).
        const bCol = Math.round(b.pos.x / TILE_SIZE);
        const bRow = Math.round(b.pos.y / TILE_SIZE);
        const neighbors = [
          { dc: 0,  dr: 0  },
          { dc: 1,  dr: 0  }, { dc: -1, dr: 0  },
          { dc: 0,  dr: 1  }, { dc: 0,  dr: -1 },
        ];
        for (const n of neighbors) {
          const nx = (bCol + n.dc) * TILE_SIZE;
          const ny = (bRow + n.dr) * TILE_SIZE;
          const idx = blockAt(room, { x: nx, y: ny });
          if (idx >= 0) room.blocks.splice(idx, 1);
        }
        // Damage player if standing in the blast radius.
        const px = state.player.pos.x + state.player.width / 2;
        const py = state.player.pos.y + state.player.height / 2;
        if (Math.abs(px - (b.pos.x + 8)) < TILE_SIZE && Math.abs(py - (b.pos.y + 8)) < TILE_SIZE) {
          // Half-heart self-bomb damage matches normal bomb behavior.
          state.player.health = Math.max(1, state.player.health - 1);
          playDamageSfx();
        }
      }
    } else {
      b.explosionTimer--;
      if (b.explosionTimer <= 0) room.bombs.splice(i, 1);
    }
  }
}

function pickupRoomItems(state: GameState, room: BlockMathRoomState): void {
  const p = state.player;
  for (let i = room.rupees.length - 1; i >= 0; i--) {
    const it = room.rupees[i];
    if (it.collected) continue;
    if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height, it.pos.x, it.pos.y, it.width, it.height)) {
      it.collected = true;
      const value = it.type === 'red_rupee' ? 20 : (it.type === 'blue_rupee' ? 5 : 1);
      state.player.rupees += value;
      playRupeeSfx();
      room.rupees.splice(i, 1);
    }
  }
  if (room.fairy && !room.fairy.collected) {
    if (rectsOverlap(p.pos.x, p.pos.y, p.width, p.height,
        room.fairy.pos.x, room.fairy.pos.y, room.fairy.width, room.fairy.height)) {
      room.fairy.collected = true;
      state.player.health = state.player.maxHealth;
      playItemSfx();
    }
  }
}

function rectsOverlap(x1: number, y1: number, w1: number, h1: number,
                      x2: number, y2: number, w2: number, h2: number): boolean {
  return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

/** Submit the current block configuration. Counts rows above / below the
 *  divider, evaluates against the target, dispatches success / dup / fail. */
function submitDecomposition(state: GameState, room: BlockMathRoomState): void {
  let above = 0, below = 0;
  for (const b of room.blocks) {
    const row = Math.round(b.y / TILE_SIZE);
    if (row < DIVIDER_ROW) above++;
    else below++;
  }
  const target = room.target;
  const total = above + below;

  if (above === 0 || below === 0 || total !== target) {
    // Wrong: -2 hp (one full heart) penalty. Blocks stay in place.
    // Hotfix Sprint 21 Item 4: hp can drop below 0 here — death inside
    // BMR routes to the standard gameover/continue flow, matching the
    // user's playtest expectation that the kid is on a real timer here,
    // not in a safe sandbox.
    state.player.health = Math.max(0, state.player.health - 2);
    state.activeMessage = 'TRY AGAIN';
    state.messageTimer = 60;
    playDamageSfx();
    if (state.player.health <= 0) {
      // Clear BMR state so the gameover screen renders cleanly + the
      // respawn path doesn't try to resume the puzzle. The world room
      // the kid died on stays cached for the eventual respawn.
      state.blockMathRoom = null;
      state.gamePhase = 'gameover';
      stopMusic();
    }
    return;
  }

  // Sum matches. Canonicalize as smaller+larger so 5+1 and 1+5 are equal.
  const a = Math.min(above, below);
  const b = Math.max(above, below);
  const pairKey = `${a}+${b}`;
  if (room.foundPairs.includes(pairKey)) {
    state.activeMessage = 'ALREADY HAVE THAT';
    state.messageTimer = 60;
    return;
  }
  // New decomposition!
  room.foundPairs.push(pairKey);
  // Sprint 22 Item 6: per-correct drop is now ONE 1-rupee pickup (was
  // a 5-rupee blue_rupee). The big payoff lands on the final completion
  // (4 blue rupees + 1 fairy) — see completeRoom below.
  const dropX = Math.max(TILE_SIZE, Math.min((ROOM_COLS - 2) * TILE_SIZE, state.player.pos.x));
  const dropY = Math.max(TILE_SIZE, Math.min((ROOM_ROWS - 2) * TILE_SIZE, state.player.pos.y + TILE_SIZE));
  room.rupees.push({
    type: 'rupee',
    pos: { x: dropX, y: dropY },
    width: 16, height: 16, collected: false,
  });
  // Sprint 22.5 Item 2: do NOT echo "A+B=N" at the top of the screen on
  // success — that would show the kid one of the decompositions for free.
  // The tracker UI under the brick band already turns the matched pair
  // green; that's the correct reveal mechanism. Keep the top message a
  // generic "GOOD!" so the kid still gets affirmation without a hint.
  state.activeMessage = 'GOOD!';
  state.messageTimer = 60;
  playRupeeSfx();
  playSwordSfx();

  // Hotfix-3 Sprint 21 Item 2: reset blocks to the SAME lined-up layout
  // they started with — not a fresh random scatter. The kid always sees
  // the same fresh-start state regardless of how the previous attempt
  // ended (bombed, pushed around, etc.). Bombed blocks come back.
  // Sprint 28.7 Item 5: pass target so the reset matches the new
  // target-aware spacing and count.
  room.blocks = lineUpBlocks(room.target);

  // All decompositions found → wall-break completion.
  if (room.foundPairs.length >= DECOMPOSITIONS[target].length) {
    completeRoom(state, room);
  }
}

function completeRoom(state: GameState, room: BlockMathRoomState): void {
  room.state = 'completed';
  room.completionTimer = 0;
  room.blocks = [];   // wall-break visual: clear the board
  // Drop 20 rupees worth: 4 blue (5 each) + 1 red (20) = 40. The spec said
  // "20 rupees drop on the floor (1-rupee pickups, 4 blue rupees, or one
  // yellow + multiple — designer call, document)." We pick 4 blue rupees
  // for cheap 20-rupee total — easy to walk over individually, nice
  // pickup-by-pickup payoff.
  for (let i = 0; i < 4; i++) {
    const dropX = (3 + i * 2) * TILE_SIZE;
    const dropY = (ROOM_ROWS - 4) * TILE_SIZE;
    room.rupees.push({
      type: 'blue_rupee',
      pos: { x: dropX, y: dropY },
      width: 16, height: 16, collected: false,
    });
  }
  // Spawn 1 fairy in front of the wall (top of the room).
  room.fairy = {
    type: 'fairy',
    pos: { x: (PAD_COL) * TILE_SIZE, y: 2 * TILE_SIZE },
    width: 16, height: 16, collected: false,
  };
  state.activeMessage = `${room.target} COMPLETE!`;
  state.messageTimer = 90;
  playItemSfx();
}
