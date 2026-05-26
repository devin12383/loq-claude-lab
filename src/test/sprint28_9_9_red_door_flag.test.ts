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

import {
  createInitialState, updateGame, shouldRegenerateCollected,
  isItemHidden, roomToDungeon, RED_DOOR_TO_DUNGEON,
} from '../game/engine';
import { applySave, respawnState, type SaveData } from '../game/save';
import type { GameState, Item } from '../game/types';

// Sprint 28.9.9 — per-profile redDoorsOpened flag. Replaces the Sprint 28.9.6
// respawn-only red_key reset with a flag that lives in the save and
// permanently records "this dungeon's red door has been opened by this
// profile." red_key items respawn while the flag is false; once true, the
// kid doesn't need the key anymore (door is open) so collected-state
// semantics resume.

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
  state.currentSlot = -1;
}

// =============================================================================
// Test 1 — Fresh state has redDoorsOpened: {} (empty object, not undefined).
// =============================================================================
describe('Sprint 28.9.9 #1 — fresh state has empty redDoorsOpened map', () => {
  it('createInitialState seeds redDoorsOpened to {}', () => {
    const state = createInitialState();
    expect(state.player.redDoorsOpened).toEqual({});
  });
});

// =============================================================================
// Test 2 — Pre-29.9 saves load cleanly (legacy save without the field).
// =============================================================================
describe('Sprint 28.9.9 #2 — legacy save without redDoorsOpened loads cleanly', () => {
  it('applySave on a save missing redDoorsOpened defaults to {} on player', () => {
    const state = createInitialState();
    readyForPlay(state);
    // Build a SaveData that explicitly omits the new field.
    const legacy = emptySave({ hasBow: true });
    expect((legacy as Record<string, unknown>).redDoorsOpened).toBeUndefined();
    applySave(state, legacy);
    expect(state.player.redDoorsOpened).toEqual({});
  });
});

// =============================================================================
// Test 3 — Save round-trip preserves redDoorsOpened entries.
// =============================================================================
describe('Sprint 28.9.9 #3 — redDoorsOpened round-trips through save', () => {
  it('applySave with redDoorsOpened: { D2: true } sets the flag', () => {
    const state = createInitialState();
    readyForPlay(state);
    const save = emptySave({ redDoorsOpened: { D2: true } });
    applySave(state, save);
    expect(state.player.redDoorsOpened).toEqual({ D2: true });
  });
});

// =============================================================================
// Test 4 — Consuming the D2 red_door sets redDoorsOpened.D2 = true.
// We simulate the door-touch path: place the kid adjacent to the (0,-14) red
// door tile cluster with hasRedKey=true and step the engine one frame so the
// red-door consumption branch in updateGame runs.
// =============================================================================
describe('Sprint 28.9.9 #4 — opening D2 red door flips redDoorsOpened.D2', () => {
  it('walking onto the (0,-14) red door consumes the key and sets the flag', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: 0, y: -14 };
    state.exploredRooms.add('0,-14');
    state.player.hasRedKey = true;
    expect(state.player.redDoorsOpened?.D2 ?? false).toBe(false);

    // The d2_r6_red_door template puts RD tiles on row 0 cols 7-8. Position
    // the kid one tile south, facing up — the consumption check runs against
    // the player's bounding box overlapping the row-1 / row-0 boundary.
    const room = state.rooms.get('0,-14')!;
    // Sanity: row 0 cols 7-8 are RD (16) at room build time.
    expect(room.tiles[0][7]).toBe(16);

    state.player.pos = { x: 7 * 16, y: 1 * 16 };
    state.player.direction = 'up';

    updateGame(state, new Set());

    expect(state.player.hasRedKey).toBe(false);
    expect(state.player.redDoorsOpened?.D2).toBe(true);
  });
});

// =============================================================================
// Test 5 — D2 red_key item is treated as visible (regrants) when collected=true,
// hasBow=true (gateFlag met), and redDoorsOpened.D2 is false.
// =============================================================================
describe('Sprint 28.9.9 #5 — D2 red_key respawns while D2 door not yet opened', () => {
  it('shouldRegenerateCollected returns true for D2 red_key with door closed', () => {
    const state = createInitialState();
    state.player.hasBow = true;
    state.player.hasRedKey = false;
    state.player.redDoorsOpened = {};
    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find((i: Item) => i.type === 'red_key')!;
    redKey.collected = true;
    const screen = { x: -1, y: -13 };
    expect(shouldRegenerateCollected(redKey, state.player, screen)).toBe(true);
    // And isItemHidden falls through (gateFlag hasBow met).
    expect(isItemHidden(redKey, state.player, room)).toBe(false);
  });
});

// =============================================================================
// Test 6 — D2 red_key is HIDDEN when collected AND redDoorsOpened.D2=true.
// =============================================================================
describe('Sprint 28.9.9 #6 — D2 red_key stays collected once D2 door opened', () => {
  it('shouldRegenerateCollected returns false for D2 red_key with door open', () => {
    const state = createInitialState();
    state.player.hasBow = true;
    state.player.hasRedKey = false;
    state.player.redDoorsOpened = { D2: true };
    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find((i: Item) => i.type === 'red_key')!;
    redKey.collected = true;
    const screen = { x: -1, y: -13 };
    // Door open + hasRedKey false + collected → still no respawn (door is
    // already open, kid doesn't need the key). regenerateUnless='hasRedKey'
    // would normally re-grant in this case but we've moved that policy
    // decision to the redDoorsOpened flag.
    expect(shouldRegenerateCollected(redKey, state.player, screen)).toBe(false);
  });
});

// =============================================================================
// Test 7 — D2 red_key is HIDDEN when gateFlag (hasBow) is not met.
// collected=false here so shouldRegenerateCollected isn't even consulted; the
// gate flag itself is what hides the item.
// =============================================================================
describe('Sprint 28.9.9 #7 — D2 red_key still gated on hasBow when not collected', () => {
  it('isItemHidden returns true for D2 red_key without hasBow', () => {
    const state = createInitialState();
    state.player.hasBow = false;
    state.player.hasRedKey = false;
    state.player.redDoorsOpened = {};
    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find((i: Item) => i.type === 'red_key')!;
    redKey.collected = false;
    expect(isItemHidden(redKey, state.player, room)).toBe(true);
  });
});

// =============================================================================
// Test 8 — Same scenario set for D4 with hasStepladder gate.
// =============================================================================
describe('Sprint 28.9.9 #8 — D4 red_key respawn semantics mirror D2', () => {
  it('D4 red_key respawns when door closed + hasStepladder met', () => {
    const state = createInitialState();
    state.player.hasStepladder = true;
    state.player.redDoorsOpened = {};
    const room = state.rooms.get('0,-31')!;
    const redKey = room.items.find((i: Item) => i.type === 'red_key')!;
    redKey.collected = true;
    const screen = { x: 0, y: -31 };
    expect(shouldRegenerateCollected(redKey, state.player, screen)).toBe(true);
    expect(isItemHidden(redKey, state.player, room)).toBe(false);
  });

  it('D4 red_key stays hidden once D4 red door opened', () => {
    const state = createInitialState();
    state.player.hasStepladder = true;
    state.player.redDoorsOpened = { D4: true };
    const room = state.rooms.get('0,-31')!;
    const redKey = room.items.find((i: Item) => i.type === 'red_key')!;
    redKey.collected = true;
    const screen = { x: 0, y: -31 };
    expect(shouldRegenerateCollected(redKey, state.player, screen)).toBe(false);
  });

  it('D4 red_key gated on hasStepladder when not collected', () => {
    const state = createInitialState();
    state.player.hasStepladder = false;
    state.player.redDoorsOpened = {};
    const room = state.rooms.get('0,-31')!;
    const redKey = room.items.find((i: Item) => i.type === 'red_key')!;
    redKey.collected = false;
    expect(isItemHidden(redKey, state.player, room)).toBe(true);
  });
});

// =============================================================================
// Test 9 — Window-close repro. Kid grabbed red_key in D4 stepladder room, died
// in boss room WITHOUT using the key, shut the window, reloaded. Pre-29.9 bug:
// hasRedKey=false (death state), red_key collected:true persisted, kid locked
// out. Post-29.9: redDoorsOpened.D4 is still false → the red_key is treated
// as visible / pickable on the next room load.
// =============================================================================
describe('Sprint 28.9.9 #9 — window-close lock-out is defeated by redDoorsOpened', () => {
  it('post-applySave, D4 red_key is pickable again with redDoorsOpened.D4 false', () => {
    const state = createInitialState();
    readyForPlay(state);
    // Build a save that mirrors the bug scenario: stepladder gate met,
    // red_key was collected, died (hasRedKey=false), no D4 door open.
    const save = emptySave({
      hasBow: true,
      hasStepladder: true,
      stepladderTaken: true,
      hasRedKey: false,
      collectedItems: { '0,-31': [0] }, // red_key is the only item in (0,-31)
      redDoorsOpened: {},
    });
    applySave(state, save);

    // Verify the collected mark stuck.
    const room = state.rooms.get('0,-31')!;
    const redKey = room.items.find((i: Item) => i.type === 'red_key')!;
    expect(redKey.collected).toBe(true);

    // Engine logic: shouldRegenerateCollected returns true → pickup loop
    // proceeds past the collected short-circuit. Gate flag passes
    // (hasStepladder true). The renderer respawnRedKey branch + pickup
    // branch will both treat the item as available.
    const screen = { x: 0, y: -31 };
    expect(shouldRegenerateCollected(redKey, state.player, screen)).toBe(true);
    expect(isItemHidden(redKey, state.player, room)).toBe(false);
  });
});

// =============================================================================
// Test 10 — Boss-respawn doesn't double-set the flag; opening D4's door across
// two lifetimes leaves redDoorsOpened.D4 still true (no harm, no regression).
// =============================================================================
describe('Sprint 28.9.9 #10 — flag is idempotent across respawn + re-open', () => {
  it('respawn after door open preserves redDoorsOpened.D4=true', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: 0, y: -34 }; // D4 boss room
    state.player.maxHealth = 8;
    state.player.redDoorsOpened = { D4: true };

    const fresh = respawnState(state);

    // Flag survives the respawn snapshot.
    expect(fresh.player.redDoorsOpened?.D4).toBe(true);
  });
});

// =============================================================================
// Bonus coverage — RED_DOOR_TO_DUNGEON map + roomToDungeon ranges. Belt and
// suspenders so future Sprint additions update the right table.
// =============================================================================
describe('Sprint 28.9.9 — RED_DOOR_TO_DUNGEON + roomToDungeon coverage', () => {
  it('every dungeon D1-D8 has a red-door entry', () => {
    const ids = new Set(Object.values(RED_DOOR_TO_DUNGEON));
    for (const d of ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8']) {
      expect(ids.has(d as 'D1')).toBe(true);
    }
  });

  it('roomToDungeon resolves dungeons across post-Sprint-30 / -31 layouts', () => {
    expect(roomToDungeon(0, -2)).toBe('D1');
    expect(roomToDungeon(0, -10)).toBe('D2');
    expect(roomToDungeon(2, -23)).toBe('D3');
    expect(roomToDungeon(0, -31)).toBe('D4');
    expect(roomToDungeon(0, -39)).toBe('D5');
    expect(roomToDungeon(0, -65)).toBe('D6');
    expect(roomToDungeon(0, -51)).toBe('D7');
    expect(roomToDungeon(0, -58)).toBe('D8');
    expect(roomToDungeon(0, 0)).toBeUndefined();
  });
});
