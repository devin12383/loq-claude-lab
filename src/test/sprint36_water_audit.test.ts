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

import * as fs from 'fs';
import { auditWaterLocks } from '../../scripts/audit-water-locks';

// Sprint 36 Item 4 — water audit refresh. Same framework Sprint 35
// Item 9 shipped; re-run after Sprint 36 changes (Items 1, 17, 18
// add screens; the rest are non-water-touching). The audit must
// continue to report ZERO hard locks and ZERO soft locks; the
// progression chain D1 → D8 must stay walkable.

describe('Sprint 36 Item 4 — full water audit refresh', () => {
  it('docs/water-audit-sprint36.md exists', () => {
    expect(fs.existsSync('docs/water-audit-sprint36.md')).toBe(true);
  });

  it('zero hard locks anywhere in the world', () => {
    const report = auditWaterLocks();
    expect(report.hardLocks, `hard locks found: ${JSON.stringify(report.hardLocks, null, 2)}`).toEqual([]);
  });

  it('zero soft locks reported', () => {
    const report = auditWaterLocks();
    expect(report.softLocks).toEqual([]);
  });

  it('every progression stage reaches its expected screens (zero missing)', () => {
    const report = auditWaterLocks();
    for (const pr of report.progressionResults) {
      expect(pr.missing, `stage ${pr.stage} missing: ${pr.missing.join(', ')}`).toEqual([]);
    }
  });

  it('reach count grows by exactly the Sprint 36 additions: +6 Moat Town approach screens + +2 D4 loop rooms = +8', () => {
    const report = auditWaterLocks();
    // Pre-Sprint-36 baseline (Sprint 35 audit): 192 reached
    // pre-stepladder, 208 with stepladder. Sprint 36 adds 8 screens
    // total (6 Moat Town approach + 2 D4 loops). Every stage gains
    // those 8 (the new screens are non-ladder-gated).
    const stages = Object.fromEntries(report.progressionResults.map(r => [r.stage, r.reached.length]));
    expect(stages.bare).toBe(200);
    expect(stages.stepladder).toBe(216);
  });

  it('Sprint 36 D4 loop rooms (-1,-32) and (1,-32) are reachable in the bare/sword stage as part of the dungeon graph', () => {
    const report = auditWaterLocks();
    const bare = report.progressionResults.find(r => r.stage === 'bare')!;
    expect(bare.reached).toContain('-1,-32');
    expect(bare.reached).toContain('1,-32');
  });

  it('Sprint 36 Moat Town approach screens (4,4)/(5,4)/(6,4)/(7,4)/(7,3)/(7,2) are reachable pre-stepladder', () => {
    const report = auditWaterLocks();
    const bare = report.progressionResults.find(r => r.stage === 'bare')!;
    for (const k of ['4,4', '5,4', '6,4', '7,4', '7,3', '7,2']) {
      expect(bare.reached, `bare stage should reach approach screen ${k}`).toContain(k);
    }
  });

  it('Sprint 36 D5 dino-egg room (-2,-37) reachable on the same stage as before (bare; bombable wall)', () => {
    const report = auditWaterLocks();
    const bare = report.progressionResults.find(r => r.stage === 'bare')!;
    // The audit BFS does not model bombable walls — it walks the room-
    // exit graph. (-2,-37) has only `right` exit to (-1,-37); BFS
    // treats that as connected, so the room is reached.
    expect(bare.reached).toContain('-2,-37');
  });
});
