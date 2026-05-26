import { describe, expect, it, vi, beforeEach } from 'vitest';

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

import { createInitialState, maybeStripDungeonKeysOnExit } from '../game/engine';
import { respawnState } from '../game/save';

// Sprint 34 Item 4: post-dungeon key cleanup.
//
// Rule: gold/standard keys are stripped when the kid LEAVES a dungeon to
// any non-dungeon screen — but only if the dungeon's triforce piece has
// been claimed (boss defeated + triforce picked up). Mid-dungeon exits
// preserve keys so the kid can come back and resume; death respawn also
// preserves keys.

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
  } else {
    globalThis.localStorage.clear();
  }
});

describe('Sprint 34 Item 4 — maybeStripDungeonKeysOnExit', () => {
  it('strips D2 keys when kid exits with D2 triforce', () => {
    const state = createInitialState();
    state.player.keys = 3;
    state.player.triforcePieces[1] = true; // D2 piece

    const stripped = maybeStripDungeonKeysOnExit(state, 0, -10, -2, 3);
    expect(stripped).toBe(true);
    expect(state.player.keys).toBe(0);
  });

  it('strips D5 keys when kid exits with D5 triforce', () => {
    const state = createInitialState();
    state.player.keys = 2;
    state.player.triforcePieces[4] = true; // D5 piece

    const stripped = maybeStripDungeonKeysOnExit(state, 0, -35, -4, -1);
    expect(stripped).toBe(true);
    expect(state.player.keys).toBe(0);
  });

  it('preserves keys on mid-dungeon exit (no triforce yet)', () => {
    const state = createInitialState();
    state.player.keys = 2;
    state.player.triforcePieces[4] = false;

    const stripped = maybeStripDungeonKeysOnExit(state, 0, -35, -4, -1);
    expect(stripped).toBe(false);
    expect(state.player.keys).toBe(2);
  });

  it('preserves keys when moving WITHIN a dungeon', () => {
    const state = createInitialState();
    state.player.keys = 5;
    state.player.triforcePieces[4] = true; // even with triforce claimed

    // (0,-35) → (0,-36): both in D5 band.
    const stripped = maybeStripDungeonKeysOnExit(state, 0, -35, 0, -36);
    expect(stripped).toBe(false);
    expect(state.player.keys).toBe(5);
  });

  it('handles every dungeon → overworld pairing', () => {
    const cases: Array<[number, number, number, number, number]> = [
      // [dungeonY, overworldX, overworldY, pieceIdx, dungeonNumber]
      [-2,   0, -1,  0, 1], // D1
      [-10, -2,  3,  1, 2], // D2
      [-18, -3,  5,  2, 3], // D3
      [-28,  0,  5,  3, 4], // D4
      [-35, -4, -1,  4, 5], // D5
      [-61, -4, -2,  5, 6], // D6 (overworld y = -2, outside the pre-Sprint-34 [-1,0] window)
      [-47, -4,  5,  6, 7], // D7
      [-55,  4, -1,  7, 8], // D8
    ];

    for (const [dy, ox, oy, pieceIdx, dn] of cases) {
      const state = createInitialState();
      state.player.keys = 4;
      state.player.triforcePieces[pieceIdx] = true;

      const stripped = maybeStripDungeonKeysOnExit(state, 0, dy, ox, oy);
      expect(stripped, `D${dn} should strip keys on overworld exit`).toBe(true);
      expect(state.player.keys, `D${dn} keys should be 0 after strip`).toBe(0);
    }
  });

  it('returns false when leaving an overworld screen (not a dungeon)', () => {
    const state = createInitialState();
    state.player.keys = 1;

    const stripped = maybeStripDungeonKeysOnExit(state, 0, 0, 1, 0);
    expect(stripped).toBe(false);
    expect(state.player.keys).toBe(1);
  });
});

describe('Sprint 34 Item 4 — death respawn preserves keys', () => {
  it('mid-dungeon death keeps keys (no triforce yet)', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = 0;
    state.player.keys = 3;
    state.player.health = 0;
    state.player.maxHealth = 8;
    state.currentScreen = { x: 0, y: -35 }; // inside D5

    const fresh = respawnState(state);
    expect(fresh.player.keys).toBe(3);
  });

  it('post-boss death (impossible in practice — fanfare warps the kid out — but still preserves keys here)', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = 0;
    state.player.keys = 1;
    state.player.health = 0;
    state.player.maxHealth = 8;
    state.player.triforcePieces[4] = true;
    state.currentScreen = { x: 0, y: -46 }; // D5 boss room

    const fresh = respawnState(state);
    // Death-respawn no longer strips keys — the post-boss exit warp does.
    expect(fresh.player.keys).toBe(1);
  });
});
