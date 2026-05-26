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

import { canTraverseWaterTile, createInitialState, updateGame } from '../game/engine';
import { buildWorldMap } from '../game/maps';
import { Direction, Player, Room, TileType, TILE_SIZE, SCREEN_COLS, SCREEN_ROWS } from '../game/types';
import { getShopEntranceTile, getShopEntranceSlot } from '../game/renderer';

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    pos: { x: 0, y: 0 },
    width: 16,
    height: 16,
    direction: 'right',
    health: 8,
    maxHealth: 8,
    attacking: false,
    attackTimer: 0,
    invincible: false,
    invincibleTimer: 0,
    rupees: 0,
    keys: 0,
    bombs: 0,
    hasSword: true,
    hasFireSword: false,
    hasBoomerang: false,
    hasMediumIceBoomerang: false,
    hasShield: false,
    hasUpgradedShield: false,
    hasShieldUpgrade: false,
    hasBow: false,
    arrows: 0,
    triforcePieces: [false, false, false, false, false, false, false, false, false],
    shieldDurability: 0,
    shieldMaxDurability: 0,
    moveTimer: 0,
    selectedItem: 'boomerang',
    knockback: null,
    swordBeamCooldown: 0,
    ...overrides,
  } as Player;
}

// =============================================================================
// Item 1 — D4 (0, 5) cave-mouth warp + corridor alignment.
// Pre-hotfix: warp at (7, 2). Cave-mouth PNG is centered on (7, 5) but its
// archway visually renders ~row 4. Hotfix moves the warp to (7, 4) AND
// (8, 4) (dual) so the warp tile aligns with the visible archway. The
// rows-2-3 sand corridor stays so the kid can still reach the warp from
// the (0, 4) north scroll-in.
// =============================================================================
describe('Sprint 28.9.3 Item 1 — D4 (0,5) entrance warp + corridor', () => {
  it('(0, 5) has a dual warp at (7, 4) and (8, 4) targeting (0, -28)', () => {
    const world = buildWorldMap();
    const room = world.get('0,5');
    expect(room).toBeDefined();
    const warps = room!.warps ?? [];
    const targets = warps.filter(w => w.targetScreen.x === 0 && w.targetScreen.y === -28);
    const positions = targets.map(w => `${w.tileCol},${w.tileRow}`).sort();
    expect(positions).toEqual(['7,4', '8,4']);
  });

  it('(0, 5) has NO row-2 warp left over from the pre-hotfix layout', () => {
    const world = buildWorldMap();
    const room = world.get('0,5');
    const warps = room!.warps ?? [];
    const row2 = warps.find(w => w.tileRow === 2);
    expect(row2).toBeUndefined();
  });

  it('north-approach corridor still walkable: rows 2-3 cols 7-8 are sand (3), not water', () => {
    // Without the cleared corridor at rows 2-3, the kid scrolling DOWN from
    // (0, 4) → (0, 5) would land on the row-0 path tiles and be trapped
    // by the row-2 water band (the warp at row 4 is south of the band).
    const world = buildWorldMap();
    const room = world.get('0,5');
    const t = room!.tiles;
    expect(t[2][7]).toBe(3);
    expect(t[2][8]).toBe(3);
    expect(t[3][7]).toBe(3);
    expect(t[3][8]).toBe(3);
  });

  it('reverse warp from D4 entrance (0,-28) → (0,5) spawns at row 5 (south of new warp)', () => {
    // Spawning at row 4 would land the kid ON the new warp tile and re-fire
    // the dungeon entry on emergence. Spawn must be SOUTH of the warp.
    const world = buildWorldMap();
    const interior = world.get('0,-28');
    const reverseWarps = (interior!.warps ?? []).filter(
      w => w.targetScreen.x === 0 && w.targetScreen.y === 5,
    );
    expect(reverseWarps.length).toBeGreaterThan(0);
    for (const w of reverseWarps) {
      expect(w.spawnY).toBe(5 * 16);
    }
  });
});

// =============================================================================
// Item 2 — D4 (0, -32) water bridge REMOVED.
// Sprint 28.9.7 hotfix: water strip removed entirely — stepladder mechanic
// was unreliable in playtest. Room is now a plain combat room. Stepladder
// is retained as a D4 reward inventory item with no required dungeon use.
// =============================================================================
describe('Sprint 28.9.7 — D4 (0,-32) water bridge removed', () => {
  it('(0, -32) row 5 has NO water tiles in cols 2..13 — interior remains floor', () => {
    const world = buildWorldMap();
    const room = world.get('0,-32');
    expect(room).toBeDefined();
    const t = room!.tiles;
    for (let c = 2; c <= 13; c++) {
      expect(t[5][c], `row 5 col ${c} should not be water (type 2)`).not.toBe(2);
    }
    // Sprint 36 Item 18: cols 0+15 row 5 are now opened by the
    // generic exit post-process (the maze hub gained left + right
    // exits → (-1,-32) / (1,-32) loop rooms). Col 1 + col 14 are
    // bombable wall pairs — kid bombs through to enter the loops.
    expect(t[5][1], 'col 1 row 5 is the west bombable wall').toBe(10);
    expect(t[5][14], 'col 14 row 5 is the east bombable wall').toBe(10);
  });

  it('(0, -32) entire interior (rows 2..8 cols 2..13) is water-free', () => {
    const world = buildWorldMap();
    const room = world.get('0,-32');
    const t = room!.tiles;
    for (let r = 2; r <= 8; r++) {
      for (let c = 2; c <= 13; c++) {
        expect(t[r][c], `interior tile (${r},${c}) is water — should be floor`).not.toBe(2);
      }
    }
  });

  it('kid without stepladder can cross (0, -32) row 5 freely — every interior tile is walkable floor', () => {
    // With water gone, traversal across row 5 needs no stepladder check.
    // Verify the canonical north-south spine column 7-8 is uninterrupted
    // floor from the north door (row 0) to the south door (row 10).
    const world = buildWorldMap();
    const room = world.get('0,-32');
    const t = room!.tiles;
    for (let r = 1; r <= 9; r++) {
      expect(t[r][7],  `spine col 7 row ${r} not floor`).toBe(6);
      expect(t[r][8],  `spine col 8 row ${r} not floor`).toBe(6);
    }
  });
});

// =============================================================================
// Item 3 — D4 (Gleeok) boss cadence state-machine.
// Pre-hotfix: 4 heads each fired a 3-projectile spread on a random
// 120-180 frame timer — 6-7 untelegraphed volleys per cycle. Effectively
// unbeatable as a learnable fight.
// Hotfix: rotating A → B → C cycle with a 90-frame cooldown between
// patterns. Each pattern fires from the boss body center; direction for
// A/B locks at pattern start.
// =============================================================================
describe('Sprint 28.9.3 Item 3 — Gleeok cadence state-machine', () => {
  function makeGleeokState() {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.currentScreen = { x: 0, y: -34 };
    // Park the kid in the south-west corner so player center sits below + left
    // of the boss center (boss center ≈ (128, 48); kid center ≈ (40, 152)).
    state.player.pos = { x: 2 * TILE_SIZE, y: 9 * TILE_SIZE };
    state.player.health = 8;
    state.player.invincible = true;        // keep contact damage out of the picture
    state.player.invincibleTimer = 99999;
    return state;
  }

  function getBoss(state: ReturnType<typeof makeGleeokState>) {
    return state.rooms.get('0,-34')!.boss!;
  }

  /** Step the game and log every gleeok_shot projectile fired this frame.
   *  Identifies new projectiles by object identity (not in the pre-frame
   *  set), so projectiles that despawn during the same cycle don't skew
   *  the totals. Returns one entry per fire event with the firing frame
   *  and direction. */
  function runAndLogFires(state: ReturnType<typeof makeGleeokState>, frames: number) {
    const log: { frame: number; direction: Direction }[] = [];
    for (let f = 1; f <= frames; f++) {
      const before = new WeakSet(state.projectiles);
      updateGame(state, new Set());
      for (const p of state.projectiles) {
        if (!before.has(p) && p.projectileType === 'gleeok_shot') {
          log.push({ frame: f, direction: p.direction });
        }
      }
    }
    return log;
  }

  it('no projectiles fire during the first 89-frame cooldown', () => {
    const state = makeGleeokState();
    const fires = runAndLogFires(state, 89);
    expect(fires.length).toBe(0);
  });

  it('Pattern A fires exactly 3 vertical projectiles 13 frames apart at frames 90, 103, 116', () => {
    const state = makeGleeokState();
    const fires = runAndLogFires(state, 117);
    // Pattern A's 3 fires + the advance frame at 117 (no fire on advance).
    expect(fires.length).toBe(3);
    expect(fires.map(f => f.frame)).toEqual([90, 103, 116]);
    // Player is south of the boss → direction should be 'down'.
    expect(fires.every(f => f.direction === 'down')).toBe(true);

    const boss = getBoss(state);
    expect(boss.gleeokPattern).toBe('B');
    expect(boss.attackTimer).toBe(0);  // advance reset
  });

  it('Pattern A → 90-frame cooldown → Pattern B fires 3 horizontal shots', () => {
    const state = makeGleeokState();
    // Run through A (117) + B-cooldown (89 = 206) + B's 3 fires (90, 103, 116
    // relative to B start = absolute 207, 220, 233). Step to 234 to capture
    // the advance-to-C frame.
    const fires = runAndLogFires(state, 234);
    // 3 A-fires + 3 B-fires.
    expect(fires.length).toBe(6);
    // No fires in the cooldown gap (frames 117..206).
    const cooldownFires = fires.filter(f => f.frame >= 117 && f.frame <= 206);
    expect(cooldownFires.length).toBe(0);
    // B-fires hit at frames 207, 220, 233.
    const bFires = fires.filter(f => f.frame >= 207);
    expect(bFires.map(f => f.frame)).toEqual([207, 220, 233]);
    // Player west of boss → direction 'left'.
    expect(bFires.every(f => f.direction === 'left')).toBe(true);

    const boss = getBoss(state);
    expect(boss.gleeokPattern).toBe('C');
    expect(boss.attackTimer).toBe(0);
  });

  it('Pattern C wave 1 fires 4 cardinal projectiles simultaneously at C-frame 90', () => {
    const state = makeGleeokState();
    // A (117) + B (117) + C-cooldown (90) = 324 frames to reach C's first wave.
    const fires = runAndLogFires(state, 324);
    const wave1 = fires.filter(f => f.frame === 324);
    expect(wave1.length).toBe(4);
    const dirs = new Set(wave1.map(f => f.direction));
    expect(dirs).toEqual(new Set<Direction>(['up', 'down', 'left', 'right']));
  });

  it('Pattern C wave 2 fires 18 frames after wave 1 (frame 342)', () => {
    const state = makeGleeokState();
    // A (117) + B (117) + C-cooldown (90) + 18 = 342 frames to wave 2.
    const fires = runAndLogFires(state, 342);
    const wave2 = fires.filter(f => f.frame === 342);
    expect(wave2.length).toBe(4);
    const dirs = new Set(wave2.map(f => f.direction));
    expect(dirs).toEqual(new Set<Direction>(['up', 'down', 'left', 'right']));
  });

  it('full A → B → C → A cycle: 14 fires total, then back to pattern A', () => {
    const state = makeGleeokState();
    // Full cycle: A (117) + B (117) + C (90 cooldown + 18 + 1 advance = 109)
    // = 343 frames. After advance, gleeokPattern flips back to 'A'.
    const fires = runAndLogFires(state, 343);
    // 3 (A) + 3 (B) + 4 (C wave 1) + 4 (C wave 2) = 14.
    expect(fires.length).toBe(14);

    const boss = getBoss(state);
    expect(boss.gleeokPattern).toBe('A');
    expect(boss.attackTimer).toBe(0);
    expect(boss.gleeokPatternStep).toBe(0);
  });

  it('cooldown gates fire-rate: at most 14 projectiles per ~343-frame cycle', () => {
    // The pre-hotfix logic could push 6-7 staggered 3-volleys per ~150
    // frames (12-21 projectiles per ~150 frames). Verify the new cadence
    // does not exceed 14 per full cycle window.
    const state = makeGleeokState();
    const fires = runAndLogFires(state, 343);
    expect(fires.length).toBeLessThanOrEqual(14);
  });
});

// =============================================================================
// Item 4 — shop entrance art rollback.
// drawShopEntranceArt is no longer called from renderRoom (placeholder PNGs
// don't match the project's NES aesthetic). Registries + helper exports
// remain wired so re-enabling is a one-line uncomment.
// =============================================================================
describe('Sprint 28.9.3 Item 4 — shop entrance art rollback', () => {
  it('shop entrance registries (SHOP_ENTRANCE_TILE / SHOP_ENTRANCE_SLOT) remain intact', () => {
    // The renderer's no-op of drawShopEntranceArt must not delete the
    // registry data — re-enabling later should be a one-line change.
    const expected: Array<[number, number]> = [
      [-1, 0], [-2, 1], [-4, 0], [-1, 5],
    ];
    for (const [x, y] of expected) {
      expect(getShopEntranceTile(x, y), `tile registry for (${x}, ${y}) lost`).toBeDefined();
      expect(getShopEntranceSlot(x, y), `slot registry for (${x}, ${y}) lost`).toBeDefined();
    }
  });
});
