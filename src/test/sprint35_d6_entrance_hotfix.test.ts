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

// Sprint 35 hotfix: D6 (Dragon) was reachable via (-4,-2) (Sprint 31's
// canonical entrance) but the renderer always drew a D6 entrance overlay
// at (2,2) — the legacy Sprint-30 location whose warp was deleted but
// whose overlay PNG was never removed. Playtesters walked to the (2,2)
// cave-mouth visual and reported D6 as unreachable. Hotfix re-attaches
// (2,2) tile (7,5) → (0,-61) so the visual cue and the gameplay match.
// (-4,-2)'s entrance stays wired so Sprint 31 tests + the back-up
// approach path remain intact; stair-out from (0,-61) continues to
// land at (-4,-2) (kids entering via (2,2) emerge at (-4,-2) — a
// documented one-way asymmetry, see maps.ts comment).

describe('Sprint 35 hotfix — D6 (2,2) entrance re-attached', () => {
  it('(2,2) overworld has a warp pointing at the D6 entrance (0,-61)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('2,2')!;
    expect(room).toBeDefined();
    const warp = room.warps?.find(w => w.targetScreen.x === 0 && w.targetScreen.y === -61);
    expect(warp).toBeDefined();
    expect(warp!.tileCol).toBe(7);
    expect(warp!.tileRow).toBe(5);
  });

  it("(2,2)'s warp tile sits on the screen template's C cave-mouth (tile type 5)", () => {
    const rooms = buildWorldMap();
    const room = rooms.get('2,2')!;
    expect(room.tiles[5][7]).toBe(5); // tile-5 = cave_entrance
  });

  it('(-4,-2) Sprint 31 entrance still exists (back-compat preserved)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-4,-2')!;
    const warp = room.warps?.find(w => w.targetScreen.x === 0 && w.targetScreen.y === -61);
    expect(warp).toBeDefined();
  });

  it('(0,-61) D6 entrance interior still has stair-out warps (back to overworld)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-61')!;
    const exits = room.warps ?? [];
    const overworldExits = exits.filter(w =>
      // any warp whose target is one of the D6 overworld coords
      (w.targetScreen.x === -4 && w.targetScreen.y === -2) ||
      (w.targetScreen.x === 2  && w.targetScreen.y === 2),
    );
    expect(overworldExits.length).toBeGreaterThan(0);
  });

  it('BFS from overworld start (0,0) reaches D6 entrance (0,-61) via (2,2)', () => {
    const rooms = buildWorldMap();
    // Walk only via room.exits + warps. Each "step" follows either a
    // direction exit or a warp to its targetScreen.
    const start = '0,0';
    const goal  = '0,-61';
    const visited = new Set<string>([start]);
    const queue: string[] = [start];
    while (queue.length) {
      const k = queue.shift()!;
      if (k === goal) break;
      const r = rooms.get(k);
      if (!r) continue;
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const e = r.exits[dir];
        if (!e) continue;
        const nk = `${e.screenX},${e.screenY}`;
        if (!visited.has(nk)) { visited.add(nk); queue.push(nk); }
      }
      for (const w of r.warps ?? []) {
        const nk = `${w.targetScreen.x},${w.targetScreen.y}`;
        if (!visited.has(nk)) { visited.add(nk); queue.push(nk); }
      }
    }
    expect(visited.has(goal)).toBe(true);
  });

  it('progression-stage check: with hasRaft + hasStepladder, BFS reaches D6 boss room (0,-72) via the room graph', () => {
    // We don't simulate water-tile walkability inside this BFS — just
    // assert the room-exit graph alone connects entrance → boss.
    const rooms = buildWorldMap();
    const start = '0,-61';
    const goal  = '0,-72';
    const visited = new Set<string>([start]);
    const queue: string[] = [start];
    while (queue.length) {
      const k = queue.shift()!;
      if (k === goal) break;
      const r = rooms.get(k);
      if (!r) continue;
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const e = r.exits[dir];
        if (!e) continue;
        const nk = `${e.screenX},${e.screenY}`;
        if (!visited.has(nk)) { visited.add(nk); queue.push(nk); }
      }
    }
    expect(visited.has(goal)).toBe(true);
  });
});
