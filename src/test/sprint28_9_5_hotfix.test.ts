import { describe, expect, it, vi } from 'vitest';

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

import { createInitialState, updateGame, shouldRegenerateCollected } from '../game/engine';
import { applySave, respawnState, type SaveData } from '../game/save';
import type { GameState } from '../game/types';

// Sprint 28.9.5 hotfix — D2 red_key locked-out on dungeon re-entry.
// Defends against the P0 progression bug where the kid grabbed the
// red_key in (-1,-13) and a save/quit/death/exit cycle persisted
// `collectedItems['-1,-13']: [redKeyIndex]` while hasRedKey somehow
// dropped to false — leaving the red door unopenable forever.

function emptySave(overrides: Partial<SaveData> = {}): SaveData {
  return {
    health: 8, maxHealth: 8, rupees: 0, keys: 0, bombs: 3,
    hasSword: true, hasBoomerang: true, hasShield: false,
    hasUpgradedShield: false, shieldDurability: 0, shieldMaxDurability: 0,
    selectedItem: 'boomerang', collectedItems: {}, deadEnemies: {},
    unlockedDoors: {}, npcGiven: {},
    ...overrides,
  };
}

function readyForPlay(state: GameState): void {
  state.gamePhase = 'playing';
  state.currentSlot = -1; // no autosave during tests
}

describe('Sprint 28.9.5 hotfix — D2 red_key pickup baseline', () => {
  it('grabbing the (-1,-13) red_key sets hasRedKey and marks the item collected', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: -1, y: -13 };
    state.exploredRooms.add('-1,-13');
    state.player.hasBow = true; // gateFlag passes
    state.player.hasRedKey = false;

    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    expect(redKey.collected).toBe(false);

    // Drop the kid directly on the red_key tile (col 11 row 5).
    state.player.pos.x = 11 * 16;
    state.player.pos.y = 5 * 16;
    updateGame(state, new Set());

    expect(state.player.hasRedKey).toBe(true);
    expect(redKey.collected).toBe(true);
  });
});

describe('Sprint 28.9.5 hotfix — Path A: regenerateUnless override', () => {
  it('the (-1,-13) red_key carries regenerateUnless=hasRedKey', () => {
    const state = createInitialState();
    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    expect(redKey.regenerateUnless).toBe('hasRedKey');
  });

  it('shouldRegenerateCollected is true when hasRedKey is false', () => {
    const state = createInitialState();
    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    state.player.hasRedKey = false;
    expect(shouldRegenerateCollected(redKey, state.player)).toBe(true);
  });

  it('shouldRegenerateCollected is false once hasRedKey is true', () => {
    const state = createInitialState();
    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    state.player.hasRedKey = true;
    expect(shouldRegenerateCollected(redKey, state.player)).toBe(false);
  });

  it('lock-out recovery: collected=true + hasRedKey=false + hasBow=true → kid CAN re-grab the red_key', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: -1, y: -13 };
    state.exploredRooms.add('-1,-13');
    state.player.hasBow = true;
    state.player.hasRedKey = false; // lost somehow

    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    redKey.collected = true; // simulate stale save / lock-out state

    state.player.pos.x = 11 * 16;
    state.player.pos.y = 5 * 16;
    updateGame(state, new Set());

    // Path A makes the item pickable despite collected=true.
    expect(state.player.hasRedKey).toBe(true);
  });
});

describe('Sprint 28.9.5 hotfix — Path B: strip collectedItems on D2 entry from outside', () => {
  it('warping into D2 (overworld → 0,-10) without hasRedKey clears the (-1,-13) red_key collected flag', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: -2, y: 3 }; // overworld screen with D2 cave warp
    state.exploredRooms.add('-2,3');
    state.player.triforcePieces[0] = true; // pass D2 gate
    state.player.dungeonPassExpiry = { d2: Date.now() + 999_999 }; // skip 50r toll
    state.player.hasRedKey = false;

    // Pre-condition: stale collected flag on the bow chamber's red_key.
    const bowRoom = state.rooms.get('-1,-13')!;
    const redKey = bowRoom.items.find(i => i.type === 'red_key')!;
    redKey.collected = true;

    // Stand on the D2 cave-mouth warp tile (col 7, row 1 of -2,3).
    state.player.pos.x = 7 * 16;
    state.player.pos.y = 1 * 16;
    updateGame(state, new Set());

    expect(state.currentScreen).toEqual({ x: 0, y: -10 });
    expect(redKey.collected).toBe(false);
  });

  it('warping into D2 with hasRedKey=true does NOT strip the collected flag (no need)', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: -2, y: 3 };
    state.exploredRooms.add('-2,3');
    state.player.triforcePieces[0] = true;
    state.player.dungeonPassExpiry = { d2: Date.now() + 999_999 };
    state.player.hasRedKey = true;

    const bowRoom = state.rooms.get('-1,-13')!;
    const redKey = bowRoom.items.find(i => i.type === 'red_key')!;
    redKey.collected = true;

    state.player.pos.x = 7 * 16;
    state.player.pos.y = 1 * 16;
    updateGame(state, new Set());

    expect(state.currentScreen).toEqual({ x: 0, y: -10 });
    // hasRedKey already true → no strip needed; the flag stays.
    expect(redKey.collected).toBe(true);
  });
});

describe('Sprint 28.9.5 hotfix — save round-trip preserves hasRedKey', () => {
  it('applySave({ hasRedKey: true }) restores p.hasRedKey to true', () => {
    const state = createInitialState();
    const save = emptySave({ hasRedKey: true });
    applySave(state, save);
    expect(state.player.hasRedKey).toBe(true);
  });

  it('applySave({ hasRedKey: undefined }) defaults to false', () => {
    const state = createInitialState();
    const save = emptySave();
    applySave(state, save);
    expect(state.player.hasRedKey).toBe(false);
  });
});

describe('Sprint 28.9.5 hotfix — death-respawn behavior (superseded by 28.9.6)', () => {
  it('dying inside D2 (boss room 0,-15) preserves hasBow but RESETS hasRedKey (28.9.6 boss-respawn full reset)', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentSlot = -1; // bypass localStorage write inside saveGame
    state.currentScreen = { x: 0, y: -15 };
    state.player.hasBow = true;
    state.player.hasRedKey = true;
    state.player.maxHealth = 8;

    const fresh = respawnState(state);

    // Sprint 28.9.6 Item 1: hasRedKey is now reset to false on dungeon
    // death-respawn so the kid must re-grab the key (paired with the red
    // door re-locking + red_key drop respawn). Earlier 28.9.5 behavior
    // preserved it; this assertion has flipped accordingly.
    expect(fresh.player.hasRedKey).toBe(false);
    expect(fresh.player.hasBow).toBe(true);
  });
});
