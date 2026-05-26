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

import { auditWaterLocks } from '../../scripts/audit-water-locks';

// Sprint 35 Item 9 — full water audit. Imports the screen-level audit
// module and asserts the world contains zero hard-locks plus the
// progression chain D1 → D2 → ... → D5 (post-ladder content) is
// reachable in the canonical order. The audit operates at screen-level
// (BFS over room exits + warps), with tool-gated screens hardcoded
// from the design knowledge of which screens need ladder/raft.

describe('Sprint 35 Item 9 — water audit', () => {
  it('produces a structured report with the expected fields', () => {
    const report = auditWaterLocks();
    expect(report.isolatedSingleWaterTiles).toBeInstanceOf(Array);
    expect(report.multiTileWaterBodies).toBeInstanceOf(Array);
    expect(report.ladderRequiredScreens).toBeInstanceOf(Array);
    expect(report.raftRequiredScreens).toBeInstanceOf(Array);
    expect(report.progressionResults).toBeInstanceOf(Array);
    expect(report.hardLocks).toBeInstanceOf(Array);
    expect(report.softLocks).toBeInstanceOf(Array);
  });

  it('records ZERO hard-locks in the world', () => {
    const report = auditWaterLocks();
    if (report.hardLocks.length > 0) {
      // Surface the locks in the test failure message — easier than
      // grepping the JSON if the audit ever does flag something.
      throw new Error(
        `audit found ${report.hardLocks.length} hard lock(s):\n  - ` +
        report.hardLocks.join('\n  - '),
      );
    }
    expect(report.hardLocks.length).toBe(0);
  });

  it('records ZERO soft-locks in the world', () => {
    const report = auditWaterLocks();
    expect(report.softLocks.length).toBe(0);
  });

  it('progression chain D1 → D2 → D3 → D4 → D5 is completable in order', () => {
    const report = auditWaterLocks();
    // Pull each stage's "expected reachable" outcome and verify it ran
    // green (no missing entries).
    const byStage = new Map(report.progressionResults.map(p => [p.stage, p]));
    for (const stage of ['bare', 'sword', 'fire_sword', 'bow', 'raft', 'stepladder'] as const) {
      const result = byStage.get(stage)!;
      expect(result, `stage ${stage} should be in progressionResults`).toBeDefined();
      expect(
        result.missing.length,
        `stage ${stage} missing screens: ${result.missing.join(', ')}`,
      ).toBe(0);
    }
  });

  it('lists the new Sprint 35 ladder-gated screens', () => {
    const report = auditWaterLocks();
    // Spot-check a few screens that Sprint 35 Item 8 added.
    expect(report.ladderRequiredScreens).toContain('5,2'); // Moat Town centre
    expect(report.ladderRequiredScreens).toContain('7,0'); // Salmon Run east
    expect(report.ladderRequiredScreens).toContain('3,4'); // Lily Pad north
    expect(report.ladderRequiredScreens).toContain('-1,-65'); // D6 sub-basement
  });

  it('detects at least the canonical raft screens', () => {
    const report = auditWaterLocks();
    // The audit detects raft screens via DOCK (tile 17) presence; the
    // canonical pairs at (-3,5) and (-4,5) should always show up.
    expect(report.raftRequiredScreens).toContain('-3,5');
    expect(report.raftRequiredScreens).toContain('-4,5');
  });
});
