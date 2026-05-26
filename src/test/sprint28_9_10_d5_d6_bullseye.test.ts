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

import { buildWorldMap } from '../game/maps';
import { shouldRegenerateCollected } from '../game/engine';
import type { Room, TileType } from '../game/types';

// Sprint 28.9.10 — D5 + D6 red_key gated by bullseye block (replaces the
// meaningless hasBow gate that was always-true by the time the kid reached
// D5/D6). The red_key sits over a wall pillar at (col=11, row=7); the four
// cardinal-neighbour tiles are BE so the kid can't clip-pickup without
// shooting one of them. The redDoorsOpened-driven respawn (Sprint 28.9.9)
// continues to work because shouldRegenerateCollected gates on the
// per-dungeon flag for any red_key with screen coords, independent of
// gateFlag / regenerateUnless.

const F = 6;          // dungeon floor
const BE = 25;        // bullseye_target

// Mirror the engine's `solid` set used inside aStarPath / collidesWithTiles.
// Includes BE (25) — so a BFS over this set treats unshot bullseye tiles as
// impassable, the exact behaviour the kid sees on first room entry.
const SOLID: TileType[] = [1, 2, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24, 25] as TileType[];

function bfsTileReachable(
  tiles: TileType[][],
  start: { col: number; row: number },
  goal: { col: number; row: number },
): boolean {
  const rows = tiles.length;
  const cols = tiles[0].length;
  if (SOLID.includes(tiles[goal.row][goal.col])) return false;
  const seen = new Set<string>();
  const stack: Array<{ col: number; row: number }> = [start];
  seen.add(`${start.col},${start.row}`);
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur.col === goal.col && cur.row === goal.row) return true;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const key = `${nc},${nr}`;
      if (seen.has(key)) continue;
      if (SOLID.includes(tiles[nr][nc])) continue;
      seen.add(key);
      stack.push({ col: nc, row: nr });
    }
  }
  return false;
}

// Helper: the south-door entry tile both rooms share.
const ENTRY = { col: 7, row: 10 };

// The red_key sits at (col=11, row=7) on a wall pillar. The natural pickup
// approach is from (col=10, row=7); the BE ring also blocks (12,7), (11,6),
// (11,8). Test BFS to (col=10, row=7) — that tile is BE pre-shot and F
// post-mutation, exactly tracking the gate's open/closed state.
const APPROACH = { col: 10, row: 7 };

describe('Sprint 28.9.10 — D5 (0,-39) red_key bullseye gate', () => {
  // Sprint 35 Item 2: D5 (0,-39) no longer carries a pre-placed red_key.
  // The egg now sits at (col=11, row=7) instead — same wall-pillar BE ring,
  // same gating shape, but the kid must crack the egg (sword/arrow/bomb)
  // to spawn the red_key + a purple_rupee bonus. The bullseye geometry
  // below is unchanged; only the object behind the BE ring swapped.
  it('egg sits at (col=11, row=7), inactive at room build', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-39')!;
    expect(room.egg).toBeDefined();
    expect(room.egg!.pos.x).toBe(11 * 16);
    expect(room.egg!.pos.y).toBe(7 * 16);
    expect(room.egg!.active).toBe(false);
  });

  it('BE ring surrounds the red_key wall pillar: (10,7), (12,7), (11,6), (11,8)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-39')!;
    expect(room.tiles[7][10]).toBe(BE);
    expect(room.tiles[7][12]).toBe(BE);
    expect(room.tiles[6][11]).toBe(BE);
    expect(room.tiles[8][11]).toBe(BE);
  });

  it('BFS from south-door entry to the (col=10, row=7) approach tile is BLOCKED by the BE ring', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-39')!;
    expect(bfsTileReachable(room.tiles, ENTRY, APPROACH)).toBe(false);
  });

  it('after the BE at (col=10, row=7) mutates to floor, BFS reaches the approach tile', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-39')!;
    room.tiles[7][10] = F as TileType; // simulate arrow-on-bullseye mutation
    expect(bfsTileReachable(room.tiles, ENTRY, APPROACH)).toBe(true);
  });
});

describe('Sprint 28.9.10 — D6 (0,-65) red_key bullseye gate', () => {
  it('red_key item exists at (col=11, row=7) and is NOT gated (no gateFlag)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-65')!;
    const redKey = room.items.find(i => i.type === 'red_key');
    expect(redKey).toBeDefined();
    expect(redKey!.pos.x).toBe(11 * 16);
    expect(redKey!.pos.y).toBe(7 * 16);
    expect(redKey!.gateFlag).toBeUndefined();
  });

  it('BE ring surrounds the red_key wall pillar: (10,7), (12,7), (11,6), (11,8)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-65')!;
    expect(room.tiles[7][10]).toBe(BE);
    expect(room.tiles[7][12]).toBe(BE);
    expect(room.tiles[6][11]).toBe(BE);
    expect(room.tiles[8][11]).toBe(BE);
  });

  it('BFS from south-door entry to the (col=10, row=7) approach tile is BLOCKED by the BE ring', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-65')!;
    expect(bfsTileReachable(room.tiles, ENTRY, APPROACH)).toBe(false);
  });

  it('after the BE at (col=10, row=7) mutates to floor, BFS reaches the approach tile', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-65')!;
    room.tiles[7][10] = F as TileType;
    expect(bfsTileReachable(room.tiles, ENTRY, APPROACH)).toBe(true);
  });
});

describe('Sprint 28.9.10 — redDoorsOpened respawn still works for un-gated red_keys', () => {
  // Sprint 35 Item 2: D5 no longer has a pre-placed red_key — the egg hatch
  // pushes one when the kid breaks 10 hp. Respawn semantics for the spawned
  // red_key are still governed by shouldRegenerateCollected + redDoorsOpened
  // exactly like the D6 path; the D5 cases here construct a synthetic
  // red_key item at the egg position to exercise the same code path the
  // post-hatch red_key would hit at runtime.
  function syntheticRedKey(): Room['items'][number] {
    return {
      type: 'red_key',
      pos: { x: 11 * 16, y: 7 * 16 },
      width: 16, height: 16, collected: false,
    };
  }
  function getD6RedKey(): Room['items'][number] {
    const rooms = buildWorldMap();
    return rooms.get('0,-65')!.items.find(i => i.type === 'red_key')!;
  }

  // Sprint 33 Item 1: respawn now also requires !hasRedKey. Within-session
  // pickup leaves hasRedKey=true and the world sprite must hide; the
  // respawn fires only on cross-session re-entry where hasRedKey was lost.
  it('D5 red_key respawns (returns true) while redDoorsOpened.D5 is false AND kid lacks key', () => {
    const redKey = syntheticRedKey();
    const player = { hasRedKey: false, redDoorsOpened: {} as Record<string, boolean> };
    expect(shouldRegenerateCollected(redKey, player, { x: 0, y: -39 })).toBe(true);
  });

  it('D5 red_key does NOT respawn within-session after pickup (hasRedKey=true, door not yet opened)', () => {
    const redKey = syntheticRedKey();
    const player = { hasRedKey: true, redDoorsOpened: {} as Record<string, boolean> };
    expect(shouldRegenerateCollected(redKey, player, { x: 0, y: -39 })).toBe(false);
  });

  it('D5 red_key stops respawning (returns false) once redDoorsOpened.D5 flips true', () => {
    const redKey = syntheticRedKey();
    const player = { hasRedKey: false, redDoorsOpened: { D5: true } };
    expect(shouldRegenerateCollected(redKey, player, { x: 0, y: -39 })).toBe(false);
  });

  it('D6 red_key respawns (returns true) while redDoorsOpened.D6 is false AND kid lacks key', () => {
    const redKey = getD6RedKey();
    const player = { hasRedKey: false, redDoorsOpened: {} as Record<string, boolean> };
    expect(shouldRegenerateCollected(redKey, player, { x: 0, y: -65 })).toBe(true);
  });

  it('D6 red_key stops respawning (returns false) once redDoorsOpened.D6 flips true', () => {
    const redKey = getD6RedKey();
    const player = { hasRedKey: false, redDoorsOpened: { D6: true } };
    expect(shouldRegenerateCollected(redKey, player, { x: 0, y: -65 })).toBe(false);
  });
});
