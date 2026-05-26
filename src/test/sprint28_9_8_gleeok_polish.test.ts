import { describe, expect, it, vi } from 'vitest';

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

import { buildWorldMap } from '../game/maps';
import { SCREEN_COLS, TILE_SIZE } from '../game/types';

// =============================================================================
// Sprint 28.9.8 — D4 Gleeok playtest polish.
// Three readability fixes:
//   1. Body recentered (pos.y 32 → 64) so it reads as "in the room" rather
//      than "pinned to the north wall."
//   2. gleeok_shot projectiles render in NES hot red so they stand out.
//   3. Dead heads render as a darkened, drooped silhouette so the kid can
//      see that a head has been killed and stop swinging at it.
// Cadence A/B/C, head HP (6 each), boss HP (24), and damage rules are
// untouched — only positioning and rendering changed.
// =============================================================================
describe('Sprint 28.9.8 — D4 Gleeok playtest polish', () => {
  it('(0, -34) D4 boss room resolves correctly via buildWorldMap', () => {
    const world = buildWorldMap();
    const room = world.get('0,-34');
    expect(room).toBeDefined();
    expect(room?.boss).toBeDefined();
    expect(room?.boss?.type).toBe('gleeok');
  });

  it('Gleeok body horizontal center sits at canvas center (within one tile)', () => {
    const world = buildWorldMap();
    const boss = world.get('0,-34')!.boss!;
    const bodyCenterX = boss.pos.x + boss.width / 2;
    const canvasCenterX = (SCREEN_COLS * TILE_SIZE) / 2;
    expect(Math.abs(bodyCenterX - canvasCenterX)).toBeLessThanOrEqual(TILE_SIZE);
  });

  it('Gleeok body sits in the upper-middle play area (rows 3-5), not pinned to the top wall', () => {
    const world = buildWorldMap();
    const boss = world.get('0,-34')!.boss!;
    // Top wall is rows 0-1 (pixels 0..32). Body must be below row 2.
    expect(boss.pos.y).toBeGreaterThanOrEqual(3 * TILE_SIZE);
    // Body must leave at least 2 rows of dodge space below (south interior
    // ends at row 8 = pixel 144).
    const bodyBottom = boss.pos.y + boss.height;
    expect(bodyBottom).toBeLessThanOrEqual(7 * TILE_SIZE);
  });

  it('all 4 Gleeok heads have distinct (non-overlapping) offset positions', () => {
    const world = buildWorldMap();
    const heads = world.get('0,-34')!.boss!.heads!;
    expect(heads.length).toBe(4);
    // Each head occupies a 16x16 box at (offsetX, offsetY). Verify no
    // pair overlaps — confirms the splay is intact after recentering.
    for (let i = 0; i < heads.length; i++) {
      for (let j = i + 1; j < heads.length; j++) {
        const a = heads[i];
        const b = heads[j];
        const ax0 = a.offsetX, ay0 = a.offsetY, ax1 = ax0 + 16, ay1 = ay0 + 16;
        const bx0 = b.offsetX, by0 = b.offsetY, bx1 = bx0 + 16, by1 = by0 + 16;
        const overlapX = ax0 < bx1 && bx0 < ax1;
        const overlapY = ay0 < by1 && by0 < ay1;
        expect(overlapX && overlapY,
          `heads[${i}] (${ax0},${ay0}) and heads[${j}] (${bx0},${by0}) overlap`)
          .toBe(false);
      }
    }
  });

  it('Gleeok heads start alive at full HP and the dead flag is settable', () => {
    // Sanity test: head data shape supports alive/dead transitions. After
    // sword hits drain head.health to 0, damageGleeokHead sets head.dead =
    // true (engine.ts:4786). Verify the data structure round-trips.
    const world = buildWorldMap();
    const heads = world.get('0,-34')!.boss!.heads!;
    for (const head of heads) {
      expect(head.health).toBe(head.maxHealth);
      expect(head.dead).toBe(false);
      expect(head.maxHealth).toBeGreaterThanOrEqual(4);
    }
    heads[0].health = 0;
    heads[0].dead = true;
    expect(heads[0].dead).toBe(true);
    expect(heads.filter(h => !h.dead).length).toBe(3);
  });
});
