// Helper test file: dumps the audit report to console so the markdown
// doc can be regenerated from real data after world changes. Not part
// of the regression contract — kept around so a future maintainer can
// `npx vitest run src/test/sprint35_water_audit_report.test.ts` and
// copy the printed numbers into docs/water-audit-sprint35.md.
import { describe, it, vi } from 'vitest';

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

describe('Sprint 35 Item 9 — water audit DUMP', () => {
  it('prints the report so the markdown doc can be regenerated', () => {
    const r = auditWaterLocks();
    const summary = {
      isolatedSingleWaterTileCount: r.isolatedSingleWaterTiles.length,
      multiTileWaterBodyCount: r.multiTileWaterBodies.length,
      multiTileBodyTotalSize: r.multiTileWaterBodies.reduce((a, b) => a + b.size, 0),
      ladderRequiredCount: r.ladderRequiredScreens.length,
      raftRequiredCount: r.raftRequiredScreens.length,
      hardLockCount: r.hardLocks.length,
      softLockCount: r.softLocks.length,
      perStage: r.progressionResults.map(p => ({
        stage: p.stage,
        reachedCount: p.reached.length,
        missingCount: p.missing.length,
      })),
    };
    // Use console.log in test mode so vitest prints it inline.
    // eslint-disable-next-line no-console
    console.log('SPRINT 35 WATER AUDIT SUMMARY:\n' + JSON.stringify(summary, null, 2));
  });
});
