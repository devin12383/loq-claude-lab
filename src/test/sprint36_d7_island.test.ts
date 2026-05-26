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
import { buildWorldMap } from '../game/maps';

// Sprint 36 Item 19 — D7 island relocation: DEFERRED.
// See docs/sprint36-d7-relocation-deferral.md for the full plan.
// This test is a regression guard pinning the EXISTING D7 entrance
// at (-4,5) → (0,-47) so a future relocation sprint can rip it out
// cleanly without breaking save state or progression flags.

describe('Sprint 36 Item 19 — D7 entrance regression guard (relocation deferred)', () => {
  it('docs/sprint36-d7-relocation-deferral.md exists and lays out the relocation plan', () => {
    expect(fs.existsSync('docs/sprint36-d7-relocation-deferral.md')).toBe(true);
    const md = fs.readFileSync('docs/sprint36-d7-relocation-deferral.md', 'utf8');
    expect(md.toLowerCase()).toContain('deferred');
    expect(md.toLowerCase()).toContain('relocation');
  });

  it('D7 cave-mouth at (-4,5) col 7 row 5 still warps to (0,-47)', () => {
    const r = buildWorldMap().get('-4,5')!;
    const warp = (r.warps ?? []).find(w => w.targetScreen.x === 0 && w.targetScreen.y === -47);
    expect(warp, 'D7 cave-mouth warp to (0,-47) should exist').toBeDefined();
    expect(warp!.tileCol).toBe(7);
    expect(warp!.tileRow).toBe(5);
  });

  it('(0,-47) D7 entrance interior still exists', () => {
    expect(buildWorldMap().get('0,-47')).toBeDefined();
  });

  it('D7 boss room (0,-54) still wires Patra at full HP', () => {
    const r = buildWorldMap().get('0,-54')!;
    expect(r.boss?.type).toBe('patra');
    expect(r.boss!.health).toBe(r.boss!.maxHealth);
  });

  it('Sprint 28 Item 9 raft dock-pair at (-4,5) preserved (cols 12 ↔ 8 row 5)', () => {
    const r = buildWorldMap().get('-4,5')!;
    const docks = r.docks ?? [];
    const eastbound = docks.find(d => d.tileCol === 8  && d.tileRow === 5 && d.rideDir === 'right');
    const westbound = docks.find(d => d.tileCol === 12 && d.tileRow === 5 && d.rideDir === 'left');
    expect(eastbound, 'east-bound dock at col 8').toBeDefined();
    expect(westbound, 'west-bound dock at col 12').toBeDefined();
  });
});
