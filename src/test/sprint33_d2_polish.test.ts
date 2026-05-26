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
import { buildWorldMap } from '../game/maps';
import { makeSpellingQuestion, SPELLING_WORDS, _resetSpellingBag } from '../game/education';
import type { GameState, TileType } from '../game/types';

const F = 6;
const X = 7;
const BE = 25;
const RD = 16;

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

function readyForPlay(state: GameState): void {
  state.gamePhase = 'playing';
  state.currentSlot = -1;
}

// Sprint 33 Item 1 — D2 (-1,-13) red_key world sprite must hide after pickup.
// Pre-fix: item.collected=true but the renderer's respawnRedKey branch (driven
// by !redDoorsOpened.D2) kept showing the sprite until the kid actually
// touched the red door. The bug was visible-but-inert.

describe('Sprint 33 Item 1 — D2 (-1,-13) red_key sprite hides after pickup', () => {
  it('picking up the red_key sets hasRedKey AND hides the world sprite (no respawn while hasRedKey=true)', () => {
    const state = createInitialState();
    readyForPlay(state);
    state.currentScreen = { x: -1, y: -13 };
    state.exploredRooms.add('-1,-13');
    state.player.hasBow = true;
    state.player.hasRedKey = false;
    state.player.redDoorsOpened = {};

    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    expect(redKey.collected).toBe(false);

    state.player.pos.x = 11 * 16;
    state.player.pos.y = 5 * 16;
    updateGame(state, new Set());

    expect(state.player.hasRedKey).toBe(true);
    expect(redKey.collected).toBe(true);
    // Renderer's respawnRedKey branch must NOT fire mid-session — kid has
    // the key, so the world sprite should be hidden even though the door is
    // not yet opened.
    expect(shouldRegenerateCollected(redKey, state.player, { x: -1, y: -13 })).toBe(false);
  });

  it('cross-session re-entry without hasRedKey still respawns the sprite (door not yet opened)', () => {
    const state = createInitialState();
    state.player.hasBow = true;
    state.player.hasRedKey = false;
    state.player.redDoorsOpened = {};

    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    redKey.collected = true; // simulate restored save

    expect(shouldRegenerateCollected(redKey, state.player, { x: -1, y: -13 })).toBe(true);
  });

  it('once D2 red door is opened, sprite stays hidden permanently', () => {
    const state = createInitialState();
    state.player.hasBow = true;
    state.player.hasRedKey = false;
    state.player.redDoorsOpened = { D2: true };

    const room = state.rooms.get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    redKey.collected = true;

    expect(shouldRegenerateCollected(redKey, state.player, { x: -1, y: -13 })).toBe(false);
  });
});

// Sprint 33 Item 2 — D2 (0,-14) red_door bullseye gate. Pre-fix the door
// was openable with red_key alone (the single BE at (1,7) was sidestep-
// able via col 8). New layout adds a 4-BE wall-pillar pattern at rows 1-2
// cols 7-8 so the kid MUST shoot at least one BE in the doorway approach
// before the red door is reachable.

describe('Sprint 33 Item 2 — D2 (0,-14) red_door bullseye gate', () => {
  it('row-0 cols 7-8 still carry the RD tiles', () => {
    const room = buildWorldMap().get('0,-14')!;
    expect(room.tiles[0][7]).toBe(RD);
    expect(room.tiles[0][8]).toBe(RD);
  });

  it('4-BE doorway block: BE at (1,7), (1,8), (2,7), (2,8)', () => {
    const room = buildWorldMap().get('0,-14')!;
    expect(room.tiles[1][7]).toBe(BE);
    expect(room.tiles[1][8]).toBe(BE);
    expect(room.tiles[2][7]).toBe(BE);
    expect(room.tiles[2][8]).toBe(BE);
  });

  it('BFS from south-door entry (col=7, row=10) to doorway approach (col=7, row=1) is BLOCKED pre-shot', () => {
    const room = buildWorldMap().get('0,-14')!;
    expect(bfsTileReachable(room.tiles, { col: 7, row: 10 }, { col: 7, row: 1 })).toBe(false);
  });

  it('BFS to (col=8, row=1) is also BLOCKED pre-shot — kid cannot sidestep via col 8', () => {
    const room = buildWorldMap().get('0,-14')!;
    expect(bfsTileReachable(room.tiles, { col: 7, row: 10 }, { col: 8, row: 1 })).toBe(false);
  });

  it('after shooting BE at (2,7) and (1,7), BFS reaches the doorway approach (col=7, row=1)', () => {
    const room = buildWorldMap().get('0,-14')!;
    room.tiles[2][7] = F as TileType;
    room.tiles[1][7] = F as TileType;
    expect(bfsTileReachable(room.tiles, { col: 7, row: 10 }, { col: 7, row: 1 })).toBe(true);
  });

  it('after shooting BE at (2,8) and (1,8), BFS reaches (col=8, row=1)', () => {
    const room = buildWorldMap().get('0,-14')!;
    room.tiles[2][8] = F as TileType;
    room.tiles[1][8] = F as TileType;
    expect(bfsTileReachable(room.tiles, { col: 7, row: 10 }, { col: 8, row: 1 })).toBe(true);
  });
});

// Sprint 33 Item 3 — Dodongo (D2 boss) spec reconciliation. Code already
// implemented arrows-only-damage / bombs-stun / sword-0; these tests pin
// the contract so a future regression doesn't silently re-introduce sword
// or bomb damage.

function setupDodongoState(): { state: GameState; room: import('../game/types').Room } {
  const state = createInitialState();
  state.gamePhase = 'playing';
  state.currentSlot = -1;
  state.currentScreen = { x: 0, y: -15 };
  state.player.hasBow = true;
  state.player.arrows = 10;
  state.player.bombs = 5;
  state.player.hasSword = true;
  const room = state.rooms.get('0,-15')!;
  return { state, room };
}

describe('Sprint 33 Item 3b — Dodongo damage rules', () => {
  it('sword on Dodongo deals 0 damage', () => {
    const { state, room } = setupDodongoState();
    const boss = room.boss!;
    const startHp = boss.health;

    state.player.pos.x = boss.pos.x;
    state.player.pos.y = boss.pos.y + boss.height;
    state.player.direction = 'up';
    updateGame(state, new Set(['space']));

    expect(boss.health).toBe(startHp);
  });

  it('bomb on Dodongo applies stun (60 frames) and deals 0 damage', () => {
    const { state, room } = setupDodongoState();
    const boss = room.boss!;
    boss.stunTimer = 0;
    const startHp = boss.health;

    state.bombs.push({
      pos: { x: boss.pos.x, y: boss.pos.y },
      width: 16, height: 16,
      timer: 1,
      exploding: false,
      explosionTimer: 0,
    });
    const r = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      updateGame(state, new Set());
    } finally {
      r.mockRestore();
    }

    expect(boss.health).toBe(startHp);
    expect(boss.stunTimer).toBeGreaterThan(0);
  });

  it('arrow on PERPENDICULAR axis to Dodongo deals 1 damage', () => {
    const { state, room } = setupDodongoState();
    const boss = room.boss!;
    boss.direction = 'left'; // facing horizontal — perpendicular is vertical
    const startHp = boss.health;

    state.projectiles.push({
      pos: { x: boss.pos.x, y: boss.pos.y },
      width: 8, height: 8,
      direction: 'up', // vertical = perpendicular to boss horizontal facing
      speed: 0,
      fromPlayer: true,
      lifetime: 60,
      projectileType: 'arrow',
    });
    updateGame(state, new Set());

    expect(boss.health).toBe(startHp - 1);
  });

  it('arrow on SAME axis as Dodongo facing deals 0 damage (tink)', () => {
    const { state, room } = setupDodongoState();
    const boss = room.boss!;
    boss.direction = 'left'; // facing horizontal
    const startHp = boss.health;

    state.projectiles.push({
      pos: { x: boss.pos.x, y: boss.pos.y },
      width: 8, height: 8,
      direction: 'right', // horizontal = same axis as boss facing
      speed: 0,
      fromPlayer: true,
      lifetime: 60,
      projectileType: 'arrow',
    });
    updateGame(state, new Set());

    expect(boss.health).toBe(startHp);
  });
});

// Sprint 33 Item 3c originally added a BOW FOR THE WIN! hint NPC at
// (0,-12) tile (7,3). Sprint 36 Item 6 removed it as redundant playtest
// clutter (the bow giver one room north already telegraphs the item).
// Tests updated to assert removal rather than presence.
describe('Sprint 36 Item 6 — D2 (0,-12) hint NPC removed', () => {
  it('(0,-12) no longer carries an old_man NPC at tile (7,3)', () => {
    const room = buildWorldMap().get('0,-12')!;
    const atTile = (room.npcs ?? []).find(n => Math.round(n.pos.x / 16) === 7 && Math.round(n.pos.y / 16) === 3);
    expect(atTile).toBeUndefined();
  });
});

describe('Sprint 33 Item 3d — Dodongo fire rate +10%', () => {
  it('Dodongo fires ~10% faster than the prior 165-frame cadence (148 frames)', () => {
    const { state, room } = setupDodongoState();
    const boss = room.boss!;
    boss.attackTimer = 0;
    boss.stunTimer = 0;
    const startProjectiles = state.projectiles.length;

    // 147 frames — should NOT have fired yet. (attackTimer goes 0→147)
    for (let i = 0; i < 147; i++) updateGame(state, new Set());
    const projectilesAfter147 = state.projectiles.filter(p => p.projectileType === 'boss_fireball').length;
    expect(projectilesAfter147).toBe(startProjectiles);

    // One more frame — attackTimer hits 148 and the fireball volley fires.
    updateGame(state, new Set());
    const projectilesAfter148 = state.projectiles.filter(p => p.projectileType === 'boss_fireball').length;
    expect(projectilesAfter148).toBeGreaterThan(0);
  });
});

// Sprint 33 Item 5 — D1 (-2,-8) orphan room deletion. The room sat in the
// D1 y-band but was unreachable via the room.exits graph from the D1
// entrance at (0,-2). Per the brief: delete the rooms.set registration
// and any exits that referenced it (none did — the sole link was a warp
// tile in (-1,-8), which is also dropped).

describe('Sprint 33 Item 5 — D1 (-2,-8) orphan room deletion', () => {
  it('(-2,-8) is no longer registered in the world map', () => {
    expect(buildWorldMap().get('-2,-8')).toBeUndefined();
  });

  it('(-1,-8) no longer warps to (-2,-8) — the warp config is empty', () => {
    const room = buildWorldMap().get('-1,-8')!;
    const warps = room.warps ?? [];
    const orphanWarp = warps.find(w => w.targetScreen.x === -2 && w.targetScreen.y === -8);
    expect(orphanWarp).toBeUndefined();
  });

  it('no other D1 room exits reference (-2,-8)', () => {
    const rooms = buildWorldMap();
    for (const [key, room] of rooms.entries()) {
      for (const exit of Object.values(room.exits)) {
        if (!exit) continue;
        expect(
          !(exit.screenX === -2 && exit.screenY === -8),
          `room ${key} should not have an exit to (-2,-8)`,
        ).toBe(true);
      }
    }
  });

  it('BFS from D1 entrance (0,-2) over the exit graph reaches exactly 19 D1 rooms (Item 5 deletion + Item 9 cache)', () => {
    const rooms = buildWorldMap();
    // D1 band is y=-2..-8 per roomToDungeon, but the overworld room
    // (-4,-2) also lives at y=-2 — filter it out. Sprint 33 Item 5
    // deleted (-2,-8); Item 9 added (-1,-7) cache. Net: 18 - 1 + 1 = 18
    // existing rooms + 1 new cache = 19 reachable.
    const d1Keys = new Set<string>();
    for (const key of rooms.keys()) {
      const [xs, ys] = key.split(',');
      const x = Number(xs);
      const y = Number(ys);
      if (y <= -2 && y >= -8 && x >= -3 && x <= 3) d1Keys.add(key);
    }
    expect(d1Keys.size).toBe(19); // 18 surviving + 1 new cache (-1,-7)

    const seen = new Set<string>(['0,-2']);
    const queue: string[] = ['0,-2'];
    while (queue.length) {
      const cur = queue.shift()!;
      const room = rooms.get(cur);
      if (!room) continue;
      for (const exit of Object.values(room.exits)) {
        if (!exit) continue;
        const k = `${exit.screenX},${exit.screenY}`;
        if (!seen.has(k) && d1Keys.has(k)) {
          seen.add(k);
          queue.push(k);
        }
      }
    }
    expect(seen.size).toBe(19); // every D1 room reachable, including the cache
  });
});

// Sprint 33 Item 8 — spelling cave session-bag. Pre-fix: makeSpellingQuestion
// drew a uniform-random word every encounter, so back-to-back repeats and
// long droughts (4-5 encounters before some words appeared) were common.
// Post-fix: shuffle all 10 words into a per-session bag; deal one per
// encounter; reshuffle when the bag empties.

// Sprint 33 Item 9 — bombable rupee cache rooms × 8 (D1-D8). Each
// dungeon gets one new room behind a bombable wall off an existing
// dead-end. D1-D4 = 10 yellow rupees; D5-D8 = 10 blue rupees. No
// enemies, single exit back through the broken bombable wall.

describe('Sprint 33 Item 9 — bombable rupee caches per dungeon', () => {
  const caches = [
    { dungeon: 'D1', cache: '-1,-7',  parent: '-1,-8',  itemType: 'rupee',     bombDir: 'north' as const },
    { dungeon: 'D2', cache: '-2,-13', parent: '-1,-13', itemType: 'rupee',     bombDir: 'west'  as const },
    { dungeon: 'D3', cache: '-3,-23', parent: '-2,-23', itemType: 'rupee',     bombDir: 'west'  as const },
    { dungeon: 'D4', cache: '-2,-31', parent: '-1,-31', itemType: 'rupee',     bombDir: 'west'  as const },
    // Sprint 36 Item 17: D5 (-2,-37) is no longer a pure rupee cache.
    // It's now the dino-egg key room (hard-blue darknut + egg → yellow
    // key on hatch). Tests for cache contents below filter D5 out via
    // `dungeon !== 'D5'`. Geometry/exit tests still apply since the
    // bombable-wall entry from (-1,-37) is preserved.
    { dungeon: 'D5', cache: '-2,-37', parent: '-1,-37', itemType: 'dino_egg', bombDir: 'west' as const },
    { dungeon: 'D6', cache: '-2,-63', parent: '-1,-63', itemType: 'blue_rupee', bombDir: 'west' as const },
    { dungeon: 'D7', cache: '-2,-49', parent: '-1,-49', itemType: 'blue_rupee', bombDir: 'west' as const },
    { dungeon: 'D8', cache: '-2,-58', parent: '-1,-58', itemType: 'blue_rupee', bombDir: 'west' as const },
  ];

  it('all 8 cache rooms exist (one per dungeon)', () => {
    const rooms = buildWorldMap();
    for (const c of caches) {
      expect(rooms.get(c.cache), `${c.dungeon} cache at ${c.cache} should exist`).toBeDefined();
    }
  });

  it('each parent room has a bombable B tile pair on the wall facing the cache', () => {
    const rooms = buildWorldMap();
    const B = 10;
    for (const c of caches) {
      const parent = rooms.get(c.parent)!;
      if (c.bombDir === 'north') {
        expect(parent.tiles[1][7]).toBe(B);
        expect(parent.tiles[1][8]).toBe(B);
      } else {
        expect(parent.tiles[4][1]).toBe(B);
        expect(parent.tiles[5][1]).toBe(B);
        expect(parent.tiles[6][1]).toBe(B);
      }
    }
  });

  it('D1-D4 caches contain exactly 10 yellow rupee items', () => {
    const rooms = buildWorldMap();
    for (const c of caches.filter(x => x.itemType === 'rupee')) {
      const cache = rooms.get(c.cache)!;
      const rupees = cache.items.filter(i => i.type === 'rupee');
      expect(rupees.length, `${c.dungeon} cache should have 10 yellow rupees`).toBe(10);
      // No other items.
      expect(cache.items.length).toBe(10);
    }
  });

  it('D6-D8 caches contain exactly 10 blue rupee items (D5 cache repurposed by Sprint 36 Item 17)', () => {
    const rooms = buildWorldMap();
    for (const c of caches.filter(x => x.itemType === 'blue_rupee')) {
      const cache = rooms.get(c.cache)!;
      const blues = cache.items.filter(i => i.type === 'blue_rupee');
      expect(blues.length, `${c.dungeon} cache should have 10 blue rupees`).toBe(10);
      expect(cache.items.length).toBe(10);
    }
  });

  it('cache rooms are pure reward — no enemies (D5 cache excluded — Sprint 36 dino-egg conversion)', () => {
    const rooms = buildWorldMap();
    for (const c of caches.filter(x => x.dungeon !== 'D5')) {
      const cache = rooms.get(c.cache)!;
      expect(cache.enemies.length, `${c.dungeon} cache should have no enemies`).toBe(0);
    }
  });

  it('each cache has exactly one exit — back to the parent dead-end', () => {
    const rooms = buildWorldMap();
    for (const c of caches) {
      const cache = rooms.get(c.cache)!;
      const exits = Object.values(cache.exits).filter(e => e);
      expect(exits.length, `${c.dungeon} cache should have exactly 1 exit`).toBe(1);
      const [parentX, parentY] = c.parent.split(',').map(Number);
      expect(exits[0]!.screenX).toBe(parentX);
      expect(exits[0]!.screenY).toBe(parentY);
    }
  });

  it('parent rooms link back to their cache via the new exit', () => {
    const rooms = buildWorldMap();
    for (const c of caches) {
      const parent = rooms.get(c.parent)!;
      const [cacheX, cacheY] = c.cache.split(',').map(Number);
      const linksToCache = Object.values(parent.exits).some(e =>
        e && e.screenX === cacheX && e.screenY === cacheY
      );
      expect(linksToCache, `${c.dungeon} parent should link to cache`).toBe(true);
    }
  });
});

describe('Sprint 33 Item 8 — spelling cave session-bag', () => {
  it('11 consecutive encounters expose all 10 unique words before any repeat', () => {
    _resetSpellingBag();
    const seen: string[] = [];
    for (let i = 0; i < 11; i++) {
      seen.push(makeSpellingQuestion().word);
    }
    // First 10 must be a permutation of all 10 SPELLING_WORDS.
    const firstTen = seen.slice(0, 10);
    const uniqueFirstTen = new Set(firstTen);
    expect(uniqueFirstTen.size).toBe(10);
    for (const w of SPELLING_WORDS) {
      expect(uniqueFirstTen.has(w.word)).toBe(true);
    }
    // 11th encounter is from a fresh reshuffle — must be one of the 10
    // words (i.e. a repeat from any earlier draw is now allowed).
    expect(SPELLING_WORDS.some(w => w.word === seen[10])).toBe(true);
  });

  it('reshuffles cleanly across multiple bag cycles (30 draws → 3 full passes)', () => {
    _resetSpellingBag();
    const counts: Record<string, number> = {};
    for (let i = 0; i < 30; i++) {
      const w = makeSpellingQuestion().word;
      counts[w] = (counts[w] ?? 0) + 1;
    }
    // Every word seen exactly 3 times across 3 bag cycles.
    for (const w of SPELLING_WORDS) {
      expect(counts[w.word]).toBe(3);
    }
  });
});
