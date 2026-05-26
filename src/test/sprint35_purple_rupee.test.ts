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

import { createInitialState, updateGame } from '../game/engine';
import { saveGame, loadSave, applySave } from '../game/save';
import { TILE_SIZE, type Item } from '../game/types';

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

// Sprint 35 Item 1: purple_rupee — 100r currency tier. Awarded by the D5
// egg hatch alongside red_key (replaces the legacy direct red_key drop).
// Rendering reuses the existing rupee sprite atlas with a violet tint.

describe('Sprint 35 Item 1 — purple_rupee', () => {
  it('walking onto a purple_rupee increases rupees by exactly 100', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: 0, y: 0 };
    state.player.rupees = 7;
    state.player.pos = { x: 5 * TILE_SIZE, y: 5 * TILE_SIZE };

    const room = state.rooms.get('0,0')!;
    const purple: Item = {
      type: 'purple_rupee',
      pos: { x: 5 * TILE_SIZE, y: 5 * TILE_SIZE },
      width: 16, height: 16,
      collected: false,
    };
    room.items.push(purple);

    updateGame(state, new Set());

    expect(state.player.rupees).toBe(107);
    expect(purple.collected).toBe(true);
  });

  it('saves and reloads with rupees preserved across the round-trip', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = 0;
    state.player.rupees = 250;
    state.player.maxHealth = 8;
    state.player.health = 8;

    saveGame(state);
    const reloaded = loadSave(0)!;
    expect(reloaded).toBeTruthy();

    const fresh = createInitialState();
    fresh.currentSlot = 0;
    applySave(fresh, reloaded);
    expect(fresh.player.rupees).toBe(250);
  });

  it('the renderer item-type union accepts purple_rupee (compile-time)', () => {
    const item: Item = {
      type: 'purple_rupee',
      pos: { x: 0, y: 0 },
      width: 16, height: 16,
      collected: false,
    };
    expect(item.type).toBe('purple_rupee');
  });
});
