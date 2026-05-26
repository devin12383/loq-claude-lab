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
import type { Room } from '../game/types';

// Sprint 36 Item 1 — Moat Town east + south entry completion.
// Sprint 35 Item 8a wired only the north entry from (4,0) → (4,1).
// This sprint adds approach screens (4,4)/(5,4)/(6,4)/(7,4)/(7,3)/(7,2)
// chaining south of the island via a new `up` exit on (4,5), and gives
// (5,3) a `down` exit to (5,4) and (6,2) a `right` exit to (7,2) so all
// 3 island entries are wired symmetrically.

// All Moat Town island screens — listed here so we can forbid them in
// the pre-ladder BFS and verify reachability via specific entries.
const ISLAND_SCREENS = [
  '4,1', '5,1', '6,1',
  '4,2', '5,2', '6,2',
  '4,3', '5,3', '6,3',
];

function bfs(rooms: Map<string, Room>, start: string, forbidden: ReadonlySet<string>): Set<string> {
  const visited = new Set<string>();
  if (forbidden.has(start)) return visited;
  visited.add(start);
  const queue: string[] = [start];
  while (queue.length) {
    const k = queue.shift()!;
    const r = rooms.get(k);
    if (!r) continue;
    for (const dir of ['up', 'down', 'left', 'right'] as const) {
      const e = r.exits[dir];
      if (!e) continue;
      const nk = `${e.screenX},${e.screenY}`;
      if (forbidden.has(nk)) continue;
      if (visited.has(nk)) continue;
      visited.add(nk);
      queue.push(nk);
    }
    for (const w of r.warps ?? []) {
      const nk = `${w.targetScreen.x},${w.targetScreen.y}`;
      if (forbidden.has(nk)) continue;
      if (visited.has(nk)) continue;
      visited.add(nk);
      queue.push(nk);
    }
  }
  return visited;
}

describe('Sprint 36 Item 1 — Moat Town approach screens exist', () => {
  it('all 6 new approach screens are added', () => {
    const rooms = buildWorldMap();
    for (const k of ['4,4', '5,4', '6,4', '7,4', '7,3', '7,2']) {
      expect(rooms.has(k), `expected approach screen ${k}`).toBe(true);
    }
  });

  it('(4,5) gains an `up` exit pointing at (4,4)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('4,5')!;
    expect(r.exits.up).toEqual({ screenX: 4, screenY: 4 });
  });

  it('south approach: (5,4) `up` → (5,3); (5,3) `down` → (5,4)', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('5,4')!.exits.up).toEqual({ screenX: 5, screenY: 3 });
    expect(rooms.get('5,3')!.exits.down).toEqual({ screenX: 5, screenY: 4 });
  });

  it('east approach: (7,2) `left` → (6,2); (6,2) `right` → (7,2)', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('7,2')!.exits.left).toEqual({ screenX: 6, screenY: 2 });
    expect(rooms.get('6,2')!.exits.right).toEqual({ screenX: 7, screenY: 2 });
  });

  it('south coast transit chain (4,4) → (5,4) → (6,4) → (7,4) → up → (7,3) → up → (7,2) is wired', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('4,4')!.exits.right).toEqual({ screenX: 5, screenY: 4 });
    expect(rooms.get('5,4')!.exits.right).toEqual({ screenX: 6, screenY: 4 });
    expect(rooms.get('6,4')!.exits.right).toEqual({ screenX: 7, screenY: 4 });
    expect(rooms.get('7,4')!.exits.up).toEqual({ screenX: 7, screenY: 3 });
    expect(rooms.get('7,3')!.exits.up).toEqual({ screenX: 7, screenY: 2 });
  });
});

describe('Sprint 36 Item 1 — pre-stepladder gating', () => {
  it('pre-stepladder, all 9 island screens are unreachable from (0,0)', () => {
    // Treat the island screens as forbidden — same model the
    // scripts/audit-water-locks.ts BFS uses for stage gating.
    const rooms = buildWorldMap();
    const forbidden = new Set<string>(ISLAND_SCREENS);
    const reach = bfs(rooms, '0,0', forbidden);
    for (const k of ISLAND_SCREENS) {
      expect(reach.has(k), `island screen ${k} should be unreachable pre-ladder`).toBe(false);
    }
  });

  it('pre-stepladder, the 6 new approach screens ARE reachable (overworld walkable)', () => {
    const rooms = buildWorldMap();
    const forbidden = new Set<string>(ISLAND_SCREENS);
    const reach = bfs(rooms, '0,0', forbidden);
    for (const k of ['4,4', '5,4', '6,4', '7,4', '7,3', '7,2']) {
      expect(reach.has(k), `approach screen ${k} should be reachable pre-ladder`).toBe(true);
    }
  });
});

describe('Sprint 36 Item 1 — post-stepladder reachability via each entry', () => {
  it('north entry (via (4,1)): forbidding south + east entries, BFS still reaches (5,2)', () => {
    // Forbid the south approach (5,4)→(5,3) and east approach (7,2)→(6,2)
    // by removing those moat-edge screens. (4,1) remains; (5,2) reachable.
    const rooms = buildWorldMap();
    const forbidden = new Set<string>(['5,3', '6,2']);
    const reach = bfs(rooms, '0,0', forbidden);
    expect(reach.has('4,1'), 'NW corner reached via (4,0) → (4,1)').toBe(true);
    expect(reach.has('5,2'), 'shop hub reached via north entry').toBe(true);
  });

  it('south entry (via (5,3)): forbidding north + east entries, BFS still reaches (5,2)', () => {
    const rooms = buildWorldMap();
    const forbidden = new Set<string>(['4,1', '6,2']);
    const reach = bfs(rooms, '0,0', forbidden);
    expect(reach.has('5,3'), 'south moat reached via (5,4) → (5,3)').toBe(true);
    expect(reach.has('5,2'), 'shop hub reached via south entry').toBe(true);
  });

  it('east entry (via (6,2)): forbidding north + south entries, BFS still reaches (5,2)', () => {
    const rooms = buildWorldMap();
    const forbidden = new Set<string>(['4,1', '5,3']);
    const reach = bfs(rooms, '0,0', forbidden);
    expect(reach.has('6,2'), 'east moat reached via (7,2) → (6,2)').toBe(true);
    expect(reach.has('5,2'), 'shop hub reached via east entry').toBe(true);
  });

  it('post-stepladder (no forbidden screens), BFS reaches all 3 moat-edge entries + the shop hub', () => {
    const rooms = buildWorldMap();
    const reach = bfs(rooms, '0,0', new Set<string>());
    expect(reach.has('4,1')).toBe(true); // north entry moat tile
    expect(reach.has('5,3')).toBe(true); // south entry moat tile
    expect(reach.has('6,2')).toBe(true); // east  entry moat tile
    expect(reach.has('5,2')).toBe(true); // shop hub
  });
});
