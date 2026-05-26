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
import { createInitialState, isItemHidden, updateGame } from '../game/engine';
import type { Player, Room } from '../game/types';

// Sprint 28.9.4 Item 5 — D2 pacing rebuild ("branched-with-purpose").
// Sprint 28.9.5 hotfix — bullseye flag scrapped for a shootable tile,
// bow + red_key colocated at (-1,-13), east wing extended with a
// bombable wall and a (1,-13) rupee cache. 13 rooms total (7 spine + 3
// west wing + 3 east wing). See `D2_OLD_INVENTORY.md` for the pre-rebuild
// layout and the motivating pacing problems.

const SPINE_ROOMS = ['0,-10', '0,-11', '0,-12', '0,-13', '0,-14', '0,-15', '0,-16'];
const WEST_WING   = ['-1,-11', '-1,-12', '-1,-13'];
const EAST_WING   = ['1,-11', '1,-12', '1,-13'];
const D2_ROOMS    = [...SPINE_ROOMS, ...WEST_WING, ...EAST_WING];

describe('D2 pacing rebuild — room set', () => {
  it('all 13 expected D2 rooms exist', () => {
    const rooms = buildWorldMap();
    for (const k of D2_ROOMS) {
      expect(rooms.get(k), `${k} should exist`).toBeTruthy();
    }
    expect(D2_ROOMS.length).toBe(13);
  });

  it('deleted D2 stub rooms are NOT registered', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('-1,-14')).toBeUndefined();  // old bow room (moved to -1,-13)
  });

  it('boss room (0, -15) hosts Dodongo', () => {
    const rooms = buildWorldMap();
    const boss = rooms.get('0,-15')!.boss;
    expect(boss?.type).toBe('dodongo');
  });
});

describe('D2 pacing rebuild — exits & connections', () => {
  it('(0, -10) entrance has up exit only (south is warp tiles)', () => {
    const room = buildWorldMap().get('0,-10')!;
    expect(room.exits.up).toEqual({ screenX: 0, screenY: -11 });
    expect(room.exits.down).toBeUndefined();
  });

  it('(0, -11) is the 4-way hub: up + down + left + right', () => {
    const room = buildWorldMap().get('0,-11')!;
    expect(room.exits.up).toEqual({ screenX: 0, screenY: -12 });
    expect(room.exits.down).toEqual({ screenX: 0, screenY: -10 });
    expect(room.exits.left).toEqual({ screenX: -1, screenY: -11 });
    expect(room.exits.right).toEqual({ screenX: 1, screenY: -11 });
  });

  it('(1, -11) map room exits left + up (into east wing combat)', () => {
    const room = buildWorldMap().get('1,-11')!;
    expect(room.exits.left).toEqual({ screenX: 0, screenY: -11 });
    expect(room.exits.up).toEqual({ screenX: 1, screenY: -12 });
  });

  it('(1, -12) east-wing combat exits south + up (north up to rupee cache)', () => {
    const room = buildWorldMap().get('1,-12')!;
    expect(room.exits.down).toEqual({ screenX: 1, screenY: -11 });
    expect(room.exits.up).toEqual({ screenX: 1, screenY: -13 });
    expect(room.exits.left).toBeUndefined();
    expect(room.exits.right).toBeUndefined();
  });

  it('(1, -13) rupee cache is south-only (destination room)', () => {
    const room = buildWorldMap().get('1,-13')!;
    expect(room.exits.down).toEqual({ screenX: 1, screenY: -12 });
    expect(room.exits.up).toBeUndefined();
    expect(room.exits.left).toBeUndefined();
    expect(room.exits.right).toBeUndefined();
  });

  it('(-1, -11) compass room exits east + north', () => {
    const room = buildWorldMap().get('-1,-11')!;
    expect(room.exits.right).toEqual({ screenX: 0, screenY: -11 });
    expect(room.exits.up).toEqual({ screenX: -1, screenY: -12 });
  });

  it('(-1, -13) bow chamber south + (Sprint 33 Item 9) bombable-west exit to (-2,-13) cache', () => {
    const room = buildWorldMap().get('-1,-13')!;
    expect(room.exits.down).toEqual({ screenX: -1, screenY: -12 });
    expect(room.exits.left).toEqual({ screenX: -2, screenY: -13 }); // Sprint 33 Item 9 cache
    expect(room.exits.up).toBeUndefined();
    expect(room.exits.right).toBeUndefined();
  });

  it('every D2 door has a reciprocal door on the other side', () => {
    const rooms = buildWorldMap();
    for (const key of D2_ROOMS) {
      const room = rooms.get(key)!;
      const [sx, sy] = key.split(',').map(Number);
      for (const [dir, exit] of Object.entries(room.exits)) {
        if (!exit) continue;
        const reverseKey = `${exit.screenX},${exit.screenY}`;
        const target = rooms.get(reverseKey);
        expect(target, `${key} ${dir}→${reverseKey} should resolve`).toBeTruthy();
        const opposite = ({ up: 'down', down: 'up', left: 'right', right: 'left' } as Record<string, string>)[dir];
        const back = target!.exits[opposite as keyof typeof target.exits];
        expect(back, `${reverseKey} ${opposite}→${key} should be the reciprocal`).toBeDefined();
        expect(back).toEqual({ screenX: sx, screenY: sy });
      }
    }
  });
});

describe('D2 pacing rebuild — items & enemies', () => {
  it('(0, -11) carries the spine key', () => {
    const items = buildWorldMap().get('0,-11')!.items;
    expect(items.some(i => i.type === 'key')).toBe(true);
  });

  it('(1, -11) carries the map item (no wallmaster, no 2× HP tuning)', () => {
    const room = buildWorldMap().get('1,-11')!;
    expect(room.items.some(i => i.type === 'map')).toBe(true);
    for (const e of room.enemies) {
      expect(e.type).not.toBe('wallmaster');
      // Sprint 28.7 Item 2's aggressive flag and 2× HP are retired.
      expect(e.aggressive).not.toBe(true);
    }
  });

  it('(-1, -11) carries the compass item', () => {
    const items = buildWorldMap().get('-1,-11')!.items;
    expect(items.some(i => i.type === 'compass')).toBe(true);
  });

  it('(-1, -13) is the bow NPC chamber — old_man with bow handoff, no enemies', () => {
    const room = buildWorldMap().get('-1,-13')!;
    expect(room.enemies.length).toBe(0);
    const bowGiver = room.npcs.find(n => n.givesItem === 'bow');
    expect(bowGiver?.type).toBe('old_man');
  });

  it('(-1, -13) carries the red_key drop, gated on hasBow (Sprint 28.9.5 colocation)', () => {
    const items = buildWorldMap().get('-1,-13')!.items;
    const redKey = items.find(i => i.type === 'red_key');
    expect(redKey).toBeTruthy();
    expect(redKey!.gateFlag).toBe('hasBow');
  });

  it('red_key in (-1,-13) is hidden when hasBow=false, visible when hasBow=true', () => {
    const room = buildWorldMap().get('-1,-13')!;
    const redKey = room.items.find(i => i.type === 'red_key')!;
    const noBow = { hasBow: false, hasFireSword: false, hasRaft: false, hasStepladder: false } as Pick<Player, 'hasFireSword' | 'hasBow' | 'hasRaft' | 'hasStepladder'>;
    const hasBow = { hasBow: true, hasFireSword: false, hasRaft: false, hasStepladder: false } as Pick<Player, 'hasFireSword' | 'hasBow' | 'hasRaft' | 'hasStepladder'>;
    expect(isItemHidden(redKey, noBow, room as Room)).toBe(true);
    expect(isItemHidden(redKey, hasBow, room as Room)).toBe(false);
  });

  it('NO room in D2 contains a wallmaster after the rebuild', () => {
    const rooms = buildWorldMap();
    for (const key of D2_ROOMS) {
      const room = rooms.get(key)!;
      const wm = room.enemies.filter(e => e.type === 'wallmaster');
      expect(wm.length, `${key} should have no wallmaster`).toBe(0);
    }
  });
});

describe('D2 pacing rebuild — bullseye blocks the red door (Sprint 28.9.5)', () => {
  it('(0, -14) has a single bullseye tile at row 1 col 7, blocking the RED door approach', () => {
    const room = buildWorldMap().get('0,-14')!;
    expect(room.tiles[1][7]).toBe(25);
  });

  it('(1, -12) no longer has bullseye tiles on row 0 (mechanic moved to (0,-14))', () => {
    const room = buildWorldMap().get('1,-12')!;
    expect(room.tiles[0][7]).not.toBe(25);
    expect(room.tiles[0][8]).not.toBe(25);
  });

  it('(1, -12) no longer carries a red_key drop (lives at (-1,-13) now)', () => {
    const items = buildWorldMap().get('1,-12')!.items;
    expect(items.find(i => i.type === 'red_key')).toBeUndefined();
  });

  it('the old red_key drop in (-1, -14) is gone (bow room itself is gone)', () => {
    expect(buildWorldMap().get('-1,-14')).toBeUndefined();
  });
});

describe('D2 pacing rebuild — east-wing bombable + rupee cache (Sprint 28.9.5)', () => {
  it('(1, -12) has a bombable wall (tile 10) on the north passage at row 1 cols 7-8', () => {
    // Wall is placed one tile inside the carved north door (row 1, not row 0).
    // The buildWorldMap post-process clears edge-row solid tiles for any room
    // with a reciprocal scroll exit, so a row-0 placement would be silently
    // rewritten to grass. Row 1 still physically blocks the kid's path north.
    const room = buildWorldMap().get('1,-12')!;
    expect(room.tiles[1][7]).toBe(10);
    expect(room.tiles[1][8]).toBe(10);
  });

  it('(1, -13) is registered with exactly 10 rupee items and a south exit', () => {
    const room = buildWorldMap().get('1,-13')!;
    expect(room).toBeTruthy();
    const rupees = room.items.filter(i => i.type === 'rupee');
    expect(rupees.length).toBe(10);
    expect(room.exits.down).toEqual({ screenX: 1, screenY: -12 });
  });

  it('(1, -13) has no enemies (pure side-content reward)', () => {
    expect(buildWorldMap().get('1,-13')!.enemies.length).toBe(0);
  });
});

describe('D2 pacing rebuild — BFS reachability via room exits', () => {
  // Edge-traversal BFS on the rooms.exits graph. Treats the boss room's
  // RED door (north wall of (0,-14)) and the regular-locked door north of
  // (0,-12) as walkable for graph purposes — gating is enforced by tiles
  // (RD/L) and the createGatedItem pickup checks, not by the exits Map.
  function bfsReachable(start: string): Set<string> {
    const rooms = buildWorldMap();
    const seen = new Set<string>([start]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift()!;
      const room = rooms.get(cur);
      if (!room) continue;
      for (const exit of Object.values(room.exits)) {
        if (!exit) continue;
        const k = `${exit.screenX},${exit.screenY}`;
        if (!seen.has(k) && D2_ROOMS.includes(k)) { // stay inside D2
          seen.add(k);
          queue.push(k);
        }
      }
    }
    return seen;
  }

  it('every D2 room is reachable from the entrance', () => {
    const reached = bfsReachable('0,-10');
    for (const k of D2_ROOMS) {
      expect(reached.has(k), `${k} should be reachable from D2 entrance`).toBe(true);
    }
  });

  it('map (1,-11), east-wing combat (1,-12), rupee cache (1,-13), compass (-1,-11), bow (-1,-13) all reachable', () => {
    const reached = bfsReachable('0,-10');
    expect(reached.has('1,-11')).toBe(true);
    expect(reached.has('1,-12')).toBe(true);
    expect(reached.has('1,-13')).toBe(true);
    expect(reached.has('-1,-11')).toBe(true);
    expect(reached.has('-1,-13')).toBe(true);
  });
});

describe('Sprint 28.9.5 — bullseye is a shootable tile (engine integration)', () => {
  it('a player arrow that overlaps tile 25 mutates it to floor (6)', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = -1;
    state.currentScreen = { x: 0, y: -14 };
    state.exploredRooms.add('0,-14');
    state.player.hasBow = true;

    const room = state.rooms.get('0,-14')!;
    expect(room.tiles[1][7]).toBe(25); // pre-condition: BE tile at row 1 col 7

    // Drop the kid in the middle of the room so updateGame's tile-based
    // checks don't trip on the BE tile.
    state.player.pos.x = 7 * 16;
    state.player.pos.y = 6 * 16;

    // Place an arrow whose post-update position overlaps tile [1][7].
    // direction='up' speed=2 → after one frame y goes from 24 → 22, which
    // sits inside row 1 (y range 16..31). x=112 is col 7's left edge.
    state.projectiles.push({
      pos: { x: 7 * 16, y: 1 * 16 + 8 },
      width: 8, height: 8,
      direction: 'up',
      speed: 2,
      fromPlayer: true,
      lifetime: 80,
      projectileType: 'arrow',
    });

    updateGame(state, new Set());

    // Tile 25 should be mutated to floor (6) on the bullseye-arrow hit.
    expect(room.tiles[1][7]).toBe(6);
  });
});
