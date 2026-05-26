import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(),
  playHitSfx: vi.fn(),
  playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(),
  playItemSfx: vi.fn(),
  playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(),
  playKeySfx: vi.fn(),
  playTriforceSfx: vi.fn(),
  playGameOverSfx: vi.fn(),
  playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(),
  playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(),
  startMusic: vi.fn(),
  stopMusic: vi.fn(),
  initAudio: vi.fn(),
  toggleMusic: vi.fn(() => true),
  toggleSfx: vi.fn(() => true),
  isMusicEnabled: vi.fn(() => true),
  isSfxEnabled: vi.fn(() => true),
}));

import { createInitialState, updateGame } from '../game/engine';
import { TILE_SIZE, SCREEN_COLS, SCREEN_ROWS } from '../game/types';

const SOLID_TILES = new Set([1, 2, 4, 7, 9, 10, 11, 12]);

function collidesWithTiles(x: number, y: number, w: number, h: number, tiles: number[][]): boolean {
  const margin = 2;
  const left = Math.floor((x + margin) / TILE_SIZE);
  const right = Math.floor((x + w - margin - 1) / TILE_SIZE);
  const top = Math.floor((y + margin) / TILE_SIZE);
  const bottom = Math.floor((y + h - margin - 1) / TILE_SIZE);

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      if (r < 0 || r >= SCREEN_ROWS || c < 0 || c >= SCREEN_COLS) continue;
      if (SOLID_TILES.has(tiles[r][c])) return true;
    }
  }

  return false;
}

describe('movement and warp stability', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('does not bounce back out of the dungeon after entering the cave', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: 0, y: -1 };
    state.player.pos = { x: 7 * TILE_SIZE, y: 2 * TILE_SIZE };

    updateGame(state, new Set());
    expect(state.currentScreen).toEqual({ x: 0, y: -2 });

    for (let i = 0; i < 20; i++) {
      updateGame(state, new Set());
    }

    expect(state.currentScreen).toEqual({ x: 0, y: -2 });
  });

  it('lets the player walk away from the dungeon stairs after warping in', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: 0, y: -1 };
    state.player.pos = { x: 7 * TILE_SIZE, y: 2 * TILE_SIZE };

    updateGame(state, new Set());
    const startY = state.player.pos.y;

    for (let i = 0; i < 8; i++) {
      updateGame(state, new Set(['w']));
    }

    expect(state.currentScreen).toEqual({ x: 0, y: -2 });
    expect(state.player.pos.y).toBeLessThan(startY);
  });

  it('keeps every warp destination walkable and stable for an idle frame', () => {
    const world = createInitialState().rooms;

    for (const [roomKey, room] of world.entries()) {
      if (!room.warps?.length) continue;

      const [screenX, screenY] = roomKey.split(',').map(Number);

      for (const warp of room.warps) {
        const state = createInitialState();
        state.gamePhase = 'playing';
        state.currentScreen = { x: screenX, y: screenY };
        state.player.pos = { x: warp.tileCol * TILE_SIZE, y: warp.tileRow * TILE_SIZE };

        updateGame(state, new Set());
        const destinationKey = `${state.currentScreen.x},${state.currentScreen.y}`;
        const destinationRoom = state.rooms.get(destinationKey);

        expect(destinationRoom, `Missing destination room for warp from ${roomKey}`).toBeDefined();
        expect(
          collidesWithTiles(
            state.player.pos.x,
            state.player.pos.y,
            state.player.width,
            state.player.height,
            destinationRoom!.tiles,
          ),
          `Spawn collided after warp from ${roomKey}`,
        ).toBe(false);

        updateGame(state, new Set());
        expect(`${state.currentScreen.x},${state.currentScreen.y}`).toBe(destinationKey);
      }
    }
  });

  it('every scroll exit leads to a valid room that exists', () => {
    const world = createInitialState().rooms;

    for (const [roomKey, room] of world.entries()) {
      for (const [dir, target] of Object.entries(room.exits)) {
        if (!target) continue;
        const destKey = `${target.screenX},${target.screenY}`;
        expect(world.has(destKey), `Room ${roomKey} exit ${dir} → ${destKey} missing`).toBe(true);
      }
    }
  });

  it('every scroll exit leads to a room where the opposite edge has a walkable tile', () => {
    const world = createInitialState().rooms;
    const failures: string[] = [];
    // For edge checks, locked doors (9) and bombable walls (10) count as passable
    const EDGE_SOLID = new Set([1, 2, 4, 7, 11, 12]);

    for (const [roomKey, room] of world.entries()) {
      for (const [dir, target] of Object.entries(room.exits)) {
        if (!target) continue;
        const destKey = `${target.screenX},${target.screenY}`;
        const destRoom = world.get(destKey);
        if (!destRoom) continue;

        // Check that the destination room has the opposite exit back
        // OR has at least one walkable tile on the arrival edge
        const tiles = destRoom.tiles;
        let hasWalkable = false;

        if (dir === 'up') {
          for (let c = 0; c < SCREEN_COLS; c++) {
            if (!EDGE_SOLID.has(tiles[SCREEN_ROWS - 1]?.[c])) { hasWalkable = true; break; }
          }
        } else if (dir === 'down') {
          for (let c = 0; c < SCREEN_COLS; c++) {
            if (!EDGE_SOLID.has(tiles[0]?.[c])) { hasWalkable = true; break; }
          }
        } else if (dir === 'left') {
          for (let r = 0; r < SCREEN_ROWS; r++) {
            if (!EDGE_SOLID.has(tiles[r]?.[SCREEN_COLS - 1])) { hasWalkable = true; break; }
          }
        } else if (dir === 'right') {
          for (let r = 0; r < SCREEN_ROWS; r++) {
            if (!EDGE_SOLID.has(tiles[r]?.[0])) { hasWalkable = true; break; }
          }
        }

        if (!hasWalkable) failures.push(`${roomKey} → ${dir} → ${destKey}`);
      }
    }

    expect(failures, `Blocked edges: ${failures.join(', ')}`).toEqual([]);
  });

  it('shop room (-2,0) can be exited via stairs warp', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: -2, y: 0 };
    state.player.pos = { x: 7 * TILE_SIZE, y: 10 * TILE_SIZE };

    updateGame(state, new Set());

    // Should have warped out
    expect(state.currentScreen).toEqual({ x: -1, y: 0 });

    // Should not bounce back
    for (let i = 0; i < 20; i++) {
      updateGame(state, new Set());
    }
    expect(state.currentScreen).toEqual({ x: -1, y: 0 });
  });
});
