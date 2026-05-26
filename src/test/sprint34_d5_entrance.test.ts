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

import { createInitialState, updateGame } from '../game/engine';
import { TILE_SIZE } from '../game/types';

// Sprint 34: D5 entrance regression. Sprint 22.5 had moved the (-4,-1) cave-
// mouth warp tileRow 4 → 2 chasing a sprite-art detail, but the screen
// template's cave-mouth (C tile, type 5) stayed at row 4. Result: the kid
// walked onto the visible cave mouth with correct triforce + rupees, the
// warp didn't fire, and entering D5 required walking PAST the cave to plain
// grass two tiles further north — non-discoverable. Sprint 34 realigns the
// warp to (7,4) to match the visible geometry and the D4/D6/D7/D8 convention.

const D5_OVERWORLD = '-4,-1';
const CAVE_TILE_COL = 7;
const CAVE_TILE_ROW = 4; // Position of `C` in screen_n4_n1.

describe('Sprint 34 — D5 entrance warp aligns with cave-mouth tile', () => {
  it('the (-4,-1) warp is registered on the cave-mouth tile (7,4), not on plain grass', () => {
    const state = createInitialState();
    const room = state.rooms.get(D5_OVERWORLD)!;
    expect(room).toBeDefined();
    const warpToD5 = room.warps?.find(w => w.targetScreen.x === 0 && w.targetScreen.y === -35);
    expect(warpToD5).toBeDefined();
    expect(warpToD5!.tileCol).toBe(CAVE_TILE_COL);
    expect(warpToD5!.tileRow).toBe(CAVE_TILE_ROW);

    // The tile under the warp must actually be a cave_entrance (type 5).
    expect(room.tiles[CAVE_TILE_ROW][CAVE_TILE_COL]).toBe(5);
  });

  it('standing on the cave-mouth with D4 triforce + 50r warps to (0,-35)', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: -4, y: -1 };
    state.player.triforcePieces[3] = true;       // D4 Snake (Manhandla).
    state.player.rupees = 100;
    state.player.pos = { x: CAVE_TILE_COL * TILE_SIZE, y: CAVE_TILE_ROW * TILE_SIZE };

    updateGame(state, new Set());

    expect(state.currentScreen).toEqual({ x: 0, y: -35 });
    // Toll consumed.
    expect(state.player.rupees).toBe(50);
  });

  it('without D4 triforce the gate refuses, kid stays on (-4,-1)', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: -4, y: -1 };
    state.player.triforcePieces[3] = false;
    state.player.rupees = 100;
    state.player.pos = { x: CAVE_TILE_COL * TILE_SIZE, y: CAVE_TILE_ROW * TILE_SIZE };

    updateGame(state, new Set());

    expect(state.currentScreen).toEqual({ x: -4, y: -1 });
    expect(state.activeMessage).toMatch(/TRIFORCE OF SNAKE/);
    // No toll charged.
    expect(state.player.rupees).toBe(100);
  });

  it('with triforce but under 50r the gate refuses', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: -4, y: -1 };
    state.player.triforcePieces[3] = true;
    state.player.rupees = 49;
    state.player.pos = { x: CAVE_TILE_COL * TILE_SIZE, y: CAVE_TILE_ROW * TILE_SIZE };

    updateGame(state, new Set());

    expect(state.currentScreen).toEqual({ x: -4, y: -1 });
    expect(state.activeMessage).toMatch(/50 RUPEES/);
    expect(state.player.rupees).toBe(49);
  });
});
