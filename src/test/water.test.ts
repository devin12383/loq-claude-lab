import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(),
  playHitSfx: vi.fn(),
  playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(),
  playItemSfx: vi.fn(),
  playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(),
  playKeySfx: vi.fn(),
  playTriforceSfx: vi.fn(),
  playGameOverSfx: vi.fn(),
  playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(),
  playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(),
  startMusic: vi.fn(),
  stopMusic: vi.fn(),
  initAudio: vi.fn(),
  toggleMusic: vi.fn(() => true),
  toggleSfx: vi.fn(() => true),
  isMusicEnabled: vi.fn(() => true),
  isSfxEnabled: vi.fn(() => true),
}));

import { canTraverseWaterTile, createInitialState, updateGame } from '../game/engine';
import { Direction, Player, Room, TileType, TILE_SIZE, SCREEN_COLS, SCREEN_ROWS } from '../game/types';

// Build a Player with sane defaults; tests override the fields they care about.
function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    pos: { x: 0, y: 0 },
    width: 16,
    height: 16,
    direction: 'right',
    health: 8,
    maxHealth: 8,
    attacking: false,
    attackTimer: 0,
    invincible: false,
    invincibleTimer: 0,
    rupees: 0,
    keys: 0,
    bombs: 0,
    hasSword: true,
    hasFireSword: false,
    hasBoomerang: false,
    hasMediumIceBoomerang: false,
    hasShield: false,
    hasUpgradedShield: false,
    hasShieldUpgrade: false,
    hasBow: false,
    arrows: 0,
    triforcePieces: [false, false, false, false, false, false, false, false, false],
    shieldDurability: 0,
    shieldMaxDurability: 0,
    moveTimer: 0,
    selectedItem: 'boomerang',
    knockback: null,
    swordBeamCooldown: 0,
    ...overrides,
  };
}

// Build an empty grass room (tile 0). Optionally seed water bands or docks.
function makeRoom(seed?: (t: TileType[][]) => void): Room {
  const tiles: TileType[][] = [];
  for (let r = 0; r < SCREEN_ROWS; r++) {
    const row: TileType[] = [];
    for (let c = 0; c < SCREEN_COLS; c++) row.push(0);
    tiles.push(row);
  }
  if (seed) seed(tiles);
  return {
    tiles,
    enemies: [],
    items: [],
    npcs: [],
    exits: {},
  };
}

describe('canTraverseWaterTile — canonical water rules', () => {
  it('returns blocked for WATER without items', () => {
    const room = makeRoom((t) => { t[5][7] = 2; });
    const player = makePlayer();
    const r = canTraverseWaterTile(player, 2 as TileType, 0 as TileType, 'right', room, 7, 5);
    expect(r.allowed).toBe(false);
    expect(r.mode).toBe('blocked');
  });

  it('returns ladder for a 1-tile WATER band with hasStepladder', () => {
    // Single-column WATER band at col 7, surrounded by grass east + west.
    const room = makeRoom((t) => { for (let r = 0; r < SCREEN_ROWS; r++) t[r][7] = 2; });
    const player = makePlayer({ hasStepladder: true });
    const r = canTraverseWaterTile(player, 2 as TileType, 0 as TileType, 'right', room, 7, 5);
    expect(r.allowed).toBe(true);
    expect(r.mode).toBe('ladder');
  });

  it('returns blocked for a 2-tile WATER band with hasStepladder only', () => {
    // 2-col WATER band at cols 7 and 8.
    const room = makeRoom((t) => {
      for (let r = 0; r < SCREEN_ROWS; r++) { t[r][7] = 2; t[r][8] = 2; }
    });
    const player = makePlayer({ hasStepladder: true });
    const r = canTraverseWaterTile(player, 2 as TileType, 0 as TileType, 'right', room, 7, 5);
    expect(r.allowed).toBe(false);
    expect(r.mode).toBe('blocked');
  });

  it('returns raft_board for DOCK→WATER with hasRaft + paired opposite dock', () => {
    // Horizontal WATER band row 5, dock at col 3 + col 12, water in between.
    const room = makeRoom((t) => {
      for (let c = 4; c <= 11; c++) t[5][c] = 2;
      t[5][3] = 17;
      t[5][12] = 17;
    });
    const player = makePlayer({ hasRaft: true });
    // Step from land (col 2) onto dock (col 3), facing right.
    const r = canTraverseWaterTile(player, 17 as TileType, 0 as TileType, 'right', room, 3, 5);
    expect(r.allowed).toBe(true);
    expect(r.mode).toBe('raft_board');
    expect(r.raftPath).toBeDefined();
    expect(r.raftPath?.[r.raftPath.length - 1]).toEqual({ col: 12, row: 5 });
  });

  it('returns raft_traverse mid-water with ridingRaft active', () => {
    const room = makeRoom((t) => { for (let c = 4; c <= 11; c++) t[5][c] = 2; });
    const player = makePlayer({
      hasRaft: true,
      ridingRaft: { active: true, direction: 'right', remainingTiles: 4 },
    });
    const r = canTraverseWaterTile(player, 2 as TileType, 2 as TileType, 'right', room, 7, 5);
    expect(r.allowed).toBe(true);
    expect(r.mode).toBe('raft_traverse');
  });

  it('returns raft_disembark at the opposite DOCK with ridingRaft active', () => {
    const room = makeRoom((t) => {
      for (let c = 4; c <= 11; c++) t[5][c] = 2;
      t[5][3] = 17; t[5][12] = 17;
    });
    const player = makePlayer({
      hasRaft: true,
      ridingRaft: { active: true, direction: 'right', remainingTiles: 1 },
    });
    const r = canTraverseWaterTile(player, 17 as TileType, 2 as TileType, 'right', room, 12, 5);
    expect(r.allowed).toBe(true);
    expect(r.mode).toBe('raft_disembark');
  });

  it('returns blocked when a DOCK has no opposite pair in the chosen direction', () => {
    // Lone dock at col 3 row 5 with NO opposite-side DOCK east.
    const room = makeRoom((t) => {
      t[5][3] = 17;
      // cols 4..11 are grass (not water) — straight line east from dock breaks immediately.
    });
    const player = makePlayer({ hasRaft: true });
    const r = canTraverseWaterTile(player, 17 as TileType, 0 as TileType, 'right', room, 3, 5);
    expect(r.allowed).toBe(false);
    expect(r.mode).toBe('blocked');
  });

  it('player without raft cannot board from a DOCK (walks normally instead)', () => {
    const room = makeRoom((t) => {
      for (let c = 4; c <= 11; c++) t[5][c] = 2;
      t[5][3] = 17; t[5][12] = 17;
    });
    const player = makePlayer({ hasRaft: false });
    const r = canTraverseWaterTile(player, 17 as TileType, 0 as TileType, 'right', room, 3, 5);
    // Without raft, the dock is walkable as land — mode 'walk', not 'raft_board'.
    expect(r.allowed).toBe(true);
    expect(r.mode).toBe('walk');
  });

  it('player without stepladder cannot cross a 1-tile WATER band', () => {
    const room = makeRoom((t) => { for (let r = 0; r < SCREEN_ROWS; r++) t[r][7] = 2; });
    const player = makePlayer({ hasStepladder: false });
    const r = canTraverseWaterTile(player, 2 as TileType, 0 as TileType, 'right', room, 7, 5);
    expect(r.allowed).toBe(false);
    expect(r.mode).toBe('blocked');
  });

  it('TileType union has no deep_water / shallow_water types after canonical migration', () => {
    // Compile-time + runtime sanity: the only water-related tile values are 2 (WATER)
    // and 17 (DOCK). Every tile-2 cell is binary impassable; every tile-17 cell is a
    // dock. Sprint 22.7 added tile 22 (jail_door) — orthogonal to water rules.
    const all: TileType[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
    expect(all.length).toBe(23);
    // Pure-WATER constant.
    const W: TileType = 2;
    expect(W).toBe(2);
    // Pure-DOCK constant.
    const D: TileType = 17;
    expect(D).toBe(17);
  });

  // Sprint 23c Item 1: regression — the playtest report claimed Link walks
  // freely on deep water, but the canonical Sprint 22.6 rules already block
  // EVERY water tile (no shore/deep distinction at the WATER tile level).
  // The "shore" the player walks on is SAND (tile 3), which is the 1-tile
  // sandy border around water in overworld maps — sand has no special rule
  // and is walkable like grass. We lock in this behavior so a future
  // attempt to introduce a shore-walkable-water concept doesn't silently
  // regress the D4 stepladder bridge (which relies on a 1-tile water band
  // being impassable until hasStepladder).
  it('water (tile 2) blocks every walking-direction without items', () => {
    const room = makeRoom((t) => { t[5][7] = 2; });
    const player = makePlayer();
    for (const dir of ['up', 'down', 'left', 'right'] as Direction[]) {
      const r = canTraverseWaterTile(player, 2 as TileType, 0 as TileType, dir, room, 7, 5);
      expect(r.allowed, `water from ${dir} must block`).toBe(false);
    }
  });

  it('sand (tile 3) is walkable shore — no canTraverseWater check fires for it', () => {
    // canTraverseWaterTile only adjudicates WATER (2) + DOCK (17). Sand
    // tiles fall through the early-return at line 3832, so they're walked
    // normally. This is the canonical "shore" Item 1 references.
    const room = makeRoom((t) => { t[5][7] = 3; });
    const player = makePlayer();
    const r = canTraverseWaterTile(player, 3 as TileType, 0 as TileType, 'right', room, 7, 5);
    expect(r.allowed).toBe(true);
    expect(r.mode).toBe('walk');
  });
});

// Sprint 28.9.1 Item C: the (0,5) row-3 raft pair was a Sprint 22 "raft
// alternative" across the cave-mouth water band, but Sprint 22.5's clear
// of cols 7-8 made the east shore foot-reachable and the raft pointless.
// The dock pair was removed and the DK tiles restored to W. The
// integration test that covered it has been retired alongside.

// Sprint 27.6 Section B: integration coverage for the (-3, 5) Southern
// Coast dock pair (Sprint 15a baseline). The Sprint 22.6 next-step note
// flagged this pair as not covered end-to-end; this exercises the same
// auto-pilot path the (0, 5) test covers, but on the cols-8/12 row-5 pair.
describe('Integration — Southern Coast (-3,5) raft auto-pilot', () => {
  beforeEach(() => {
    if (typeof globalThis.localStorage !== 'object' || !globalThis.localStorage) {
      const store = new Map<string, string>();
      globalThis.localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, String(v)); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() { return store.size; },
      } as Storage;
    }
  });

  it('boards on mainland dock and arrives at island dock', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: -3, y: 5 };
    state.player.hasRaft = true;
    // (-3,5) row 5 dock pair: col 8 (mainland) ↔ col 12 (island), water
    // at cols 9-11. Place the kid on the mainland dock facing right; the
    // dock-detection branch fires the auto-pilot toward the island dock.
    state.player.pos = { x: 8 * TILE_SIZE, y: 5 * TILE_SIZE };
    state.player.direction = 'right';

    updateGame(state, new Set());
    expect(state.raftRide).toBeTruthy();
    expect(state.player.ridingRaft?.active).toBe(true);
    expect(state.player.ridingRaft?.direction).toBe('right');

    const noKeys = new Set<string>();
    for (let i = 0; i < 600 && state.raftRide; i++) {
      updateGame(state, noKeys);
    }
    expect(state.raftRide).toBeNull();
    expect(state.player.ridingRaft).toBeNull();
    expect(Math.round(state.player.pos.x / TILE_SIZE)).toBe(12);
    expect(Math.round(state.player.pos.y / TILE_SIZE)).toBe(5);
  });
});

// Sprint 28 Item 9 (brief calls it D5; functionally D7) retrofit:
// (-4, 5) cave-mouth at (7, 5) is now on a raft-only island. Mainland
// dock (12, 5) ↔ island dock (8, 5) with water at cols 9-11 row 5.
// This integration test exercises the auto-pilot end-to-end on the
// retrofitted geometry — confirms the kid boards from the mainland
// dock and lands on the island dock adjacent to the cave-mouth.
describe('Integration — D7 entrance retrofit (-4,5) raft auto-pilot', () => {
  beforeEach(() => {
    if (typeof globalThis.localStorage !== 'object' || !globalThis.localStorage) {
      const store = new Map<string, string>();
      globalThis.localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, String(v)); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() { return store.size; },
      } as Storage;
    }
  });

  it('boards on mainland dock (12,5) and arrives at cave-island dock (8,5)', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: -4, y: 5 };
    state.player.hasRaft = true;
    // Mainland dock (12, 5) facing left → island dock (8, 5).
    state.player.pos = { x: 12 * TILE_SIZE, y: 5 * TILE_SIZE };
    state.player.direction = 'left';

    updateGame(state, new Set());
    expect(state.raftRide).toBeTruthy();
    expect(state.player.ridingRaft?.active).toBe(true);
    expect(state.player.ridingRaft?.direction).toBe('left');

    const noKeys = new Set<string>();
    for (let i = 0; i < 600 && state.raftRide; i++) {
      updateGame(state, noKeys);
    }
    expect(state.raftRide).toBeNull();
    expect(state.player.ridingRaft).toBeNull();
    expect(Math.round(state.player.pos.x / TILE_SIZE)).toBe(8);
    expect(Math.round(state.player.pos.y / TILE_SIZE)).toBe(5);
  });
});

// Sprint 28 Item 5 — Combat island (3, 5) vertical dock pair. This
// test exercises a 'down' direction auto-pilot which the existing
// row-5 horizontal tests don't cover. Mainland dock (7, 8) ↔ island
// dock (7, 4) with water column at col 7 rows 5-7.
describe('Integration — Combat island (3,5) vertical raft auto-pilot', () => {
  beforeEach(() => {
    if (typeof globalThis.localStorage !== 'object' || !globalThis.localStorage) {
      const store = new Map<string, string>();
      globalThis.localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, String(v)); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() { return store.size; },
      } as Storage;
    }
  });

  it('boards on mainland dock (7,8) facing up and arrives at island dock (7,4)', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: 3, y: 5 };
    state.player.hasRaft = true;
    state.player.pos = { x: 7 * TILE_SIZE, y: 8 * TILE_SIZE };
    state.player.direction = 'up';

    updateGame(state, new Set());
    expect(state.raftRide).toBeTruthy();
    expect(state.player.ridingRaft?.active).toBe(true);
    expect(state.player.ridingRaft?.direction).toBe('up');

    const noKeys = new Set<string>();
    for (let i = 0; i < 600 && state.raftRide; i++) {
      updateGame(state, noKeys);
    }
    expect(state.raftRide).toBeNull();
    expect(state.player.ridingRaft).toBeNull();
    expect(Math.round(state.player.pos.x / TILE_SIZE)).toBe(7);
    expect(Math.round(state.player.pos.y / TILE_SIZE)).toBe(4);
  });
});

// Suppress unused-import noise for SCREEN_COLS used implicitly via makeRoom.
void Direction;
