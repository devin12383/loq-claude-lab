import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(), playHitSfx: vi.fn(), playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(), playItemSfx: vi.fn(), playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(), playKeySfx: vi.fn(), playTriforceSfx: vi.fn(),
  playGameOverSfx: vi.fn(), playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(), playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(), playShieldPlinkSfx: vi.fn(),
  startMusic: vi.fn(), stopMusic: vi.fn(), playFanfare: vi.fn(),
  initAudio: vi.fn(), toggleMusic: vi.fn(() => true),
  toggleSfx: vi.fn(() => true), isMusicEnabled: vi.fn(() => true),
  isSfxEnabled: vi.fn(() => true),
  startJesterPlaylist: vi.fn(), stopJesterPlaylist: vi.fn(),
  isJesterPlaylistActive: vi.fn(() => false),
  MusicTrack: {},
}));
vi.mock('../game/sfx', () => ({
  playBombSecretSfx: vi.fn(), playBombDudSfx: vi.fn(),
  playPuzzleSolvedSfx: vi.fn(), playArrowReadySfx: vi.fn(),
  playRedDoorSfx: vi.fn(),
}));

import { createInitialState, recordTileMutation, updateGame } from '../game/engine';
import { respawnState } from '../game/save';
import { buildWorldMap } from '../game/maps';
import type { GameState } from '../game/types';

function readyForPlay(state: GameState): void {
  state.gamePhase = 'playing';
  state.currentSlot = -1;
}

// =============================================================================
// Item 1 — Boss-room death-respawn full reset (D2, D3, D4).
// On death inside any dungeon: hasRedKey resets, the dungeon's red_key drop
// becomes re-collectible, and the dungeon's red-door tiles return to RD (16).
// =============================================================================

interface DungeonResetCase {
  label: string;
  bossScreenY: number;
  redKeyRoom: string;
  redDoorRoom: string;
}

const cases: DungeonResetCase[] = [
  { label: 'D2 (Dodongo)', bossScreenY: -15, redKeyRoom: '-1,-13', redDoorRoom: '0,-14' },
  { label: 'D3 (Manhandla)', bossScreenY: -25, redKeyRoom: '2,-23', redDoorRoom: '0,-24' },
  { label: 'D4 (Gleeok)', bossScreenY: -34, redKeyRoom: '0,-31', redDoorRoom: '0,-33' },
];

describe('Sprint 28.9.6 Item 1 — boss-room death-respawn full reset', () => {
  for (const c of cases) {
    it(`${c.label}: dying in boss room re-locks red door, clears hasRedKey, respawns red_key drop`, () => {
      const state = createInitialState();
      readyForPlay(state);
      state.currentScreen = { x: 0, y: c.bossScreenY };
      state.player.maxHealth = 8;
      state.player.hasRedKey = true;

      // Simulate the kid having opened the red door this visit:
      // record the 4 RD-tile mutations to floor (the engine's red-door
      // unlock flood-fills these on use).
      recordTileMutation(state, c.redDoorRoom, 0, 7, 6);
      recordTileMutation(state, c.redDoorRoom, 0, 8, 6);
      recordTileMutation(state, c.redDoorRoom, 1, 7, 6);
      recordTileMutation(state, c.redDoorRoom, 1, 8, 6);

      // Mark the red_key drop as collected in the source state (the kid
      // had picked it up before reaching the boss).
      const srcKeyRoom = state.rooms.get(c.redKeyRoom)!;
      const srcRedKey = srcKeyRoom.items.find(i => i.type === 'red_key')!;
      srcRedKey.collected = true;

      const fresh = respawnState(state);

      // (a) hasRedKey reset.
      expect(fresh.player.hasRedKey).toBe(false);

      // (b) red_key drop is re-collectible in the dungeon's drop room.
      const freshKeyRoom = fresh.rooms.get(c.redKeyRoom)!;
      const freshRedKey = freshKeyRoom.items.find(i => i.type === 'red_key')!;
      expect(freshRedKey.collected).toBe(false);

      // (c) red-door tiles back to RD (16). buildWorldMap re-creates the
      // template; clearMutationsForRoom drops the floor-6 overrides so
      // applyDungeonMutationsToRooms doesn't re-paint the floor.
      const freshDoorRoom = fresh.rooms.get(c.redDoorRoom)!;
      expect(freshDoorRoom.tiles[0][7]).toBe(16);
      expect(freshDoorRoom.tiles[0][8]).toBe(16);
    });
  }
});

// =============================================================================
// Item 2 — D3 Manhandla tuning: sword 50% chance, bombs ×1.5 (rounded up).
// =============================================================================

describe('Sprint 28.9.6 Item 2 — D3 Manhandla sword 50% + bombs ×1.5', () => {
  let randomSpy: ReturnType<typeof vi.spyOn>;

  afterEach(() => {
    randomSpy?.mockRestore();
  });

  function setupD3BossFight(): GameState {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: 0, y: -25 };
    state.player.hasSword = true;
    state.player.bombs = 5;
    // Position player ABOVE the top head and face DOWN so the sword sweep
    // (16-px offset in facing direction) lands exactly on head[0]. Boss
    // body at (7*16, 4*16); head[0] world rect (120, 64, 16, 16).
    state.player.pos.x = 7 * 16 + 8; // 120
    state.player.pos.y = 4 * 16 - 16; // 48
    state.player.direction = 'down';
    return state;
  }

  it('sword swing rolls 50/50: random < 0.5 → 1 dmg, random ≥ 0.5 → 0 dmg', () => {
    const stateHit = setupD3BossFight();
    const headHit = stateHit.rooms.get('0,-25')!.boss!.heads![0];
    const startHpHit = headHit.health;

    randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.0);
    updateGame(stateHit, new Set(['space']));
    expect(headHit.health).toBe(startHpHit - 1);

    randomSpy.mockRestore();

    const stateMiss = setupD3BossFight();
    const headMiss = stateMiss.rooms.get('0,-25')!.boss!.heads![0];
    const startHpMiss = headMiss.health;

    randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    updateGame(stateMiss, new Set(['space']));
    expect(headMiss.health).toBe(startHpMiss);
  });

  it('bomb on Manhandla deals ceil(2 * 1.5) = 3 damage to a head (was 2)', () => {
    const state = setupD3BossFight();
    const room = state.rooms.get('0,-25')!;
    const head = room.boss!.heads![0];
    const startHp = head.health;

    // Place a bomb whose center sits on head[0]'s center (120+8, 64+8).
    state.bombs.push({
      pos: { x: 120, y: 64 },
      width: 16, height: 16,
      timer: 1,
      exploding: false,
      explosionTimer: 0,
    });

    randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.99); // suppress any drop rolls
    updateGame(state, new Set());

    expect(head.health).toBe(startHp - 3);
  });
});

// =============================================================================
// Item 3 — heart container at (-1,-31) tile (2,7) replaced with blue_rupee.
// =============================================================================

describe('Sprint 28.9.6 Item 3 — (-1,-31) heart container removed, blue_rupee placeholder', () => {
  it('the (-1,-31) room contains a blue_rupee at (2,7) and no heart_container', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-1,-31')!;
    const heartContainer = room.items.find(i => i.type === 'heart_container');
    const blueRupee = room.items.find(i => i.type === 'blue_rupee');

    expect(heartContainer).toBeUndefined();
    expect(blueRupee).toBeDefined();
    expect(blueRupee!.pos.x).toBe(2 * 16);
    expect(blueRupee!.pos.y).toBe(7 * 16);
  });
});

// =============================================================================
// Item 5 — Manhandla speed +10% + bomb attraction.
// =============================================================================

describe('Sprint 28.9.6 Item 5 — Manhandla speed +10% + bomb attraction', () => {
  it('Manhandla body drifts at 0.44 magnitude (was 0.4)', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: 0, y: -25 };
    const boss = state.rooms.get('0,-25')!.boss!;

    expect(boss.driftDx).toBeCloseTo(0.44, 5);
    expect(boss.driftDy).toBeCloseTo(0.44, 5);

    updateGame(state, new Set());

    expect(Math.abs(boss.driftDx!)).toBeCloseTo(0.44, 5);
    expect(Math.abs(boss.driftDy!)).toBeCloseTo(0.44, 5);
  });

  it('drift re-orients toward an active bomb (attraction)', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: 0, y: -25 };
    const boss = state.rooms.get('0,-25')!.boss!;

    // Body starts at (7*16, 4*16). Place a bomb to the SOUTH-EAST so we
    // expect both driftDx and driftDy to be positive after one update.
    state.bombs.push({
      pos: { x: 12 * 16, y: 8 * 16 },
      width: 16, height: 16,
      timer: 60,
      exploding: false,
      explosionTimer: 0,
    });

    // Force the drift to start pointing the OPPOSITE direction so the
    // re-orientation is unambiguous.
    boss.driftDx = -0.44;
    boss.driftDy = -0.44;

    updateGame(state, new Set());

    expect(boss.driftDx!).toBeGreaterThan(0);
    expect(boss.driftDy!).toBeGreaterThan(0);
    const speed = Math.sqrt(boss.driftDx! ** 2 + boss.driftDy! ** 2);
    expect(speed).toBeCloseTo(0.44, 5);
  });
});
