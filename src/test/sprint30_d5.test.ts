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

// Sprint 30: D5 "Lizard" full rebuild — 12 rooms at y=-35..-46.
//
// Layout: 10 spine + 2 wings (map at -1,-37, compass at 1,-37). One
// non-adjacent jump at (0,-41) → (0,-44) lets the spine span 12 y-values
// while keeping the room count at 12.

// Sprint 33 Item 9: (-2,-37) blue-rupee cache added behind a bombable
// wall off the (-1,-37) map wing.
const D5_ROOMS = [
  '0,-35', '0,-36', '0,-37', '-1,-37', '1,-37',
  '0,-38', '0,-39', '0,-40', '0,-41', '0,-44',
  '0,-45', '0,-46',
  '-2,-37', // Sprint 33 Item 9 cache
];

const RD = 16;
const BE = 25;
const B  = 10;

describe('Sprint 30 — D5 layout shape', () => {
  it('exactly the 12 D5 rooms exist in y=-35..-46', () => {
    const rooms = buildWorldMap();
    for (const k of D5_ROOMS) {
      expect(rooms.has(k), `expected D5 room ${k}`).toBe(true);
    }
    // Verify nothing in y=-35..-46 outside the locked 12.
    const allowed = new Set(D5_ROOMS);
    for (const key of rooms.keys()) {
      const [, ys] = key.split(',');
      const y = parseInt(ys, 10);
      if (y >= -46 && y <= -35) {
        expect(allowed.has(key), `unexpected room ${key} in D5 band`).toBe(true);
      }
    }
  });

  it('old D5 wings (-1,-38) and (1,-38) are gone', () => {
    const rooms = buildWorldMap();
    expect(rooms.has('-1,-38')).toBe(false);
    expect(rooms.has('1,-38')).toBe(false);
  });

  it('old D6 rooms (entire 0,-41..-46 + wings) are absent except for the rebuilt D5 ones', () => {
    const rooms = buildWorldMap();
    expect(rooms.has('-1,-44')).toBe(false);
    expect(rooms.has('1,-44')).toBe(false);
    expect(rooms.has('0,-42')).toBe(false);
    expect(rooms.has('0,-43')).toBe(false);
  });

  it('(0,-35) entrance has south-warp tiles back to overworld (-4,-1)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-35')!;
    const warp = room.warps?.find(w => w.targetScreen.x === -4 && w.targetScreen.y === -1);
    expect(warp).toBeDefined();
  });

  it('(0,-46) boss room contains a Gohma boss with 4 HP', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-46')!;
    expect(room.boss).toBeDefined();
    expect(room.boss!.type).toBe('gohma');
    expect(room.boss!.health).toBe(4);
    expect(room.boss!.maxHealth).toBe(4);
    expect(room.boss!.gohma_eye_state).toBe('closed');
  });

  it('(2,2) overworld no longer has the D6 cave-mouth warp', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('2,2')!;
    const warpToD6 = room.warps?.find(w => w.targetScreen.x === 0 && w.targetScreen.y === -41);
    expect(warpToD6).toBeUndefined();
  });
});

describe('Sprint 30 — D5 critical-path gates', () => {
  it('MAP item lives in west wing (-1,-37), not on spine', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('-1,-37')!.items.find(i => i.type === 'map')).toBeDefined();
    // Spine rooms shouldn't have map.
    for (const k of ['0,-35','0,-36','0,-37','0,-38','0,-39','0,-40','0,-41','0,-44','0,-45','0,-46']) {
      expect(rooms.get(k)!.items.find(i => i.type === 'map')).toBeUndefined();
    }
  });

  it('COMPASS item lives in east wing (1,-37), not on spine', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('1,-37')!.items.find(i => i.type === 'compass')).toBeDefined();
    for (const k of ['0,-35','0,-36','0,-37','0,-38','0,-39','0,-40','0,-41','0,-44','0,-45','0,-46']) {
      expect(rooms.get(k)!.items.find(i => i.type === 'compass')).toBeUndefined();
    }
  });

  it('egg-spawning old man lives in (0,-39) and the room has a bullseye tile (BE=25) at row 1 col 7', () => {
    // Sprint 35 Item 2: D5 (0,-39) red_key drop replaced by an egg the kid
    // must crack. The old man's role is now spawnsEgg (not givesItem).
    const rooms = buildWorldMap();
    const room = rooms.get('0,-39')!;
    expect(room.npcs.some(n => n.spawnsEgg === true)).toBe(true);
    expect(room.tiles[1][7]).toBe(BE);
  });

  it('the (0,-39) egg replaces the legacy red_key drop and starts inactive', () => {
    // Sprint 35 Item 2: was — "red_key drop is un-gated post-Sprint-28.9.10".
    // Now — egg sits where the red_key used to and hatches red_key + a
    // purple_rupee on hp<=0.
    const rooms = buildWorldMap();
    const room = rooms.get('0,-39')!;
    expect(room.items.find(i => i.type === 'red_key')).toBeUndefined();
    expect(room.egg).toBeDefined();
    expect(room.egg!.active).toBe(false);
    expect(room.egg!.hatched).toBe(false);
  });

  it('two bombable walls (B=10) sit on the critical path: (0,-36) and (0,-40)', () => {
    const rooms = buildWorldMap();
    const r36 = rooms.get('0,-36')!;
    const r40 = rooms.get('0,-40')!;
    // Bombable walls live at INTERIOR row 2 cols 7-8 — buildWorldMap's
    // post-process loop force-clears solid tiles on scroll-edge cells
    // (row 0/10 cols 7-8), so the bombable can't sit on the doorway.
    // The kid walks N from the south door (row 10), hits the bombable
    // span at row 2, bombs to continue.
    expect(r36.tiles[2][7]).toBe(B);
    expect(r36.tiles[2][8]).toBe(B);
    expect(r40.tiles[2][7]).toBe(B);
    expect(r40.tiles[2][8]).toBe(B);
  });

  it('(0,-38) has an INTERIOR locked door (tile 9) at row 2, consuming the (0,-35) key drop', () => {
    const rooms = buildWorldMap();
    const r38 = rooms.get('0,-38')!;
    // Locked-door tile is 9 at row 2 cols 7-8 (interior chokepoint).
    // The post-process loop clears doorway-row solid tiles, so the
    // gating L lives off the edge.
    expect(r38.tiles[2][7]).toBe(9);
    expect(r38.tiles[2][8]).toBe(9);
    // (0,-35) entry has a regular key drop on the floor (not gated).
    const r35 = rooms.get('0,-35')!;
    expect(r35.items.find(i => i.type === 'key')).toBeDefined();
  });

  it('(0,-45) pre-boss has RED door (tile 16) on the north wall', () => {
    const rooms = buildWorldMap();
    const r45 = rooms.get('0,-45')!;
    expect(r45.tiles[0][7]).toBe(RD);
    expect(r45.tiles[0][8]).toBe(RD);
  });

  it('(0,-41) → (0,-44) is a non-adjacent scroll (jump skips -42 / -43)', () => {
    const rooms = buildWorldMap();
    const r41 = rooms.get('0,-41')!;
    expect(r41.exits.up).toEqual({ screenX: 0, screenY: -44 });
    const r44 = rooms.get('0,-44')!;
    expect(r44.exits.down).toEqual({ screenX: 0, screenY: -41 });
  });
});

describe('Sprint 30 — D5 connectivity (BFS from entrance reaches every room)', () => {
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

  it('BFS from (0,-35) entrance reaches all 12 D5 rooms via room.exits', () => {
    const rooms = buildWorldMap();
    const reach = bfsReachable(rooms, '0,-35');
    for (const k of D5_ROOMS) {
      expect(reach.has(k), `BFS could not reach ${k} from D5 entrance`).toBe(true);
    }
  });
});

describe('Sprint 30 — Gohma boss damage rules', () => {
  function setupGohmaState(): { state: GameState; room: Room } {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentSlot = -1;
    state.currentScreen = { x: 0, y: -46 };
    state.player.hasBow = true;
    state.player.arrows = 10;
    const room = state.rooms.get('0,-46')!;
    return { state, room };
  }

  it('arrow into open eye deals 1 damage (4 hits → defeat)', () => {
    const { state, room } = setupGohmaState();
    const boss = room.boss!;
    boss.gohma_eye_state = 'open';
    boss.gohma_eye_timer = 0;

    // Manually inject an arrow projectile overlapping the boss.
    state.projectiles.push({
      pos: { x: boss.pos.x, y: boss.pos.y },
      width: 8, height: 8,
      direction: 'up',
      speed: 0,
      fromPlayer: true,
      lifetime: 60,
      projectileType: 'arrow',
    });
    updateGame(state, new Set());

    expect(boss.health).toBe(3);
  });

  it('arrow into closed eye does NO damage (plinks)', () => {
    const { state, room } = setupGohmaState();
    const boss = room.boss!;
    boss.gohma_eye_state = 'closed';
    boss.gohma_eye_timer = 0;
    const startHp = boss.health;

    state.projectiles.push({
      pos: { x: boss.pos.x, y: boss.pos.y },
      width: 8, height: 8,
      direction: 'up',
      speed: 0,
      fromPlayer: true,
      lifetime: 60,
      projectileType: 'arrow',
    });
    updateGame(state, new Set());

    expect(boss.health).toBe(startHp);
  });

  it('sword is invulnerable — closed OR open eye, sword does 0 damage', () => {
    const { state, room } = setupGohmaState();
    const boss = room.boss!;
    boss.gohma_eye_state = 'open';
    const startHp = boss.health;

    state.player.hasSword = true;
    // Place the kid right next to the boss and swing.
    state.player.pos.x = boss.pos.x;
    state.player.pos.y = boss.pos.y + boss.height; // just below
    state.player.direction = 'up';
    updateGame(state, new Set(['space']));

    expect(boss.health).toBe(startHp);
  });

  it('bomb does NO damage to Gohma (arrow-only kill path)', () => {
    const { state, room } = setupGohmaState();
    const boss = room.boss!;
    boss.gohma_eye_state = 'open';
    const startHp = boss.health;

    state.bombs.push({
      pos: { x: boss.pos.x, y: boss.pos.y },
      width: 16, height: 16,
      timer: 1,
      exploding: false,
      explosionTimer: 0,
    });
    // Suppress drop randomness.
    const r = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      updateGame(state, new Set());
    } finally {
      r.mockRestore();
    }

    expect(boss.health).toBe(startHp);
  });

  it('eye state machine cycles closed → opening → open → closing → closed', () => {
    const { state, room } = setupGohmaState();
    const boss = room.boss!;
    boss.gohma_eye_state = 'closed';
    boss.gohma_eye_timer = 0;

    // 70 frames in 'closed' → flips to 'opening'.
    for (let i = 0; i < 70; i++) updateGame(state, new Set());
    expect(boss.gohma_eye_state).toBe('opening');

    // 10 frames opening → 'open'.
    for (let i = 0; i < 10; i++) updateGame(state, new Set());
    expect(boss.gohma_eye_state).toBe('open');

    // 30 frames open → 'closing'.
    for (let i = 0; i < 30; i++) updateGame(state, new Set());
    expect(boss.gohma_eye_state).toBe('closing');

    // 10 frames closing → 'closed' again.
    for (let i = 0; i < 10; i++) updateGame(state, new Set());
    expect(boss.gohma_eye_state).toBe('closed');
  });
});

describe('Sprint 30 — D5 enemies', () => {
  it('no wallmasters anywhere in D5 (project rule)', () => {
    const rooms = buildWorldMap();
    for (const k of D5_ROOMS) {
      const room = rooms.get(k)!;
      for (const e of room.enemies) {
        expect(e.type === 'wallmaster',
          `${k} contains a wallmaster (forbidden)`).toBe(false);
      }
    }
  });
});
