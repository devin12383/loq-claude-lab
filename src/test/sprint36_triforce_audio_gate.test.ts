import { describe, expect, it, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  playTriforceSfx: vi.fn(),
  playFanfare: vi.fn(),
  playItemSfx: vi.fn(),
  stopMusic: vi.fn(),
}));

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(), playHitSfx: vi.fn(), playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(), playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(), playKeySfx: vi.fn(),
  playTriforceSfx: mocks.playTriforceSfx,
  playGameOverSfx: vi.fn(), playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(), playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(), playShieldPlinkSfx: vi.fn(),
  playItemSfx: mocks.playItemSfx,
  startMusic: vi.fn(),
  stopMusic: mocks.stopMusic,
  playFanfare: mocks.playFanfare,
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

import { buildWorldMap } from '../game/maps';
import { updateGame } from '../game/engine';
import type { GameState, Item } from '../game/types';

// Sprint 36 Item 7 — the triforce piece audio + pickup gates on the
// SAME room's heart_container being collected. Pre-fix the fanfare
// fired even when the kid hadn't yet picked up the heart container,
// producing a jarring audio cue. Post-fix: silent until the heart
// container is collected; once collected, normal pickup resumes.

function makeStateWithRoom(roomKey: string, screenY: number): GameState {
  const rooms = buildWorldMap();
  return {
    player: {
      pos: { x: 0, y: 0 }, width: 16, height: 16,
      direction: 'down' as const,
      health: 6, maxHealth: 6,
      attacking: false, attackTimer: 0,
      invincible: false, invincibleTimer: 0,
      rupees: 0, keys: 0, bombs: 0,
      hasSword: true, hasFireSword: false,
      hasBoomerang: false,
      hasMediumIceBoomerang: false,
      hasShield: false, hasUpgradedShield: false, hasShieldUpgrade: false,
      hasBow: false, arrows: 0,
      shieldDurability: 0, shieldMaxDurability: 0,
      moveTimer: 0, selectedItem: 'boomerang' as const, knockback: null,
      swordBeamCooldown: 0,
      triforcePieces: new Array(9).fill(false),
      hasFairyBottle: true, // Sprint 28.6 D3 gate (so we test only the heart-container gate, not the fairy-bottle gate).
    } as unknown as GameState['player'],
    currentScreen: { x: parseInt(roomKey.split(',')[0]), y: screenY },
    rooms,
    projectiles: [], bombs: [], boomerang: null,
    gamePhase: 'playing' as const,
    currentSlot: 0,
    screenTransition: null, warpEmerge: null,
    activeMessage: null, messageTimer: 0,
    exploredRooms: new Set([roomKey]),
    gameFrame: 0,
  } as unknown as GameState;
}

describe('Sprint 36 Item 7 — triforce audio gates on heart container collected', () => {
  beforeEach(() => {
    mocks.playTriforceSfx.mockClear();
    mocks.playFanfare.mockClear();
  });

  it('D3 (0,-25): with uncollected heart_container in room, walking onto triforce plays NO SFX, NO fanfare, leaves triforce on floor', () => {
    const state = makeStateWithRoom('0,-25', -25);
    const room = state.rooms.get('0,-25')!;
    // Place a triforce + heart_container in the room.
    const triforce: Item = { type: 'triforce', pos: { x: 7 * 16, y: 4 * 16 }, width: 16, height: 16, collected: false };
    const hc: Item = { type: 'heart_container', pos: { x: 5 * 16, y: 5 * 16 }, width: 16, height: 16, collected: false };
    room.items.push(triforce, hc);

    // Place player on the triforce tile.
    state.player.pos = { x: 7 * 16, y: 4 * 16 };
    updateGame(state, new Set());

    expect(triforce.collected, 'triforce should remain on the floor').toBe(false);
    expect(mocks.playTriforceSfx, 'no triforce SFX').not.toHaveBeenCalled();
    expect(mocks.playFanfare, 'no triforce fanfare').not.toHaveBeenCalled();
    expect(state.player.triforcePieces[2], 'D3 piece should NOT be granted').toBe(false);
  });

  it('D3 (0,-25): with heart_container already collected, walking onto triforce plays SFX + fanfare and grants the piece', () => {
    const state = makeStateWithRoom('0,-25', -25);
    const room = state.rooms.get('0,-25')!;
    const triforce: Item = { type: 'triforce', pos: { x: 7 * 16, y: 4 * 16 }, width: 16, height: 16, collected: false };
    const hc: Item = { type: 'heart_container', pos: { x: 5 * 16, y: 5 * 16 }, width: 16, height: 16, collected: true };
    room.items.push(triforce, hc);

    state.player.pos = { x: 7 * 16, y: 4 * 16 };
    updateGame(state, new Set());

    expect(mocks.playTriforceSfx, 'triforce SFX should fire').toHaveBeenCalled();
    expect(mocks.playFanfare, 'triforce fanfare should fire').toHaveBeenCalledWith('triforce');
    expect(state.player.triforcePieces[2], 'D3 piece granted').toBe(true);
  });

  it('D1 (2,-7): same gating applies game-wide (heart_container in same room must be collected first)', () => {
    const state = makeStateWithRoom('2,-7', -7);
    state.currentScreen = { x: 2, y: -7 };
    const room = state.rooms.get('2,-7')!;
    const triforce: Item = { type: 'triforce', pos: { x: 7 * 16, y: 5 * 16 }, width: 16, height: 16, collected: false };
    const hc: Item = { type: 'heart_container', pos: { x: 5 * 16, y: 5 * 16 }, width: 16, height: 16, collected: false };
    room.items.push(triforce, hc);

    state.player.pos = { x: 7 * 16, y: 5 * 16 };
    updateGame(state, new Set());

    expect(triforce.collected).toBe(false);
    expect(mocks.playTriforceSfx).not.toHaveBeenCalled();
    expect(mocks.playFanfare).not.toHaveBeenCalled();
  });
});
