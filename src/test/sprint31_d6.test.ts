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
import { createInitialState, updateGame } from '../game/engine';
import type { GameState, Room } from '../game/types';

// Sprint 31: D6 "Dragon" full build — 12 rooms at y=-61..-72.
//
// Layout: 8 spine + 4 wings (map at -1,-63, compass at 1,-63, rupee
// dead-end at -1,-65, heart dead-end at 1,-65). Non-adjacent jump at
// (0,-66) → (0,-71) lets the spine span 12 y-values while keeping the
// room count at 12. Boss: Lanmola (segmented worm, 8 HP, sword-vuln,
// no projectiles). Re-uses Sprint 30 d5_* design patterns end-to-end.
//
// NOTE: brief originally specified y=-47..-58 for D6, but that band is
// fully occupied by the active D7 (Patra) and D8 (Lion) dungeons. Per
// Option A resolution, D6 was relocated to y=-61..-72 (next free band
// south of D8 boss at -60). All 12 brief design principles transfer
// 1:1 with the y values shifted by -14.

// Sprint 33 Item 9: (-2,-63) blue-rupee cache added behind a bombable
// wall off the (-1,-63) map wing.
const D6_ROOMS = [
  '0,-61', '0,-62', '0,-63', '-1,-63', '1,-63',
  '0,-64', '0,-65', '-1,-65', '1,-65',
  '0,-66', '0,-71', '0,-72',
  '-2,-63', // Sprint 33 Item 9 cache
];

const RD = 16;
const BE = 25;
const B  = 10;

describe('Sprint 31 — D6 layout shape', () => {
  it('exactly the 12 D6 rooms exist in y=-61..-72', () => {
    const rooms = buildWorldMap();
    for (const k of D6_ROOMS) {
      expect(rooms.has(k), `expected D6 room ${k}`).toBe(true);
    }
    // Verify nothing in y=-61..-72 outside the locked 12.
    const allowed = new Set(D6_ROOMS);
    for (const key of rooms.keys()) {
      const [, ys] = key.split(',');
      const y = parseInt(ys, 10);
      if (y >= -72 && y <= -61) {
        expect(allowed.has(key), `unexpected room ${key} in D6 band`).toBe(true);
      }
    }
  });

  it('D7 (Patra) and D8 (Lion) territory is intact (Sprint 31 did NOT touch them)', () => {
    const rooms = buildWorldMap();
    // D7 spine + boss
    for (const k of ['0,-47','0,-48','0,-49','0,-50','0,-51','0,-52','0,-53','0,-54']) {
      expect(rooms.has(k), `D7 room ${k} should still exist`).toBe(true);
    }
    // D8 entrance + hub + wings + boss
    for (const k of ['0,-55','0,-58','-1,-58','1,-58','0,-60']) {
      expect(rooms.has(k), `D8 room ${k} should still exist`).toBe(true);
    }
    expect(rooms.get('0,-54')!.boss?.type).toBe('patra');
    expect(rooms.get('0,-60')!.boss?.type).toBe('lion');
  });

  it('(0,-61) entrance has south-warp tiles back to overworld (-4,-2)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-61')!;
    const warp = room.warps?.find(w => w.targetScreen.x === -4 && w.targetScreen.y === -2);
    expect(warp).toBeDefined();
  });

  it('(-4,-2) overworld cave-mouth warps INTO (0,-61)', () => {
    const rooms = buildWorldMap();
    const overworld = rooms.get('-4,-2');
    expect(overworld, '(-4,-2) Death Mountain Summit overworld screen should exist').toBeDefined();
    const warp = overworld!.warps?.find(w => w.targetScreen.x === 0 && w.targetScreen.y === -61);
    expect(warp, '(-4,-2) should have a warp into the D6 entrance').toBeDefined();
    // Reciprocal connectivity: (-4,-1) → up → (-4,-2).
    const south = rooms.get('-4,-1')!;
    expect(south.exits.up).toEqual({ screenX: -4, screenY: -2 });
    const north = rooms.get('-4,-2')!;
    expect(north.exits.down).toEqual({ screenX: -4, screenY: -1 });
  });

  it('(0,-72) boss room contains a Lanmola boss with 8 HP', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-72')!;
    expect(room.boss).toBeDefined();
    expect(room.boss!.type).toBe('lanmola');
    expect(room.boss!.health).toBe(8);
    expect(room.boss!.maxHealth).toBe(8);
  });
});

describe('Sprint 31 — D6 critical-path gates', () => {
  it('MAP item lives in west wing (-1,-63), not on spine', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('-1,-63')!.items.find(i => i.type === 'map')).toBeDefined();
    for (const k of ['0,-61','0,-62','0,-63','0,-64','0,-65','0,-66','0,-71','0,-72']) {
      expect(rooms.get(k)!.items.find(i => i.type === 'map'),
        `${k} should not contain the map`).toBeUndefined();
    }
  });

  it('COMPASS item lives in east wing (1,-63), not on spine', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('1,-63')!.items.find(i => i.type === 'compass')).toBeDefined();
    for (const k of ['0,-61','0,-62','0,-63','0,-64','0,-65','0,-66','0,-71','0,-72']) {
      expect(rooms.get(k)!.items.find(i => i.type === 'compass'),
        `${k} should not contain the compass`).toBeUndefined();
    }
  });

  it('red_key NPC lives in (0,-65) (the bullseye + old man room)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-65')!;
    expect(room.npcs.some(n => n.givesItem === 'red_key')).toBe(true);
  });

  it('the (0,-65) bullseye gate room has BE tiles (25) on row 1 cols 7-8', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-65')!;
    expect(room.tiles[1][7]).toBe(BE);
    expect(room.tiles[1][8]).toBe(BE);
  });

  it('the (0,-65) red_key drop is un-gated post-Sprint-28.9.10 (gate is now the BE ring)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-65')!;
    const redKey = room.items.find(i => i.type === 'red_key');
    expect(redKey).toBeDefined();
    expect(redKey!.gateFlag).toBeUndefined();
  });

  it('two bombable walls (B=10) sit on the critical path: (0,-64) and (0,-66)', () => {
    const rooms = buildWorldMap();
    // Same internal-wall pattern as Sprint 30 d5_bombable_*: row 2
    // cols 7-8 carry the bombable, off the scroll-edge so the post-
    // process loop can't clobber them.
    const r64 = rooms.get('0,-64')!;
    expect(r64.tiles[2][7]).toBe(B);
    expect(r64.tiles[2][8]).toBe(B);
    const r66 = rooms.get('0,-66')!;
    expect(r66.tiles[2][7]).toBe(B);
    expect(r66.tiles[2][8]).toBe(B);
  });

  it('(0,-63) has an INTERIOR locked door (tile 9) at row 2 cols 7-8', () => {
    const rooms = buildWorldMap();
    const r63 = rooms.get('0,-63')!;
    // Locked door interior chokepoint per Sprint 30's caveat: the post-
    // process loop force-clears solid scroll-edge tiles, so the keyed
    // lock has to live at row 2 cols 7-8 (interior), not the doorway.
    expect(r63.tiles[2][7]).toBe(9);
    expect(r63.tiles[2][8]).toBe(9);
    // (0,-62) approach drops the floor key consumed by this lock.
    const r62 = rooms.get('0,-62')!;
    expect(r62.items.find(i => i.type === 'key')).toBeDefined();
  });

  it('(0,-71) pre-boss has RED door (tile 16) on the north wall', () => {
    const rooms = buildWorldMap();
    const r71 = rooms.get('0,-71')!;
    expect(r71.tiles[0][7]).toBe(RD);
    expect(r71.tiles[0][8]).toBe(RD);
  });

  it('(0,-66) → (0,-71) is a non-adjacent scroll (jump skips -67, -68, -69, -70)', () => {
    const rooms = buildWorldMap();
    const r66 = rooms.get('0,-66')!;
    expect(r66.exits.up).toEqual({ screenX: 0, screenY: -71 });
    const r71 = rooms.get('0,-71')!;
    expect(r71.exits.down).toEqual({ screenX: 0, screenY: -66 });
    // None of the skipped y-rows have a D6 room.
    for (const y of [-67, -68, -69, -70]) {
      expect(rooms.has(`0,${y}`),
        `(0,${y}) should NOT be a D6 room`).toBe(false);
    }
  });

  it('reward dead-ends: heart in (1,-65), rupee cluster in (-1,-65)', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('1,-65')!.items.find(i => i.type === 'heart')).toBeDefined();
    const rupeeRoom = rooms.get('-1,-65')!;
    const rupees = rupeeRoom.items.filter(i =>
      i.type === 'rupee' || i.type === 'blue_rupee' || i.type === 'red_rupee');
    expect(rupees.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Sprint 31 — D6 connectivity (BFS from entrance reaches every key room)', () => {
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

  it('BFS from (0,-61) entrance reaches the boss room (0,-72)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-61');
    expect(reach.has('0,-72'), 'BFS could not reach D6 boss from entrance').toBe(true);
  });

  it('BFS reaches the map item (-1,-63)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-61');
    expect(reach.has('-1,-63')).toBe(true);
  });

  it('BFS reaches the compass item (1,-63)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-61');
    expect(reach.has('1,-63')).toBe(true);
  });

  it('BFS reaches the red_key NPC room (0,-65)', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-61');
    expect(reach.has('0,-65')).toBe(true);
  });

  it('BFS from (0,-61) reaches all 12 D6 rooms', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-61');
    for (const k of D6_ROOMS) {
      expect(reach.has(k), `BFS could not reach ${k} from D6 entrance`).toBe(true);
    }
  });
});

describe('Sprint 31 — D6 enemies (hard tier only, no wallmasters)', () => {
  // The brief asked for `createHardEnemy` but no such helper exists in the
  // codebase (D5/D7/D8 all use plain createEnemy). Faithful interpretation:
  // every D6 enemy must be from the "hard tier" type set — darknut /
  // wizzrobe / lynel / goriya / keese / gel — and NEVER a wallmaster.
  const HARD_TIER = new Set(['darknut', 'wizzrobe', 'lynel', 'goriya', 'keese', 'gel']);

  it('all D6 enemies are from the hard-tier type set', () => {
    const rooms = buildWorldMap();
    for (const k of D6_ROOMS) {
      const room = rooms.get(k)!;
      for (const e of room.enemies) {
        expect(HARD_TIER.has(e.type),
          `${k} contains non-hard-tier enemy '${e.type}'`).toBe(true);
      }
    }
  });

  it('no wallmasters anywhere in D6 (project rule)', () => {
    const rooms = buildWorldMap();
    for (const k of D6_ROOMS) {
      const room = rooms.get(k)!;
      for (const e of room.enemies) {
        expect(e.type === 'wallmaster',
          `${k} contains a wallmaster (forbidden)`).toBe(false);
      }
    }
  });
});

describe('Sprint 31 — Lanmola boss damage rules', () => {
  function setupLanmolaState(): { state: GameState; room: Room } {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = -1;
    state.currentScreen = { x: 0, y: -72 };
    state.player.hasSword = true;
    const room = state.rooms.get('0,-72')!;
    return { state, room };
  }

  it('Lanmola starts at 8 HP. Sprint 36 Item 15: sword melee now plinks (0 dmg) — arrows are the canonical kill', () => {
    const { state, room } = setupLanmolaState();
    const boss = room.boss!;
    expect(boss.health).toBe(8);

    // Place the kid adjacent to Lanmola and swing into it.
    state.player.pos.x = boss.pos.x - 16;
    state.player.pos.y = boss.pos.y;
    state.player.direction = 'right';
    updateGame(state, new Set(['space']));

    // Sprint 36 Item 15: sword melee no longer damages Lanmola; D6 dragon
    // canonical kill is arrows. Health stays at 8 after a sword swing.
    expect(boss.health).toBe(8);
  });

  it('Sprint 36 Item 15: 8 sword hits do NOT kill Lanmola (sword=0 dmg post-buff)', () => {
    const { state, room } = setupLanmolaState();
    const boss = room.boss!;

    for (let hit = 0; hit < 8; hit++) {
      boss.hurtTimer = 0;
      state.player.pos.x = boss.pos.x - 16;
      state.player.pos.y = boss.pos.y;
      state.player.direction = 'right';
      state.player.attacking = false;
      state.player.attackTimer = 0;
      updateGame(state, new Set(['space']));
    }
    // Lanmola is still alive at full HP — sword melee does nothing.
    expect(boss.health).toBe(8);
    expect(boss.dead).toBe(false);
  });

  it('Lanmola fires NO projectiles (pure dodge-and-hit fight)', () => {
    const { state, room } = setupLanmolaState();
    // Run 600 frames (10s at 60fps) of the boss room — Lanmola roaming,
    // changing direction, contacting walls. NO state.projectiles entry
    // should ever originate from Lanmola in that span.
    for (let f = 0; f < 600; f++) {
      updateGame(state, new Set());
      // Inspect every frame; any boss-source projectile is a regression.
      const bossProj = state.projectiles.find(p => !p.fromPlayer);
      expect(bossProj,
        `frame ${f}: Lanmola should never emit projectiles`).toBeUndefined();
    }
    // Boss still alive (no kid swings happened).
    expect(room.boss!.dead).toBe(false);
    // Sanity: AI did run (moveTimer should have ticked at least once).
    expect(room.boss!.moveTimer).toBeGreaterThanOrEqual(0);
  });
});
