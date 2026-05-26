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

import {
  createInitialState, updateGame, aggressionActive, storedFairyCount,
  fairyBottleCapacity,
} from '../game/engine';
import { saveGame, loadSave, applySave } from '../game/save';
import { buildWorldMap } from '../game/maps';
import { TILE_SIZE } from '../game/types';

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

// Sprint 35 Item 7: second fairy bottle + aggression scaling.

describe('Sprint 35 Item 7 — fairy bottle capacity', () => {
  it('default capacity is 1 (single original bottle)', () => {
    const state = createInitialState();
    expect(fairyBottleCapacity(state.player)).toBe(1);
  });

  it('capacity becomes 2 once the second bottle is owned', () => {
    const state = createInitialState();
    state.player.hasSecondFairyBottle = true;
    expect(fairyBottleCapacity(state.player)).toBe(2);
  });

  it('storedFairyCount tracks both bottles independently', () => {
    const state = createInitialState();
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;
    expect(storedFairyCount(state.player)).toBe(0);
    state.player.fairyBottleHasFairy = true;
    expect(storedFairyCount(state.player)).toBe(1);
    state.player.secondFairyBottleHasFairy = true;
    expect(storedFairyCount(state.player)).toBe(2);
  });
});

describe('Sprint 35 Item 7 — D8 second old man', () => {
  it('lives at (1,-58) with the brief-locked dialogue and gift', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('1,-58')!;
    const om = room.npcs.find(n => n.type === 'old_man');
    expect(om).toBeDefined();
    expect(om!.message).toBe('ONE MORE FOR LUCK.');
    expect(om!.givesItem).toBe('second_fairy_bottle');
  });

  it('is BFS-reachable from D8 entrance', () => {
    const rooms = buildWorldMap();
    const start = '0,-55'; // D8 entrance
    const goal  = '1,-58';
    const visited = new Set<string>([start]);
    const queue: string[] = [start];
    while (queue.length) {
      const k = queue.shift()!;
      if (k === goal) break;
      const r = rooms.get(k);
      if (!r) continue;
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const e = r.exits[dir];
        if (!e) continue;
        const nk = `${e.screenX},${e.screenY}`;
        if (!visited.has(nk)) { visited.add(nk); queue.push(nk); }
      }
    }
    expect(visited.has(goal)).toBe(true);
  });

  it('the existing red_key old man at (0,-58) is untouched', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-58')!;
    const om = room.npcs.find(n => n.type === 'old_man' && n.givesItem === 'red_key');
    expect(om).toBeDefined();
  });
});

describe('Sprint 35 Item 7 — fairy fill order with two bottles', () => {
  it('fairy on touch fills bottle 1 first when both are empty', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: 0, y: 0 };
    state.player.pos = { x: 5 * TILE_SIZE, y: 5 * TILE_SIZE };
    state.player.maxHealth = 8;
    state.player.health = 8; // full HP — fill bottles instead of healing
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;

    const room = state.rooms.get('0,0')!;
    room.items.push({
      type: 'fairy',
      pos: { x: 5 * TILE_SIZE, y: 5 * TILE_SIZE },
      width: 16, height: 16, collected: false,
    });

    updateGame(state, new Set());
    expect(state.player.fairyBottleHasFairy).toBe(true);
    expect(state.player.secondFairyBottleHasFairy).toBeFalsy();
  });

  it('fairy on touch fills bottle 2 when bottle 1 is already full', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: 0, y: 0 };
    state.player.pos = { x: 5 * TILE_SIZE, y: 5 * TILE_SIZE };
    state.player.maxHealth = 8;
    state.player.health = 8;
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;
    state.player.fairyBottleHasFairy = true;

    const room = state.rooms.get('0,0')!;
    room.items.push({
      type: 'fairy',
      pos: { x: 5 * TILE_SIZE, y: 5 * TILE_SIZE },
      width: 16, height: 16, collected: false,
    });

    updateGame(state, new Set());
    expect(state.player.fairyBottleHasFairy).toBe(true);
    expect(state.player.secondFairyBottleHasFairy).toBe(true);
  });
});

describe('Sprint 35 Item 7 — death+revive with two bottles', () => {
  // We simulate damagePlayer indirectly by setting up the player to die
  // and watching the auto-revive consume bottles in order.
  it('die with 2 fairies → revive once, fairyCount=1 alive', () => {
    const state = createInitialState();
    state.player.maxHealth = 8;
    state.player.health = 8;
    state.player.hasSword = true;
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;
    state.player.fairyBottleHasFairy = true;
    state.player.secondFairyBottleHasFairy = true;

    // Synthetic damage by routing through an arbitrary big hit. Easiest
    // exercise: spawn at origin, force health to zero via the public-ish
    // path used in the engine's damage routine (we just call updateGame
    // after dropping health to a near-fatal level).
    state.gamePhase = 'playing';
    state.currentScreen = { x: 0, y: 0 };
    state.player.health = 1;

    // Place an octorok rock projectile coming straight at the player.
    state.projectiles.push({
      pos: { x: state.player.pos.x, y: state.player.pos.y },
      width: 8, height: 8,
      direction: 'left', speed: 0, fromPlayer: false,
      lifetime: 60, projectileType: 'enemy_shot',
    });
    updateGame(state, new Set());
    expect(state.player.health).toBeGreaterThan(0);
    expect(storedFairyCount(state.player)).toBe(1);
    expect(state.player.fairyBottleHasFairy).toBe(false);
    expect(state.player.secondFairyBottleHasFairy).toBe(true);
  });
});

describe('Sprint 35 Item 7 — aggressionActive helper', () => {
  it('returns false at default state', () => {
    const state = createInitialState();
    expect(aggressionActive(state.player)).toBe(false);
  });

  it('returns false with only one bottle full', () => {
    const state = createInitialState();
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;
    state.player.fairyBottleHasFairy = true;
    expect(aggressionActive(state.player)).toBe(false);
  });

  it('returns true only when second bottle is owned AND both are full', () => {
    const state = createInitialState();
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;
    state.player.fairyBottleHasFairy = true;
    state.player.secondFairyBottleHasFairy = true;
    expect(aggressionActive(state.player)).toBe(true);
  });

  it('flips back to false the instant a fairy is consumed', () => {
    const state = createInitialState();
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;
    state.player.fairyBottleHasFairy = true;
    state.player.secondFairyBottleHasFairy = true;
    expect(aggressionActive(state.player)).toBe(true);
    state.player.fairyBottleHasFairy = false;
    expect(aggressionActive(state.player)).toBe(false);
  });
});

describe('Sprint 35 Item 7 — save/load round-trip for new fields', () => {
  it('hasSecondFairyBottle and secondFairyBottleHasFairy persist', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = 0;
    state.player.maxHealth = 8;
    state.player.health = 8;
    state.player.hasFairyBottle = true;
    state.player.hasSecondFairyBottle = true;
    state.player.fairyBottleHasFairy = true;
    state.player.secondFairyBottleHasFairy = false;

    saveGame(state);
    const reloaded = loadSave(0)!;
    expect(reloaded.hasSecondFairyBottle).toBe(true);
    expect(reloaded.secondFairyBottleHasFairy).toBe(false);

    const fresh = createInitialState();
    fresh.currentSlot = 0;
    applySave(fresh, reloaded);
    expect(fresh.player.hasSecondFairyBottle).toBe(true);
    expect(fresh.player.secondFairyBottleHasFairy).toBe(false);
    expect(fresh.player.fairyBottleHasFairy).toBe(true);
  });
});
