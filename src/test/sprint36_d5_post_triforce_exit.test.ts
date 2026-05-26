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

// Sprint 36 Item 11 — D5 post-triforce exit loop fix. Pre-fix the
// triforce warp spawned the kid at (-4,-1) col 7 row 4 which IS the
// D5 cave-mouth warp tile — walking in any direction re-fired the
// warp back into D5. Post-fix: spawn at row 5 (one tile south of the
// cave mouth), matching the D2/D3/D4/D6/D7/D8 convention.

describe('Sprint 36 Item 11 — D5 post-triforce exit lands one tile off the cave-mouth', () => {
  it('(-4,-1) D5 cave-mouth warp tile remains at col 7 row 4', () => {
    const r = buildWorldMap().get('-4,-1')!;
    const warp = (r.warps ?? []).find(w => w.targetScreen.x === 0 && w.targetScreen.y === -35);
    expect(warp).toBeDefined();
    expect(warp!.tileCol).toBe(7);
    expect(warp!.tileRow).toBe(4);
  });

  it('engine.ts case triforce sc.y===-46 spawns the kid at row 5 (NOT row 4 = warp tile)', async () => {
    // The constant lives in engine.ts as `spawnY: 5 * TILE_SIZE`. We
    // assert it via a regex match on the source string — this avoids
    // bringing in the entire updateGame harness for a one-line fix.
    const fs = await import('fs');
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    const idx = src.indexOf('sc.y === -46');
    expect(idx, 'sc.y === -46 branch should exist for D5').toBeGreaterThan(0);
    const tail = src.slice(idx, idx + 1500);
    // Match the warp = { ... screenY: -1 ... spawnY: <n> * TILE_SIZE };
    const m = tail.match(/screenX:\s*-4,\s*screenY:\s*-1,[^}]*spawnY:\s*(\d+)\s*\*\s*TILE_SIZE/);
    expect(m, 'D5 triforce warp spawnY should be in source').not.toBeNull();
    expect(m![1], 'spawnY tile index should be 5 (one tile south of cave mouth at row 4)').toBe('5');
  });
});
