import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(), playHitSfx: vi.fn(), playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(), playItemSfx: vi.fn(), playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(), playKeySfx: vi.fn(), playTriforceSfx: vi.fn(),
  playGameOverSfx: vi.fn(), playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(), playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(), playShieldPlinkSfx: vi.fn(),
  startMusic: vi.fn(), stopMusic: vi.fn(),
  initAudio: vi.fn(), toggleMusic: vi.fn(() => true),
  toggleSfx: vi.fn(() => true), isMusicEnabled: vi.fn(() => true),
  isSfxEnabled: vi.fn(() => true),
}));

import { createInitialState, updateGame } from '../game/engine';
import { applySave, SaveData } from '../game/save';
import { GameState, Item, NPC, TILE_SIZE, SCREEN_COLS } from '../game/types';

// Sprint 27.7: shield-buy rules + save migration tests.
// Drives the shop buy logic via updateGame, replicating the same slot
// geometry the engine uses (iconSize=16, slotSpacing=48, rowCenter=
// SCREEN_COLS*TILE_SIZE/2, rowY=npc.pos.y+28 — see checkNPCInteraction).

const SHIELD_FULL_DUR = { wood: 20, magic: 40, mirror: 80 } as const;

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
  state.currentSlot = -1;  // skip auto-save
  state.currentScreen = { x: -2, y: 0 };
  // Replace whatever is in (-2,0) with a minimal shop room: empty grass +
  // a single merchant NPC carrying the items under test. Avoids relying on
  // the canonical map's particular slot order.
  const tiles: any[][] = [];
  for (let r = 0; r < 11; r++) {
    const row: any[] = [];
    for (let c = 0; c < 16; c++) row.push(6);  // dungeon_floor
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
  // Two frames: frame 1 has 'z' pressed (edge-trigger fires); frame 2
  // releases so a follow-up call would re-arm. Buy logic edge-triggers
  // on first press.
  updateGame(state, new Set(['z']));
  updateGame(state, new Set());
}

describe('Sprint 27.7 — shield buy rules', () => {
  beforeEach(() => {
    // No localStorage usage in these tests, but reset just in case.
    try { localStorage.clear(); } catch { /* test env: localStorage unset is fine */ }
  });

  it('buying same tier refills durability at full price', () => {
    const state = makeShopState([{ type: 'wood_shield', cost: 30, sold: false }]);
    state.player.rupees = 100;
    state.player.shield_tier = 'wood';
    state.player.shield_durability = 5;
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.shield_tier).toBe('wood');
    expect(state.player.shield_durability).toBe(SHIELD_FULL_DUR.wood);
    expect(state.player.rupees).toBe(70);
  });

  it('buying higher tier upgrades and discards old', () => {
    const state = makeShopState([{ type: 'magic_shield', cost: 80, sold: false }]);
    state.player.rupees = 200;
    state.player.shield_tier = 'wood';
    state.player.shield_durability = 18;
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.shield_tier).toBe('magic');
    expect(state.player.shield_durability).toBe(SHIELD_FULL_DUR.magic);
    expect(state.player.rupees).toBe(120);
  });

  it('buying lower tier is blocked — message shown, no rupees deducted, shield unchanged', () => {
    const state = makeShopState([{ type: 'wood_shield', cost: 30, sold: false }]);
    state.player.rupees = 100;
    state.player.shield_tier = 'magic';
    state.player.shield_durability = 35;
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.shield_tier).toBe('magic');
    expect(state.player.shield_durability).toBe(35);
    expect(state.player.rupees).toBe(100);
    expect(state.activeMessage).toBe("YOU DON'T WANT THAT ONE");
  });

  it('first shield purchase from no-shield → owned at full durability + legacy flags synced', () => {
    const state = makeShopState([{ type: 'wood_shield', cost: 30, sold: false }]);
    state.player.rupees = 100;
    state.player.shield_tier = null;
    state.player.shield_durability = 0;
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.shield_tier).toBe('wood');
    expect(state.player.shield_durability).toBe(SHIELD_FULL_DUR.wood);
    expect(state.player.rupees).toBe(70);
    expect(state.player.hasShield).toBe(true);
    expect(state.player.hasSmallShield).toBe(true);
    expect(state.player.hasBigShield).toBe(false);
  });

  it('upgrade to magic syncs hasBigShield true', () => {
    const state = makeShopState([{ type: 'magic_shield', cost: 80, sold: false }]);
    state.player.rupees = 200;
    state.player.shield_tier = 'wood';
    state.player.shield_durability = 20;
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.shield_tier).toBe('magic');
    expect(state.player.hasBigShield).toBe(true);
    expect(state.player.hasSmallShield).toBe(true);
    expect(state.player.hasUpgradedShield).toBe(false);
  });

  it('upgrade to mirror syncs hasUpgradedShield true', () => {
    const state = makeShopState([{ type: 'mirror_shield', cost: 150, sold: false }]);
    state.player.rupees = 200;
    state.player.shield_tier = 'magic';
    state.player.shield_durability = 40;
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.shield_tier).toBe('mirror');
    expect(state.player.hasUpgradedShield).toBe(true);
    expect(state.player.hasBigShield).toBe(true);
  });

  it('not enough rupees blocks the buy without state change', () => {
    const state = makeShopState([{ type: 'wood_shield', cost: 30, sold: false }]);
    state.player.rupees = 5;
    state.player.shield_tier = null;
    state.player.shield_durability = 0;
    const merchant = state.rooms.get('-2,0')!.npcs[0];
    placePlayerOnSlot(state, merchant, 0);
    pressBuy(state);

    expect(state.player.shield_tier).toBeNull();
    expect(state.player.rupees).toBe(5);
    expect(state.activeMessage).toBe('NOT ENOUGH RUPEES');
  });
});

describe('Sprint 27.7 — shield save migration', () => {
  function emptySave(): SaveData {
    return {
      health: 6, maxHealth: 6, rupees: 0, keys: 0, bombs: 3,
      hasSword: true, hasBoomerang: false, hasShield: false,
      hasUpgradedShield: false, shieldDurability: 0, shieldMaxDurability: 0,
      selectedItem: 'boomerang', collectedItems: {}, deadEnemies: {},
      unlockedDoors: {}, npcGiven: {},
    };
  }

  it('Sprint 27.6 save with equipped_shield="magic" + 32 dur → shield_tier=magic + 32', () => {
    const state = createInitialState();
    const save: SaveData = {
      ...emptySave(),
      wood_shield_owned: true,
      wood_shield_durability: 12,
      magic_shield_owned: true,
      magic_shield_durability: 32,
      mirror_shield_owned: false,
      mirror_shield_durability: 0,
      equipped_shield: 'magic',
    };
    applySave(state, save);

    expect(state.player.shield_tier).toBe('magic');
    expect(state.player.shield_durability).toBe(32);
    expect(state.player.hasBigShield).toBe(true);
  });

  it('Sprint 27.6 save with no equipped_shield but multiple owned tiers → highest tier kept', () => {
    const state = createInitialState();
    const save: SaveData = {
      ...emptySave(),
      wood_shield_owned: true,
      wood_shield_durability: 18,
      magic_shield_owned: true,
      magic_shield_durability: 25,
      mirror_shield_owned: false,
      mirror_shield_durability: 0,
      equipped_shield: null,
    };
    applySave(state, save);

    expect(state.player.shield_tier).toBe('magic');
    expect(state.player.shield_durability).toBe(25);
  });

  it('Sprint 27.6 save with mirror owned but nothing equipped → mirror tier kept', () => {
    const state = createInitialState();
    const save: SaveData = {
      ...emptySave(),
      wood_shield_owned: true,
      wood_shield_durability: 5,
      mirror_shield_owned: true,
      mirror_shield_durability: 60,
      equipped_shield: null,
    };
    applySave(state, save);

    expect(state.player.shield_tier).toBe('mirror');
    expect(state.player.shield_durability).toBe(60);
    expect(state.player.hasUpgradedShield).toBe(true);
  });

  it('pre-Sprint-27.6 legacy hasSmallShield=true → wood at 20', () => {
    const state = createInitialState();
    const save: SaveData = { ...emptySave(), hasSmallShield: true };
    applySave(state, save);

    expect(state.player.shield_tier).toBe('wood');
    expect(state.player.shield_durability).toBe(20);
  });

  it('pre-Sprint-27.6 legacy hasBigShield=true → magic at 40', () => {
    const state = createInitialState();
    const save: SaveData = { ...emptySave(), hasSmallShield: true, hasBigShield: true };
    applySave(state, save);

    expect(state.player.shield_tier).toBe('magic');
    expect(state.player.shield_durability).toBe(40);
  });

  it('save with no shield evidence → null tier + 0 durability', () => {
    const state = createInitialState();
    const save: SaveData = emptySave();
    applySave(state, save);

    expect(state.player.shield_tier).toBeNull();
    expect(state.player.shield_durability).toBe(0);
    expect(state.player.hasShield).toBe(false);
  });

  it('Sprint 27.7 native save round-trips shield_tier + shield_durability', () => {
    const state = createInitialState();
    const save: SaveData = {
      ...emptySave(),
      shield_tier: 'mirror',
      shield_durability: 47,
    };
    applySave(state, save);

    expect(state.player.shield_tier).toBe('mirror');
    expect(state.player.shield_durability).toBe(47);
  });
});
