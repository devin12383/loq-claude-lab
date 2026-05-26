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
import type { Room } from '../game/types';

// Sprint 32 — D7 (Patra) full rebuild + D8 (Lion) polish.
//
// D7: 8-room linear spine (Sprint 25, with wallmasters + un-gated red_key
// + map/compass on spine + no branching) → 12-room branched-with-purpose
// maze in the same y=-47..-54 range. Bullseye-gated red_key per Sprint
// 28.9.10 wall-pillar pattern; 2 bombable walls + 1 keyed door on the
// critical path; map+compass off-spine; heart + rupee reward dead-ends;
// hard-tier enemies only (no wallmasters).
//
// D8: keep the Sprint 26 hub+wings shape; bullseye-gate the red_key
// (Sprint 28.9.10 pattern), add a fairy reward to the previously-empty
// west wing (-1,-58), and add a spine bombable to (0,-56) approach.

// Sprint 33 Item 9: (-2,-49) blue-rupee cache added behind a bombable
// wall off the (-1,-49) map wing.
const D7_ROOMS = [
  '0,-47', '0,-48', '0,-49', '-1,-49', '1,-49',
  '0,-50', '0,-51', '-1,-51', '1,-51',
  '0,-52', '0,-53', '0,-54',
  '-2,-49', // Sprint 33 Item 9 cache
];

const RD = 16;
const BE = 25;
const B  = 10;
const L  = 9;

describe('Sprint 32 — D7 rebuild: room shape', () => {
  it('exactly the 12 D7 rooms exist in y=-47..-54 (test 1)', () => {
    const rooms = buildWorldMap();
    for (const k of D7_ROOMS) {
      expect(rooms.has(k), `expected D7 room ${k}`).toBe(true);
    }
    // Verify nothing in y=-47..-54 outside the locked 12 (no leftover
    // pre-rebuild rooms). Same band-sweep check as sprint31_d6.
    const allowed = new Set(D7_ROOMS);
    for (const key of rooms.keys()) {
      const [, ys] = key.split(',');
      const y = parseInt(ys, 10);
      if (y >= -54 && y <= -47) {
        expect(allowed.has(key), `unexpected room ${key} in D7 band`).toBe(true);
      }
    }
  });

  it('(0,-47) entrance has south-warp tiles back to overworld (-4,5) (test 2)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-47')!;
    const warp = room.warps?.find(w => w.targetScreen.x === -4 && w.targetScreen.y === 5);
    expect(warp).toBeDefined();
    // Reciprocal: (-4,5) overworld carries the dungeon-entry warp into (0,-47).
    const overworld = rooms.get('-4,5')!;
    const entryWarp = overworld.warps?.find(w => w.targetScreen.x === 0 && w.targetScreen.y === -47);
    expect(entryWarp, '(-4,5) cave-mouth warp to D7 still wired').toBeDefined();
  });

  it('(0,-54) boss room contains a Patra boss with 12 HP (test 3, Sprint 33 Item 4 retune)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-54')!;
    expect(room.boss).toBeDefined();
    expect(room.boss!.type).toBe('patra');
    expect(room.boss!.health).toBe(12);
    expect(room.boss!.maxHealth).toBe(12);
  });
});

describe('Sprint 32 — D7 connectivity (BFS from entrance)', () => {
  function bfsReachable(rooms: Map<string, Room>, start: string): Set<string> {
    const seen = new Set<string>([start]);
    const stack = [start];
    while (stack.length) {
      const k = stack.pop()!;
      const room = rooms.get(k);
      if (!room) continue;
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const exit = room.exits[dir];
        if (!exit) continue;
        const nk = `${exit.screenX},${exit.screenY}`;
        if (!seen.has(nk)) { seen.add(nk); stack.push(nk); }
      }
    }
    return seen;
  }

  it('BFS from (0,-47) entrance reaches the boss room (0,-54) (test 4)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-47');
    expect(reach.has('0,-54'), 'BFS could not reach D7 boss from entrance').toBe(true);
  });

  it('BFS reaches the map item (-1,-49) (test 5)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-47');
    expect(reach.has('-1,-49')).toBe(true);
    expect(rooms.get('-1,-49')!.items.find(i => i.type === 'map')).toBeDefined();
  });

  it('BFS reaches the compass item (-1,-51) (test 6)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-47');
    expect(reach.has('-1,-51')).toBe(true);
    expect(rooms.get('-1,-51')!.items.find(i => i.type === 'compass')).toBeDefined();
  });

  it('BFS reaches the red_key NPC room (0,-51) (test 7)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-47');
    expect(reach.has('0,-51')).toBe(true);
    const room = rooms.get('0,-51')!;
    expect(room.npcs.some(n => n.givesItem === 'red_key')).toBe(true);
  });

  it('BFS reaches all 12 D7 rooms', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-47');
    for (const k of D7_ROOMS) {
      expect(reach.has(k), `BFS could not reach ${k} from D7 entrance`).toBe(true);
    }
  });
});

describe('Sprint 32 — D7 critical-path puzzle gates', () => {
  it('red_key tile has 4 BE tiles adjacent in cardinal directions (test 8)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-51')!;
    // Red_key sits on the wall pillar at (col=11, row=7); the 4 BE
    // tiles ring it at the cardinal neighbours — same Sprint 28.9.10
    // wall-pillar geometry as D5 (0,-39) and D6 (0,-65).
    const redKey = room.items.find(i => i.type === 'red_key');
    expect(redKey).toBeDefined();
    expect(redKey!.pos.x).toBe(11 * 16);
    expect(redKey!.pos.y).toBe(7 * 16);
    expect(redKey!.gateFlag).toBeUndefined(); // un-gated; BE ring IS the gate
    // Cardinal neighbours of (col=11, row=7).
    expect(room.tiles[7][10]).toBe(BE);
    expect(room.tiles[7][12]).toBe(BE);
    expect(room.tiles[6][11]).toBe(BE);
    expect(room.tiles[8][11]).toBe(BE);
  });

  it('(0,-53) pre-boss has RED door (16) on north wall (test 9)', () => {
    const rooms = buildWorldMap();
    const r53 = rooms.get('0,-53')!;
    expect(r53.tiles[0][7]).toBe(RD);
    expect(r53.tiles[0][8]).toBe(RD);
  });

  it('NO wallmasters anywhere in D7 (project rule, test 11 part A)', () => {
    const rooms = buildWorldMap();
    for (const k of D7_ROOMS) {
      const room = rooms.get(k)!;
      for (const e of room.enemies) {
        expect(e.type === 'wallmaster',
          `${k} contains a wallmaster (forbidden in D5+ per Sprint 30+ rule)`).toBe(false);
      }
    }
  });

  it('all D7 enemies are from the hard-tier type set (test 10)', () => {
    // The brief asked for `createHardEnemy` but no such helper exists in
    // the codebase (D5/D6/D8 all use plain createEnemy with hard-tier
    // types). Faithful interpretation matches sprint31_d6.test.ts: every
    // D7 enemy must be from the "hard tier" type set (darknut /
    // wizzrobe / lynel / goriya / keese / gel) and NEVER a wallmaster.
    const HARD_TIER = new Set(['darknut', 'wizzrobe', 'lynel', 'goriya', 'keese', 'gel']);
    const rooms = buildWorldMap();
    for (const k of D7_ROOMS) {
      const room = rooms.get(k)!;
      for (const e of room.enemies) {
        expect(HARD_TIER.has(e.type),
          `${k} contains non-hard-tier enemy '${e.type}'`).toBe(true);
      }
    }
  });

  it('two bombable walls (B=10) sit on the critical path: (0,-49) and (0,-52)', () => {
    const rooms = buildWorldMap();
    // Same internal-wall pattern as D5/D6 bombable rooms: row 2 cols 7-8
    // carry the bombable, off the scroll-edge so the post-process loop
    // can't clobber them.
    const r49 = rooms.get('0,-49')!;
    expect(r49.tiles[2][7]).toBe(B);
    expect(r49.tiles[2][8]).toBe(B);
    const r52 = rooms.get('0,-52')!;
    expect(r52.tiles[2][7]).toBe(B);
    expect(r52.tiles[2][8]).toBe(B);
  });

  it('(0,-50) has an INTERIOR locked door (tile 9) at row 2 cols 7-8', () => {
    const rooms = buildWorldMap();
    const r50 = rooms.get('0,-50')!;
    // Locked door interior chokepoint — same caveat Sprint 30 spelled
    // out for d5_keyed_door / d6_keyed_door: post-process force-clears
    // solid scroll-edge tiles, so the keyed lock has to live at row 2
    // cols 7-8 (interior), not the doorway.
    expect(r50.tiles[2][7]).toBe(L);
    expect(r50.tiles[2][8]).toBe(L);
    // (0,-48) approach drops the floor key consumed by this lock.
    const r48 = rooms.get('0,-48')!;
    expect(r48.items.find(i => i.type === 'key')).toBeDefined();
  });

  it('reward dead-ends: heart in (1,-51), rupee cluster in (1,-49)', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('1,-51')!.items.find(i => i.type === 'heart')).toBeDefined();
    const rupeeRoom = rooms.get('1,-49')!;
    const rupees = rupeeRoom.items.filter(i =>
      i.type === 'rupee' || i.type === 'blue_rupee' || i.type === 'red_rupee');
    expect(rupees.length).toBeGreaterThanOrEqual(2);
  });

  it('map and compass are NOT on the spine', () => {
    const rooms = buildWorldMap();
    const SPINE = ['0,-47', '0,-48', '0,-49', '0,-50', '0,-51', '0,-52', '0,-53', '0,-54'];
    for (const k of SPINE) {
      expect(rooms.get(k)!.items.find(i => i.type === 'map'),
        `${k} should not contain the map`).toBeUndefined();
      expect(rooms.get(k)!.items.find(i => i.type === 'compass'),
        `${k} should not contain the compass`).toBeUndefined();
    }
  });
});

describe('Sprint 32 — Patra boss wiring (sanity, test 12)', () => {
  it('Patra has 3 heads with non-zero HP and a body that drifts', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-54')!;
    const boss = room.boss!;
    expect(boss.type).toBe('patra');
    // Sprint 33 Item 4: HP retune to 3 heads × 4 HP = 12 total (was 24).
    expect(boss.heads).toBeDefined();
    expect(boss.heads!.length).toBe(3);
    for (const h of boss.heads!) {
      expect(h.health).toBe(4);
      expect(h.maxHealth).toBe(4);
      expect(h.dead).toBe(false);
      expect(h.fireTimer).toBeGreaterThan(0);
    }
    expect(boss.health).toBe(12);
    expect(boss.maxHealth).toBe(12);
    // Body drift fields populated (engine.ts:3273+ reads driftDx/Dy).
    expect(boss.driftDx).not.toBe(0);
    expect(boss.driftDy).not.toBe(0);
  });
});

// ---------------------------------------------------------------------------
// D8 polish (B1 + B2 + B3) — tests 13..16
// ---------------------------------------------------------------------------

describe('Sprint 32 — D8 polish: bullseye gate', () => {
  it('D8 red_key has 4 BE tiles adjacent (cardinal directions, test 13)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-58')!;
    // Sprint 32 B1: red_key moved from (col=7, row=7) plain floor to the
    // wall pillar at (col=11, row=7); 4 BE tiles ring it cardinally.
    const redKey = room.items.find(i => i.type === 'red_key');
    expect(redKey).toBeDefined();
    expect(redKey!.pos.x).toBe(11 * 16);
    expect(redKey!.pos.y).toBe(7 * 16);
    expect(redKey!.gateFlag).toBeUndefined(); // un-gated; BE ring IS the gate
    expect(room.tiles[7][10]).toBe(BE);
    expect(room.tiles[7][12]).toBe(BE);
    expect(room.tiles[6][11]).toBe(BE);
    expect(room.tiles[8][11]).toBe(BE);
  });

  it('D8 (0,-58) carries an old_man NPC with the canonical hint dialogue', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-58')!;
    const om = room.npcs.find(n => n.type === 'old_man' && n.givesItem === 'red_key');
    expect(om).toBeDefined();
    expect(om!.message).toBe('AIM TRUE. THE EYE BLOCKS THE WAY.');
  });
});

describe('Sprint 32 — D8 polish: west wing reward', () => {
  it('D8 west wing (-1,-58) has at least one item (test 14)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-1,-58')!;
    expect(room.items.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Sprint 32 — D8 polish: spine bombable wall', () => {
  it('D8 spine has at least one bombable_wall (tile 10, test 15)', () => {
    const rooms = buildWorldMap();
    // Spine = the canonical N-S corridor cols 0,-55..-60. The Sprint 32
    // B3 patch placed B at (0,-56) row 2 cols 7-8 (same internal-wall
    // pattern as d5/d6/d7 bombables).
    const SPINE = ['0,-55', '0,-56', '0,-57', '0,-58', '0,-59', '0,-60'];
    let bombableCount = 0;
    for (const k of SPINE) {
      const room = rooms.get(k)!;
      for (let r = 0; r < room.tiles.length; r++) {
        for (let c = 0; c < room.tiles[r].length; c++) {
          if (room.tiles[r][c] === B) bombableCount++;
        }
      }
    }
    expect(bombableCount).toBeGreaterThanOrEqual(1);
  });
});

describe('Sprint 32 — D8 Lion boss wiring (sanity, test 16)', () => {
  it('Lion still wired correctly at (0,-60) with 21 HP', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-60')!;
    const boss = room.boss;
    expect(boss).toBeDefined();
    expect(boss!.type).toBe('lion');
    expect(boss!.health).toBe(21);
    expect(boss!.maxHealth).toBe(21);
    expect(boss!.dead).toBe(false);
  });
});
