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

// Sprint 36 Item 13 — egg sprite + art prompt. The doc spec lives at
// docs/egg_sprite_art_prompt.md; the procedural placeholder in
// renderer.ts ships an asymmetric oval (narrower top, wider bottom)
// covering 5 stages (pristine, hairline, broken, shattered, hatched).
// Hatched is a no-op in render (the egg disappears, replaced by
// hatched items), so the placeholder has 4 visual stages + 1 hidden.

describe('Sprint 36 Item 13 — egg art prompt doc', () => {
  it('docs/egg_sprite_art_prompt.md exists', () => {
    expect(fs.existsSync('docs/egg_sprite_art_prompt.md')).toBe(true);
  });

  it('art prompt mentions the 5 required stages', () => {
    const md = fs.readFileSync('docs/egg_sprite_art_prompt.md', 'utf8');
    expect(md.toLowerCase()).toContain('pristine');
    expect(md.toLowerCase()).toContain('hairline');
    expect(md.toLowerCase()).toContain('broken');
    expect(md.toLowerCase()).toContain('shattered');
    expect(md.toLowerCase()).toContain('hatched');
  });

  it('art prompt specifies 16x16 sprite size and NES palette discipline', () => {
    const md = fs.readFileSync('docs/egg_sprite_art_prompt.md', 'utf8');
    expect(md).toMatch(/16.{0,5}16/i);
    expect(md.toLowerCase()).toContain('nes');
  });
});

describe('Sprint 36 Item 13 — placeholder oval shape', () => {
  it('renderer.ts renderEgg() draws a top-narrower / bottom-wider oval', () => {
    const src = fs.readFileSync('src/game/renderer.ts', 'utf8');
    // The asymmetric oval has a 6-px top row at y+1 and a 10-px bottom
    // row at y+13 + an 8-px bottom flare at y+14 — Sprint 36 placeholder.
    expect(src).toContain('y + 1,  6, 1');  // top row — 6 px (was 8)
    expect(src).toContain('y + 14, 8, 1');  // extra bottom flare row
  });

  it('renderer.ts renderEgg() implements 4 visual crack stages plus a hidden hatched stage', () => {
    const src = fs.readFileSync('src/game/renderer.ts', 'utf8');
    // 4 visual stages: pristine (no overlay), hp<=7 (hairline),
    // hp<=4 (broken), hp<=1 (shattered). Plus the hatched short-circuit.
    expect(src).toMatch(/if \(egg\.hp <= 7\)/);
    expect(src).toMatch(/if \(egg\.hp <= 4\)/);
    expect(src).toMatch(/if \(egg\.hp <= 1\)/);
    expect(src).toMatch(/if \(!egg\.active \|\| egg\.hatched\) return;/);
  });
});
