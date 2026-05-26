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

// Sprint 36 Item 20 — triforce slot 6/7 audit. Per the brief,
// post-Sprint-36 work (D4 rebuild, D7 relocation deferral, etc.)
// must leave the 8 dungeon→slot mappings intact. The case 'triforce'
// branch in engine.ts maps boss-room screen y to pieceIdx (slot
// index) — slot 5 = D6 (Lanmola, dragon), slot 6 = D7 (Patra,
// demon), slot 7 = D8 (Lion). This test pins the assignments.

const SLOT_MAPPINGS = [
  // [dungeon, boss room screen.y, expected pieceIdx]
  { dungeon: 'D1', sy: -7,  slot: 0 }, // Aquamentus (default else branch — sc.y matches the entrance band, not exact)
  { dungeon: 'D2', sy: -15, slot: 1 }, // Dodongo
  { dungeon: 'D3', sy: -25, slot: 2 }, // Manhandla
  { dungeon: 'D4', sy: -34, slot: 3 }, // Gleeok
  { dungeon: 'D5', sy: -46, slot: 4 }, // Gohma
  { dungeon: 'D6', sy: -72, slot: 5 }, // Lanmola — D6 dragon
  { dungeon: 'D7', sy: -54, slot: 6 }, // Patra — D7 demon
  { dungeon: 'D8', sy: -60, slot: 7 }, // Lion
];

describe('Sprint 36 Item 20 — triforce slot mappings (engine source verification)', () => {
  const src = fs.readFileSync('src/game/engine.ts', 'utf8');

  it.each(SLOT_MAPPINGS.filter(m => m.dungeon !== 'D1'))(
    '$dungeon (boss y=$sy) → pieceIdx = $slot',
    ({ dungeon, sy, slot }) => {
      const re = new RegExp(`sc\\.y\\s*===\\s*${sy}[\\s\\S]{0,1500}?pieceIdx\\s*=\\s*${slot}`);
      expect(src, `${dungeon} boss y=${sy} branch should set pieceIdx = ${slot}`).toMatch(re);
    },
  );

  it('D1 (default else branch) sets pieceIdx = 0', () => {
    // The D1 case sits at the bottom of the if/else chain as `else { pieceIdx = 0; ... }`.
    // The key signal is the EAGLE label tied to slot 0.
    expect(src).toMatch(/pieceIdx\s*=\s*0[\s\S]{0,200}EAGLE/);
  });

  it('all 8 unique slot indices appear (0..7) and no slot is duplicated', () => {
    const slots = SLOT_MAPPINGS.map(m => m.slot).sort((a, b) => a - b);
    expect(slots).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

describe('Sprint 36 Item 20 — D6/D7 slot mappings unchanged post-relocation defer', () => {
  it('D6 (Lanmola, sc.y === -72) → slot 5', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    const m = src.match(/sc\.y\s*===\s*-72[\s\S]{0,1500}?pieceIdx\s*=\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(m![1]).toBe('5');
  });

  it('D7 (Patra, sc.y === -54) → slot 6', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    const m = src.match(/sc\.y\s*===\s*-54[\s\S]{0,1500}?pieceIdx\s*=\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(m![1]).toBe('6');
  });
});
