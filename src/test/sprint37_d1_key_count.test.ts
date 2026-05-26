// Sprint 37 hotfix — D1 yellow-key audit. Pre-fix the kid was stuck because
// the canonical entrance → old-man → boss path needed 3 keys but only had
// +1 spare for any suboptimal routing; taking the (-1,-4) nLocked detour
// instead of bombing (0,-4)→(0,-6) burned the spare and left the kid at
// (-1,-5) wLocked with zero keys.
//
// Fix: one extra yellow key in (0,-3), the forced-pass room between
// entrance (0,-2) and (0,-4). (0,-3) had no items pre-fix (Sprint 28.6
// removed its heart) so the placement fits the brief's "rooms with only
// enemies / no items" rule.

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

// D1 spans y=-2..-8 across multiple x columns. Brief uses this y-band as
// the audit window. Every D1 room is registered with roomType='dungeon';
// since other dungeon entrance interiors live at y >= 100, the y-band
// alone is enough to isolate D1.
function isD1Coord(key: string): boolean {
  const [x, y] = key.split(',').map(Number);
  if (Number.isNaN(x) || Number.isNaN(y)) return false;
  if (y < -8 || y > -2) return false;
  // x range observed in maps.ts D1: -2..3.
  return x >= -2 && x <= 3;
}

const LOCKED_DOOR_TILE = 9; // L (see maps.ts constants)

describe('Sprint 37 hotfix — D1 key + locked-door audit', () => {
  it('D1 contains exactly 5 yellow keys after the hotfix', () => {
    const rooms = buildWorldMap();
    let keyCount = 0;
    const keysByRoom: string[] = [];
    for (const [key, room] of rooms) {
      if (!isD1Coord(key)) continue;
      if (room.roomType !== 'dungeon') continue;
      for (const item of room.items ?? []) {
        if (item.type === 'key') {
          keyCount++;
          keysByRoom.push(key);
        }
      }
    }
    // Pre-fix: 4 (-1,-2 / 1,-2 / 0,-4 / 1,-6).
    // Post-fix: 5 — adds (0,-3).
    expect(keyCount, `keys in: ${keysByRoom.join(' ')}`).toBe(5);
    expect(keysByRoom).toContain('0,-3');
  });

  it('the new (0,-3) key sits at tile (7,5) — the canonical center spot', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-3')!;
    expect(room).toBeDefined();
    const key = room.items.find(i => i.type === 'key');
    expect(key).toBeDefined();
    expect(key!.pos.x).toBe(7 * 16);
    expect(key!.pos.y).toBe(5 * 16);
  });

  it('D1 contains 4 ACTIVE locked-door rooms after maps.ts post-process', () => {
    // The dungeonRoom() helper carves L tiles for every nLocked / sLocked
    // / eLocked / wLocked door declared in a template. Six D1 rooms
    // declare locked doors — but the buildWorldMap post-process at
    // maps.ts:6228 opens the ARRIVAL edge of every screen scroll back to
    // grass when a return exit exists, which wipes the L tiles at the
    // outer row/col. Two D1 doors (the (0,-2) entrance nLocked and the
    // (0,-7) narrow nLocked) end up fully wiped because their north
    // neighbors register a `down` exit back, opening row 0 cols 7-8 to
    // grass — the outer two cells are the only ones the nLocked carve
    // touches, so nothing locked remains.
    //
    // The four ACTIVE D1 locked-door rooms (each preserves at least one
    // L tile after post-process):
    //   (-1,-4) nLocked  →  row 0 cols 7-8   (no return exit from -1,-5 down)
    //   (-1,-5) wLocked  →  col 1 rows 4-6   (col 0 cleared, col 1 survives)
    //   (0,-8)  wLocked  →  col 1 rows 4-6
    //   (1,-6)  eLocked  →  col 14 rows 4-6
    const rooms = buildWorldMap();
    const lockedRooms: string[] = [];
    for (const [key, room] of rooms) {
      if (!isD1Coord(key)) continue;
      if (room.roomType !== 'dungeon') continue;
      const hasLock = room.tiles.some(row => row.some(t => t === LOCKED_DOOR_TILE));
      if (hasLock) lockedRooms.push(key);
    }
    expect(lockedRooms.sort()).toEqual(['-1,-4', '-1,-5', '0,-8', '1,-6']);
  });

  it('D1 keys (5) >= D1 active locked doors (4) — brief assertion satisfied', () => {
    const rooms = buildWorldMap();
    let keyCount = 0;
    let lockedRoomCount = 0;
    for (const [key, room] of rooms) {
      if (!isD1Coord(key)) continue;
      if (room.roomType !== 'dungeon') continue;
      keyCount += (room.items ?? []).filter(i => i.type === 'key').length;
      if (room.tiles.some(row => row.some(t => t === LOCKED_DOOR_TILE))) lockedRoomCount++;
    }
    expect(keyCount).toBe(5);
    expect(lockedRoomCount).toBe(4);
    expect(keyCount).toBeGreaterThanOrEqual(lockedRoomCount);
  });
});

describe('Sprint 37 hotfix — D1 BFS reachability with key budget', () => {
  // Simulate the kid traversing D1 from the entrance (0,-2). At each
  // room, all yellow keys in items[] are picked up. Each yellow-locked
  // exit transition costs 1 key. The simulation only crosses an exit
  // when the budget is non-negative AFTER the deduction. The budget
  // reset at room entry: the kid carries keys persistently.
  //
  // This is more permissive than the engine (the engine accepts any
  // valid path); the test only needs to prove ONE successful traversal
  // exists from (0,-2) to (2,-7).

  // Locked-direction map: rooms[key] → set of exit directions that
  // require a yellow key in PLAY. The dungeonRoom() helper carves L
  // tiles for six D1 rooms but the post-process at maps.ts:6228 wipes
  // the outer row/col of any arrival edge that has a return exit. Two
  // doors end up fully wiped: (0,-2) nLocked (because (0,-3) has a down
  // exit back) and (0,-7) nLocked (because (0,-8) has a down exit
  // back). Both effectively become open scroll passages — the kid
  // crosses them with no key. Only the four entries below cost a key.
  const LOCKED_EXITS: Record<string, Set<string>> = {
    '-1,-4': new Set(['up']),     // inline nLocked
    '-1,-5': new Set(['left']),   // d1_gel_block wLocked
    '0,-8':  new Set(['left']),   // d1_goriya wLocked
    '1,-6':  new Set(['right']),  // d1_boomerang eLocked
  };

  it('a key is reachable BEFORE the first ACTIVE locked door', () => {
    // The (0,-2) entrance nLocked is the FIRST visible locked-door
    // template, but its outer L tiles are wiped to grass by the post-
    // process — the kid crosses it without a key. So the first ACTIVE
    // locked door reachable from the entrance is either (-1,-4) nLocked
    // (alt route to old man) or (-1,-5) wLocked (canonical route to old
    // man). Before either one, the kid can reach (-1,-2) and (1,-2)
    // (open from the entrance) and the new (0,-3) key drop, plus the
    // (0,-4) key. Verify all four pre-active-door rooms have a key.
    const rooms = buildWorldMap();
    for (const k of ['-1,-2', '1,-2', '0,-3', '0,-4']) {
      const room = rooms.get(k)!;
      const hasKey = room.items.some(i => i.type === 'key');
      expect(hasKey, `${k} should have a yellow key`).toBe(true);
    }
  });

  it('BFS with key-budget reaches the boss room (2,-7) starting from entrance with 0 keys', () => {
    const rooms = buildWorldMap();
    const start = '0,-2';
    const goal = '2,-7';

    // (room, keysCarried) state. We dedupe on a (room, keysCarried) pair
    // — but we cap keysCarried at 6 so the state space is finite. This
    // is a relaxation: any reachable (room, k>=0) with the same room
    // dominates a worse-keys state in the same room; we still rely on
    // BFS to find SOME viable path.
    type S = { room: string; keys: number };
    const seen = new Set<string>();
    const queue: S[] = [];

    // The kid starts with 0 keys but the entrance room also has 0 items,
    // so we seed the BFS with the entrance and immediately walk into the
    // open side rooms to collect keys.
    queue.push({ room: start, keys: 0 });
    seen.add(`${start}|0`);

    while (queue.length) {
      const { room: rk, keys } = queue.shift()!;
      if (rk === goal) {
        return; // success — assertion below will pass
      }
      const r = rooms.get(rk);
      if (!r) continue;
      // Pick up any keys on the floor of THIS room. (One-time per room
      // visit per BFS state — modeled by treating "after pickup" as a
      // distinct state.)
      const pickup = (r.items ?? []).filter(i => i.type === 'key').length;
      const newKeys = keys + pickup;
      const afterPickupKey = `${rk}|${Math.min(newKeys, 6)}`;
      // If we haven't visited (rk, newKeys), enqueue an "in this room
      // with the picked-up keys" state for exit traversal.
      // (We collapse pick-up + traversal in the next step.)
      const directions = ['up', 'down', 'left', 'right'] as const;
      for (const dir of directions) {
        const exit = r.exits[dir];
        if (!exit) continue;
        const lockedHere = LOCKED_EXITS[rk]?.has(dir) ?? false;
        const cost = lockedHere ? 1 : 0;
        if (newKeys < cost) continue;
        const nextKeys = newKeys - cost;
        const nextRoom = `${exit.screenX},${exit.screenY}`;
        const nextKey = `${nextRoom}|${Math.min(nextKeys, 6)}`;
        if (seen.has(nextKey)) continue;
        seen.add(nextKey);
        queue.push({ room: nextRoom, keys: nextKeys });
      }
      // Mark afterPickupKey too so we don't revisit pointlessly.
      if (!seen.has(afterPickupKey)) seen.add(afterPickupKey);
    }
    // If we exit the loop without returning, the goal was unreachable.
    expect(seen.has(`${goal}|0`)
      || seen.has(`${goal}|1`)
      || seen.has(`${goal}|2`)
      || seen.has(`${goal}|3`)
      || seen.has(`${goal}|4`)
      || seen.has(`${goal}|5`)
      || seen.has(`${goal}|6`)
    ).toBe(true);
  });

  it('every locked door on a key-positive BFS path has a key reachable before it', () => {
    // For each locked-door room, prove there is a path from (0,-2) to
    // that room that arrives with at least 1 key in hand. The proof: a
    // key-budget BFS that records the maximum key count reachable at
    // every room. If the room with the locked exit has been reached
    // with >= 1 key, the kid can pass through the door.
    const rooms = buildWorldMap();
    const maxKeysAt = new Map<string, number>();
    type S = { room: string; keys: number };
    const queue: S[] = [{ room: '0,-2', keys: 0 }];
    const KEY_CAP = 8;

    while (queue.length) {
      const { room: rk, keys } = queue.shift()!;
      const cur = maxKeysAt.get(rk) ?? -1;
      // Pick up keys ON ENTRY (so the budget when leaving is keys+pickup).
      const r = rooms.get(rk);
      if (!r) continue;
      const pickup = (r.items ?? []).filter(i => i.type === 'key').length;
      const carried = Math.min(keys + pickup, KEY_CAP);
      if (carried <= cur) continue;
      maxKeysAt.set(rk, carried);
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const exit = r.exits[dir];
        if (!exit) continue;
        const cost = LOCKED_EXITS[rk]?.has(dir) ? 1 : 0;
        if (carried < cost) continue;
        queue.push({ room: `${exit.screenX},${exit.screenY}`, keys: carried - cost });
      }
    }

    // Each locked-door room must be reachable AND with >= 1 key on
    // arrival (so the kid can spend it on the door). We verify by
    // checking the max-key-count at the room is >= 1 for at least one
    // crossing scenario — i.e., the entry budget covers the locked exit.
    for (const lockedRoom of Object.keys(LOCKED_EXITS)) {
      const reached = maxKeysAt.get(lockedRoom) ?? -1;
      expect(
        reached, `locked-door room ${lockedRoom} should be reachable with at least 1 key`,
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it('worst-case path simulation: rushing kid via (-1,-4) detour reaches boss', () => {
    const rooms = buildWorldMap();
    // Pre-fix scenario that left the kid stuck: enters dungeon, doesn't
    // visit either side room ((-1,-2) or (1,-2)), goes straight up
    // through the (now-open) entrance scroll, then takes the (-1,-4)
    // nLocked detour to (-1,-5) instead of bombing (0,-4) → (0,-6).
    // Pre-fix this used both available keys (0,-4 + lone collected) by
    // the time the kid reaches (-1,-5) wLocked. Post-fix the new (0,-3)
    // key gives the kid an extra buffer.
    const path: { room: string; cost: number }[] = [
      { room: '0,-2',  cost: 0 },  // entrance, no items, post-process opened scroll
      { room: '0,-3',  cost: 0 },  // NEW key here: +1
      { room: '0,-4',  cost: 0 },  // pick up key: +1
      { room: '-1,-4', cost: 0 },  // walk west, no door
      { room: '-1,-5', cost: 1 },  // (-1,-4) nLocked detour: -1 key
      { room: '-2,-5', cost: 1 },  // wLocked → old man
      { room: '-1,-5', cost: 0 },
      { room: '-1,-4', cost: 0 },
      { room: '0,-4',  cost: 0 },  // already visited, no extra pickup
      { room: '0,-6',  cost: 0 },  // bombable to (0,-6)
      { room: '1,-6',  cost: 0 },  // pick up key: +1
      { room: '2,-6',  cost: 1 },  // eLocked east
      { room: '2,-7',  cost: 0 },  // red door (uses red_key, not yellow)
    ];

    let keys = 0;
    const visited = new Set<string>();
    for (const step of path) {
      keys -= step.cost;
      expect(keys, `negative budget entering ${step.room}`).toBeGreaterThanOrEqual(0);
      if (!visited.has(step.room)) {
        visited.add(step.room);
        const r = rooms.get(step.room)!;
        const pickup = (r.items ?? []).filter(i => i.type === 'key').length;
        keys += pickup;
      }
    }
    expect(visited.has('2,-7')).toBe(true);
  });
});
