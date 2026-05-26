import { beforeEach, describe, expect, it, vi } from 'vitest';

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
  createInitialState, updateGame,
  arrowBurstCooldownFrames, arrowBurstCapacityCeiling,
} from '../game/engine';
import { applySave, SaveData } from '../game/save';
import { GameState, Item, NPC, TILE_SIZE, SCREEN_COLS } from '../game/types';

// Sprint 28.5: arrow burst capacity, scaling cooldown, shop ceiling, save migration.

function makeFloorRoomState(items: Item[]): GameState {
  const state = createInitialState();
  state.gamePhase = 'playing';
  state.currentSlot = -1;
  state.currentScreen = { x: 0, y: 0 };
  const tiles: any[][] = [];
  for (let r = 0; r < 11; r++) {
    const row: any[] = [];
    for (let c = 0; c < 16; c++) row.push(6); // dungeon_floor
    tiles.push(row);
  }
  state.rooms.set('0,0', {
    tiles,
    enemies: [],
    items,
    npcs: [],
    exits: {},
    roomType: 'cave',
  });
  state.exploredRooms.add('0,0');
  state.player.pos.x = 7 * TILE_SIZE;
  state.player.pos.y = 5 * TILE_SIZE;
  return state;
}

function placePlayerOnSlot(state: GameState, npc: NPC, slotIndex: number): void {
  const iconSize = 16;
  const slotSpacing = 48;
  const rowCenter = SCREEN_COLS * TILE_SIZE / 2;
  const slots = npc.shopItems!;
  const totalW = (slots.length - 1) * slotSpacing;
  const firstX = Math.round(rowCenter - totalW / 2 - iconSize / 2);
  const rowY = npc.pos.y + 28;
  state.player.pos.x = firstX + slotIndex * slotSpacing;
  state.player.pos.y = rowY;
}

function makeShopState(shopItems: { type: Item['type']; cost: number; sold: boolean }[]): GameState {
  const state = createInitialState();
  state.gamePhase = 'playing';
  state.currentSlot = -1;
  state.currentScreen = { x: -2, y: 0 };
  const tiles: any[][] = [];
  for (let r = 0; r < 11; r++) {
    const row: any[] = [];
    for (let c = 0; c < 16; c++) row.push(6);
    tiles.push(row);
  }
  const merchant: NPC = {
    type: 'merchant',
    pos: { x: 7 * TILE_SIZE, y: 2 * TILE_SIZE },
    width: 16, height: 16,
    message: '',
    given: false,
    shopItems,
  };
  state.rooms.set('-2,0', {
    tiles,
    enemies: [],
    items: [],
    npcs: [merchant],
    exits: {},
    roomType: 'cave',
  });
  state.exploredRooms.add('-2,0');
  return state;
}

function pressBuy(state: GameState): void {
  updateGame(state, new Set(['z']));
  updateGame(state, new Set());
}

function emptySave(): SaveData {
  return {
    health: 6, maxHealth: 6, rupees: 0, keys: 0, bombs: 3,
    hasSword: true, hasBoomerang: false, hasShield: false,
    hasUpgradedShield: false, shieldDurability: 0, shieldMaxDurability: 0,
    selectedItem: 'boomerang', collectedItems: {}, deadEnemies: {},
    unlockedDoors: {}, npcGiven: {},
  };
}

describe('Sprint 28.5 — arrowBurstCooldownFrames scaling', () => {
  it('cap=3 → 300 frames (5s)', () => {
    expect(arrowBurstCooldownFrames(3)).toBe(300);
  });
  it('cap=4 → 360 frames (6s)', () => {
    expect(arrowBurstCooldownFrames(4)).toBe(360);
  });
  it('cap=9 → 660 frames (11s)', () => {
    expect(arrowBurstCooldownFrames(9)).toBe(660);
  });
  it('cap below 3 floors at 5s (defensive — no negative scaling)', () => {
    expect(arrowBurstCooldownFrames(2)).toBe(300);
  });
});

describe('Sprint 28.5 — arrowBurstCapacityCeiling', () => {
  it('no dungeons cleared → ceiling 3', () => {
    expect(arrowBurstCapacityCeiling([false, false, false, false, false, false, false, false, false])).toBe(3);
  });
  it('D1 cleared → ceiling 3 (highest=1, +1=2, floor at 3)', () => {
    const t = [true, false, false, false, false, false, false, false, false];
    expect(arrowBurstCapacityCeiling(t)).toBe(3);
  });
  it('D2 cleared → ceiling 3 (highest=2, +1=3)', () => {
    const t = [true, true, false, false, false, false, false, false, false];
    expect(arrowBurstCapacityCeiling(t)).toBe(3);
  });
  it('D3 cleared → ceiling 4', () => {
    const t = [true, true, true, false, false, false, false, false, false];
    expect(arrowBurstCapacityCeiling(t)).toBe(4);
  });
  it('D8 cleared → ceiling 9', () => {
    const t = [true, true, true, true, true, true, true, true, false];
    expect(arrowBurstCapacityCeiling(t)).toBe(9);
  });
  it('all 9 dungeons cleared → ceiling 9 (hard cap)', () => {
    const t = [true, true, true, true, true, true, true, true, true];
    expect(arrowBurstCapacityCeiling(t)).toBe(9);
  });
  it('undefined triforcePieces → ceiling 3', () => {
    expect(arrowBurstCapacityCeiling(undefined)).toBe(3);
  });
});

describe('Sprint 28.5 — bow pickup grants capacity 3', () => {
  it('walking onto a bow floor item sets hasBow + arrowBurstCapacity=3', () => {
    const bow: Item = {
      type: 'bow',
      pos: { x: 7 * TILE_SIZE, y: 5 * TILE_SIZE },
      width: 16, height: 16,
      collected: false,
    };
    const state = makeFloorRoomState([bow]);
    expect(state.player.hasBow).toBe(false);
    expect(state.player.arrowBurstCapacity).toBeUndefined();
    updateGame(state, new Set());

    expect(state.player.hasBow).toBe(true);
    expect(state.player.arrowBurstCapacity).toBe(3);
  });
});

describe('Sprint 28.5 — burst-count cap reads from arrowBurstCapacity', () => {
  function fireN(state: GameState, n: number): void {
    for (let i = 0; i < n; i++) {
      updateGame(state, new Set(['0']));
      updateGame(state, new Set());
    }
  }

  it('firing 4 shots at cap=4 triggers cooldown', () => {
    const state = makeFloorRoomState([]);
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 4;
    state.player.arrowBurstCount = 0;
    state.player.arrowBurstCooldownEnd = 0;

    fireN(state, 4);

    expect(state.player.arrowBurstCount).toBe(4);
    expect((state.player.arrowBurstCooldownEnd ?? 0)).toBeGreaterThan(0);
  });

  it('firing 4 shots at cap=5 does NOT trigger cooldown', () => {
    const state = makeFloorRoomState([]);
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 5;
    state.player.arrowBurstCount = 0;
    state.player.arrowBurstCooldownEnd = 0;

    fireN(state, 4);

    expect(state.player.arrowBurstCount).toBe(4);
    expect((state.player.arrowBurstCooldownEnd ?? 0)).toBe(0);
  });

  it('firing 9 shots at cap=9 triggers cooldown after the 9th shot', () => {
    const state = makeFloorRoomState([]);
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 9;
    state.player.arrowBurstCount = 0;
    state.player.arrowBurstCooldownEnd = 0;

    fireN(state, 9);

    expect(state.player.arrowBurstCount).toBe(9);
    expect((state.player.arrowBurstCooldownEnd ?? 0)).toBeGreaterThan(0);
  });
});

describe('Sprint 28.5 — shop arrow_capacity_upgrade buy logic', () => {
  beforeEach(() => {
    try { localStorage.clear(); } catch { /* test env: localStorage unset is fine */ }
  });

  it('blocked at ceiling: kid with no dungeons cleared + cap=3 → blocked, no rupees deducted', () => {
    const state = makeShopState([{ type: 'arrow_capacity_upgrade', cost: 100, sold: false }]);
    state.player.rupees = 500;
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 3;
    state.player.triforcePieces = [false, false, false, false, false, false, false, false, false];
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.arrowBurstCapacity).toBe(3);
    expect(state.player.rupees).toBe(500);
    expect(state.activeMessage).toBe('YOU NEED MORE TREASURE');
  });

  it('blocked at ceiling: D2 cleared + cap=3 → ceiling 3, blocked', () => {
    const state = makeShopState([{ type: 'arrow_capacity_upgrade', cost: 100, sold: false }]);
    state.player.rupees = 500;
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 3;
    state.player.triforcePieces = [true, true, false, false, false, false, false, false, false];
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.arrowBurstCapacity).toBe(3);
    expect(state.player.rupees).toBe(500);
    expect(state.activeMessage).toBe('YOU NEED MORE TREASURE');
  });

  it('purchase succeeds: D3 cleared + cap=3 → ceiling 4, ends at cap=4', () => {
    const state = makeShopState([{ type: 'arrow_capacity_upgrade', cost: 100, sold: false }]);
    state.player.rupees = 500;
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 3;
    state.player.triforcePieces = [true, true, true, false, false, false, false, false, false];
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.arrowBurstCapacity).toBe(4);
    expect(state.player.rupees).toBe(400);
  });

  it('purchase succeeds: D8 cleared + cap=8 → ceiling 9, ends at cap=9', () => {
    const state = makeShopState([{ type: 'arrow_capacity_upgrade', cost: 100, sold: false }]);
    state.player.rupees = 500;
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 8;
    state.player.triforcePieces = [true, true, true, true, true, true, true, true, false];
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.arrowBurstCapacity).toBe(9);
    expect(state.player.rupees).toBe(400);
  });

  it('blocked at hard cap 9: all dungeons cleared + cap=9 → blocked', () => {
    const state = makeShopState([{ type: 'arrow_capacity_upgrade', cost: 100, sold: false }]);
    state.player.rupees = 500;
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 9;
    state.player.triforcePieces = [true, true, true, true, true, true, true, true, true];
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.arrowBurstCapacity).toBe(9);
    expect(state.player.rupees).toBe(500);
    expect(state.activeMessage).toBe('YOU NEED MORE TREASURE');
  });

  it('insufficient rupees blocks the buy', () => {
    const state = makeShopState([{ type: 'arrow_capacity_upgrade', cost: 100, sold: false }]);
    state.player.rupees = 50;
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 3;
    state.player.triforcePieces = [true, true, true, false, false, false, false, false, false];
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.arrowBurstCapacity).toBe(3);
    expect(state.player.rupees).toBe(50);
    expect(state.activeMessage).toBe('NOT ENOUGH RUPEES');
  });

  it('purchase resets arrowBurstCount and cooldown to give the new cap immediately', () => {
    const state = makeShopState([{ type: 'arrow_capacity_upgrade', cost: 100, sold: false }]);
    state.player.rupees = 500;
    state.player.hasBow = true;
    state.player.arrowBurstCapacity = 3;
    state.player.arrowBurstCount = 3;
    state.player.arrowBurstCooldownEnd = 9999;
    state.player.triforcePieces = [true, true, true, false, false, false, false, false, false];
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.arrowBurstCapacity).toBe(4);
    expect(state.player.arrowBurstCount).toBe(0);
    expect(state.player.arrowBurstCooldownEnd).toBe(0);
  });
});

describe('Sprint 28.5 — save migration', () => {
  it('legacy save with hasBow=true and no arrowBurstCapacity → cap=5', () => {
    const state = createInitialState();
    const save: SaveData = { ...emptySave(), hasBow: true };
    applySave(state, save);

    expect(state.player.hasBow).toBe(true);
    expect(state.player.arrowBurstCapacity).toBe(5);
  });

  it('save with hasBow=false and no arrowBurstCapacity → undefined', () => {
    const state = createInitialState();
    const save: SaveData = { ...emptySave(), hasBow: false };
    applySave(state, save);

    expect(state.player.hasBow).toBe(false);
    expect(state.player.arrowBurstCapacity).toBeUndefined();
  });

  it('Sprint 28.5+ native save round-trips arrowBurstCapacity', () => {
    const state = createInitialState();
    const save: SaveData = { ...emptySave(), hasBow: true, arrowBurstCapacity: 7 };
    applySave(state, save);

    expect(state.player.arrowBurstCapacity).toBe(7);
  });

  it('cap=0 explicitly stored round-trips as 0 (not migrated to 5)', () => {
    const state = createInitialState();
    const save: SaveData = { ...emptySave(), hasBow: true, arrowBurstCapacity: 0 };
    applySave(state, save);

    expect(state.player.arrowBurstCapacity).toBe(0);
  });
});
