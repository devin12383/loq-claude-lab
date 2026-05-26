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

import { createInitialState, tryDamageEgg } from '../game/engine';
import { saveGame, loadSave, applySave } from '../game/save';

const D5_EGG_ROOM = '0,-39';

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

// Sprint 35 Item 2: D5 (0,-39) egg replaces the old direct red_key drop.
// The old man at (4,3) speaks "FOR THE BRAVE." and flips room.egg.active.
// Egg has 10 HP; sword=1, arrow=1, bomb=2. On hp<=0 the egg hatches and
// spawns red_key + purple_rupee at the egg position.

describe('Sprint 35 Item 2 — D5 egg setup', () => {
  it('the (0,-39) room has the egg attached at (11*16, 7*16) inactive', () => {
    const state = createInitialState();
    const room = state.rooms.get(D5_EGG_ROOM)!;
    expect(room.egg).toBeDefined();
    expect(room.egg!.pos).toEqual({ x: 11 * 16, y: 7 * 16 });
    expect(room.egg!.hp).toBe(10);
    expect(room.egg!.active).toBe(false);
    expect(room.egg!.hatched).toBe(false);
  });

  it('the old man at (4,3) has spawnsEgg flag and dialogue "FOR THE BRAVE."', () => {
    const state = createInitialState();
    const room = state.rooms.get(D5_EGG_ROOM)!;
    const om = room.npcs.find(n => n.type === 'old_man');
    expect(om).toBeDefined();
    expect(om!.message).toBe('FOR THE BRAVE.');
    expect(om!.spawnsEgg).toBe(true);
    expect(om!.givesItem).toBeUndefined();
  });

  it('the (0,-39) room no longer carries a pre-placed red_key floor item', () => {
    const state = createInitialState();
    const room = state.rooms.get(D5_EGG_ROOM)!;
    expect(room.items.find(it => it.type === 'red_key')).toBeUndefined();
  });
});

describe('Sprint 35 Item 2 — egg damage rules', () => {
  function setupActiveEgg() {
    const state = createInitialState();
    const room = state.rooms.get(D5_EGG_ROOM)!;
    room.egg!.active = true;
    return { state, room };
  }

  it('inactive egg ignores hits — old-man dialogue must come first', () => {
    const state = createInitialState();
    const room = state.rooms.get(D5_EGG_ROOM)!;
    const hit = tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 5);
    expect(hit).toBe(false);
    expect(room.egg!.hp).toBe(10);
  });

  it('10 sword hits (1 dmg each) crack the egg → hatch with red_key + purple_rupee', () => {
    const { state, room } = setupActiveEgg();
    for (let i = 0; i < 10; i++) {
      tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    }
    expect(room.egg!.hatched).toBe(true);
    expect(room.egg!.hp).toBe(0);
    expect(room.items.find(it => it.type === 'red_key')).toBeDefined();
    expect(room.items.find(it => it.type === 'purple_rupee')).toBeDefined();
    const redKey = room.items.find(it => it.type === 'red_key')!;
    expect(redKey.pos).toEqual({ x: 11 * 16, y: 7 * 16 });
  });

  it('5 bomb hits (2 dmg each) crack the egg', () => {
    const { state, room } = setupActiveEgg();
    for (let i = 0; i < 5; i++) {
      tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 2);
    }
    expect(room.egg!.hatched).toBe(true);
  });

  it('mixed: 4 sword + 3 bomb (4 + 6 = 10) cracks the egg', () => {
    const { state, room } = setupActiveEgg();
    for (let i = 0; i < 4; i++) tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    for (let i = 0; i < 3; i++) tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 2);
    expect(room.egg!.hatched).toBe(true);
  });

  it('arrow hits register as 1 damage each', () => {
    const { state, room } = setupActiveEgg();
    tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    expect(room.egg!.hp).toBe(9);
    expect(room.egg!.hatched).toBe(false);
  });

  it('crack-stage HP transitions are at 8 / 5 / 2 / 1 thresholds', () => {
    const { state, room } = setupActiveEgg();
    // pristine: hp 8-10 → after 2 sword hits we're at 8 (still pristine)
    tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 2);
    expect(room.egg!.hp).toBe(8); // pristine boundary
    // hairline cracks: hp 5-7
    tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 3);
    expect(room.egg!.hp).toBe(5); // hairline boundary
    // visible breaks: hp 2-4
    tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 3);
    expect(room.egg!.hp).toBe(2); // breaks boundary
    // shattered: hp 1
    tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    expect(room.egg!.hp).toBe(1);
    expect(room.egg!.hatched).toBe(false);
    // hatch on next hit
    tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    expect(room.egg!.hatched).toBe(true);
  });

  it('overlap rectangle outside the egg deals no damage', () => {
    const { state, room } = setupActiveEgg();
    const hit = tryDamageEgg(state, room, 0, 0, 16, 16, 5);
    expect(hit).toBe(false);
    expect(room.egg!.hp).toBe(10);
  });

  it('post-hatch egg ignores further damage', () => {
    const { state, room } = setupActiveEgg();
    for (let i = 0; i < 10; i++) tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    expect(room.egg!.hatched).toBe(true);
    const itemsBefore = room.items.length;
    const hit = tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    expect(hit).toBe(false);
    expect(room.items.length).toBe(itemsBefore); // no extra rewards spawned
  });
});

describe('Sprint 35 Item 2 — egg save/load round-trip', () => {
  it('mid-crack state persists across save/load', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = 0;
    state.player.maxHealth = 8;
    state.player.health = 8;
    const room = state.rooms.get(D5_EGG_ROOM)!;
    room.egg!.active = true;
    room.egg!.hp = 4;

    saveGame(state);
    const reloaded = loadSave(0)!;
    expect(reloaded.eggState).toBeDefined();
    expect(reloaded.eggState![D5_EGG_ROOM]).toEqual({ hp: 4, active: true, hatched: false });

    const fresh = createInitialState();
    fresh.currentSlot = 0;
    applySave(fresh, reloaded);
    expect(fresh.rooms.get(D5_EGG_ROOM)!.egg!.hp).toBe(4);
    expect(fresh.rooms.get(D5_EGG_ROOM)!.egg!.active).toBe(true);
    expect(fresh.rooms.get(D5_EGG_ROOM)!.egg!.hatched).toBe(false);
  });

  it('post-hatch state respawns red_key + purple_rupee on reload', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = 0;
    state.player.maxHealth = 8;
    state.player.health = 8;
    const room = state.rooms.get(D5_EGG_ROOM)!;
    room.egg!.active = true;
    for (let i = 0; i < 10; i++) tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    expect(room.egg!.hatched).toBe(true);

    saveGame(state);
    const reloaded = loadSave(0)!;
    const fresh = createInitialState();
    fresh.currentSlot = 0;
    applySave(fresh, reloaded);
    const freshRoom = fresh.rooms.get(D5_EGG_ROOM)!;
    expect(freshRoom.egg!.hatched).toBe(true);
    expect(freshRoom.items.find(it => it.type === 'red_key')).toBeDefined();
    expect(freshRoom.items.find(it => it.type === 'purple_rupee')).toBeDefined();
  });

  it('post-hatch with red_key already collected stays collected after reload', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = 0;
    state.player.maxHealth = 8;
    state.player.health = 8;
    const room = state.rooms.get(D5_EGG_ROOM)!;
    room.egg!.active = true;
    for (let i = 0; i < 10; i++) tryDamageEgg(state, room, 11 * 16, 7 * 16, 16, 16, 1);
    const redKey = room.items.find(it => it.type === 'red_key')!;
    redKey.collected = true;

    saveGame(state);
    const reloaded = loadSave(0)!;
    const fresh = createInitialState();
    fresh.currentSlot = 0;
    applySave(fresh, reloaded);
    const freshRoom = fresh.rooms.get(D5_EGG_ROOM)!;
    const freshRedKey = freshRoom.items.find(it => it.type === 'red_key')!;
    expect(freshRedKey.collected).toBe(true);
  });
});
