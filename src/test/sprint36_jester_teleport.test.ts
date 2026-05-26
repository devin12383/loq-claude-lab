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

// Sprint 36 Item 16 — Jester teleport mechanic. NO heart damage on
// contact; knockback + i-frames as usual; per-encounter contactCount
// tally; on the 3rd contact, teleport into the jester minigame
// (Block Math Room) with returnTo descriptor preserving the
// pre-teleport screen + player position.
//
// Verified: Jester EXISTS in code (engine.ts updateJester, types.ts
// Jester interface, save.ts state.jester slot). The brief said "If
// not, surface and stop (don't build from scratch)" — it exists, so
// proceed.

describe('Sprint 36 Item 16 — Jester is real, mechanic builds on top', () => {
  it('Jester interface exists in types.ts', () => {
    const src = fs.readFileSync('src/game/types.ts', 'utf8');
    expect(src).toMatch(/export interface Jester/);
  });

  it('Jester gains a contactCount field for the per-encounter tally', () => {
    const src = fs.readFileSync('src/game/types.ts', 'utf8');
    expect(src).toMatch(/contactCount\?\s*:\s*number/);
  });
});

describe('Sprint 36 Item 16 — engine wires the contact teleport flow', () => {
  it('Jester contact applies zero-damage knockback (damagePlayer with damage=0)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // The new contact block calls damagePlayer(state, 0, hitDir).
    expect(src).toMatch(/damagePlayer\(state,\s*0,\s*hitDir\)/);
  });

  it('contactCount increments on each touch and 3rd contact triggers minigame', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    expect(src).toMatch(/j\.contactCount\s*=\s*\(j\.contactCount\s*\?\?\s*0\)\s*\+\s*1/);
    expect(src).toMatch(/j\.contactCount\s*>=\s*3/);
    expect(src).toMatch(/launchBlockMathFromJesterDeath\(state\)/);
  });

  it('the prior 1-HP-per-touch contact damage path is gone (JESTER_CONTACT_DAMAGE no longer used in updateJester contact branch)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // The constant may still be defined for legacy reasons but the
    // updateJester contact branch should no longer use it.
    const updateJesterStart = src.indexOf('function updateJester');
    expect(updateJesterStart).toBeGreaterThan(0);
    const fnEnd = src.indexOf('\nfunction ', updateJesterStart + 1);
    const updateJesterBody = src.slice(updateJesterStart, fnEnd);
    expect(updateJesterBody).not.toContain('JESTER_CONTACT_DAMAGE');
  });

  it('launchBlockMathFromJesterDeath captures screen + pos into the returnTo descriptor', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // The returnTo block lives in launchBlockMathFromJesterDeath and
    // snapshots state.currentScreen + state.player.pos. The same
    // function is invoked on the 3rd-contact teleport so the kid lands
    // back where they were when the puzzle resolves.
    const fnStart = src.indexOf('export function launchBlockMathFromJesterDeath');
    expect(fnStart).toBeGreaterThan(0);
    const body = src.slice(fnStart, fnStart + 800);
    expect(body).toMatch(/screen:\s*\{\s*x:\s*state\.currentScreen\.x/);
    expect(body).toMatch(/pos:\s*\{\s*x:\s*state\.player\.pos\.x/);
  });
});
