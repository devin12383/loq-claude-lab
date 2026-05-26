import { Room, Enemy, Item, NPC, Boss, TileType, Warp, Dock, SCREEN_COLS, SCREEN_ROWS } from './types';

// =============================================================================
// SPRINT 35 LADDER WORLD DESIGN
// =============================================================================
// Item 8 turns the canonical 1-tile-WATER stepladder rule into a level-design
// vocabulary used in six places. Single water tiles are walkable in their
// facing direction with the stepladder; multi-tile bands stay raft-only.
//
//   8d "Flooded throne" — D4 boss room (0,-34): four cosmetic 1-tile water
//      tiles in interior corners. Pure atmosphere; no path forces them.
//      The brief's optional "mid-D4 water-band room" stays deferred to the
//      Sprint 34 D4 rebuild (the legacy (0,-32) bridge was removed in
//      Sprint 28.9.7 for an unreliable playtest).
//
//   8e "Flooded sub-basement" — D6 (-1,-65) repurpose: vertical water
//      column at col 7 splits east entry from west cache. 30 blue_rupees
//      (=150r) on the west half. Pre-ladder kid scrolls in but can't reach
//      the cache; post-ladder bridges col 7 westward.
//
//   8f "Sacrificial pit" — D7 (1,-49) repurpose: 3×3 water pit decorates
//      the centre; 4 interior corners each hold a blue_rupee gated by a
//      paired 1-tile water orthogonal so the stepladder is required from
//      either approach direction.
//
//   8a "Moat Town" — 3×3 island at (4,1)-(6,3) with three new shop
//      interiors at (0,180)/(0,181)/(0,182). Outer perimeter water
//      bands form the moat; only the north entry from (4,0) is
//      currently wired (south + east entries deferred until approach
//      screens (5,4)/(7,2) ship).
//
//   8b "Salmon Run" — three east-of-(4,0) screens (5,0)/(6,0)/(7,0)
//      each with a 1-tile-wide row-5 river and a different crossing:
//      stepping stones (free) / wood bridge (free) / single ladder
//      gap (gated, 5r reward on south shore).
//
//   8c "Lily Pad path" — new screen (3,4) reachable up from (3,5).
//      South half scattered single-tile water decorations; row 5 is a
//      1-tile water band gating the north reward island. North island
//      holds a fairy-fountain cave-mouth (warp to (0,183) interior) +
//      a 100r purple_rupee as the far-side discovery prize.
// =============================================================================



function createEnemy(type: Enemy['type'], x: number, y: number): Enemy {
  const hpMap: Record<Enemy['type'], number> = {
    octorok: 1, keese: 1, stalfos: 2, moblin: 3, darknut: 4, wizzrobe: 3,
    lynel: 6, leever: 2, blade_trap: 99, wallmaster: 3,
    goriya: 2, gel: 1,
  };
  const e: Enemy = {
    type, pos: { x: x * 16, y: y * 16 }, width: 16, height: 16,
    direction: 'down', health: hpMap[type],
    moveTimer: 0, shootTimer: 0, stunTimer: 0, dead: false,
  };
  if (type === 'blade_trap') {
    e.originX = x * 16;
    e.originY = y * 16;
    e.bladeTrapState = 'idle';
  }
  return e;
}

function createItem(type: Item['type'], x: number, y: number): Item {
  return { type, pos: { x: x * 16, y: y * 16 }, width: 16, height: 16, collected: false };
}

// Sprint 16 Items 1-3: red_key floor drops gated on a Player boolean. The
// item only appears (renders + can be picked up) once the kid has picked
// up the dungeon item NPC handoff in this dungeon.
function createGatedItem(
  type: Item['type'],
  x: number,
  y: number,
  gateFlag: NonNullable<Item['gateFlag']>,
  regenerateUnless?: NonNullable<Item['regenerateUnless']>,
): Item {
  return { type, pos: { x: x * 16, y: y * 16 }, width: 16, height: 16, collected: false, gateFlag, regenerateUnless };
}

function createNPC(type: NPC['type'], x: number, y: number, message: string, givesItem?: Item['type']): NPC {
  return { type, pos: { x: x * 16, y: y * 16 }, width: 16, height: 16, message, givesItem, given: false };
}

function createMerchant(x: number, y: number, message: string, shopItems: { type: Item['type']; cost: number; sold: boolean }[]): NPC {
  return { type: 'merchant', pos: { x: x * 16, y: y * 16 }, width: 16, height: 16, message, given: false, shopItems };
}

function makeRoom(
  template: number[][],
  enemies: Enemy[] = [],
  items: Item[] = [],
  exits: Room['exits'] = {},
  npcs: NPC[] = [],
  warps: Warp[] = [],
  roomType: Room['roomType'] = 'overworld',
  docks: Dock[] = []
): Room {
  const tiles: TileType[][] = [];
  for (let r = 0; r < SCREEN_ROWS; r++) {
    tiles[r] = [];
    for (let c = 0; c < SCREEN_COLS; c++) {
      tiles[r][c] = (template[r]?.[c] ?? 0) as TileType;
    }
  }
  // Sprint 27-pre.1 Item 7: snapshot tile-23 (refillable bombable brick)
  // cells at build time so the engine can restore them on screen re-entry.
  const refillableBrickCells: { row: number; col: number }[] = [];
  for (let r = 0; r < SCREEN_ROWS; r++) {
    for (let c = 0; c < SCREEN_COLS; c++) {
      if (tiles[r][c] === 23) refillableBrickCells.push({ row: r, col: c });
    }
  }
  const room: Room = { tiles, enemies: [...enemies], items: [...items], exits, npcs: [...npcs], warps, roomType, docks, refillableBrickCells };
  ensureRoomBorders(room);
  return room;
}

// Sprint 20 Item 8: for any side of the room without an `exits` entry AND
// without an edge warp, fill that edge row/column with the appropriate
// border tile (rock for overworld, dungeon wall for dungeons/caves). Keeps
// the kid from walking into a screen edge that does nothing — the engine
// already clamps player position there, but the visual was a ragged tan
// boundary that read as "go here." Tile cells coincident with a warp are
// preserved so cave-mouth + stair warps on the boundary aren't overwritten.
function ensureRoomBorders(room: Room): void {
  const isInterior = room.roomType === 'dungeon' || room.roomType === 'cave';
  const borderTile: TileType = isInterior ? 7 : 1; // dungeon wall vs rock
  const warps = room.warps ?? [];
  const isWarpAt = (col: number, row: number) =>
    warps.some((w) => w.tileCol === col && w.tileRow === row);
  const sideHasWarp = (predicate: (w: Warp) => boolean) => warps.some(predicate);

  // Top edge (row 0)
  if (!room.exits.up && !sideHasWarp((w) => w.tileRow === 0)) {
    for (let c = 0; c < SCREEN_COLS; c++) {
      if (!isWarpAt(c, 0)) room.tiles[0][c] = borderTile;
    }
  }
  // Bottom edge
  const bottom = SCREEN_ROWS - 1;
  if (!room.exits.down && !sideHasWarp((w) => w.tileRow === bottom)) {
    for (let c = 0; c < SCREEN_COLS; c++) {
      if (!isWarpAt(c, bottom)) room.tiles[bottom][c] = borderTile;
    }
  }
  // Left edge
  if (!room.exits.left && !sideHasWarp((w) => w.tileCol === 0)) {
    for (let r = 0; r < SCREEN_ROWS; r++) {
      if (!isWarpAt(0, r)) room.tiles[r][0] = borderTile;
    }
  }
  // Right edge
  const right = SCREEN_COLS - 1;
  if (!room.exits.right && !sideHasWarp((w) => w.tileCol === right)) {
    for (let r = 0; r < SCREEN_ROWS; r++) {
      if (!isWarpAt(right, r)) room.tiles[r][right] = borderTile;
    }
  }
}

const O = 0; // grass
const R = 1; // rock
const W = 2; // water
const S = 3; // sand
const T = 4; // tree
const C = 5; // cave
const F = 6; // dungeon floor
const X = 7; // dungeon wall
const ST = 8; // stairs
const L = 9; // locked door
const B = 10; // bombable wall
const G = 11; // gravestone
const FE = 12; // fence
const P = 13; // path
const RD = 16; // Sprint 9 Item 3: red door (consumed by hasRedKey)
const DK = 17; // Sprint 15a Item 3: dock — walkable, triggers raft auto-pilot
const PB = 18; // Sprint 18 Stream 3: pushable block (push mechanic + puzzle gating)
const RB = 20; // Sprint 22 Item 16: red decorative block (solid, NOT bombable)
const GB = 21; // Sprint 22 Item 16: green decorative block (solid, NOT bombable)
const JD = 22; // Sprint 22.7 Item 2: jail door (walkable; conditional render in puzzle interiors)
const RBR = 23; // Sprint 27-pre.1 Item 7: refillable bombable brick (sword-immune; bomb-destroyable; regenerates on screen re-entry)
const BE = 25; // Sprint 28.9.5: bullseye_target tile. Solid; arrow-on-hit mutates to floor (recordTileMutation).

// ===========================================================================================
// OVERWORLD SCREEN TEMPLATES — faithful to NES Zelda Quest 1 biome layout
// ===========================================================================================

// Starting screen (0,0) — open area with paths, bombable rock wall south-east
const screen_0_0: number[][] = [
  [T,T,T,T,T,T,T,P,P,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,P,P,P,P,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,O,R,R,O,O,P,P,O,O,R,C,O,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [P,P,P,P,P,P,P,P,P,P,P,P,P,P,P,P],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,O,R,O,O,O,P,P,O,O,O,R,O,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,B,B,T],
  [T,O,O,O,O,O,P,P,P,P,O,O,O,B,B,T],
  [T,T,T,T,T,T,T,P,P,T,T,T,T,T,T,T],
];

// Old man cave (0,1) — compact NES-style sword cave
// NES layout: solid top wall, open interior, exit gap at bottom center (cols 7-8)
const screen_oldman: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],  // FIX 1: solid top wall
  [X,X,X,X,F,F,F,F,F,F,F,F,X,X,X,X],  // Interior row 1 of 5
  [X,X,X,X,F,F,F,F,F,F,F,F,X,X,X,X],  // Interior row 2 of 5
  [X,X,X,X,F,F,F,F,F,F,F,F,X,X,X,X],  // Interior row 3 of 5
  [X,X,X,X,F,F,F,F,F,F,F,F,X,X,X,X],  // Interior row 4 of 5
  [X,X,X,X,F,F,F,F,F,F,F,F,X,X,X,X],  // Interior row 5 of 5
  [X,X,X,X,X,X,X,F,F,X,X,X,X,X,X,X],  // exit gap at bottom center cols 7-8
];

// North of start (0,-1) — cave entrance to dungeon 1, exits left and right.
// Sprint 3: math school (tile 14) added at (col 11, row 2), 4 tiles east of D1 cave.
const SCH_M = 14; // math school door (sprint 3)
const SCH_S = 15; // spelling school door (sprint 3)
const screen_0_n1: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  // Sprint 8 Item 6: math school door removed — schools consolidated near D2.
  [R,O,O,O,O,O,O,C,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// East screen (1,0) — water and sand
const screen_1_0: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,B,B,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,B,B,O,W,W,O,O,O,O,W,W,O,O,O,T],
  [T,O,O,W,W,W,W,O,O,W,W,W,W,O,O,T],
  [T,O,O,O,W,W,O,O,O,O,W,W,O,O,O,T],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,S,S,S,O,O,O,O,S,S,S,O,O,T],
  [T,O,O,S,S,S,O,O,O,O,S,S,S,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// Far east (2,0)
const screen_2_0: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,R,R,R,O,O,O,O,R,R,R,O,O,T],
  [O,O,O,R,O,O,O,O,O,O,O,O,R,O,O,O],
  [T,O,O,R,O,O,O,O,O,O,O,O,R,O,O,T],
  [T,O,O,R,R,R,O,O,O,O,R,R,R,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// West screen (-1,0) — exits right to start, left to shop
// Sprint 28.7 Items 8, 10, 11:
//   * Item 8: removed the four FE (fence) decorative tiles at (7,4)/(8,4)
//     and (7,6)/(8,6) — playtest flagged them as "old fence relic" with
//     no gameplay function. Restored to grass.
//   * Items 10 + 11: removed the two B (bombable_wall) clusters on row 10
//     at cols 5-6 and 9-10. The bombed-through path led to a
//     softlock-prone south corridor on (-1, 1). Replaced with R (rock)
//     so the row-10 perimeter is a permanent wall — no bombing escape.
const screen_n1_0: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,T,T,O,O,O,C,O,O,O,O,T,T,O,T],
  [T,O,T,O,O,O,O,O,O,O,O,O,O,T,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,T,O,O,O,O,O,O,O,O,O,O,T,O,T],
  [T,O,T,T,O,O,O,O,O,O,O,O,T,T,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,R,R,T,T,R,R,T,T,T,T,T],
];

// South lakeside (0,2) — water area with fairy fountain cave
const screen_0_2: number[][] = [
  [T,T,T,T,T,T,T,P,P,T,T,T,T,T,T,T],
  [T,O,O,O,O,S,S,S,S,S,S,O,O,O,O,T],
  [T,O,O,S,S,S,W,W,W,W,S,S,O,O,O,T],
  [T,O,S,S,W,W,W,W,W,W,W,W,S,S,O,T],
  [T,O,S,W,W,W,W,W,W,W,W,W,W,S,O,T],
  [T,O,S,W,W,W,W,W,W,W,W,W,W,S,O,T],
  [T,O,S,S,W,W,W,W,W,W,W,W,S,S,O,T],
  [T,O,O,S,S,S,W,W,W,W,S,S,O,O,O,T],
  [T,O,O,O,O,S,S,S,S,S,S,O,O,R,C,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,R,R,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Fairy fountain cave interior
const screen_fairy_cave: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,W,W,W,W,W,W,F,F,F,F,R],
  [R,F,F,F,W,W,W,W,W,W,W,W,F,F,F,R],
  [R,F,F,W,W,W,W,W,W,W,W,W,W,F,F,R],
  [R,F,F,W,W,W,W,W,W,W,W,W,W,F,F,R],
  [R,F,F,F,W,W,W,W,W,W,W,W,F,F,F,R],
  [R,F,F,F,F,W,W,W,W,W,W,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// Northwest forest maze (-1,-1)
const screen_n1_n1: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,T,O,T,T,O,T,O,O,T,O,T,T,O,T,T],
  [T,O,O,O,T,O,O,O,O,O,O,T,O,O,O,T],
  [T,T,O,O,O,O,T,T,T,O,O,O,O,O,T,T],
  [T,O,O,T,O,O,O,O,O,O,O,T,O,O,O,O],
  [T,O,O,O,O,T,O,O,O,T,O,O,O,G,O,O],
  [T,T,O,O,O,O,O,T,O,O,O,O,T,O,T,T],
  [T,O,O,T,O,O,O,O,O,O,T,O,O,B,B,T],
  [T,O,O,O,O,T,T,O,O,T,T,O,O,B,B,T],
  [T,T,O,O,O,O,O,O,O,O,O,O,O,T,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// Sprint 35 Item 8a: Moat Town island base — open grass field used as the
// shared template for all 9 island screens at (4,1)-(6,3). Per-screen
// water-moat tiles are layered on top via room.tiles mutations after
// makeRoom + ensureRoomBorders run; that lets each island screen pick its
// own outer-perimeter water cells while sharing this baseline.
const screen_moat_island_base: number[][] = [
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
];

// Shop cave (-2,0) — merchant interior
const screen_shop: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,ST,ST,X,X,X,X,X,X,X],
];

// Northeast canyon (1,-1)
const screen_1_n1: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,R,O,O,R,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [R,R,O,O,O,O,G,O,O,G,O,O,O,O,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,B,B,O,O,O,R,O,O,R,O,O,O,O,O,R],
  [R,B,B,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// River crossing screen (-1,1)
// Sprint 27-pre.2: row 5 sand peninsulas at cols 2 and 13 converted to
// dock tiles (DK). Pairs as a raft auto-pilot ride matching the
// (-3,1) Item 16 pattern. Kid foot-walks west→(2,5) dock from the
// (-2,1) entry corridor at col 0 row 5; raft auto-pilots east to
// (13,5); blue_rupee reward at (14,5) sits on the east-shore grass
// strip cols 14-15, which is otherwise foot-isolated (col 15 row 5
// is the right edge — right exit reciprocity from (0,0) is broken
// pre-existing, so cols 13-15 are unreachable on foot from neighbors).
// Sprint 27.6: row 5 cols 6-9 changed P→W so the raft path between
// the two docks is pure water (findRaftPath requires a straight WATER
// line). Foot crossing of the bridge is preserved via the path tiles
// remaining on rows 4 and 6.
const screen_n1_1: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,W,W,W,W,W,W,W,W,O,O,O,T],
  [T,O,O,W,W,W,W,W,W,W,W,W,W,O,O,T],
  [T,O,W,W,W,W,W,W,W,W,W,W,W,W,O,T],
  [T,O,W,W,W,W,P,P,P,P,W,W,W,W,O,T],
  [O,O,DK,W,W,W,W,W,W,W,W,W,W,DK,O,O],
  [T,O,W,W,W,W,P,P,P,P,W,W,W,W,O,T],
  [T,O,W,W,W,W,W,W,W,W,W,W,W,W,O,T],
  [T,O,O,W,W,W,W,W,W,W,W,W,W,O,O,T],
  [T,O,O,O,W,W,W,W,W,W,W,W,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Desert screen (2,-1)
const screen_2_n1: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,S,S,S,S,S,S,S,S,S,S,S,S,S,S,R],
  [R,S,S,R,S,S,S,S,S,S,S,S,R,S,S,R],
  [R,S,S,S,S,S,S,S,S,S,S,S,S,S,S,R],
  [R,S,S,S,S,R,S,S,S,S,R,S,S,S,S,R],
  [O,S,S,S,S,S,S,S,S,S,S,S,S,S,S,O],
  [R,S,S,S,S,S,S,S,S,S,S,S,S,S,S,R],
  [R,S,S,R,R,S,S,C,S,S,S,R,R,S,S,R],
  [R,S,S,R,S,S,S,S,S,S,S,S,R,S,S,R],
  [R,S,S,S,S,S,S,S,S,S,S,S,S,S,S,R],
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
];

// Graveyard screen (1,1)
const screen_1_1: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,G,O,O,G,O,O,G,O,O,G,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,G,O,O,G,O,O,O,O,G,O,O,G,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [O,O,G,O,G,O,O,O,O,O,O,G,O,G,O,O],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,G,O,O,G,O,O,O,O,G,O,O,G,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,G,O,O,G,O,O,G,O,O,G,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Mountain pass (1,2) — rocky path
const screen_1_2: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,R,R,O,O,O,O,O,O,R,R,O,O,T],
  [T,O,R,R,O,O,O,O,O,O,O,O,R,R,O,T],
  [T,O,O,O,O,R,O,O,O,O,R,O,O,O,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,O,R,O,O,P,P,P,P,O,O,R,O,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,R,O,O,O,O,O,O,O,O,O,O,R,O,T],
  [T,O,R,R,O,O,O,C,O,O,O,O,R,R,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Hidden cave interior (generic for treasure caves)
const screen_hidden_cave: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,R,R,R,R,R,R,ST,ST,R,R,R,R,R,R,R],
];

// East wasteland (2,1) — tough enemies
const screen_2_1: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,S,S,S,O,O,O,O,O,O,O,O,S,S,S,T],
  [T,S,O,O,O,R,O,O,O,O,R,O,O,O,S,T],
  [T,O,O,R,O,O,O,O,O,O,O,O,R,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [O,O,O,O,O,O,O,G,G,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,R,O,O,O,O,O,O,O,O,R,O,O,T],
  [T,S,O,O,O,R,O,O,O,O,R,O,O,O,S,T],
  [T,S,S,S,O,O,O,O,O,O,O,O,S,S,S,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// ===========================================================================================
// NEW OVERWORLD SCREENS — expanding the world faithfully
// ===========================================================================================

// (-2,1) Deep Western Forest — dense trees, hidden paths
// Sprint 36 Item 10: source [0][7] swapped tree → rock so the explicit
// non-walkable signal lines up with the surrounding border-rock band
// (ensureRoomBorders already overrides this row to rock since there's
// no up exit; this just keeps the source readable).
const screen_n2_1: number[][] = [
  [T,T,T,T,T,T,T,R,T,T,T,T,T,T,T,T],
  [T,T,O,O,T,T,O,O,O,O,T,T,O,O,T,T],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,T,T,O,O,O,O,O,O,O,O,T,T,O,T],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [T,O,T,T,O,O,O,O,O,O,O,O,T,T,O,T],
  [T,O,O,T,O,O,O,C,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [T,T,O,O,T,T,O,O,O,O,T,T,O,O,T,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-3,0) Far West Forest Edge — trees thinning to rocks
const screen_n3_0: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,T,O,O,O,T],
  [T,O,R,R,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,R,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [T,O,R,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,R,R,O,O,O,O,O,O,O,O,O,C,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,T,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-3,1) Western River Valley — river flowing north-south
// Sprint 27-pre.1 Item 16: dock at (11, 5) — replaces the W water tile
// with DK so the raft mechanic can board here. Pairs with the matching
// dock at (3, 5) to ride east-west across the river. Money pickup
// (red_rupee, 20r) at (12, 5) on the east shore as the reward for
// using the raft. The existing (-3,1) screen surrounds the central
// grass island with a one-tile-thick river, so the kid still needs
// the raft (Sprint 15a Item 3) to reach either dock — this is a
// post-D3 reward, not an immediate pickup.
// Sprint 27.6: row 5 cols 4-10 converted O→W so the raft path between
// the two docks is pure water (findRaftPath requires a straight WATER
// line — pre-fix the docks were unreachable for raft players because
// the in-between cells were grass). Foot path through the central
// grass island is preserved via rows 4 and 6.
const screen_n3_1: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,W,W,W,W,W,W,W,O,O,O,O,T],
  [T,O,O,W,W,W,W,W,W,W,W,W,O,O,O,T],
  [T,O,O,W,W,O,O,O,O,O,W,W,O,O,O,T],
  [T,O,O,W,O,O,O,O,O,O,O,W,O,O,O,T],
  [O,O,O,DK,W,W,W,W,W,W,W,DK,O,O,O,T],
  [T,O,O,W,O,O,O,O,O,O,O,W,O,O,O,T],
  [T,O,O,W,W,O,O,O,O,O,W,W,O,O,O,T],
  [T,O,O,O,W,W,W,W,W,W,W,O,O,O,O,T],
  [T,O,O,O,O,W,W,W,W,W,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// (-2,2) Southwest Meadow — gentle open field with scattered trees
const screen_n2_2: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-1,2) Southern Forest Path — path leads south toward coast
const screen_n1_2: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,T,O,O,O,O,P,P,O,O,O,O,T,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,P,P,P,P,O,O,O,O,O,T],
  [O,O,O,O,O,P,P,P,P,P,P,O,O,O,O,O],
  [T,O,O,O,O,O,P,P,P,P,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,T,O,O,O,O,P,P,O,O,O,O,T,O,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,P,P,T,T,T,T,T,T,T],
];

// (0,4) South Beach / Coast — sandy coast with water
// Sprint 22.7 Item 1: south D4 approach unblock. Pre-22.7 the bottom 4
// rows were a solid water wall; under canonical (binary) water rules
// that broke the kid's south scroll into (0,5) — which is the only path
// to the D4 entrance. Cleared cols 7-8 in rows 7-10 to a sand corridor
// so the kid can walk through.
// Sprint 22.7 Item 5: cluster footprint at (col 12, row 5) used to land
// on water in 4 of its 9 cells (center + 3 row-7 corners), so the
// overlay's water-skip rule dropped the bombable wall entirely — the
// D4 puzzle was unreachable. Cleared cols 10-14 in rows 5-7 to sand to
// give the cluster a clean dry footprint (a small beach inlet on the
// south-east coast). The other south-coast water bands stay intact.
// Sprint 27-pre.1 Item 4: east-side water cluster was positioned one row
// too low — row 7 cols 10-14 read as a "sand peninsula" between the col-9
// water and the col-15 east shore, making the shoreline visibly asymmetric
// vs. the west cluster (which has a contiguous water band at row 7). Lifted
// the band one row north by filling row 7 with W in the GAP cells (cols
// 11, 13). Cluster cells (cols 10, 12, 14) remain S so the puzzle-warp
// overlay (overlayPuzzleEntrance applied later in this file at warpCol=12,
// warpRow=5) can still paint the bottom row of GB/RB/GB blocks at row 7
// — overlayPuzzleEntrance skips water tiles, so making cluster cells W
// would orphan 3 puzzle blocks and fail puzzle_pathways.test.ts. The
// sand corridor (cols 7-8) is preserved end-to-end, so the kid still
// walks the (0,4)→(0,5) south transition cleanly.
// Sprint 28 Item 7: same-screen vertical dock pair on col 9, rows 7
// and 10. Per audit A4, the brief's cross-screen "(0, 4) ↔ (0, 5)
// north-branch raft" can't be implemented without engine changes —
// reinterpreted as a vertical raft within (0, 4)'s south-coast water
// band. South dock (9, 10) sits one tile east of the (7-8) sand
// scroll-corridor so the kid disembarks on walkable sand.
//
// Sprint 28.4 Item 5: south coast water-filled. Pre-fix the cols-7-8
// sand corridor ran straight from row 5 down to row 10, so the kid
// could foot-cross (0, 4) → (0, 5) without ever boarding the raft.
// Cols 7-8 rows 5-9 are now WATER, breaking the foot corridor; the
// north dock moves up from (9, 7) → (9, 5) so the kid boards
// immediately off the row-4 sand band. Water column cols-9 rows 6-9
// carries the 6-tile ride. Cluster anchors at row 3/5/7 cols 10/12/14
// stay non-water so the D4-area puzzle overlay still places its 9
// blocks (RB/GB/B). Edge sand at col 0/15 rows 5-6 preserves the W/E
// scroll exits at the same level as before; row-10 cols 7-8 sand
// corridor preserves the south scroll exit (kid disembarks west off
// the (9, 10) dock).
const screen_0_4: number[][] = [
  [T,T,T,T,T,T,T,P,P,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,P,P,O,O,O,O,O,O,T],
  [T,O,O,S,S,O,O,P,P,O,O,S,S,O,O,T],
  [T,O,S,S,S,S,O,O,O,O,S,S,S,S,O,T],
  [T,S,S,S,S,S,S,S,S,S,S,S,S,S,S,T],
  [S,S,S,W,W,S,S,W,W,DK,S,S,S,S,S,S],   // Sprint 28.4: cols 7-8 W; (9, 5) DK (north dock)
  [S,W,W,W,W,W,W,W,W,W,W,W,W,W,W,S],   // Sprint 28.4: water band; edge sand cols 0/15
  [W,W,W,W,W,W,W,W,W,W,S,W,S,W,S,W],   // Sprint 28.4: cluster anchors at cols 10/12/14
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],   // Sprint 28.4: cols 7-8 sand removed
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],   // Sprint 28.4: cols 7-8 sand removed
  [W,W,W,W,W,W,W,S,S,DK,W,W,W,W,W,W],   // Sprint 28 Item 7: (9, 10) DK
];

// (-1,3) Southwest Lake — large lake area with island
// Sprint 28.7 Item 1: (-1, 3) cave at (7, 5) was previously unreachable —
// the central island is surrounded by a water moat. Added a raft dock
// pair so the kid can ride from the south scroll corridor onto the
// island shore: (8, 9) is now a DK dock on the south water cell, and
// (8, 7) is a DK dock on the island south shore. The raft auto-pilots
// the column between them. Kid arrives via (-1, 4) up exit at row 10
// cols 7-8 (post-processed to grass), walks up onto the south dock,
// auto-rides up to the island, walks west to the cave warp at (7, 5).
const screen_n1_3: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,W,W,W,W,W,W,W,W,O,O,O,T],
  [T,O,O,W,W,W,W,W,W,W,W,W,W,O,O,T],
  [T,O,W,W,W,W,O,O,O,O,W,W,W,W,O,T],
  [T,O,W,W,W,O,O,O,O,O,O,W,W,W,O,T],
  [O,O,W,W,W,O,O,C,O,O,O,W,W,W,O,T],
  [T,O,W,W,W,O,O,O,O,O,O,W,W,W,O,T],
  [T,O,W,W,W,W,O,O,DK,O,W,W,W,W,O,T],
  [T,O,O,W,W,W,W,W,W,W,W,W,W,O,O,T],
  [T,O,O,O,W,W,W,W,DK,W,W,W,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-1,4) Southern Ruins — abandoned structures near coast
// Sprint 22.7 Item 1: row-10 WATER band cleared at cols 7-8 to a sand
// corridor so the kid can scroll south into (-1,5). Same fix pattern as
// (0,4) for the same canonical-rules-broken-shore reason.
const screen_n1_4: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,R,R,O,O,O,O,O,O,R,R,O,O,T],
  [T,O,R,R,R,R,O,O,O,O,R,R,R,R,O,T],
  [T,O,R,F,F,R,O,O,O,O,R,F,F,R,O,T],
  [T,O,R,F,F,R,O,O,O,O,R,F,F,R,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,S,S,S,O,O,O,O,O,O,S,S,S,O,T],
  [T,S,S,S,S,S,S,S,S,S,S,S,S,S,S,T],
  [S,S,S,S,S,S,S,S,S,S,S,S,S,S,S,S],
  [W,W,W,W,W,W,W,S,S,W,W,W,W,W,W,W],
];

// (2,2) Eastern Cliffs — rocky cliffs with cave entrance (future Dungeon 2 area)
const screen_2_2: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [O,O,O,O,O,O,O,C,O,O,O,O,O,O,O,O],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (3,0) Mountain Base East — foothills leading east
const screen_3_0: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,S,S,O,O,O,O,O,O,O,O,O,O,S,S,R],
  [R,S,O,O,O,O,R,O,O,R,O,O,O,O,S,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,S,O,O,O,O,R,O,O,R,O,O,O,O,S,R],
  [R,S,S,O,O,O,O,O,O,O,O,O,O,S,S,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (3,1) Eastern Shore — beach meets rocks
const screen_3_1: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,S,S,S,R],
  [R,O,O,O,O,R,O,O,O,O,O,S,S,W,W,R],
  [R,O,O,O,O,O,O,O,O,O,S,S,W,W,W,R],
  [O,O,O,O,O,O,O,O,O,S,S,W,W,W,W,R],
  [R,O,O,O,O,O,O,O,O,O,S,S,W,W,W,R],
  [R,O,O,O,O,R,O,O,O,O,O,S,S,W,W,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,S,S,S,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (4,0) Far East Peninsula — "EASTMOST PENNINSULA IS THE SECRET"
const screen_4_0: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [O,O,O,O,O,O,O,C,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
];

// (-2,-1) Northwest Mountain Approach — rocky terrain
const screen_n2_n1: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,R,R,O,O,O,O,O,O,O,O,R,R,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,R,O,O,O,O,R,O,O,O,O,O],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,R,R,O,O,O,O,O,O,O,O,R,R,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (-3,-1) Mountain Pass West — narrow rocky pass
const screen_n3_n1: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,R,O,O,O,R,R,O,O,R,R,O,O,O,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [R,O,O,O,O,R,R,O,O,R,R,O,O,O,O,O],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,C,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,O,O,O,R,R,O,O,R,R,O,O,O,R,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (3,-1) Northeast Mountains — rocky highlands
const screen_3_n1: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,S,S,O,O,R,O,O,O,O,R,O,O,S,S,R],
  [R,S,O,O,O,O,O,O,O,O,O,O,O,O,S,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,S,O,O,O,O,O,O,O,O,O,O,O,O,S,R],
  [R,S,S,O,O,R,O,O,O,O,R,O,O,S,S,R],
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
];

// (4,-1) Far Northeast — Dungeon 3 entrance area (Manji)
// Sprint 27-pre.1 Item 3: tile (14, 4) painted R (rock) to block off the
// open grass cell next to the right border. Without it, the kid could
// walk into the col-12-to-col-15 alcove and bonk on the right wall with
// no path forward (no (5,-1) screen exists east of here). Mirrors the
// existing rock-stagger pattern at row 4 cols 11-12.
const screen_4_n1: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,O,R,O,O,O,C,O,O,O,O,R,O,R,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
];

// (-4,0) Far West Dead End — Secret Potion Shop area
const screen_n4_0: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,R,R,R,O,O,R,R,R,O,O,O,T],
  [T,O,O,R,R,F,R,O,O,R,F,R,R,O,O,T],
  [T,O,O,R,F,F,R,O,O,R,F,F,R,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [T,O,O,R,F,F,R,O,O,R,F,F,R,O,O,T],
  [T,O,O,R,R,F,R,O,O,R,F,R,R,O,O,T],
  [T,O,O,O,R,R,R,C,O,R,R,R,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// (0,5) Southern Peninsula — Dungeon 4 entrance (Snake)
// Sprint 22 Item 9: dock pair on the row-3 water band so a raft-equipped
// kid can cross east-to-west (or vice versa) without using the central
// shore path. The cave-mouth foot path through cols 7-8 still works
// without the raft; the docks are an alternative for raft players.
const screen_0_5: number[][] = [
  [S,S,S,S,S,S,S,P,P,S,S,S,S,S,S,S],
  [S,O,O,O,O,S,S,P,P,S,S,O,O,O,O,S],
  [S,O,O,O,S,S,W,W,W,W,S,S,O,O,O,S],
  [S,O,O,W,W,W,W,W,W,W,W,W,W,O,O,S],
  [S,O,O,O,O,O,O,O,O,O,O,O,O,O,O,S],
  [S,O,O,O,O,O,O,C,O,O,O,O,O,O,O,S],
  [S,O,O,O,O,O,O,O,O,O,O,O,O,O,O,S],
  [S,S,S,W,W,W,W,W,W,W,W,W,W,S,S,S],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
];

// (-3,-2) Death Mountain Foothills — rocky climb up
const screen_n3_n2: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,R,O,O,O,R,O,O,O,O,R,O,O,O,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,O,O,O,R,O,O,O,O,R,O,O,O,R,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (-4,-1) Death Mountain Approach — Dungeon 5 entrance (Lizard) area.
// Sprint 31: row 0 cols 7-8 opened (R → O) so the kid can scroll north
// into (-4,-2) — Death Mountain Summit — for the new D6 cave-mouth.
const screen_n4_n1: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,R,O,O,O,R,R,O,O,R,R,O,O,O,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,C,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,O],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,O,O,O,R,R,O,O,R,R,O,O,O,R,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (-4,-2) Death Mountain Summit — Dungeon 6 entrance (Dragon) area  
const screen_n4_n2: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,R,R,O,O,R,R,O,O,R,R,O,O,R,R,R],
  [R,R,O,O,O,O,O,O,O,O,O,O,O,O,R,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,C,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,R,O,O,O,O,O,O,O,O,O,O,O,O,R,R],
  [R,R,R,O,O,R,R,O,O,R,R,O,O,R,R,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (-2,-2) Northern Highlands — rocky highlands with dungeon 7 entrance (Demon)
const screen_n2_n2: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,O,R,O,O,O,C,O,O,O,O,R,O,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,R,R,O,O,O,O,O,O,R,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (-1,-2) Northern Canyon — rocky, connects highlands
const screen_n1_n2: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [O,O,O,O,O,R,O,O,O,O,R,O,O,O,O,O],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (2,-2) Northeast Highlands — rocky terrain Dungeon 8 entrance (Lion)
const screen_2_n2: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,C,O,O,R,O,O,O,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (3,-2) Far North Mountains — Dungeon 9 entrance (Death Mountain)
const screen_3_n2: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,R,R,O,O,O,R,O,O,R,O,O,O,R,R,R],
  [R,R,O,O,O,O,O,O,O,O,O,O,O,O,R,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,O,O,O,O,R,O,C,O,O,R,O,O,O,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,R,O,O,O,O,O,O,O,O,R,O,O,R],
  [R,R,O,O,O,O,O,O,O,O,O,O,O,O,R,R],
  [R,R,R,O,O,O,R,O,O,R,O,O,O,R,R,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (1,-3) was dungeon room. Need to be careful not to conflict with dungeon coordinates.
// Our dungeon rooms use y <= -2 with positive x coords. Let me verify:
// Dungeon rooms: (0,-2), (-1,-2), (1,-2) — BUT (-1,-2) and (1,-2) are dungeon rooms!
// So overworld screen_n1_n2 and screen_2_n2 must NOT use those coords.
// Let me rename them. The dungeon entrance is at (0,-2) going down to dungeon.
// Dungeon rooms at: 0,-2 | -1,-2 | 1,-2 | 0,-3 | 0,-4 | 1,-4 | -1,-4 | -1,-5 | -2,-5 | 0,-6 | 0,-7 | 0,-8 | -1,-8 | 1,-6 | 2,-6 | 2,-7 | 3,-7
// So y=-2 rooms x=-1,0,1 are taken. y=-3 x=0 taken. y=-4 x=-1,0,1 taken. etc.
// For overworld highlands I need different coordinates. Let me use higher y values to avoid conflict.
// Actually our overworld goes NORTH (negative y), dungeon also goes north (more negative).
// The problem: dungeon rooms at (-1,-2), (0,-2), (1,-2) etc conflict with overworld.
// Currently the overworld reaches y=-1 (screen 0,-1 has cave to dungeon at 0,-2).
// So the dungeon occupies y=-2 to y=-8.
// For highlands/mountains, I need to go AROUND the dungeon or use x coordinates outside dungeon range.
// Dungeon x range: -2 to 3. So x=-3,-4,4,5 are safe at any y. Or use y >= -1 for overworld.
// 
// Solution: Route the overworld highlands WEST and EAST of the dungeon:
// Use x <= -3 or x >= 3 at y = -1, -2.

// Let me use y=100+ range for "dungeon entrance interiors" to avoid conflicts with dungeon 1 rooms
// For now, the caves on the overworld just show "DUNGEON X AHEAD" messages

// (-3,2) Western Swamp — marshy area
const screen_n3_2: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,O,W,W,O,O,W,W,O,O,O,O,T],
  [T,O,O,S,W,W,O,O,O,O,W,W,S,O,O,T],
  [T,O,S,W,W,O,O,O,O,O,O,W,W,S,O,T],
  [T,O,O,W,O,O,O,O,O,O,O,O,W,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],
  [T,O,O,W,O,O,O,O,O,O,O,O,W,O,O,T],
  [T,O,S,W,W,O,O,O,O,O,O,W,W,S,O,T],
  [T,O,O,S,W,W,O,O,O,O,W,W,S,O,O,T],
  [T,O,O,O,O,W,W,O,O,W,W,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (2,3) Southeastern Ruins
const screen_2_3: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,G,O,O,G,O,O,G,O,O,G,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,G,O,O,O,O,O,O,O,O,O,O,G,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,G,O,O,O,O,O,O,O,O,O,O,G,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,G,O,O,G,O,O,G,O,O,G,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
];

// (1,3) Hidden treasure cave
// Already exists, keep as is.

// (0,3) Fairy cave interior  
// Already exists, keep as is.

// =====================================================================
// Sprint 10 — Western/southern overworld expansion (sprint10-overworld-west)
// New screens fill the SW corner of the explored map. All connect via the
// (-2,3) row-4 sand passage westward to (-3,3), then branch out to a
// 2x3-ish region. One screen carries a bombable wall hiding cave (0,150).
// =====================================================================

// (-3,3) Western Beach Grove — sandy west extension of (-2,3). Walkable
// row-4 sand passage continues east; trees on north/south borders; gap
// at row 0 cols 7-8 (north → -3,2) and row 10 cols 7-8 (south → -3,4).
const screen_n3_3: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,T,O,O,T,O,O,O,O,O,T],
  [O,O,S,S,O,O,O,O,O,O,O,O,S,S,O,O], // sand passage west↔east
  [T,O,O,O,O,O,O,T,T,O,O,O,O,O,O,T],
  [T,O,O,O,T,O,O,O,O,O,O,T,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-4,3) Far West Woodland — denser trees + a few rocks. Continues the
// row-4 sand passage left edge → -3,3 right edge. South gap → -4,4.
const screen_n4_3: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,T,T,O,O,O,O,O,O,T,T,O,O,T],
  [T,O,T,O,O,O,T,O,O,T,O,O,O,T,O,T],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [T,O,S,S,O,O,O,O,O,O,O,O,S,S,O,O], // east-edge passage to -3,3
  [T,O,O,O,R,R,O,O,O,O,R,R,O,O,O,T],
  [T,O,T,O,O,O,O,O,O,O,O,O,O,T,O,T],
  [T,O,O,O,O,O,T,T,T,T,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-3,4) SW Glade — open grass with a HIDDEN bombable wall on the north
// border (row 0 col 7). Bombing it reveals a warp into cave (0,150).
// North gap is replaced by the bombable, so the OFFICIAL north exit is
// also through the same gap — bombing opens both visual and warp.
const screen_n3_4: number[][] = [
  [T,T,T,T,T,T,T,B,O,T,T,T,T,T,T,T], // col 7 = bombable wall (hidden cave)
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,T,O,O,T,O,O,T,O,O,T],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O], // east+west sand passage row
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,T,O,O,T,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-2,4) South Meadow — gentle grass with a sand path running east-west.
// Connects the SW region to the existing -1,4 screen (forest with stalfos).
const screen_n2_4: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [O,S,S,S,S,S,S,S,S,S,S,S,S,S,S,O], // sand path west↔east
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-4,4) Rocky Outcropping — denser rocks + a couple of gravestones.
const screen_n4_4: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,R,R,O,O,G,O,O,O,O,G,O,O,R,R,T],
  [T,R,O,O,O,O,O,O,O,O,O,O,O,O,R,T],
  [T,R,O,O,O,O,O,O,O,O,O,O,O,O,R,O], // east passage to -3,4
  [T,O,O,O,R,R,O,O,O,O,R,R,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,G,O,O,O,O,O,O,O,O,G,O,O,T],
  [T,O,O,O,O,R,R,O,O,R,R,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  // Sprint 18 Stream 1: bottom-border opening cols 7-8 → south exit to D7 entrance at (-4,5).
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
];

// (-3,5) Southern Coast — Sprint 15a Items 2 + 4 redesign.
// Mainland (cols 0-9): grass with a D3 cave entrance (C, col 7 row 2)
// and an east-facing dock (DK, col 8 row 5). A water gap at cols 9-11
// separates mainland from a tiny island (cols 12-14) reachable only by
// raft. The island holds the relocated heart container (Sprint 14 Item 2)
// and a west-facing return dock. Up exit at row 0 cols 7-8 → (-3,4).
// Hotfix-4: cave moved col 4 → col 7 to align with the canon PNG overlay
// (Sprint 20 Item 7) — the painted cave mouth sits at center of screen,
// so col 4 was visually unreachable behind grass. See SESSION_REPORT.
const screen_n3_5: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,C,O,O,O,W,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,W,W,T,O,O,T],
  // Sprint 18 Stream 1: col-0 openings (rows 4-6) → west exit to D7 entrance at (-4,5).
  [O,O,O,O,O,O,O,O,O,W,W,W,T,O,O,T],
  [O,O,O,O,O,O,O,O,DK,W,W,W,DK,O,O,T],
  [O,O,O,O,O,O,O,O,O,W,W,W,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,W,W,W,T,O,O,T],
  [T,O,O,O,O,O,O,S,S,W,W,W,W,T,T,T],
  [T,S,S,S,S,S,S,S,S,W,W,W,W,W,W,T],
  [T,T,T,T,T,T,T,T,T,W,W,W,W,W,W,T],
];

// (-2,3) Western Coast — beach area; cave tile at (7,2) is the Dungeon 2 "The Moon" entrance
const screen_n2_3: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,C,O,O,O,SCH_S,O,O,O,T], // sprint 3: spelling school 4 tiles east of D2 cave
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [S,S,S,O,O,O,O,O,O,O,O,O,O,S,S,S],
  [W,W,S,S,O,O,O,O,O,O,O,O,S,S,W,W],
  [W,W,W,S,S,O,O,O,O,O,O,S,S,W,W,W],
  [W,W,W,W,S,S,S,S,S,S,S,S,W,W,W,W],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
];

// (1,4) Southeast Coast
// Sprint 22.7 Item 1: cosmetic — south-coast water cleared at center
// cols 7-8 in rows 8-10 to mirror the (0,4) / (-1,4) fix. Note (1,4)
// has NO down exit defined in rooms.set, so ensureRoomBorders
// auto-fills row 10 with rock anyway — the template change is purely
// for source consistency with the rest of the south-coast band.
const screen_1_4: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,R,O,O,O,O,O,O,O,O,R,O,O,T],
  [S,S,O,O,O,O,O,O,O,O,O,O,O,O,S,S],
  [W,S,S,O,O,O,O,O,O,O,O,O,O,S,S,W],
  [W,W,S,S,O,O,O,O,O,O,O,O,S,S,W,W],
  [W,W,W,S,S,S,S,S,S,S,S,S,S,W,W,W],
  [W,W,W,W,W,W,W,S,S,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,S,S,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,S,S,W,W,W,W,W,W,W],
];

// (-1,5) Far South — Potion shop hidden here
const screen_n1_5: number[][] = [
  [S,S,S,S,S,S,S,O,O,S,S,S,S,S,S,S],
  [S,O,O,O,O,O,O,O,O,O,O,O,O,O,O,S],
  [S,O,O,O,O,O,O,O,O,O,O,O,O,O,O,S],
  [S,O,O,R,O,O,O,O,O,O,O,O,R,O,O,S],
  [S,O,O,O,O,O,O,C,O,O,O,O,O,O,O,S],
  [S,O,O,O,O,R,O,O,O,O,R,O,O,O,O,S],
  [S,O,O,O,O,O,O,O,O,O,O,O,O,O,O,S],
  [S,S,S,W,W,W,W,W,W,W,W,W,W,S,S,S],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
  [W,W,W,W,W,W,W,W,W,W,W,W,W,W,W,W],
];

// Sprint 18 Stream 1: D7 entrance overworld at (-4, 5) — far SW waterfall
// approach. Reciprocal exits: up to (-4,4) [cols 7-8] and right to (-3,5)
// [rows 4-6]. The cave mouth at col 7 row 5 warps to (0,-47) (Sprint 25
// repointed it directly at the D7 entrance room).
//
// Sprint 28 Item 2: NEW left exit on rows 4-6 col 0 → (-5, 5) for the
// rupee-island screen.
//
// Sprint 28 Item 9: cave-mouth retrofit. The cave at tile (7, 5) sits
// on a 3-cell island (cols 6-8 row 5: grass, cave, dock) with water
// moats on rows 4 and 6 cols 2-9. The cave-mouth → (0, -47) warp is
// unchanged. Per the brief's hard rule, the dungeon interior at
// (0, -47) is not modified.
//
// Sprint 28.3 hotfix: row 5 col 5 was W (closing off foot access on
// row 5). Combined with the gated D7 cave at (7, 5), kids landing on
// the cave-island via raft without Triforce of Dragon were stuck on
// a 3-tile dead-end (cave gate fires, no warp; only escape was to
// step back on the dock and re-board the raft — non-obvious to the
// player). Opening (5, 5) → O restores a 1-tile-wide row-5 walkway
// from the left-exit landing onto the cave-island, eliminating the
// soft-lock-feel without touching the dock pair, warp gate, or
// integration test geometry. The cave still requires Triforce of
// Dragon + 50r to actually enter D7; the change just lets the kid
// walk back to mainland on foot if the gate refuses them.
//
// Brief naming note: the brief calls this "D5's entrance"; per audit
// A1, that's a brief-side naming error — D5 actually sits at (-4,-1)
// → (0,-35). The coordinate (-4, 5) → (0, -47) IS D7. The retrofit
// implementation follows the coordinate, so this is functionally a
// D7-entrance retrofit; the dungeon interior left untouched is D7's.
const screen_n4_5: number[][] = [
  [T,T,T,T,T,T,T,O,O,T,T,T,T,T,T,T],     // row 0 — up exit cols 7-8
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],     // row 1 — mainland north
  [T,O,W,W,W,W,O,O,O,O,O,O,O,O,O,T],     // row 2 — existing waterfall water cols 2-5
  [T,O,W,W,W,W,O,O,O,O,O,O,O,O,O,T],     // row 3
  [O,O,W,W,W,W,W,W,W,W,O,O,O,O,O,O],     // row 4 — left+right exits; water cols 2-9 (cave-island moat top)
  [O,O,O,O,O,O,O,C,DK,W,W,W,DK,O,O,O],   // row 5 — left+right exits; row-5 walkway cols 0-8 (Sprint 28.3 opened col 5); cave col 7, dock col 8; raft path cols 9-11; mainland dock col 12
  [O,O,W,W,W,W,W,W,W,W,O,O,O,O,O,O],     // row 6 — left+right exits; water cols 2-9 (moat bottom)
  [T,O,O,T,O,O,O,O,O,O,O,O,O,T,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Sprint 18 Stream 1: D9 entrance overworld at (1, 5) — south "skull"
// rocky meadow. Reciprocal exit: left to (0,5) [rows 4-6]. (1,4) is
// fully water along its south edge so no up-exit is wired; the kid
// reaches (1,5) by going east from (0,5). Cave mouth at col 7 row 5
// warps to (0,115); unbuilt-dungeon gate fires before warp.
//
// Sprint 28 Item 4: south-west raft-only island added on rows 7-9
// cols 1-3 with a small lake on row 8. The kid mainland-walks south
// of the cave path, hits the water lake, takes the dock at (10,8) →
// (4,8), walks west onto cols 1-3 grass, picks up a heart on the
// island. The cave-mouth foot path through cols 7-8 rows 4-6 is
// preserved (D9 must remain foot-reachable). Right exit (rows 4-6
// col 15) added so the kid can continue east into the (2,5) raft-cave
// dock screen and the (3,5) combat island.
const screen_1_5: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,O,T,T,O,O,T,T,O,O,O,O,T],
  [T,O,R,R,O,O,O,O,O,O,O,O,R,R,O,T],
  [T,O,O,O,O,T,O,O,O,O,T,O,O,O,O,T],
  [O,O,O,O,O,O,O,P,P,O,O,O,O,O,O,O],   // right exit row 4 — was T, now O
  [O,O,O,O,O,O,O,C,O,O,O,O,O,O,O,O],   // right exit row 5 — was T, now O
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,O],   // right exit row 6 — was T, now O
  [T,W,W,W,W,W,O,O,O,O,O,O,T,O,O,T],   // water moat top of island (cols 1-5)
  [T,O,O,O,DK,W,W,W,W,W,DK,O,R,R,O,T], // island cols 1-3, dock (4,8); raft path cols 5-9; mainland dock (10,8)
  [T,W,W,W,W,W,O,O,O,O,O,O,O,O,O,T],   // water moat bottom (cols 1-5)
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Sprint 28 Item 2 — Westernmost coast (-5, 5). Mainland on east side
// (cols 4-15) reachable on foot from (-4, 5). Raft-only island on cols
// 1-3 row 5 holding a 30-rupee reward (1 red + 2 blue). Dock pair
// (4,5)↔(11,5) on row 5 with water cols 5-10. Tree borders top/bottom.
const screen_n5_5: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],     // row 0 — no up exit (no (-5,4))
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,W,W,W,W,O,O,O,O,O,O,O,O,O,O,O],     // row 4 — water moat top of island; right exit
  [T,O,O,O,DK,W,W,W,W,W,W,DK,O,O,O,O],   // row 5 — island grass cols 1-3; island dock (4,5); water cols 5-10; mainland dock (11,5); right exit
  [T,W,W,W,W,O,O,O,O,O,O,O,O,O,O,O],     // row 6 — water moat bottom; right exit
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,O,T,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Sprint 28 Item 3 — Fairy island (-2, 5). Mainland on east side
// reachable on foot from (-1, 5) (NEW left exit). Raft-only island on
// cols 1-3 row 5 holding a single fairy that fully heals + respawns
// (overworld 30 s timer per existing fairy_pickup case). Same dock
// geometry as (-5,5).
const screen_n2_5: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],     // row 0 — no up exit
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,W,W,W,W,O,O,O,O,O,O,O,O,O,O,O],     // row 4 — moat + right exit
  [T,O,O,O,DK,W,W,W,W,W,W,DK,O,O,O,O],   // row 5 — island, dock pair, mainland, right exit
  [T,W,W,W,W,O,O,O,O,O,O,O,O,O,O,O],     // row 6 — moat + right exit
  [T,O,O,T,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Sprint 28 Item 8: (2, 5) Raft Cave overworld dock. The cave-mouth
// at tile (2, 5) sits on a small island reachable only by raft via
// the (4, 5) ↔ (11, 5) row-5 dock pair. Mainland (cols 5-15) reaches
// in/out via left + right scroll exits at rows 4-6. Foot access to
// the cave is fully blocked: water at col 1 row 5 + water moats on
// cols 1-4 rows 4+6 isolate the cave island from the row-5 left-edge
// landing tile. Cave-mouth warp targets (0, 116).
const screen_2_5: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [O,W,W,W,W,O,O,O,O,O,O,O,O,O,O,O],     // row 4: left+right exits; water moat top of cave island
  [O,W,C,O,DK,W,W,W,W,W,W,DK,O,O,O,O],   // row 5: cave (2,5); island grass (3,5); island dock (4,5); raft path 5-10; mainland dock (11,5); right exit
  [O,W,W,W,W,O,O,O,O,O,O,O,O,O,O,O],     // row 6: left+right exits; water moat bottom
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Sprint 28 Item 8: Raft Cave interior at (0, 116). Single-room cave
// with 2 octoroks + 1 keese, decorative rock pillars at (3,2)/(12,2)/
// (3,8)/(12,8), and a 50-rupee payout (2 red + 2 blue). Stair tiles
// at row 10 cols 7-8 warp back to (2, 5) screen, spawning the kid at
// (3, 5) tile = one tile east of the cave-mouth on the island grass.
const screen_raft_cave: number[][] = [
  [R,R,R,R,R,R,R,R,R,R,R,R,R,R,R,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,R,F,F,F,F,F,F,F,F,R,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,F,F,R,F,F,F,F,F,F,F,F,R,F,F,R],
  [R,F,F,F,F,F,F,F,F,F,F,F,F,F,F,R],
  [R,R,R,R,R,R,R,ST,ST,R,R,R,R,R,R,R],
];

// Sprint 28 Item 6 — Easternmost coast (4, 5) shortcut screen. Per
// audit A4, the dock auto-pilot is same-screen-only — Dock.endCol/
// endRow are tile coords on the player's current screen, the engine
// has no targetScreen field, and the brief forbids engine refactors.
// The brief's cross-screen "(-5, 5) ↔ (4, 5) shortcut" is therefore
// reinterpreted as the longest single-screen ride the geometry
// allows: a 13-tile row-5 dock pair (1, 5) ↔ (14, 5) within (4, 5).
// The kid walks ashore on regular overworld at either end (row-5
// mainland), not onto an island, matching the brief's "shortcut walks
// ashore on regular overworld" intent. Documented in SESSION_REPORT.
const screen_4_5: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],     // row 0 — no up exit
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],     // left exit row 4
  [O,DK,W,W,W,W,W,W,W,W,W,W,W,W,DK,T],   // long row-5 ride: (1,5) ↔ (14,5), 13 tiles of water
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],     // left exit row 6
  [T,O,O,T,O,O,O,O,O,O,O,O,T,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Sprint 28 Item 5 — Combat island (3, 5). Vertical dock pair: kid
// rafts down col 7 from mainland dock (7,8) to island dock (7,4).
// Island is a small water-walled arena (cols 6-8 rows 2-4) holding
// 2 octoroks + 1 leever and 4 yellow rupees as the post-fight payout.
// Foot access to the island is fully blocked: the col-7 water column
// (rows 5-7) plus moats on cols 5+9 row 2-4 and row 1 cols 6-8 isolate
// the island from every approach including the row-4 left/right exits.
const screen_3_5: number[][] = [
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],     // row 0 — no up exit
  [T,O,O,O,O,O,W,W,W,O,O,O,O,O,O,T],     // row 1 — island top moat (cols 6-8)
  [T,O,O,O,O,W,O,O,O,W,O,O,O,O,O,T],     // row 2 — island grass cols 6-8 with side moats cols 5+9
  [T,O,O,O,O,W,O,O,O,W,O,O,O,O,O,T],     // row 3 — island grass cols 6-8
  [O,O,O,O,O,W,O,DK,O,W,O,O,O,O,O,O],    // row 4 — left+right exits; island bottom; dock (7,4) faces down
  [O,O,O,O,O,O,O,W,O,O,O,O,O,O,O,O],     // row 5 — left+right exits; vertical raft channel col 7
  [O,O,O,O,O,O,O,W,O,O,O,O,O,O,O,O],     // row 6 — left+right exits; channel col 7
  [T,O,O,O,O,O,O,W,O,O,O,O,O,O,O,T],     // row 7 — channel col 7
  [T,O,O,T,O,O,O,DK,O,O,O,O,O,T,O,T],    // row 8 — mainland dock (7,8) faces up
  [T,O,O,O,O,O,O,O,O,O,O,O,O,O,O,T],
  [T,T,T,T,T,T,T,T,T,T,T,T,T,T,T,T],
];

// Sprint 18 Stream 4: hidden puzzle rooms — 9 cage rooms total. Each uses
// the same outer-band wall pattern as a dungeon room with a cage of internal
// walls in the middle. Inside the cage is a reward (red rupee). One of the
// cage walls is an invisible_bombable (tile 19, IB) — looks identical to a
// regular wall (tile 7, X). Outside the cage are 2 pushable_block (tile 18,
// PB) tiles + 4 enemies. Pushing both PBs reveals a 5-rupee reward (gated by
// pushPuzzleSolved). Bombing the right cage wall opens a path to the cage
// interior reward. Stairs at row 9 cols 7-8 warp back to the source screen.
//
// Three cage shapes (square / T / cross) per spec. We ship 3 of the 9 rooms
// in this sprint (D1/D2/D5 areas); the remaining 6 (D3/D4/D6/D7/D8/D9 areas)
// are deferred to a future sprint per the 300-min hard stop.
const IB = 19;

// Square cage at rows 4-7 cols 5-10. IB at row 4 col 7. PBs outside the cage.
const screen_puzzle_square: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,PB,F,F,F,F,F,F,PB,F,F,F,X],
  [X,F,F,F,F,X,X,IB,X,X,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,X,X,X,X,X,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// T-shape cage. Vertical bar at col 7-8 rows 3-7, horizontal bar at row 5 cols 5-10.
// IB at row 7 col 7. PBs at left/right of room.
const screen_puzzle_t: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,X,X,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,X,X,F,F,F,F,F,F,X],
  [X,F,F,F,F,X,X,X,X,X,X,F,F,F,F,X],
  [X,F,F,PB,F,F,F,X,X,F,F,F,PB,F,F,X],
  [X,F,F,F,F,F,F,IB,X,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// Cross/plus-shape cage. Vertical bar at col 7-8 rows 3-7, horizontal bar at
// row 5 cols 4-11. Reward sits in the center (rows 5-6 cols 7-8, currently
// blocked off — IB lets the kid in). IB at row 5 col 4 (west arm tip).
const screen_puzzle_cross: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,PB,F,F,F,X,X,F,F,F,F,PB,F,X],
  [X,F,F,F,F,F,F,X,X,F,F,F,F,F,F,X],
  [X,F,F,F,IB,X,X,X,X,X,X,X,F,F,F,X],
  [X,F,F,F,F,X,X,X,X,X,X,X,F,F,F,X],
  [X,F,F,F,F,F,F,X,X,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// Sprint 20 Item 5: 6 new puzzle templates (L / diamond / Z / H / donut / U)
// for the deferred D3/D4/D6/D7/D8/D9 area puzzle rooms. Same rules as the
// 3 Sprint 18 puzzle rooms — X cage walls enclose a center reward (red_rupee),
// 1 IB tile on the cage perimeter (no crack indicator), 2 PB tiles for the
// gated 5-rupee, ST stairs at row 9 cols 7-8 warp back to the source screen.

// L-shape cage: vertical column + horizontal bottom arm.
const screen_puzzle_l: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,PB,F,X,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,X,X,X,X,X,IB,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,PB,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// Diamond/rhombus cage. IB at western tip (row 5 col 5).
const screen_puzzle_diamond: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,X,X,F,F,F,F,F,F,X],
  [X,F,F,PB,F,F,X,F,F,X,F,F,PB,F,F,X],
  [X,F,F,F,F,IB,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,F,X,F,F,X,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,X,X,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// Z-shape cage (zigzag). IB at top-west tip (row 3 col 3).
const screen_puzzle_z: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,IB,X,X,X,X,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,X,F,F,F,PB,F,F,F,X],
  [X,F,F,F,F,F,F,X,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,X,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,X,X,X,X,F,F,F,F,X],
  [X,F,F,PB,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// H-shape cage. Two vertical columns + horizontal cross-bar; IB on cross-bar.
const screen_puzzle_h: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,PB,F,X,X,X,IB,X,X,F,F,PB,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// Donut/hollow-square cage. IB on east wall (row 5 col 10).
const screen_puzzle_donut: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,X,X,X,X,X,X,F,F,F,F,X],
  [X,F,F,PB,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,IB,F,F,PB,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,X,X,X,X,X,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// U-shape cage (open top). IB on south wall (row 8 col 7).
const screen_puzzle_u: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,PB,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,PB,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,F,F,F,F,X,F,F,F,F,X],
  [X,F,F,F,F,X,X,X,IB,X,X,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
];

// (3,2) Far East Valley — more rocky terrain
const screen_3_2: number[][] = [
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [O,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,R,O,O,O,O,R,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,O,O,O,O,O,O,O,O,O,O,O,O,O,O,R],
  [R,R,R,R,R,R,R,O,O,R,R,R,R,R,R,R],
];

// (0,6) Dungeon entrance interiors — these are cave interiors for future dungeons
// We'll use y >= 100 for dungeon entrance cave interiors
// For now, the caves on the overworld just show "DUNGEON X AHEAD" messages

// ===========================================================================================
// DUNGEON 1 ROOM TEMPLATES (unchanged from original)
// ===========================================================================================

function dungeonRoom(doors: { n?: boolean; s?: boolean; e?: boolean; w?: boolean; nLocked?: boolean; sLocked?: boolean; eLocked?: boolean; wLocked?: boolean }, 
  innerPattern?: (tiles: number[][]) => void): number[][] {
  const t: number[][] = [];
  for (let r = 0; r < 11; r++) {
    t[r] = [];
    for (let c = 0; c < 16; c++) {
      if (r < 2 || r > 8 || c < 2 || c > 13) {
        t[r][c] = X;
      } else {
        t[r][c] = F;
      }
    }
  }
  if (doors.n) { t[0][7] = F; t[0][8] = F; t[1][7] = F; t[1][8] = F; }
  if (doors.nLocked) { t[0][7] = L; t[0][8] = L; t[1][7] = F; t[1][8] = F; }
  if (doors.s) { t[9][7] = F; t[9][8] = F; t[10][7] = F; t[10][8] = F; }
  if (doors.sLocked) { t[9][7] = L; t[9][8] = L; t[10][7] = F; t[10][8] = F; }
  if (doors.e) { t[4][14] = F; t[4][15] = F; t[5][14] = F; t[5][15] = F; t[6][14] = F; t[6][15] = F; }
  if (doors.eLocked) { t[4][14] = L; t[4][15] = L; t[5][14] = L; t[5][15] = L; t[6][14] = L; t[6][15] = L; }
  if (doors.w) { t[4][0] = F; t[4][1] = F; t[5][0] = F; t[5][1] = F; t[6][0] = F; t[6][1] = F; }
  if (doors.wLocked) { t[4][0] = L; t[4][1] = L; t[5][0] = L; t[5][1] = L; t[6][0] = L; t[6][1] = L; }
  if (innerPattern) innerPattern(t);
  return t;
}

const d1_entrance = dungeonRoom({ nLocked: true, s: true, e: true, w: true }, (t) => {
  t[3][3] = X; t[3][5] = X; t[3][7] = X; t[3][8] = X; t[3][10] = X; t[3][12] = X;
  t[7][3] = X; t[7][5] = X; t[7][7] = X; t[7][8] = X; t[7][10] = X; t[7][12] = X;
  t[9][7] = ST; t[9][8] = ST;
  t[10][7] = ST; t[10][8] = ST;
});

const d1_keese_room = dungeonRoom({ e: true }, (t) => {});

const d1_stalfos_east = dungeonRoom({ w: true }, (t) => {
  t[4][5] = X; t[4][10] = X;
  t[6][5] = X; t[6][10] = X;
});

const d1_stalfos_above = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

const d1_stalfos_key = dungeonRoom({ s: true, e: true, w: true }, (t) => {
  t[3][4] = X; t[3][5] = X; t[3][10] = X; t[3][11] = X;
  t[7][4] = X; t[7][5] = X; t[7][10] = X; t[7][11] = X;
  t[0][7] = B; t[0][8] = B;
  t[1][7] = F; t[1][8] = F;
});

const d1_compass = dungeonRoom({ w: true }, (t) => {
  t[0][7] = B; t[0][8] = B;
  t[1][7] = F; t[1][8] = F;
});

const d1_map_room = dungeonRoom({ s: true, n: true, e: true, w: true }, (t) => {
  t[4][5] = X; t[4][10] = X;
  t[6][5] = X; t[6][10] = X;
});

const d1_gel_block = dungeonRoom({ e: true, s: true, wLocked: true }, (t) => {
  t[5][7] = R;
});

const d1_oldman = dungeonRoom({ e: true }, (t) => {});

const d1_stalfos_narrow = dungeonRoom({ s: true, nLocked: true }, (t) => {
  t[3][3] = X; t[3][4] = X; t[3][11] = X; t[3][12] = X;
  t[5][5] = X; t[5][10] = X;
  t[7][3] = X; t[7][4] = X; t[7][11] = X; t[7][12] = X;
});

const d1_goriya = dungeonRoom({ s: true, wLocked: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

// Sprint 27-pre.1 Items 7+8:
//  - Removed the corner pillars at row 2 cols 2/13 and row 8 cols 2/13.
//    The pillars overlapped the blade-trap spawn tiles ((2,2), (13,2),
//    (2,8), (13,8)), pinning the kid against a wall when the trap fired
//    diagonally — Item 8 stuck-bug. Without the pillars, every spawn
//    tile is plain floor and the trap has clearance to retract.
//  - Added a refillable bombable brick at (3, 3) and a stair tile at
//    (3, 4) — Item 7. Bombing the brick clears (3, 3) → floor; walking
//    onto (3, 4) fires the warp into the new side room (-2, -8). The
//    brick respawns on screen re-entry (engine restores tile 23 from
//    Room.refillableBrickCells in checkScreenTransition).
//
// Sprint 28.1: bomb-drop placement fix. The Sprint 27-pre.1 layout put
// the brick at (3, 3) with a rock at (5, 4) acting as a row-5 stopper.
// In playtest the kid's natural path entering from the east door lands
// on row 5; they walk west, bump the rock, and drop a bomb at ~(5, 5).
// Brick at (3, 3) is sqrt(32² + 32²) ≈ 45 px away from the bomb center
// — outside the 32-px destruction radius — so the bomb fails to break
// the brick. The decorative second stair at (5, 3) compounded the
// confusion. Fix: shift the brick + warp tile down to row 5 (the kid's
// natural row) and remove the rock + decorative stair. Brick at (4, 5)
// is now 16 px from a row-5 bomb at (5, 5) → destroys cleanly. Warp at
// (3, 5) sits one tile west so the kid walks through the gap after
// bombing. Blade-trap spawns at (3, 2), (12, 2), (3, 8), (12, 8) are
// unchanged. Side-room (-2, -8) return spawn updated to (5, 5) so the
// kid doesn't land on the relocated brick at (4, 5).
const d1_blade_trap = dungeonRoom({ e: true }, (t) => {
  t[5][4] = RBR; // bombable brick on the kid's natural row-5 approach
  t[5][3] = ST;  // warp tile (kid walks west onto it after bombing)
});

// Sprint 27-pre.1 Item 2: removed orphan `w: true` door — (1,-6) does not
// have a left exit (no (0,-6) west neighbor wired), so the door carved a
// dead-end alcove at cols 0-1 rows 4-6. Without `w`, the west wall is
// solid the whole way down. (Per the brief: close the border when no
// destination screen exists.)
const d1_boomerang = dungeonRoom({ s: true, eLocked: true, w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// Sprint 9 Item 3: north door is now a RED door (was nLocked=regular).
// Player must visit the (-2,-5) old man for the red key before reaching
// Aquamentus. Use n:true to carve the doorway, then overwrite the outer
// row with RD tiles. Inner row stays floor (entry path).
const d1_wallmaster = dungeonRoom({ w: true, n: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

const d1_boss = dungeonRoom({ s: true, e: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

const d1_triforce = dungeonRoom({ w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// ===========================================================================================
// DUNGEON 2 "THE MOON" — Sprint 28.9.4 pacing rebuild + 28.9.5 hotfix. 13 rooms:
//   - 7 spine rooms (0,-10) → (0,-16): entrance, spine-key, regular-locked,
//     mid-combat, RED-locked (bullseye blocks the door), Dodongo, triforce
//   - 3 west-wing rooms (-1,-11)..(-1,-13): COMPASS, corridor, BOW + red_key
//   - 3 east-wing rooms (1,-11)..(1,-13): MAP, combat + bombable wall, rupee cache
// Bow chain (28.9.5): kid takes bow at (-1,-13) → red_key drops same room
//   (gated on hasBow) → kid heads to (0,-14), shoots the bullseye blocking
//   the red door → red_key opens RED door → Dodongo at (0,-15) → triforce.
// Gate: triforcePieces[0] AND 50 rupees (enforced in engine.ts); signature item: Bow.
// Boss: Dodongo. Triforce index awarded: 1.
// Pre-rebuild D2 (12 rooms, but a different mix) is documented in
// `D2_OLD_INVENTORY.md` at the project root. Pacing problems addressed:
//   - Linear spine: rebuild gives kid real left/right decisions.
//   - Items clustered: map east, compass west, bow + red_key west, no item
//     is on the central path.
//   - East wing was no-thank-you combat: rebuilt as map → combat → rupee cache.
//   - Two wallmaster rooms: rebuild has zero wallmasters in D2.
// ===========================================================================================

const d2_entrance = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

// Spine R1 (0,-11): adds w: true (compass-wing entry) on top of the
// existing n+s+e layout. The kid now has 3 directions out of (0,-11):
// north up the spine, east to the map room, west to the compass.
const d2_r1 = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// Map room (1,-11): adds n: true so the kid can press north into the
// bullseye chamber after grabbing the map.
const d2_r2_map = dungeonRoom({ w: true, n: true }, (t) => {
  t[4][7] = X; t[4][8] = X;
  t[6][7] = X; t[6][8] = X;
});

// Spine R3 (0,-12): regular-locked door north, kid uses the spine key
// from (0,-11) to open it. No west exit anymore (compass is now in the
// west wing one screen south). Pure spine combat room.
const d2_r3 = dungeonRoom({ nLocked: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

// West-wing corridor at (-1,-12): connects compass (-1,-11) south to bow
// (-1,-13) north. Was an east-only blade-trap dead end pre-rebuild.
const d2_r4 = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// Spine R5 (0,-13): pure n+s spine combat room. Sprint 22 Item 11's east
// detour to (1,-13) is gone — the wallmaster room has been deleted.
const d2_r5 = dungeonRoom({ n: true, s: true }, (t) => {
  t[4][5] = X; t[4][10] = X;
  t[6][5] = X; t[6][10] = X;
});

// East-wing combat chamber (1,-12). Replaces the Sprint-22 east_wing_1
// wizzrobe dead-end. South door back to the map room; north passage has a
// bombable-wall pair at row 1 cols 7-8 (one tile inside the carved door)
// that opens the way north into the rupee cache at (1,-13). `n: true`
// carves the door at row 0 + row 1, the template then overwrites row 1
// with bombable_wall (B) so the kid hits the wall before reaching the
// scroll edge. Row 1 is used (not row 0) because the buildWorldMap
// post-process at end-of-file rewrites edge-row solid tiles to grass for
// all rooms with reciprocal scroll exits — placing B at row 1 keeps the
// barrier intact while still leaving row 0 walkable post-bomb.
// Combat: 2 darknut, no wallmaster.
const d2_east_wing_combat = dungeonRoom({ n: true, s: true }, (t) => {
  t[1][7] = B; t[1][8] = B;
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// Compass chamber (-1,-11). NEW post-rebuild — east into the spine, north
// into the wing corridor. Carries the COMPASS item.
const d2_compass = dungeonRoom({ e: true, n: true }, (t) => {
  t[3][7] = X; t[3][8] = X;
  t[7][7] = X; t[7][8] = X;
});

// Spine R6 — formerly the COMPASS room; post-rebuild is the RED-DOOR
// room. North wall is the red door (consumed by hasRedKey → drops to
// floor 6). Compass is gone from this room (moved to the west wing).
// No west exit anymore — west wing is reached from (0,-11), not here.
const d2_r6_red_door = dungeonRoom({ n: true, s: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
  t[3][7] = X; t[3][8] = X;
  t[7][7] = X; t[7][8] = X;
});

// Bow chamber — moved from (-1,-14) to (-1,-13) post-rebuild. Single south
// door (kid backtracks to compass and east to spine). NPC handoff for the
// bow lives here; no enemies. Red_key drop is no longer here — it's gated
// by the bullseye in (1,-12) east wing.
const d2_r7_bow = dungeonRoom({ s: true }, (t) => {
  t[4][7] = X; t[4][8] = X;
  t[6][7] = X; t[6][8] = X;
});

const d2_r8_boss = dungeonRoom({ nLocked: true, s: true }, (t) => {
  // Boss arena — open floor, no internal pillars so Dodongo can patrol freely
});

const d2_r9_triforce = dungeonRoom({ s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

// ===========================================================================================
// DUNGEON 3 "THE MANJI" — 14 rooms on the y=-18..-25 spine + horizontal arms.
// Gate: triforcePieces[1] AND 50 rupees (enforced in engine.ts).
// Boss: Manhandla (placeholder for Sprint 15a — Sprint 15b adds the boss
//   sprite + behaviour; the boss room is empty and has a temporary stairs
//   warp so the player can leave without softlocking).
// Canon enemy substitutions: Vires→Stalfos (humanoid), Zols→Gel (slime),
// Bubbles→Keese (small flying nuisance). Documented in SESSION_REPORT.
// ===========================================================================================

const d3_entrance = dungeonRoom({ n: true, s: true }, (t) => {
  // Entrance hub — stairs at the south exit warp back to (-3,5) overworld.
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  t[9][7] = ST; t[9][8] = ST;
  t[10][7] = ST; t[10][8] = ST;
});

const d3_approach1 = dungeonRoom({ n: true, s: true }, (t) => {
  t[5][5] = X; t[5][10] = X;
});

const d3_compass = dungeonRoom({ n: true, s: true }, (t) => {
  // Compass chamber — open floor with a small pedestal pattern.
  t[4][7] = X; t[4][8] = X;
  t[6][7] = X; t[6][8] = X;
});

const d3_center_hub = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  // Four-way center.
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

const d3_west_key = dungeonRoom({ e: true }, (t) => {
  // West wing key room (Vires substitution → Stalfos).
  t[4][5] = X; t[4][10] = X;
  t[6][5] = X; t[6][10] = X;
  // Sprint 18 Stream 5: NE bombable alcove. Walls enclose rows 2-3 cols
  // 12-13; bombable entry at t[3][11]. Reward placed in registration.
  t[4][12] = X; t[4][13] = X; // south wall of alcove
  t[2][11] = X;               // top-west corner of alcove
  t[3][11] = B;               // BOMBABLE entry (visible cracks)
});

const d3_east_map = dungeonRoom({ w: true }, (t) => {
  // East wing map room (Bubbles substitution → Keese).
  t[4][7] = X; t[4][8] = X;
  t[6][7] = X; t[6][8] = X;
  // Sprint 18 Stream 5: SE bombable alcove. Walls enclose rows 7-8 cols
  // 12-13; bombable entry at t[7][11]. Reward placed in registration.
  t[6][12] = X; t[6][13] = X; // north wall of alcove
  t[8][11] = X;               // bottom-west corner of alcove
  t[7][11] = B;               // BOMBABLE entry
});

const d3_approach2 = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][3] = X; t[3][12] = X;
  t[7][3] = X; t[7][12] = X;
});

const d3_top_hub = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  // Top-arm four-way.
  t[4][4] = X; t[4][11] = X;
  t[6][4] = X; t[6][11] = X;
});

const d3_top_w_inner = dungeonRoom({ e: true, w: true }, (t) => {
  // Wallmaster room — open floor.
});

const d3_top_w_outer = dungeonRoom({ e: true }, (t) => {
  // Far-west key room.
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
  // Sprint 18 Stream 5: SW bombable alcove. Walls enclose rows 7-8 cols
  // 2-3; bombable entry at t[7][4]. Reward placed in registration.
  t[6][2] = X; t[6][3] = X;   // north wall of alcove
  t[8][4] = X;                // bottom-east corner of alcove
  t[7][4] = B;                // BOMBABLE entry
});

const d3_top_e_inner = dungeonRoom({ e: true, w: true }, (t) => {
  // Darknut room.
});

const d3_top_e_outer = dungeonRoom({ w: true }, (t) => {
  // Far-east key room.
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// Sprint 16 Item 3: north door is now a RED door (was nLocked=regular). The
// kid must visit the raft NPC at (2,-23) and pick up the red_key dropped
// here on the way to Manhandla. Use n:true to carve the doorway then
// overwrite the outer row with RD tiles.
const d3_pre_boss = dungeonRoom({ n: true, s: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
  t[5][4] = X; t[5][11] = X;
});

// Sprint 28.7 Item 15: D3 boss arena gates the fairy-bottle hidden room
// (1, -25) with a 3-cell HORIZONTAL multi-hit bombable corridor at row 5
// cols 13-15. The kid must bomb each cell in sequence as they advance
// east — bomb at col 12 only reaches col 13 (within 32px), bomb at col
// 13 only reaches col 14, etc. The earlier vertical 3-stack at col 14
// rows 4-6 (Sprint 28.6 layout) was breakable in 2 bombs because the
// warp tile coincided with the middle MHB cell.
// Bug B: hidden room is now an adjacent-screen normal scroll exit (1,
// -25), not a warp interior. Bug A: 3 bombs strictly required.
// Rows 4 and 6 of cols 14-15 are re-sealed as walls so the kid can
// only enter the east corridor at row 5.
const MHB = 24; // multi_hit_bombable_block
const d3_boss = dungeonRoom({ s: true, e: true }, (t) => {
  t[4][14] = X; t[4][15] = X;
  t[5][13] = MHB as TileType;
  t[5][14] = MHB as TileType;
  t[5][15] = MHB as TileType;
  t[6][14] = X; t[6][15] = X;
});

// ===========================================================================================
// DUNGEON 4 "THE SNAKE" — 9 rooms on the y=-28..-34 spine + 2 east/west wings.
// Gate: triforcePieces[2] (Manji from D3) AND 50 rupees (enforced in engine.ts).
// Boss: Gleeok (placeholder for Sprint 23a — Sprint 23b adds the boss sprite +
//   behaviour and the triforce piece). Boss room currently has a temporary
//   stairs warp so the player can leave without softlocking.
// Canon enemy substitutions (extending the Sprint 15a list):
//   Vire    → Stalfos  (humanoid)
//   Like-Like → Wallmaster (grabby; closest existing analog)
//   Wizzrobe Blue → Wizzrobe (ranged warper)
//   Zol     → Gel
//   Bubble  → Keese
// Stepladder NPC + gated red_key live in the center hub (0,-31).
// Sprint 28.9.7: the (0,-32) water-bridge mechanic was removed — that
// room is now a plain combat room. Stepladder remains a D4 reward but
// has no required dungeon use here.
// ===========================================================================================

const d4_entrance = dungeonRoom({ n: true, s: true }, (t) => {
  // Entrance hub — stairs at the south exit warp back to (0,5) overworld.
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  t[9][7] = ST; t[9][8] = ST;
  t[10][7] = ST; t[10][8] = ST;
});

const d4_approach1_map = dungeonRoom({ n: true, s: true }, (t) => {
  // Approach with map. Map is closer to the entrance than the compass
  // (Sprint 22 Item 12 rule); compass lives one room north.
  t[5][5] = X; t[5][10] = X;
});

const d4_compass_key = dungeonRoom({ nLocked: true, s: true }, (t) => {
  // Compass + the lone key. The locked door north consumes the key on the
  // way to the hub (Sprint 22 Item 13 rule: locked_doors + 0 keys spare = 1
  // total key in this dungeon — kid arrives at the boss with 0 keys spare).
  t[4][7] = X; t[4][8] = X;
  t[6][7] = X; t[6][8] = X;
});

const d4_hub = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  // Center hub. Stepladder NPC + gated red_key live here. Wallmasters
  // (Like-Like sub) stalk the corners.
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

// Sprint 23a Item 5: heart container alcove. SW bombable wall echoing the
// Sprint 18 Stream 5 D3 d3_top_w_outer pattern — kid enters via the EAST
// door, fights west across the room, bombs the alcove entry, and the
// heart container sits inside the now-extended SW alcove.
//
// Sprint 28.4 Item 4: bomb-drop placement fix. Pre-fix the bombable entry
// sat at t[7][4] (col 4, row 7) but the kid's natural east-to-west path
// runs along row 5 (the e-door midline). A bomb dropped at ~(5, 5) was
// sqrt(16² + 32²) ≈ 35.8 px from the (4, 7) bombable center — outside
// the 32-px destruction radius — so the wall refused to break. Same
// failure mode and fix pattern as Sprint 28.1's d1_blade_trap brick
// shift. Bombable moved up to t[5][4]; t[6..7][4] now seal the alcove's
// east edge, and t[4][2..4] form the new alcove top so the row-4 bypass
// stays closed. Heart container coord (col 2, row 7) is unchanged.
const d4_heart_alcove = dungeonRoom({ e: true }, (t) => {
  t[4][7] = X; t[4][8] = X;
  t[6][7] = X; t[6][8] = X;
  // SW bombable alcove. Walls enclose cols 2-3 rows 5-8; bombable
  // entry at t[5][4] (kid's natural row-5 bomb-drop tile).
  t[4][2] = X; t[4][3] = X; t[4][4] = X;  // alcove top wall (row 4)
  t[5][4] = B;                            // BOMBABLE entry (visible cracks)
  t[6][4] = X;                            // alcove east wall row 6
  t[7][4] = X;                            // alcove east wall row 7
  t[8][4] = X;                            // alcove SE corner (unchanged)
});

const d4_east_wing = dungeonRoom({ w: true }, (t) => {
  // East wing — Vires (Stalfos sub) + a bonus heart drop.
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// Sprint 28.9.7 hotfix: water strip removed. The stepladder bridge across
// row 5 was unreliable in playtest (the kid couldn't cross even with
// hasStepladder=true, despite Sprint 28.9.3 wall-to-wall + Sprint 28.9.6
// diagnosis attempts). Room is now a plain combat room. Stepladder is
// retained as a D4 reward inventory item but no longer has a required
// use here; it remains usable wherever canTraverseWaterTile applies.
const d4_water_bridge = dungeonRoom({ n: true, s: true }, () => {});

const d4_pre_boss = dungeonRoom({ n: true, s: true }, (t) => {
  // Pre-boss approach. North door is RED (Sprint 16 unified rule) — the kid
  // must collect the gated red_key in the hub (after taking the stepladder
  // NPC handoff) and bring it here.
  t[0][7] = RD; t[0][8] = RD;
  t[5][4] = X; t[5][11] = X;
});

const d4_boss = dungeonRoom({ s: true }, (_t) => {
  // Boss arena — Sprint 23b Items 1+2 replaced the placeholder stairs warp
  // with the live Gleeok boss + triforce-on-defeat. Open floor for body +
  // 4 splayed heads; only south door (back to pre-boss) remains. Heads
  // bob and project boss_fireball (gleeok variant); kid leaves via the
  // triforce-pickup fanfare warp (engine.ts case 'triforce', sc.y=-34).
});

// ===========================================================================================
// DUNGEON 5 "THE LIZARD" — Sprint 30 (full rebuild from Sprint 25 stubs).
// y range: -35..-46. 12 rooms total. 10 spine + 2 wings (map / compass).
// Gate: triforcePieces[3] (D4 Snake) AND 50r toll on entry, honoring 5-min pass.
// Boss: Gohma at (0,-46). 4 HP. Eye-only-vulnerable to ARROWS while open.
//
// Layout:
//                                (0,-46) GOHMA boss
//                                       |
//                                (0,-45) pre-boss (RED door north)
//                                       |
//                                (0,-44) deep approach (rupees + hard darknut/lynel)
//                                       |
//                                (0,-41) bombable wall #2 + heart dead-end alcove
//                                       |   ── non-adjacent jump (-41 ⇄ -44)
//                                (0,-40) bombable wall #1 (north blocking)
//                                       |
//                                (0,-39) bullseye gate + red_key NPC
//                                       |
//                                (0,-38) keyed door (north)
//                                       |
//                  (-1,-37)──(0,-37) hub──(1,-37)
//                   MAP wing    |        COMPASS wing
//                                       |
//                                (0,-36) corridor
//                                       |
//                                (0,-35) entrance + south warp to overworld (-4,-1)
//
// Note (0,-42) and (0,-43) are intentionally absent — (0,-41) → (0,-44) is a
// non-adjacent scroll. The bombable wall in (0,-41) gates the jump narratively.
// ===========================================================================================

// (0,-35) Entrance. ST tiles at row 9-10 cols 7-8 = stairs warp out to overworld.
const d5_entrance = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  t[9][7] = ST; t[9][8] = ST;
  t[10][7] = ST; t[10][8] = ST;
});

// (0,-36) Bombable wall #1 — interior chokepoint. Row 2 spans the
// playable width as an internal wall with a 2-tile bombable in the
// middle (cols 7-8). Kid coming from the south door at row 10 walks N
// up cols 7-8, hits the bombable at row 2, bombs to continue. The
// internal-wall pattern is required because the buildWorldMap post-
// process forces walkable tiles on scroll-edge cells (row 0/10 cols
// 7-8) — placing bombable walls AT the doorway gets clobbered there.
const d5_bombable_1 = dungeonRoom({ n: true, s: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = B; t[2][8] = B;
});

// (0,-37) Hub — 4 exits. North spine + east/west wings (map/compass).
const d5_hub = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

// (-1,-37) MAP wing — west dead-end. Single east exit.
const d5_map_wing = dungeonRoom({ e: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (1,-37) COMPASS wing — east dead-end. Single west exit.
const d5_compass_wing = dungeonRoom({ w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (0,-38) Keyed door room — interior locked-door chokepoint at row 2
// cols 7-8 (post-process forces row 0 walkable, so the locked door
// has to be off the edge). Kid uses 1 key to flood-fill open the L
// tiles via the engine's locked-door logic.
const d5_keyed_door = dungeonRoom({ n: true, s: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = L; t[2][8] = L;
});

// (0,-39) Bullseye gate + red_key NPC. North scroll BLOCKED by a bullseye
// tile (BE = 25) on row 1 col 7 sitting in the doorway. Kid shoots with bow
// to clear, mutates to floor and persists via recordTileMutation. The RED
// door at the boss approach is gated by THIS NPC's red_key drop.
const d5_redkey_npc = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  // bullseye tile written post-makeRoom in rooms.set
});

// (0,-40) Bombable wall #2 — interior chokepoint at row 2 cols 7-8,
// same pattern as d5_bombable_1.
const d5_bombable_2 = dungeonRoom({ n: true, s: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = B; t[2][8] = B;
});

// (0,-41) Heart dead-end alcove + onward. North scroll connects to (0,-44)
// via a non-adjacent jump (the spine "fast-forwards" two screens here so
// the dungeon stays at 12 rooms).
const d5_alcove_jump = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (0,-44) Deep approach — rupee cluster with hard darknut + lynel guards.
const d5_deep = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

// (0,-45) Pre-boss — RED door north (consumes red_key from (0,-39) NPC).
const d5_pre_boss = dungeonRoom({ n: true, s: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
  t[5][4] = X; t[5][11] = X;
});

// (0,-46) Gohma boss arena.
const d5_boss = dungeonRoom({ s: true }, (_t) => {
  // Open floor — Gohma patrols horizontally; kid needs space to dodge contact.
});

// ===========================================================================================
// DUNGEON 6 "THE DRAGON" — Sprint 31.
// 12-room branched maze occupying y=-61..-72. Sprint 30 emptied the old D6
// territory (-41..-46) into the rebuilt D5; Sprint 31 plants the new D6
// south of the existing D7 (-47..-54) and D8 (-55..-60) bands so neither
// is disturbed.
//
// Critical path:
//   (0,-61) entrance → (0,-62) approach (key drops) → (0,-63) keyed door
//   (interior chokepoint, opens N) → (0,-64) bombable wall #1 (north
//   blocked until bombed) → (0,-65) bullseye gate + old man (BE blocks
//   north; old_man hands red_key once kid hasBow) → (0,-66) bombable
//   wall #2 → (0,-71) pre-boss (red door north) → (0,-72) Lanmola.
// Wings:
//   (-1,-63) map wing, (1,-63) compass wing — off the keyed-door junction.
//   (-1,-65) rupee dead-end, (1,-65) heart dead-end — off the BE/OM hub.
// Spine "fast-forwards" 5 screens between (0,-66) and (0,-71) — same
// non-adjacent-jump trick as d5_alcove_jump so the dungeon stays at 12
// rooms while still landing the boss at the brief-locked (0,-72).
//
// Gate: triforcePieces[4] (D5 Lizard / Gohma) AND 50r toll on entry.
// Boss: Lanmola — fast segmented worm. 8 HP, sword-vulnerable always
//   (no eye-cycle / no head gating). Pure dodge-and-hit; NO projectiles.
//   Contact = 2 HP since fast. Brief stun (15 frames) + direction reverse
//   on hit. Sprint 31 re-wires the dormant Sprint 30 AI per the new spec.
// ===========================================================================================

const d6_entrance = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  t[9][7] = ST; t[9][8] = ST;
  t[10][7] = ST; t[10][8] = ST;
});

// (0,-62) Approach — drops the floor `key` consumed at (0,-63).
const d6_approach = dungeonRoom({ n: true, s: true }, (t) => {
  t[5][5] = X; t[5][10] = X;
});

// (0,-63) Keyed-door junction — interior locked door at row 2 cols 7-8
// (off the top edge so buildWorldMap's post-process can't clobber the
// solid; same rule Sprint 30 spelled out for d5_keyed_door). East/west
// exits to map + compass wings; north exit consumes 1 key.
const d6_keyed_door = dungeonRoom({ nLocked: true, s: true, e: true, w: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = L; t[2][8] = L;
});

// (-1,-63) MAP wing — west dead-end. Single east exit.
const d6_map_wing = dungeonRoom({ e: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (1,-63) COMPASS wing — east dead-end. Single west exit.
const d6_compass_wing = dungeonRoom({ w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (0,-64) Bombable wall #1 — interior wall at row 2 cols 7-8 with a
// 2-tile bombable. Same internal-wall pattern as d5_bombable_1 (scroll-
// edge tiles get cleared by the post-process so bombables sit interior).
const d6_bombable_1 = dungeonRoom({ n: true, s: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = B; t[2][8] = B;
});

// (0,-65) Bullseye gate + old man red_key NPC — combined like
// d5_redkey_npc. Bullseye tiles (BE = 25) on row 1 cols 7-8 sit in the
// north doorway; kid shoots the bow to clear (engine arrow-on-bullseye
// path mutates BE → floor and persists via recordTileMutation). The
// old_man's red_key is gated on hasBow so the bullseye must already be
// shot when the key is collectible — same ordering trick as D5. East
// and west exits to the heart + rupee dead-ends.
const d6_bullseye_oldman = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  // bullseye tiles written post-makeRoom in rooms.set
});

// (1,-65) HEART dead-end — east reward room. 2 darknuts + 1 goriya
// guard a single floor heart. Single west exit only.
const d6_heart_alcove = dungeonRoom({ w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (-1,-65) RUPEE dead-end — west reward room. Wizzrobe + goriya guard
// a 3-piece rupee cluster (2 blue + 1 red = 30r). Single east exit.
const d6_rupee_alcove = dungeonRoom({ e: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (0,-66) Bombable wall #2 — same interior-wall + bombable pattern as
// (0,-64). North scroll on this room is the non-adjacent jump to
// (0,-71) — narratively the kid descends a long staircase past 4
// "empty" screens. Engine supports arbitrary {screenX, screenY} on
// exits so the spine bridges the gap cleanly.
const d6_bombable_2 = dungeonRoom({ n: true, s: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = B; t[2][8] = B;
});

// (0,-71) Pre-boss — RED door north consumes red_key from (0,-65) NPC.
const d6_pre_boss = dungeonRoom({ n: true, s: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
  t[5][4] = X; t[5][11] = X;
});

// (0,-72) Lanmola boss arena. Open floor — Lanmola is a fast erratic
// mover that bounces off walls; the kid needs the full screen to dodge.
const d6_boss = dungeonRoom({ s: true }, (_t) => {
  // Open floor — Lanmola roams unpredictably; no pillars to corner the kid.
});

// ===========================================================================================
// DUNGEON 7 "THE DEMON" — Sprint 32 full rebuild.
// 12-room branched-with-purpose maze in y=-47..-54 (entrance unchanged at
// (0,-47); boss unchanged at (0,-54) so the cave-mouth + dungeonEntranceFor
// + roomToDungeon + RED_DOOR_TO_DUNGEON wiring all stay valid). Replaces
// the Sprint 25 8-room linear spine that violated the post-Sprint-30 rules
// (wallmasters at (0,-51), un-gated red_key, map+compass on spine, no
// branching, no puzzle primitives).
//
// Critical path:
//   (0,-47) entrance → (0,-48) approach → (0,-49) bombable_1 + map/rupee
//   junction → (0,-50) keyed door (interior chokepoint) → (0,-51) bullseye
//   gate + old_man red_key NPC + compass/heart junction → (0,-52)
//   bombable_2 → (0,-53) pre-boss (RED door north) → (0,-54) Patra.
// Wings:
//   (-1,-49) MAP wing, (1,-49) RUPEE-cluster dead-end — both off the
//   bombable_1 junction so the map detour and rupee detour are gated by
//   "kid found map/rupees by exploring" rather than "kid bombed a wall".
//   (-1,-51) COMPASS wing, (1,-51) HEART dead-end — both off the
//   bullseye+OM junction, post-keyed-door so the kid has spent a key by
//   the time they reach the wing forks.
//
// Gate: triforcePieces[5] (D6 Dragon — Lanmola kill) AND 50r toll on entry.
// Boss: Patra — multi-eye floating boss. 3 heads × 8 HP (24 total) using
//   the same heads[] structure as Manhandla/Gleeok. Body drifts; heads
//   independently fire boss_fireballs at the player. Damage routes through
//   damageManhandlaHead — body is invulnerable, only heads can be hit.
//   AI fully wired in engine.ts:3272 (drift + per-head fire timers + per-
//   head contact damage); Sprint 32 makes ZERO changes to Patra AI.
// ===========================================================================================

// (0,-47) entrance. South-warp tiles cols 7-8 rows 9-10 → (-4, 5) cave-mouth.
const d7_entrance = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  t[9][7] = ST; t[9][8] = ST;
  t[10][7] = ST; t[10][8] = ST;
});

// (0,-48) approach — light combat lobby. Pure transit.
const d7_approach = dungeonRoom({ n: true, s: true }, (t) => {
  t[5][5] = X; t[5][10] = X;
});

// (0,-49) bombable wall #1 + map/rupee junction. Interior wall row 2
// cols 2-13 with a 2-tile bombable at cols 7-8 (same pattern as
// d5_bombable_1 / d6_bombable_1) blocks NORTH transit until bombed; east
// + west exits to map and rupee wings remain free so the kid can map the
// dungeon and grab the rupee reward before committing a bomb.
const d7_bombable_1 = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = B; t[2][8] = B;
});

// (-1,-49) MAP wing — west dead-end. Single east exit. Hard combat
// (darknut + wizzrobe) guards the map drop.
const d7_map_wing = dungeonRoom({ e: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (1,-49) RUPEE cluster dead-end — east reward room. 2 blue + 1 red rupee
// (≈30r), single west exit only.
const d7_rupee_alcove = dungeonRoom({ w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (0,-50) keyed-door chokepoint. Interior locked door at row 2 cols 7-8
// (off the scroll-edge so buildWorldMap's post-process doesn't clobber
// the L solid; same caveat called out in d5_keyed_door / d6_keyed_door).
// The floor `key` consumed here drops in the (0,-48) approach.
const d7_keyed_door = dungeonRoom({ n: true, s: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = L; t[2][8] = L;
});

// (0,-51) bullseye gate + old_man red_key NPC + compass/heart junction.
// Four bullseye tiles (BE = 25) form a ring around the red_key wall
// pillar at (col=11, row=7) — same Sprint-28.9.10 wall-pillar geometry
// as D5/D6. The kid must shoot all four BE tiles with the bow before
// they can reach the red_key tile. East/west exits to compass + heart
// wings; the spine continues north into bombable wall #2.
const d7_bullseye_oldman = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  // Bullseye ring tiles written post-makeRoom in rooms.set so the BE
  // ring is computed on the materialized 11×16 tile grid, not the raw
  // dungeonRoom template (matches D5/D6 pattern).
});

// (-1,-51) COMPASS wing — west dead-end. Single east exit.
const d7_compass_wing = dungeonRoom({ e: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (1,-51) HEART dead-end — east reward room. Single floor heart pickup
// (NOT heart container — heart container audit deferred per spec).
const d7_heart_alcove = dungeonRoom({ w: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// (0,-52) bombable wall #2 — second interior wall row 2 cols 7-8 with a
// 2-tile bombable at cols 7-8. Same pattern as d7_bombable_1 / d5_bombable_2
// / d6_bombable_2; gates the boss approach with a second bomb expense so
// the kid arrives at the pre-boss with depleted bombs.
const d7_bombable_2 = dungeonRoom({ n: true, s: true }, (t) => {
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = B; t[2][8] = B;
});

// (0,-53) pre-boss — RED door north (consumes red_key from (0,-51) NPC).
// Heavy boss-approach guard placed in the rooms.set call. North wall at
// row 0 cols 7-8 carries the RD tiles; these are the canonical D7 red
// door coords for RED_DOOR_TO_DUNGEON.
const d7_pre_boss = dungeonRoom({ n: true, s: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
  t[5][4] = X; t[5][11] = X;
});

// (0,-54) Patra boss arena. Open floor — Patra's body drifts a 32×32 box
// with three orbiting heads; the kid needs space to dodge per-head
// boss_fireball volleys.
const d7_boss = dungeonRoom({ s: true }, (_t) => {
  // Open floor — Patra needs open arena for body drift + head fire fans.
});

// ===========================================================================================
// DUNGEON 8 "THE LION" — Sprint 26 Item 1.
// Spine: (0,-55) entrance → (0,-60) boss with hub wings at (-1,-58)/(1,-58).
// Gate: triforcePieces[6] (D7 Demon) AND 50r toll on entry.
// Boss: Lion — pacing predator. Stalks for ~100 frames then dashes in a fixed
//   cardinal toward the player at 3 px/frame for ~50 frames; periodically lets
//   loose a 3-fireball roar fan. 14 HP, always vulnerable to sword/arrow/bomb.
//   Contact = 2 HP (charging mass).
// ===========================================================================================

const d8_entrance = dungeonRoom({ n: true, s: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
  t[9][7] = ST; t[9][8] = ST;
  t[10][7] = ST; t[10][8] = ST;
});

// Sprint 32 B3: spine bombable wall added to d8_approach. Interior wall
// row 2 cols 2-13 with a 2-tile bombable at cols 7-8 (same pattern as
// d5_bombable_1 / d6_bombable_1 / d7_bombable_1). Blocks NORTH transit
// until bombed; the spec asked for a bombable on D8's spine where the
// kid currently walks straight through, and (0,-56) is the natural
// chokepoint since (0,-57)+(0,-58) carry the keyed door + bullseye gate
// puzzles already.
const d8_approach = dungeonRoom({ n: true, s: true }, (t) => {
  t[5][5] = X; t[5][10] = X;
  for (let c = 2; c <= 13; c++) t[2][c] = X;
  t[2][7] = B; t[2][8] = B;
});

const d8_compass = dungeonRoom({ nLocked: true, s: true }, (t) => {
  t[3][5] = X; t[3][10] = X;
  t[7][5] = X; t[7][10] = X;
});

// Sprint 32 B1: red_key wall pillar at (col=11, row=7) — matches the
// D5/D6/D7 wall-pillar geometry so the bullseye ring (added in the
// rooms.set call) gates the pickup the same way. The pre-Sprint-32
// red_key sat on floor at (col=7, row=7) un-gated.
const d8_hub = dungeonRoom({ n: true, s: true, e: true, w: true }, (t) => {
  t[2][7] = X; t[2][8] = X;
  t[8][7] = X; t[8][8] = X;
  t[7][11] = X;
});

const d8_west = dungeonRoom({ e: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

const d8_east = dungeonRoom({ w: true }, (t) => {
  t[3][4] = X; t[3][11] = X;
  t[7][4] = X; t[7][11] = X;
});

const d8_pre_boss = dungeonRoom({ n: true, s: true }, (t) => {
  t[0][7] = RD; t[0][8] = RD;
  t[3][7] = X; t[3][8] = X;
  t[7][7] = X; t[7][8] = X;
});

const d8_boss = dungeonRoom({ s: true }, (_t) => {
  // Boss arena — Lion needs open floor for stalk + charge dashes.
});

// Sprint 33 Item 9: bombable rupee cache rooms (one per dungeon D1-D8).
// Pure reward — no enemies, single exit back through the broken bombable
// wall. Two templates depending on the parent dead-end direction:
//   - d33_cache_e: cache east of parent (cache exits east)  — used by D1
//     where the cache sits NORTH of (-1,-8). Wait, d33_cache_s is for the
//     cache that exits SOUTH back to a parent below it; d33_cache_e is
//     for the cache that exits EAST back to a parent east of it.
const d33_cache_e = dungeonRoom({ e: true }, () => {});
const d33_cache_s = dungeonRoom({ s: true }, () => {});

// ===========================================================================================
// DUNGEON ENTRANCE CAVE INTERIORS — for future dungeons 2-9
// Using y=100+ to avoid coordinate conflicts with dungeon 1 rooms
// ===========================================================================================

const dungeon_entrance_interior: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,ST,ST,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,ST,ST,X,X,X,X,X,X,X],
];

// Potion shop interior
const screen_potion_shop: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,ST,ST,X,X,X,X,X,X,X],
];

// Sprint 3: school interior — bright, classroom-y. Tile 8 (stairs) at the bottom
// is the exit warp back to the overworld.
const screen_school_interior: number[][] = [
  [X,X,X,X,X,X,X,X,X,X,X,X,X,X,X,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,F,F,F,F,F,F,F,F,F,F,F,F,F,F,X],
  [X,X,X,X,X,X,X,ST,ST,X,X,X,X,X,X,X],
];

// ===========================================================================================
// Sprint 22 Item 16/19: puzzle-box entrance cluster. Each of the 9 overworld
// puzzle-warp screens shows a 3×3 block cluster centered on the warp tile —
// 4 GREEN decorative blocks at the diagonals, 4 RED decoratives on the
// midpoints, and a BLUE bombable wall at the center. The kid bombs the
// blue block to expose the warp tile underneath. Spacing is 2 (one empty
// tile between every adjacent pair). Cells that would land on water (tile
// 2) are skipped per the spec.
// ===========================================================================================
function overlayPuzzleEntrance(tiles: number[][], warpCol: number, warpRow: number): void {
  const cells: Array<[number, number, number]> = [
    [-2, -2, GB], [0, -2, RB], [+2, -2, GB],
    [-2,  0, RB], [0,  0, B],  [+2,  0, RB],
    [-2, +2, GB], [0, +2, RB], [+2, +2, GB],
  ];
  for (const [dc, dr, tile] of cells) {
    const c = warpCol + dc;
    const r = warpRow + dr;
    if (r < 0 || r >= tiles.length) continue;
    if (c < 0 || c >= (tiles[r]?.length ?? 0)) continue;
    if (tiles[r][c] === 2) continue;     // skip water (Item 19 rule)
    tiles[r][c] = tile;
  }
}

// Apply the cluster to each of the 9 puzzle-source screen templates. Each
// const is used exactly once (verified at sprint time), so direct mutation
// is safe. Warp coords come from the existing rooms.set warp entries —
// keep them in sync with anything that moves a puzzle warp.
overlayPuzzleEntrance(screen_1_1,   12, 5); // D1 area
overlayPuzzleEntrance(screen_n2_2,  12, 5); // D2 area
overlayPuzzleEntrance(screen_n3_0,   3, 3); // D5 area (off-center warp)
overlayPuzzleEntrance(screen_n3_4,  12, 5); // D3 area
overlayPuzzleEntrance(screen_0_4,   12, 5); // D4 area
overlayPuzzleEntrance(screen_3_2,   12, 5); // D6 area
overlayPuzzleEntrance(screen_n4_4,  12, 5); // D7 area
overlayPuzzleEntrance(screen_3_n1,  12, 5); // D8 area
overlayPuzzleEntrance(screen_1_5,   12, 5); // D9 area

// ===========================================================================================
// BUILD WORLD MAP — assembles all rooms with exits, enemies, items, warps
// ===========================================================================================

export function buildWorldMap(): Map<string, Room> {
  const rooms = new Map<string, Room>();

  // ===== OVERWORLD =====

  // Start screen (0,0) — paths lead in all directions
  // Sprint 28.6: rupee+heart halved (was 2 rupees + 1 heart → 1 rupee, 0 hearts).
  rooms.set('0,0', makeRoom(screen_0_0,
    [],
    [createItem('rupee', 8, 4)],
    { up: { screenX: 0, screenY: -1 }, right: { screenX: 1, screenY: 0 }, left: { screenX: -1, screenY: 0 }, down: { screenX: 0, screenY: 2 } },
    [],
    [{ tileCol: 12, tileRow: 3, targetScreen: { x: 0, y: 1 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Old man cave (0,1) — sword gift (NES: old man flanked by two fires)
  // Sprint 5: exit via warp at the bottom gap (cols 7-8, row 6) so the shared
  // warp-exit logic forces Link to face south and places him one tile south
  // of the cave door on overworld (0,0) at col 12 row 4 (door is row 3).
  rooms.set('0,1', makeRoom(screen_oldman,
    [],
    [createItem('sword', 7, 3)],
    {}, // no edge-transition exit — warp handles it
    [createNPC('old_man', 7, 2, 'IT IS DANGEROUS TO GO ALONE! TAKE THIS.', 'sword'),
     createNPC('fire', 4, 2, ''),
     createNPC('fire', 10, 2, '')],
    [
      { tileCol: 7, tileRow: 6, targetScreen: { x: 0, y: 0 }, spawnX: 12 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 6, targetScreen: { x: 0, y: 0 }, spawnX: 12 * 16, spawnY: 4 * 16 },
    ],
    'cave'
  ));

  // North of start (0,-1) — cave to dungeon 1, exits to NW and NE.
  // Sprint 8 Item 6: math school door removed (schools consolidated near D2).
  rooms.set('0,-1', makeRoom(screen_0_n1,
    [createEnemy('moblin', 4, 5), createEnemy('moblin', 11, 5), createEnemy('leever', 7, 7)],
    [createItem('heart', 7, 6), createItem('fairy', 2, 8)],
    { down: { screenX: 0, screenY: 0 }, left: { screenX: -1, screenY: -1 }, right: { screenX: 1, screenY: -1 } },
    [],
    [
      { tileCol: 7, tileRow: 2, targetScreen: { x: 0, y: -2 }, spawnX: 7 * 16, spawnY: 9 * 16 },
    ]
  ));

  // Sprint 22 Item 8: orphan (0,200) math-school interior REMOVED. Sprint
  // 8 Item 6 consolidated math + spelling schools into (0,202); the
  // (0,200) standalone room sat unreachable with stair-out warps to
  // (0,-1) that no overworld screen pointed at. Engine helpers
  // (isSchoolInterior, isGateableTarget) still defensively treat y=200
  // as a school — harmless since no warp lands there now.

  // East (1,0) — exits to many directions
  rooms.set('1,0', makeRoom(screen_1_0,
    [createEnemy('octorok', 6, 6), createEnemy('keese', 3, 2), createEnemy('keese', 12, 2), createEnemy('leever', 9, 4)],
    // Sprint 6 Item 5: overworld keys removed — key 13,1 replaced with a rupee.
    // Sprint 28.6: rupees halved (was 4 rupees + 1 heart → 2 rupees, 0 hearts).
    [createItem('rupee', 7, 8), createItem('rupee', 13, 1)],
    { left: { screenX: 0, screenY: 0 }, right: { screenX: 2, screenY: 0 }, up: { screenX: 1, screenY: -1 }, down: { screenX: 1, screenY: 1 } }
  ));

  // Far east (2,0) — Lynel guards this area
  rooms.set('2,0', makeRoom(screen_2_0,
    [createEnemy('lynel', 7, 5), createEnemy('stalfos', 4, 3), createEnemy('stalfos', 11, 7)],
    // Sprint 6 Item 5: overworld key at (7,8) replaced with a red rupee.
    // Sprint 28.6: heart removed (was heart + blue_rupee → blue_rupee).
    [createItem('blue_rupee', 7, 8)],
    { left: { screenX: 1, screenY: 0 }, right: { screenX: 3, screenY: 0 }, down: { screenX: 2, screenY: 1 } }
  ));

  // West (-1,0) — exits left to shop
  // Sprint 28.6: ambient overworld fairy at (12,8) removed (Item 3 spec —
  // keep fountains + earned destinations only). Rupees + hearts halved.
  rooms.set('-1,0', makeRoom(screen_n1_0,
    [createEnemy('stalfos', 5, 4), createEnemy('stalfos', 10, 6), createEnemy('keese', 7, 8), createEnemy('keese', 9, 3)],
    [createItem('rupee', 7, 5)],
    // Sprint 28.7 Items 9-11: removed `down: (-1, 1)` exit — south
    // perimeter is sealed (rocks where bombable walls used to be).
    { right: { screenX: 0, screenY: 0 }, left: { screenX: -2, screenY: 1 } },
    [],
    [{ tileCol: 7, tileRow: 2, targetScreen: { x: -2, y: 0 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // South lakeside (0,2) — scenic lake with fairy cave
  // Sprint 28.6: rupees halved (was 2 rupees → 1).
  rooms.set('0,2', makeRoom(screen_0_2,
    [createEnemy('octorok', 3, 3), createEnemy('leever', 12, 3), createEnemy('keese', 10, 1)],
    [createItem('rupee', 2, 2)],
    { up: { screenX: 0, screenY: 0 }, left: { screenX: -1, screenY: 2 }, right: { screenX: 1, screenY: 2 }, down: { screenX: 0, screenY: 4 } },
    [],
    [{ tileCol: 14, tileRow: 7, targetScreen: { x: 0, y: 3 }, spawnX: 7 * 16, spawnY: 9 * 16 }]
  ));

  // Fairy fountain cave
  // Sprint 27-pre.1 Item 9: two bugs fixed.
  //   (1) No heal — the fairies were placed at (7,4) and (8,4), which the
  //       template paints as W (water in the central pond). Water is
  //       binary-impassable per canonical rules, so the kid could never
  //       collide with the fairy items and the case-'fairy' heal branch
  //       in checkItemPickup never fired. Moved them to (5,8) and (10,8) —
  //       plain F (floor) tiles flanking the existing heart at (7,8) so
  //       the heal triggers on a normal southward approach.
  //   (2) Warp loop — the room used a `down: (0,2)` edge exit. The kid
  //       walked off the south edge, landed at p.pos.y=2 (top of (0,2)),
  //       and on some screens the cave-entry warp at (14,7) was close
  //       enough to the kid's path back south to re-fire. Replaced with
  //       explicit warp tiles at cols 7-8 rows 9-10 → (0,2) spawn (7,9)
  //       — south side of (0,2), away from the col-14 cave warp. Kid
  //       lands on plain grass and walks away cleanly.
  rooms.set('0,3', makeRoom(screen_fairy_cave,
    [],
    [createItem('fairy', 5, 8), createItem('fairy', 10, 8)],
    {},
    [],
    [
      { tileCol: 7, tileRow: 9, targetScreen: { x: 0, y: 2 }, spawnX: 7 * 16, spawnY: 9 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: 0, y: 2 }, spawnX: 7 * 16, spawnY: 9 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: 0, y: 2 }, spawnX: 7 * 16, spawnY: 9 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: 0, y: 2 }, spawnX: 7 * 16, spawnY: 9 * 16 },
    ],
    'cave'
  ));

  // Northwest forest maze (-1,-1) — connects to more NW areas
  rooms.set('-1,-1', makeRoom(screen_n1_n1,
    [createEnemy('moblin', 3, 3), createEnemy('moblin', 10, 7), createEnemy('stalfos', 7, 5), createEnemy('keese', 5, 8)],
    // Sprint 6 Item 5: overworld key at (13,5) replaced with a red rupee.
    // Sprint 28.6: rupees+heart halved (was 1 blue + 2 rupees + 1 heart → 1 blue + 1 rupee).
    [createItem('blue_rupee', 13, 5), createItem('rupee', 14, 8)],
    { right: { screenX: 0, screenY: -1 }, down: { screenX: -1, screenY: 0 }, left: { screenX: -2, screenY: -1 } }
  ));

  // Sprint 5 Shop 1 — EARLY SHOP at (-2,0): heart, bomb, arrows. No prerequisites.
  // Hotfix BUG 4: replaced edge `down` exit with stairs+warp so the kid lands
  // ONE TILE SOUTH of the (-1,0) cave entrance (col 7 row 2) instead of being
  // dropped at the top of the screen and then re-triggering the warp on the
  // walk back south. Spawn at (col 7-8, row 3) on (-1,0).
  rooms.set('-2,0', makeRoom(screen_shop,
    [],
    [],
    {},
    // Sprint 18 Stream 2: arrow_bundle slot retired (arrows are now free).
    // Sprint 27.6: removed the buyable 'key' slot (30r) — keys are
    // dungeon loot only now. Replaced the Sprint 22 'small_shield' slot
    // with the new tier-1 wood_shield (30r, breakable). Heart + bomb
    // consumables stay.
    // Sprint 28.6 Item 3: fairy slot (50r) added to early shop. Buy logic
    // in engine.ts handles the bottle-interaction matrix (no bottle →
    // blocked; below-full HP → instant heal; full HP empty bottle →
    // bottle goes to 1; full bottle → blocked).
    [createMerchant(7, 2, "BUY SOMETHIN' WILL YA!", [
      { type: 'heart', cost: 10, sold: false },
      { type: 'bomb_pickup', cost: 20, sold: false },
      { type: 'wood_shield', cost: 30, sold: false },
      { type: 'fairy', cost: 50, sold: false },
    ]),
     createNPC('fire', 3, 2, ''),
     createNPC('fire', 11, 2, '')],
    [
      { tileCol: 7, tileRow: 9,  targetScreen: { x: -1, y: 0 }, spawnX: 7 * 16, spawnY: 3 * 16 },
      { tileCol: 8, tileRow: 9,  targetScreen: { x: -1, y: 0 }, spawnX: 8 * 16, spawnY: 3 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: -1, y: 0 }, spawnX: 7 * 16, spawnY: 3 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -1, y: 0 }, spawnX: 8 * 16, spawnY: 3 * 16 },
    ],
    'cave'
  ));

  // Northeast canyon (1,-1)
  // Sprint 14 Item 2: heart_container relocated to (-3,5) Southern Coast.
  // The early-game pickup near D1 entrance was too generous; (-3,5) is a
  // dead-end coast screen earmarked as raft-locked once D3 ships. Replaced
  // with a blue_rupee here so the screen still has a center reward.
  rooms.set('1,-1', makeRoom(screen_1_n1,
    [createEnemy('lynel', 7, 5), createEnemy('darknut', 4, 3), createEnemy('darknut', 11, 7)],
    // Sprint 28.6: rupees halved (was 3 blue + 1 rupee → 1 blue + 1 rupee).
    // Ambient overworld fairy at (1,8) removed (Item 3 audit — keep fountains).
    [createItem('blue_rupee', 7, 5), createItem('rupee', 12, 9)],
    { left: { screenX: 0, screenY: -1 }, down: { screenX: 1, screenY: 0 }, right: { screenX: 2, screenY: -1 } }
  ));

  // River crossing (-1,1) — bridge over water
  // Sprint 27-pre.2: replaces Sprint 27-pre.1 Item 15. The 27-pre.1 brief
  // mis-parsed the user's "raft" as "rat" and shipped a leever + co-located
  // blue_rupee at (2, 5). Reverted both, then converted (2, 5) and (13, 5)
  // sand peninsulas to dock tiles (DK) and added an auto-pilot pair using
  // the same Sprint 15a pattern as (-3, 5) and (-3, 1). Kid foot-walks from
  // the (-2, 1) entry at col 0 row 5 east to (2, 5), boards the raft, rides
  // east to (13, 5). Disembarks east onto (14, 5) grass and grabs the
  // blue_rupee. Cols 13-15 are foot-isolated from neighbors (right exit
  // reciprocity from (0, 0) is broken pre-existing, so the east shore is
  // unreachable except via the raft) — so the reward at (14, 5) is
  // raft-only access in practice.
  rooms.set('-1,1', makeRoom(screen_n1_1,
    [
      createEnemy('octorok', 2, 1),
      createEnemy('octorok', 13, 1),
      createEnemy('leever', 3, 8),
    ],
    // Sprint 28.6: yellow rupees halved (was 2 → 1) — east shore raft reward
    // (blue_rupee at (14,5)) preserved as raft-only access reward.
    [
      createItem('rupee', 7, 4),
      createItem('blue_rupee', 14, 5),
    ],
    // Sprint 6 Item 9: added reciprocal up exit to -1,0 (previously one-way).
    // Sprint 28.7 Item 9: removed `up: (-1, 0)` exit. The (-1, 0) south
    // perimeter was sealed in Items 10 + 11 (bombable walls → rocks),
    // so this exit had no walkable approach anyway. Removing it
    // formalizes the closure and stops checkScreenTransition from
    // firing on edge-overshoot from the post-process-cleared cols 7-8
    // of row 0 (which would land the kid in unwalkable trees). Other
    // exits unchanged — kid still reaches (-1, 1) via right/left/down.
    { right: { screenX: 0, screenY: 0 }, left: { screenX: -2, screenY: 1 }, down: { screenX: -1, screenY: 2 } },
    [],
    [],
    'overworld',
    [
      { tileCol: 2,  tileRow: 5, rideDir: 'right', endCol: 13, endRow: 5 },
      { tileCol: 13, tileRow: 5, rideDir: 'left',  endCol: 2,  endRow: 5 },
    ],
  ));

  // Desert screen (2,-1) — sandy with cave to desert old man
  rooms.set('2,-1', makeRoom(screen_2_n1,
    [createEnemy('leever', 5, 3), createEnemy('leever', 10, 5), createEnemy('octorok', 8, 8)],
    // Sprint 28.6: rupees halved (was 2 rupees → 1).
    [createItem('rupee', 5, 5)],
    { left: { screenX: 1, screenY: -1 }, right: { screenX: 3, screenY: -1 } },
    [],
    [{ tileCol: 7, tileRow: 7, targetScreen: { x: 0, y: 102 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Desert old man cave interior (0,102) — hint giver
  // Hotfix BUG 4: spawn one tile south of the (2,-1) cave entrance (col 7 row 7)
  // so re-emerging doesn't immediately re-trigger the warp.
  rooms.set('0,102', makeRoom(screen_hidden_cave,
    [],
    // Sprint 28.6: rupees halved (was 2 blue → 1).
    [createItem('blue_rupee', 5, 5)],
    {},
    [createNPC('old_man', 7, 3, 'DODONGO DISLIKES SMOKE.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 2, y: -1 }, spawnX: 7 * 16, spawnY: 8 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 2, y: -1 }, spawnX: 8 * 16, spawnY: 8 * 16 }]
  ));

  // Graveyard (1,1)
  // Sprint 18 Stream 4: cave warp at col 12 row 5 → puzzle room (0, 160)
  // for the D1 area. The kid steps on the existing tile and warps in.
  rooms.set('1,1', makeRoom(screen_1_1,
    [createEnemy('stalfos', 3, 3), createEnemy('stalfos', 12, 3), createEnemy('stalfos', 7, 5), createEnemy('keese', 5, 7), createEnemy('keese', 10, 7)],
    // Sprint 28.6: rupees+heart halved (was 1 rupee + 1 blue + 1 heart → 1 blue).
    [createItem('blue_rupee', 12, 9)],
    { up: { screenX: 1, screenY: 0 }, left: { screenX: 0, screenY: 0 }, right: { screenX: 2, screenY: 1 }, down: { screenX: 1, screenY: 2 } },
    [],
    // Sprint 23c Item 7: spawnY moved row 5 → row 1. The kid was landing on
    // the JD tile inside a sealed cage with no way to reach the outer-area
    // enemies — softlock. Row 1 is open floor in every puzzle layout, so the
    // kid arrives at the top of the room with combat access. setupPuzzleBox
    // also carves a vertical corridor (rows 3-4 cols 7-8) so the kid can walk
    // back to the JD post-clear.
    [{ tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 160 }, spawnX: 7 * 16, spawnY: 1 * 16 }]
  ));

  // Mountain pass (1,2) — south of graveyard, hidden cave
  rooms.set('1,2', makeRoom(screen_1_2,
    [createEnemy('moblin', 5, 3), createEnemy('moblin', 10, 6), createEnemy('darknut', 7, 5)],
    // Sprint 28.6: heart removed (was 1 blue + 1 heart → 1 blue).
    [createItem('blue_rupee', 7, 4)],
    // Sprint 6 Item 9: added reciprocal left exit to 0,2 (previously one-way).
    { up: { screenX: 1, screenY: 1 }, left: { screenX: 0, screenY: 2 }, right: { screenX: 2, screenY: 2 }, down: { screenX: 1, screenY: 4 } },
    [],
    [{ tileCol: 7, tileRow: 8, targetScreen: { x: 1, y: 3 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Hidden treasure cave (1,3)
  // Hotfix BUG 4: spawn one tile south of the (1,2) cave entrance (col 7 row 8).
  rooms.set('1,3', makeRoom(screen_hidden_cave,
    [],
    // Sprint 28.6: rupees halved (was 3 blue → 1).
    [createItem('blue_rupee', 7, 5)],
    {},
    [createNPC('old_man', 7, 3, 'PAY ME FOR THE DOOR REPAIR CHARGE.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 1, y: 2 }, spawnX: 7 * 16, spawnY: 9 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 1, y: 2 }, spawnX: 8 * 16, spawnY: 9 * 16 }]
  ));

  // East wasteland (2,1) — tough enemies
  rooms.set('2,1', makeRoom(screen_2_1,
    [createEnemy('lynel', 7, 5), createEnemy('darknut', 4, 4), createEnemy('darknut', 10, 6)],
    // Sprint 28.6: rupees halved (was 2 blue → 1) — heart_container kept (one-time).
    [createItem('blue_rupee', 7, 5), createItem('heart_container', 7, 1)],
    // Sprint 6 Item 9: added reciprocal up and right exits (previously one-way from 2,0 and 3,1).
    { up: { screenX: 2, screenY: 0 }, left: { screenX: 1, screenY: 1 }, right: { screenX: 3, screenY: 1 }, down: { screenX: 2, screenY: 2 } }
  ));

  // ===== NEW OVERWORLD SCREENS =====

  // (-2,1) Deep Western Forest — cave leads to second shop
  rooms.set('-2,1', makeRoom(screen_n2_1,
    [createEnemy('moblin', 3, 3), createEnemy('moblin', 12, 3), createEnemy('octorok', 7, 5)],
    // Sprint 28.6: heart removed (was 1 rupee + 1 heart → 1 rupee).
    [createItem('rupee', 5, 2)],
    { right: { screenX: -1, screenY: 1 }, left: { screenX: -3, screenY: 1 }, down: { screenX: -2, screenY: 2 } },
    [],
    [{ tileCol: 7, tileRow: 7, targetScreen: { x: 0, y: 103 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Sprint 9 Items 5+6: MID SHOP (0,103) — fire sword removed (D1 old man
  // gives it now). Heart Container in slot 1 (one-time, +1 max heart,
  // refills on purchase), heart and bomb consumables in slots 2 + 3.
  rooms.set('0,103', makeRoom(screen_shop,
    [],
    [],
    {},
    // Sprint 27.6: added tier-2 magic_shield (80r) alongside existing
    // heart_container / heart / bomb consumables.
    // Sprint 28.5: arrow_capacity_upgrade slot added (100r, +1 to burst
    // capacity, repeatable up to (highest dungeon cleared)+1 ceiling
    // hard-capped at 9).
    // Sprint 28.6 Item 3: fairy slot (100r) added to mid shop.
    [createMerchant(7, 3, "BUY SOMETHIN' WILL YA!", [
      { type: 'heart_container', cost: 100, sold: false },
      { type: 'heart', cost: 15, sold: false },
      { type: 'bomb_pickup', cost: 25, sold: false },
      { type: 'magic_shield', cost: 80, sold: false },
      { type: 'arrow_capacity_upgrade', cost: 100, sold: false },
      { type: 'fairy', cost: 100, sold: false },
    ])],
    // Hotfix BUG 4: spawn one tile south of the (-2,1) cave entrance (col 7 row 7).
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -2, y: 1 }, spawnX: 7 * 16, spawnY: 8 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -2, y: 1 }, spawnX: 8 * 16, spawnY: 8 * 16 }]
  ));

  // (-3,0) Far West Forest Edge — cave with old man hint.
  // Sprint 18 Stream 4: 2nd cave warp (col 3 row 3) → puzzle room (0, 162)
  // for the D5 area. Existing hint cave at (col 13 row 8) → (0, 104) stays.
  rooms.set('-3,0', makeRoom(screen_n3_0,
    [createEnemy('octorok', 5, 3), createEnemy('octorok', 10, 7), createEnemy('keese', 8, 5)],
    [createItem('rupee', 3, 5)],
    // Sprint 6 Item 9: added reciprocal up exit to -3,-1 (previously one-way).
    { up: { screenX: -3, screenY: -1 }, right: { screenX: -2, screenY: 1 }, left: { screenX: -4, screenY: 0 }, down: { screenX: -3, screenY: 1 } },
    [],
    [
      { tileCol: 13, tileRow: 8, targetScreen: { x: 0, y: 104 }, spawnX: 7 * 16, spawnY: 5 * 16 },
      // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
      { tileCol: 3,  tileRow: 3, targetScreen: { x: 0, y: 162 }, spawnX: 7 * 16, spawnY: 1 * 16 },
    ]
  ));

  // Hint cave (0,104)
  // Hotfix BUG 4: spawn one tile south of the (-3,0) cave entrance (col 13 row 8).
  rooms.set('0,104', makeRoom(screen_hidden_cave,
    [],
    // Sprint 28.6: rupee removed (was 1 rupee → 0; hint cave needs no payout).
    [],
    {},
    [createNPC('old_man', 7, 3, 'SPECTACLE ROCK IS AN ENTRANCE TO DEATH MOUNTAIN.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -3, y: 0 }, spawnX: 13 * 16, spawnY: 9 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -3, y: 0 }, spawnX: 13 * 16, spawnY: 9 * 16 }]
  ));

  // (-3,1) Western River Valley
  // Sprint 27-pre.1 Item 16: dock pair on row 5 (cols 3 + 11) using the
  // same Sprint 15a raft-auto-pilot pattern as (-3,5) and (0,5). Boards
  // at either dock auto-rides the kid to the opposite dock. Plus a
  // red_rupee (20r) at (12, 5) on the east shore as the reward for
  // using the raft.
  //
  // Sprint 38.2 Item 2 — investigated a player report of "water at tile
  // (6,0) blocking the path north." Findings (built-tile coords; the
  // border-carve in makeRoom opens the gaps below):
  //   * Tile (6,0) is a TREE (type 4), not water — the blocker the kid
  //     hits is the river band at rows 1-2 / cols 4-10.
  //   * Exit reachability on foot (after the border gap-carve):
  //       up   -> (-3,0): gap row 0 cols 7-8, but row 1 cols 7-8 = WATER
  //                       (a 2-tile band, rows 1-2). NOT foot-usable.
  //       right-> (-2,1): gap col 15 rows 4-6, reached from the east
  //                       shore (cols 12-14). WORKS.
  //       down -> (-3,2): gap row 10 cols 7-8, but row 9 cols 7-8 = WATER
  //                       (a 2-tile band, rows 8-9). NOT foot-usable.
  //   * A kid descending from (-3,0) (its only south gap is cols 7-8)
  //     lands on the row-0 cols-7-8 patch, fenced by trees E/W and the
  //     2-tile water band to the south, so they can only walk back up.
  // Decision: NO code change. The river is the intentional N-S border —
  // the designed content is the east-west raft crossing (+ right exit +
  // red_rupee). The up/down links are reciprocal-graph artifacts that
  // the river water-gates; progression never relies on them (the water
  // audit reaches everything via other routes). A raft dock does NOT fix
  // it: the bands are 2-tile (stepladder bridges only 1) and the central
  // grass islands are themselves water-ringed (no straight N-S water line
  // for a dock pair). Any N-S-passage rework is deferred to the queued
  // water-audit sprint.
  rooms.set('-3,1', makeRoom(screen_n3_1,
    [createEnemy('octorok', 1, 3), createEnemy('leever', 14, 5), createEnemy('octorok', 12, 8)],
    // Sprint 28.6: ambient rupee+heart removed; red_rupee raft reward kept.
    [createItem('red_rupee', 12, 5)],
    { up: { screenX: -3, screenY: 0 }, right: { screenX: -2, screenY: 1 }, down: { screenX: -3, screenY: 2 } },
    [],
    [],
    'overworld',
    [
      { tileCol: 3,  tileRow: 5, rideDir: 'right', endCol: 11, endRow: 5 },
      { tileCol: 11, tileRow: 5, rideDir: 'left',  endCol: 3,  endRow: 5 },
    ],
  ));

  // (-2,2) Southwest Meadow
  // Sprint 18 Stream 4: cave warp at col 12 row 5 → puzzle room (0, 161)
  // for the D2 area.
  rooms.set('-2,2', makeRoom(screen_n2_2,
    [createEnemy('octorok', 4, 3), createEnemy('octorok', 11, 7), createEnemy('keese', 7, 5)],
    // Sprint 28.6: rupees halved (was 2 → 1).
    [createItem('rupee', 7, 7)],
    { up: { screenX: -2, screenY: 1 }, right: { screenX: -1, screenY: 2 }, left: { screenX: -3, screenY: 2 }, down: { screenX: -2, screenY: 3 } },
    [],
    // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
    [{ tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 161 }, spawnX: 7 * 16, spawnY: 1 * 16 }]
  ));

  // (-1,2) Southern Forest Path
  rooms.set('-1,2', makeRoom(screen_n1_2,
    [createEnemy('moblin', 3, 4), createEnemy('moblin', 12, 6)],
    // Sprint 28.6: rupee removed (was 1 rupee + 1 heart → 1 heart).
    [createItem('heart', 8, 7)],
    { up: { screenX: -1, screenY: 1 }, right: { screenX: 0, screenY: 2 }, left: { screenX: -2, screenY: 2 }, down: { screenX: -1, screenY: 3 } }
  ));

  // (0,4) South Beach / Coast
  rooms.set('0,4', makeRoom(screen_0_4,
    [createEnemy('octorok', 5, 2), createEnemy('leever', 10, 3)],
    // Sprint 28.6: yellow rupee removed (was 1 rupee + 1 blue → 1 blue).
    [createItem('blue_rupee', 3, 4)],
    { up: { screenX: 0, screenY: 2 }, left: { screenX: -1, screenY: 4 }, right: { screenX: 1, screenY: 4 }, down: { screenX: 0, screenY: 5 } },
    [],
    // Sprint 20 Item 5: D4-area puzzle warp (col 12 row 5 → 0,164).
    // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
    [{ tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 164 }, spawnX: 7 * 16, spawnY: 1 * 16 }],
    'overworld',
    // Sprint 28 Item 7: vertical raft pair within (0, 4)'s south-coast
    // water band. South dock (9, 10) sits one tile east of the (7-8)
    // sand scroll-corridor so the kid disembarks onto walkable sand.
    // Cross-screen (0, 4) ↔ (0, 5) raft would need an engine refactor
    // and is deferred.
    //
    // Sprint 28.4 Item 5: north dock moved up from (9, 7) → (9, 5)
    // because the cols-7-8 foot-corridor is now water — the kid must
    // board the raft directly off the row-4 sand band. Ride covers
    // col 9 rows 6-9 (6 water tiles) between the two docks.
    [
      { tileCol: 9, tileRow: 5,  rideDir: 'down', endCol: 9, endRow: 10 },
      { tileCol: 9, tileRow: 10, rideDir: 'up',   endCol: 9, endRow: 5  },
    ],
  ));

  // (-1,3) Southwest Lake — island with dungeon 4 cave entrance hint
  // Sprint 28.7 Item 1: dock pair (8, 9) ↔ (8, 7) gates cave access on
  // the raft. Up from south corridor → island; down for return.
  rooms.set('-1,3', makeRoom(screen_n1_3,
    [createEnemy('octorok', 1, 3), createEnemy('octorok', 14, 8)],
    // Sprint 28.6: rupee removed (was 1 heart + 1 rupee → 1 heart).
    [createItem('heart', 7, 3)],
    { up: { screenX: -1, screenY: 2 }, down: { screenX: -1, screenY: 4 } },
    [],
    [{ tileCol: 7, tileRow: 5, targetScreen: { x: 0, y: 105 }, spawnX: 7 * 16, spawnY: 5 * 16 }],
    'overworld',
    [
      { tileCol: 8, tileRow: 9, rideDir: 'up',   endCol: 8, endRow: 7 },
      { tileCol: 8, tileRow: 7, rideDir: 'down', endCol: 8, endRow: 9 },
    ],
  ));

  // Island cave (0,105) — heart container reward
  // Hotfix BUG 4: spawn one tile south of the (-1,3) cave entrance (col 7 row 5).
  rooms.set('0,105', makeRoom(screen_hidden_cave,
    [],
    // Sprint 28.6: rupees halved (was 2 blue → 1) — heart_container kept.
    [createItem('heart_container', 7, 5), createItem('blue_rupee', 5, 7)],
    {},
    [createNPC('old_man', 7, 3, 'TAKE ANY ROAD YOU WANT.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -1, y: 3 }, spawnX: 7 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -1, y: 3 }, spawnX: 8 * 16, spawnY: 6 * 16 }]
  ));

  // (-1,4) Southern Ruins
  rooms.set('-1,4', makeRoom(screen_n1_4,
    [createEnemy('stalfos', 4, 3), createEnemy('stalfos', 11, 3), createEnemy('keese', 7, 5)],
    // Sprint 28.6: rupees+heart halved (was 2 rupees + 1 heart → 1 rupee).
    [createItem('rupee', 4, 4)],
    // Sprint 10: added left exit to new -2,4 (South Meadow).
    { up: { screenX: -1, screenY: 3 }, right: { screenX: 0, screenY: 4 }, down: { screenX: -1, screenY: 5 }, left: { screenX: -2, screenY: 4 } }
  ));

  // (2,2) Eastern Cliffs.
  // Sprint 30 deleted the legacy D6 entrance here (it pointed at the
  // now-gone (0,-41) interior); Sprint 31 re-built D6 at (0,-61..-72)
  // with the canonical overworld entrance at (-4,-2) tile (7,4).
  // Sprint 35 hotfix: re-attaches an ADDITIONAL D6 entrance at (2,2)
  // tile (7,5) (the visible C cave-mouth in screen_2_2 above) — playtest
  // confirmed kids walked to this tile expecting a cave per the
  // long-standing visual cue. The (-4,-2) entrance stays wired so
  // Sprint 31's flow is preserved; both entries route to (0,-61).
  // Stair-out from (0,-61) continues to land back at (-4,-2) (the
  // canonical Sprint 31 routing) — kids entering from (2,2) emerge at
  // (-4,-2) on exit. This asymmetry is intentional for the hotfix
  // (avoids breaking Sprint 31 tests + tile mutations); a future pass
  // can pick a single canonical entrance if the dual-entry feels off.
  rooms.set('2,2', makeRoom(screen_2_2,
    [createEnemy('darknut', 5, 3), createEnemy('darknut', 10, 7), createEnemy('moblin', 7, 5)],
    [createItem('blue_rupee', 3, 1)],
    { up: { screenX: 2, screenY: 1 }, left: { screenX: 1, screenY: 2 }, right: { screenX: 3, screenY: 2 }, down: { screenX: 2, screenY: 3 } },
    [],
    [{ tileCol: 7, tileRow: 5, targetScreen: { x: 0, y: -61 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Dungeon 2 entrance cave (0,106)
  // Hotfix BUG 4: spawn one tile south of the (2,2) cave entrance (col 7 row 5).
  rooms.set('0,106', makeRoom(dungeon_entrance_interior,
    [],
    [],
    {},
    [createNPC('old_man', 7, 3, 'DUNGEON 2: THE MOON. BEWARE THE DODONGO!')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 2, y: 2 }, spawnX: 7 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 2, y: 2 }, spawnX: 8 * 16, spawnY: 6 * 16 }]
  ));

  // (3,0) Mountain Base East
  rooms.set('3,0', makeRoom(screen_3_0,
    [createEnemy('lynel', 7, 5), createEnemy('moblin', 4, 3), createEnemy('moblin', 11, 7)],
    // Sprint 28.6: rupee removed (was 1 rupee + 1 heart → 1 heart).
    [createItem('heart', 7, 2)],
    { left: { screenX: 2, screenY: 0 }, right: { screenX: 4, screenY: 0 }, up: { screenX: 3, screenY: -1 }, down: { screenX: 3, screenY: 1 } }
  ));

  // (3,1) Eastern Shore
  rooms.set('3,1', makeRoom(screen_3_1,
    [createEnemy('octorok', 3, 3), createEnemy('leever', 7, 7), createEnemy('octorok', 5, 5)],
    // Sprint 28.6: yellow rupees halved (was 2 yellow + 1 blue → 1 yellow + 1 blue).
    [createItem('rupee', 2, 2), createItem('blue_rupee', 7, 5)],
    { up: { screenX: 3, screenY: 0 }, left: { screenX: 2, screenY: 1 }, down: { screenX: 3, screenY: 2 } }
  ));

  // (4,0) Far East Peninsula — secret cave, "EASTMOST PENNINSULA IS THE SECRET"
  rooms.set('4,0', makeRoom(screen_4_0,
    [],
    // Sprint 28.6: rupees halved (was 4 blue → 2).
    [createItem('blue_rupee', 3, 3), createItem('blue_rupee', 12, 7)],
    // Sprint 35 Item 8a: south exit added → (4,1) — the NW corner of the
    // new Moat Town island. Pre-ladder kid scrolls in but hits the (4,1)
    // row-1 water moat and must scroll back; post-ladder kid bridges
    // the moat and reaches the 3 shop entries on (5,2). The east + south
    // moat sides of the island are also drawn but their entry approaches
    // (would-be (5,4) and (7,2) screens) are deferred to a future
    // overworld pass; the north entry from (4,0) is the only currently
    // reachable approach.
    // Sprint 35 Item 8b: east exit added → (5,0) — the west end of the
    // new Salmon Run river zone (3 screens (5,0)/(6,0)/(7,0)). Each
    // screen carries a 1-tile-wide east-west river at row 5 with a
    // distinct crossing pattern (stepping stones / wood bridge / ladder
    // gap). Documented in the per-screen comments below.
    { left: { screenX: 3, screenY: 0 }, down: { screenX: 4, screenY: 1 }, right: { screenX: 5, screenY: 0 } },
    [],
    [{ tileCol: 7, tileRow: 5, targetScreen: { x: 0, y: 107 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Peninsula secret cave (0,107)
  // Hotfix BUG 4: spawn one tile south of the (4,0) cave entrance (col 7 row 5).
  rooms.set('0,107', makeRoom(screen_hidden_cave,
    [],
    [createItem('heart_container', 7, 5)],
    {},
    [createNPC('old_man', 7, 3, 'EASTMOST PENNINSULA IS THE SECRET.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 4, y: 0 }, spawnX: 7 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 4, y: 0 }, spawnX: 8 * 16, spawnY: 6 * 16 }]
  ));

  // ===========================================================================
  // SPRINT 35 Item 8a — MOAT TOWN
  // ===========================================================================
  // 3×3 island of late-game shop screens at (4,1)-(6,3). All 9 screens use
  // the screen_moat_island_base grass template; per-screen tile mutations
  // layer water (W) on the outer-perimeter rows/cols to form a 1-tile-wide
  // moat that the stepladder bridges. Internal connections between the 9
  // screens have no water — once the kid is on the island they roam freely.
  //
  // Layout (NW/N/NE — W/C/E — SW/S/SE):
  //   (4,1) (5,1) (6,1)
  //   (4,2) (5,2) (6,2)   <- (5,2) is the shop hub
  //   (4,3) (5,3) (6,3)
  //
  // Shop hub: 3 cave-mouth warps in (5,2) lead to three new shop interiors
  // at (0,180)/(0,181)/(0,182):
  //   - (0,180) BAIT shop:  fairy 50r
  //   - (0,181) ARROW shop: heart 200r placeholder (silver_arrow item NYI;
  //                         brief calls for it but the item type doesn't
  //                         exist yet)
  //   - (0,182) HEART CONTAINER shop: heart_container 250r
  //
  // Entry points:
  //   - North entry — from (4,0) south scroll → (4,1) row 1 moat. Reachable.
  //   - South entry — would scroll from (5,4); (5,4) doesn't exist yet, so
  //     the south moat tile is decorative until a future overworld pass adds
  //     the approach screen. Same for east entry from (7,2).
  // ===========================================================================
  {
    // Helper: build an island screen from the shared base template, then
    // apply a tile mutator that paints the screen's outer-perimeter water.
    const islandRoom = (
      enemies: Enemy[],
      items: Item[],
      exits: Room['exits'],
      paintWater: (r: Room) => void,
      warps: Warp[] = [],
    ): Room => {
      const r = makeRoom(screen_moat_island_base, enemies, items, exits, [], warps, 'overworld');
      paintWater(r);
      return r;
    };

    // (4,1) NW corner — north + west water bands.
    rooms.set('4,1', islandRoom(
      [], [],
      { up: { screenX: 4, screenY: 0 }, right: { screenX: 5, screenY: 1 }, down: { screenX: 4, screenY: 2 } },
      (r) => {
        for (let c = 1; c <= 14; c++) r.tiles[1][c] = W;
        for (let row = 1; row <= 9; row++) r.tiles[row][1] = W;
      },
    ));

    // (5,1) N edge — north water band only.
    rooms.set('5,1', islandRoom(
      [], [],
      { left: { screenX: 4, screenY: 1 }, right: { screenX: 6, screenY: 1 }, down: { screenX: 5, screenY: 2 } },
      (r) => { for (let c = 1; c <= 14; c++) r.tiles[1][c] = W; },
    ));

    // (6,1) NE corner — north + east water bands.
    rooms.set('6,1', islandRoom(
      [], [],
      { left: { screenX: 5, screenY: 1 }, down: { screenX: 6, screenY: 2 } },
      (r) => {
        for (let c = 1; c <= 14; c++) r.tiles[1][c] = W;
        for (let row = 1; row <= 9; row++) r.tiles[row][14] = W;
      },
    ));

    // (4,2) W edge — west water band only.
    rooms.set('4,2', islandRoom(
      [], [],
      { up: { screenX: 4, screenY: 1 }, right: { screenX: 5, screenY: 2 }, down: { screenX: 4, screenY: 3 } },
      (r) => { for (let row = 1; row <= 9; row++) r.tiles[row][1] = W; },
    ));

    // (5,2) C centre — shop hub, no water bands. Three cave-mouth tiles
    // at row 5 cols 4/7/10 warp to the three new shop interiors. Spawn
    // points one tile south of the cave so the kid emerges centred on
    // the doorway visual.
    rooms.set('5,2', islandRoom(
      [], [],
      {
        up: { screenX: 5, screenY: 1 },
        left: { screenX: 4, screenY: 2 },
        right: { screenX: 6, screenY: 2 },
        down: { screenX: 5, screenY: 3 },
      },
      (r) => {
        r.tiles[5][4]  = C; // bait shop
        r.tiles[5][7]  = C; // arrow shop
        r.tiles[5][10] = C; // heart container shop
      },
      [
        { tileCol: 4,  tileRow: 5, targetScreen: { x: 0, y: 180 }, spawnX: 4  * 16, spawnY: 6 * 16 },
        { tileCol: 7,  tileRow: 5, targetScreen: { x: 0, y: 181 }, spawnX: 7  * 16, spawnY: 6 * 16 },
        { tileCol: 10, tileRow: 5, targetScreen: { x: 0, y: 182 }, spawnX: 10 * 16, spawnY: 6 * 16 },
      ],
    ));

    // (6,2) E edge — east water band only.
    // Sprint 36 Item 1: `right` exit added → (7,2) east approach screen.
    // Pre-ladder kid scrolls in from (7,2), lands on (6,2) col 15, hits
    // the col 14 water band, and bounces back. Post-ladder bridges col 14
    // and reaches the (5,2) shop hub one screen west.
    rooms.set('6,2', islandRoom(
      [], [],
      { up: { screenX: 6, screenY: 1 }, left: { screenX: 5, screenY: 2 }, down: { screenX: 6, screenY: 3 }, right: { screenX: 7, screenY: 2 } },
      (r) => { for (let row = 1; row <= 9; row++) r.tiles[row][14] = W; },
    ));

    // (4,3) SW corner — south + west water bands.
    rooms.set('4,3', islandRoom(
      [], [],
      { up: { screenX: 4, screenY: 2 }, right: { screenX: 5, screenY: 3 } },
      (r) => {
        for (let c = 1; c <= 14; c++) r.tiles[9][c] = W;
        for (let row = 1; row <= 9; row++) r.tiles[row][1] = W;
      },
    ));

    // (5,3) S edge — south water band only.
    // Sprint 36 Item 1: `down` exit added → (5,4) south approach screen.
    // Pre-ladder kid scrolls up from (5,4), lands on (5,3) row 10, hits
    // the row 9 water band, and bounces back. Post-ladder bridges row 9
    // and reaches the (5,2) shop hub one screen north.
    rooms.set('5,3', islandRoom(
      [], [],
      { up: { screenX: 5, screenY: 2 }, left: { screenX: 4, screenY: 3 }, right: { screenX: 6, screenY: 3 }, down: { screenX: 5, screenY: 4 } },
      (r) => { for (let c = 1; c <= 14; c++) r.tiles[9][c] = W; },
    ));

    // (6,3) SE corner — south + east water bands.
    rooms.set('6,3', islandRoom(
      [], [],
      { up: { screenX: 6, screenY: 2 }, left: { screenX: 5, screenY: 3 } },
      (r) => {
        for (let c = 1; c <= 14; c++) r.tiles[9][c] = W;
        for (let row = 1; row <= 9; row++) r.tiles[row][14] = W;
      },
    ));
  }

  // (0,180) BAIT shop — fairy 50r. Stair-out warps return the kid to
  // (5,2) just below the bait cave-mouth at col 4 row 5.
  rooms.set('0,180', makeRoom(screen_shop,
    [], [], {},
    [createMerchant(7, 3, 'COME EAT FAIRY DUST.', [
      { type: 'fairy', cost: 50, sold: false },
    ])],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 5, y: 2 }, spawnX: 4 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 5, y: 2 }, spawnX: 4 * 16, spawnY: 6 * 16 }],
    'cave',
  ));

  // (0,181) ARROW shop — Sprint 35 brief calls for "silver arrows or
  // similar" but no such item exists. Per brief fallback the slot stocks
  // a heart at 200r as placeholder; once a silver-arrow item ships, the
  // slot can swap without touching this shop's geometry.
  rooms.set('0,181', makeRoom(screen_shop,
    [], [], {},
    [createMerchant(7, 3, 'AIM FOR THE SILVER.', [
      { type: 'heart', cost: 200, sold: false },
    ])],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 5, y: 2 }, spawnX: 7 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 5, y: 2 }, spawnX: 7 * 16, spawnY: 6 * 16 }],
    'cave',
  ));

  // (0,182) HEART CONTAINER shop — single 250r heart_container slot.
  rooms.set('0,182', makeRoom(screen_shop,
    [], [], {},
    [createMerchant(7, 3, "GROW STRONGER, KID.", [
      { type: 'heart_container', cost: 250, sold: false },
    ])],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 5, y: 2 }, spawnX: 10 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 5, y: 2 }, spawnX: 10 * 16, spawnY: 6 * 16 }],
    'cave',
  ));

  // ===========================================================================
  // SPRINT 35 Item 8b — SALMON RUN RIVER
  // ===========================================================================
  // Three new overworld screens at (5,0)/(6,0)/(7,0) — east of (4,0). Each
  // carries a 1-tile-wide east-west river at row 5 with a distinct
  // crossing affordance:
  //   (5,0) "Stepping Stones" — row 5 alternates grass/water; the kid
  //     hops north-south at any of three grass cols (3, 7, 11) without
  //     a ladder.
  //   (6,0) "Wood Bridge" — row 5 is mostly water; a 2-tile path
  //     bridge at cols 7-8 spans it. Always-walkable, no ladder.
  //   (7,0) "Lone Stepping" — row 5 is full water (1 tile wide). Only
  //     the stepladder bridges. The reward for crossing here is a 5r
  //     blue_rupee on the south shore; future overworld expansion
  //     east/south of (7,0) is the long-term "skip a screen toward
  //     D5/D6" payoff the brief envisions.
  //
  // Pre-ladder kid can still cross via (5,0) stones or (6,0) bridge —
  // the gating is at the (7,0) ladder crossing only. The screens form
  // a contained loop: kid scrolls east from (4,0) → (5,0), continues
  // east through (6,0) and (7,0); only (7,0) requires ladder to fully
  // explore the south shore.
  // ===========================================================================
  {
    // Stepping Stones (5,0): grass at cols 3/7/11 row 5, water at the
    // remaining cols of row 5. Kid crosses freely at any grass col.
    const r50 = makeRoom(screen_moat_island_base, [], [],
      { left: { screenX: 4, screenY: 0 }, right: { screenX: 6, screenY: 0 } },
      [], [], 'overworld');
    for (let c = 1; c <= 14; c++) {
      // Pattern: grass at col 3, 7, 11; water elsewhere.
      r50.tiles[5][c] = (c === 3 || c === 7 || c === 11) ? O : W;
    }
    rooms.set('5,0', r50);

    // Wood Bridge (6,0): row 5 mostly water, 2-tile path bridge at
    // cols 7-8 (P = 13 = path tile, always walkable).
    const r60 = makeRoom(screen_moat_island_base, [], [],
      { left: { screenX: 5, screenY: 0 }, right: { screenX: 7, screenY: 0 } },
      [], [], 'overworld');
    for (let c = 1; c <= 14; c++) {
      r60.tiles[5][c] = (c === 7 || c === 8) ? P : W;
    }
    rooms.set('6,0', r60);

    // Lone Stepping (7,0): row 5 full water, ladder-required to cross
    // north-south. South shore drops a single 5r blue_rupee as the
    // discovery reward for using the ladder here.
    const r70 = makeRoom(screen_moat_island_base, [],
      [createItem('blue_rupee', 7, 7)],
      { left: { screenX: 6, screenY: 0 } },
      [], [], 'overworld');
    for (let c = 1; c <= 14; c++) r70.tiles[5][c] = W;
    rooms.set('7,0', r70);
  }

  // ===========================================================================
  // SPRINT 35 Item 8c — LILY PAD PATH
  // ===========================================================================
  // (3,4) sits between the existing (3,5) raft island and the world's
  // north band. The screen splits horizontally into two grass "lily pad"
  // halves:
  //   south half (rows 6-10): the kid lands here on scroll-up from
  //     (3,5). Single-tile water decorations scattered around for
  //     atmosphere — those are blocking-but-walkaround tiles per the
  //     canonical Sprint 22.6 water rule.
  //   row 5 (full): 1-tile-wide water band — the gating crossing. Only
  //     the stepladder bridges. The whole row is water cols 1-14 so
  //     ladder works on any approach col.
  //   north half (rows 0-4): the reward island. A fairy-fountain cave
  //     mouth at (4,3) warps to (0,183); a purple_rupee at (10,3) is
  //     the brief's far-side discovery prize.
  // No exit wired north/east/west — pre-ladder kid scrolls in from
  // (3,5), explores the south lily pads, can't cross row 5 yet, and
  // scrolls back south. Post-ladder kid bridges row 5 and reaches the
  // fountain + purple_rupee. The (0,183) fountain interior holds a
  // standard fairy NPC + a stair-out warp back to (3,4).
  // ===========================================================================
  {
    const r34 = makeRoom(screen_moat_island_base, [],
      [createItem('purple_rupee', 10, 3)],
      { down: { screenX: 3, screenY: 5 } },
      [], [], 'overworld');
    // Single-tile water decorations — south half scattered atmosphere.
    r34.tiles[7][2]  = W;
    r34.tiles[8][6]  = W;
    r34.tiles[9][11] = W;
    r34.tiles[7][13] = W;
    // Row 5 1-tile water band (cols 1-14) — the ladder gate.
    for (let c = 1; c <= 14; c++) r34.tiles[5][c] = W;
    // Fairy-fountain cave mouth on the north reward island.
    r34.tiles[3][4] = C;
    // Cave-mouth warp to the (0,183) fountain interior. Spawn just
    // below the cave on return (row 4).
    r34.warps = [{
      tileCol: 4, tileRow: 3,
      targetScreen: { x: 0, y: 183 },
      spawnX: 7 * 16, spawnY: 5 * 16,
    }];
    rooms.set('3,4', r34);
  }

  // (0,183) Lily Pad fairy fountain — standard fairy NPC interior. The
  // kid steps on the fairy at full HP to fill any open bottle, otherwise
  // heal to full. Stair-out warps return to (3,4) just south of the
  // fountain cave-mouth at (4, 3) — i.e. (4, 4) so the kid doesn't
  // immediately re-trigger the warp.
  rooms.set('0,183', makeRoom(screen_shop,
    [],
    [createItem('fairy', 7, 5)],
    {},
    [],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 3, y: 4 }, spawnX: 4 * 16, spawnY: 4 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 3, y: 4 }, spawnX: 4 * 16, spawnY: 4 * 16 }],
    'cave',
  ));

  // ===========================================================================
  // SPRINT 36 Item 1 — MOAT TOWN east + south entry approach chain
  // ===========================================================================
  // Sprint 35 Item 8a shipped Moat Town with only the NORTH entry wired
  // (from (4,0) → (4,1)). The east + south moat sides drew the water
  // gates but the approach screens were left out. This adds the missing
  // approach overworld:
  //
  //   (4,4) ─ (5,4) ─ (6,4) ─ (7,4)
  //              │              │
  //          (5,3 moat)       (7,3)
  //                              │
  //                          (7,2) ─ (6,2 moat)
  //
  // (4,5) gains an `up` exit → (4,4); from there the south coast strip
  // runs east, with (5,4) acting as the south approach (ladder-bridged
  // moat at row 9 of (5,3)) and (7,2) acting as the east approach
  // (ladder-bridged moat at col 14 of (6,2)). Pre-ladder the kid can
  // freely walk the chain and look at the island across the gaps;
  // post-ladder all 3 entries land them on the (5,2) shop hub from
  // adjacent moat-edge screens.
  // ===========================================================================
  {
    // (4,4) — south coast transit. Pure grass. Connects (4,5) ↔ (5,4).
    rooms.set('4,4', makeRoom(screen_moat_island_base, [], [],
      { down: { screenX: 4, screenY: 5 }, right: { screenX: 5, screenY: 4 } },
      [], [], 'overworld'));

    // (5,4) — south approach to Moat Town. `up` exit takes the kid to
    // (5,3) row 10, one tile of water (row 9) shy of the island interior.
    rooms.set('5,4', makeRoom(screen_moat_island_base, [], [],
      { left: { screenX: 4, screenY: 4 }, right: { screenX: 6, screenY: 4 }, up: { screenX: 5, screenY: 3 } },
      [], [], 'overworld'));

    // (6,4) — south coast transit between the south and east approaches.
    rooms.set('6,4', makeRoom(screen_moat_island_base, [], [],
      { left: { screenX: 5, screenY: 4 }, right: { screenX: 7, screenY: 4 } },
      [], [], 'overworld'));

    // (7,4) — south coast east-end transit. Goes north to (7,3).
    rooms.set('7,4', makeRoom(screen_moat_island_base, [], [],
      { left: { screenX: 6, screenY: 4 }, up: { screenX: 7, screenY: 3 } },
      [], [], 'overworld'));

    // (7,3) — east-coast transit between (7,4) below and (7,2) above.
    rooms.set('7,3', makeRoom(screen_moat_island_base, [], [],
      { down: { screenX: 7, screenY: 4 }, up: { screenX: 7, screenY: 2 } },
      [], [], 'overworld'));

    // (7,2) — east approach to Moat Town. `left` exit takes the kid to
    // (6,2) col 15, one tile of water (col 14) shy of the island interior.
    rooms.set('7,2', makeRoom(screen_moat_island_base, [], [],
      { down: { screenX: 7, screenY: 3 }, left: { screenX: 6, screenY: 2 } },
      [], [], 'overworld'));
  }

  // (-2,-1) Northwest Mountain Approach
  rooms.set('-2,-1', makeRoom(screen_n2_n1,
    [createEnemy('moblin', 5, 4), createEnemy('moblin', 10, 6), createEnemy('darknut', 7, 5)],
    [createItem('heart', 12, 9)],
    { right: { screenX: -1, screenY: -1 }, left: { screenX: -3, screenY: -1 }, down: { screenX: -2, screenY: 1 } }
  ));

  // (-3,-1) Mountain Pass West — cave with hint
  rooms.set('-3,-1', makeRoom(screen_n3_n1,
    [createEnemy('darknut', 5, 3), createEnemy('darknut', 10, 7), createEnemy('lynel', 7, 5)],
    [createItem('blue_rupee', 7, 2)],
    { right: { screenX: -2, screenY: -1 }, left: { screenX: -4, screenY: -1 }, down: { screenX: -3, screenY: 0 } },
    [],
    [{ tileCol: 7, tileRow: 7, targetScreen: { x: 0, y: 108 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Mountain cave hint (0,108) — dungeon 5 hint
  // Hotfix BUG 4: spawn one tile south of the (-3,-1) cave entrance (col 7 row 7).
  rooms.set('0,108', makeRoom(screen_hidden_cave,
    [],
    [createItem('blue_rupee', 7, 7)],
    {},
    [createNPC('old_man', 7, 3, 'DIG AT THE DEAD END TO FIND SECRETS.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -3, y: -1 }, spawnX: 7 * 16, spawnY: 8 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -3, y: -1 }, spawnX: 8 * 16, spawnY: 8 * 16 }]
  ));

  // (3,-1) Northeast Mountains
  rooms.set('3,-1', makeRoom(screen_3_n1,
    [createEnemy('lynel', 7, 5), createEnemy('darknut', 4, 3), createEnemy('darknut', 11, 7)],
    [createItem('blue_rupee', 7, 2), createItem('heart', 7, 8)],
    { left: { screenX: 2, screenY: -1 }, right: { screenX: 4, screenY: -1 }, down: { screenX: 3, screenY: 0 } },
    [],
    // Sprint 20 Item 5: D8-area puzzle warp (col 12 row 5 → 0,167).
    // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
    [{ tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 167 }, spawnX: 7 * 16, spawnY: 1 * 16 }]
  ));

  // (4,-1) Far Northeast — Dungeon 8 entrance area (Lion).
  // Sprint 22.5 Item 6: warp moved from col 7 row 4 → col 4 row 4 to
  // align with the canon PNG's left-wall cave mouth (small black
  // rectangle on the rocky west wall).
  // Sprint 26 Item 1: D8 is now built; warp goes directly to the dungeon
  // entrance screen (0,-55) instead of the (0,109) stub interior.
  rooms.set('4,-1', makeRoom(screen_4_n1,
    [createEnemy('darknut', 5, 3), createEnemy('darknut', 10, 7), createEnemy('wizzrobe', 7, 5)],
    // Sprint 28.6: rupees halved (was 2 blue → 1).
    [createItem('blue_rupee', 12, 8)],
    { left: { screenX: 3, screenY: -1 } },
    [],
    [{ tileCol: 4, tileRow: 4, targetScreen: { x: 0, y: -55 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Dungeon 3 entrance cave (0,109)
  // Hotfix BUG 4: spawn one tile south of the (4,-1) cave entrance (col 7 row 4).
  rooms.set('0,109', makeRoom(dungeon_entrance_interior,
    [],
    [],
    {},
    [createNPC('old_man', 7, 3, 'DUNGEON 3: THE MANJI. MASTER USING IT AND YOU CAN HAVE THIS.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 4, y: -1 }, spawnX: 7 * 16, spawnY: 5 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 4, y: -1 }, spawnX: 8 * 16, spawnY: 5 * 16 }]
  ));

  // (-4,0) Far West Dead End — Potion shop entrance area
  rooms.set('-4,0', makeRoom(screen_n4_0,
    [createEnemy('octorok', 3, 5), createEnemy('octorok', 12, 5)],
    // Sprint 28.6: rupees halved (was 2 → 1).
    [createItem('rupee', 4, 4)],
    { right: { screenX: -3, screenY: 0 }, up: { screenX: -4, screenY: -1 } },
    [],
    [{ tileCol: 7, tileRow: 8, targetScreen: { x: 0, y: 110 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Sprint 9 Items 7+8: LATE SHOP (0,110) — heart container moved to mid
  // shop, medium ice boomerang dropped (Sprint 9 Item 4). Now: shield
  // upgrade + Blue Ring (Item 7, halves incoming damage).
  rooms.set('0,110', makeRoom(screen_potion_shop,
    [],
    [],
    {},
    // Sprint 22 Item 20 → Sprint 27.6: big_shield slot retired in favor
    // of tier-3 mirror_shield (150r, top tier — 80hp dur, 25%/12.5%
    // reduction). Blue ring alongside.
    // Sprint 28.5: arrow_capacity_upgrade slot added (100r) — same buy
    // logic as the (0,103) shop, repeatable per dungeon-clear ceiling.
    // Sprint 28.6 Item 3: fairy slot (150r) added to late shop.
    // Sprint 35 Item 4: blue_ring slot retired here (canonical source is
    // now the new D7 second old man). Same 250r price slot reused for a
    // heart_container — the shop loses no commerce density, and a kid
    // saving for the late tier still has something high-value to chase.
    [createMerchant(7, 3, "BUY SOMETHIN' WILL YA!", [
      { type: 'mirror_shield', cost: 150, sold: false },
      { type: 'heart_container', cost: 250, sold: false },
      { type: 'arrow_capacity_upgrade', cost: 100, sold: false },
      { type: 'fairy', cost: 150, sold: false },
    ])],
    // Hotfix BUG 4: spawn one tile south of the (-4,0) cave entrance (col 7 row 8).
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -4, y: 0 }, spawnX: 7 * 16, spawnY: 9 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -4, y: 0 }, spawnX: 8 * 16, spawnY: 9 * 16 }]
  ));

  // (0,5) Southern Peninsula — Dungeon 4 entrance (Snake).
  // Sprint 18 Stream 1: right exit added → D9 entrance overworld (1, 5).
  // Sprint 23a Item 2: warp now points DIRECTLY at the D4 entrance room
  // (0,-28) — same shape as D2 (0,-10) and D3 (0,-18). The (0,111) interior
  // stub is retired; the engine's entrance-gate logic (triforcePieces[2] +
  // 50r toll) fires inline on the warp tile.
  rooms.set('0,5', makeRoom(screen_0_5,
    [createEnemy('leever', 5, 3), createEnemy('leever', 10, 3), createEnemy('octorok', 7, 4)],
    // Sprint 28.6: heart removed (was 1 blue + 1 heart → 1 blue).
    [createItem('blue_rupee', 3, 1)],
    { up: { screenX: 0, screenY: 4 }, right: { screenX: 1, screenY: 5 } },
    [],
    // Sprint 22.5 Item 6: warp originally moved from row 5 to row 2 to align
    // with the canon PNG. Sprint 28.9.3 hotfix: project canon overrides NES
    // canon — the cave-mouth PNG renders at row 4 (centered on the (7,5)
    // anchor in renderer.ts DUNGEON_ENTRANCE_TILE, archway in upper half),
    // and the warp now fires at row 4 cols 7-8 to match. Dual cols so
    // either col-7 or col-8 approach (north entry is at the cols-7-8 path
    // tiles row 0-1) lands on the warp. Corridor cleanup below stays at
    // rows 2-3 so the north approach through the water band still walks.
    [
      { tileCol: 7, tileRow: 4, targetScreen: { x: 0, y: -28 }, spawnX: 7 * 16, spawnY: 9 * 16 },
      { tileCol: 8, tileRow: 4, targetScreen: { x: 0, y: -28 }, spawnX: 7 * 16, spawnY: 9 * 16 },
    ],
    'overworld',
    // Sprint 28.9.1: row-3 raft pair removed. Sprint 22 Item 9 added it as
    // a "raft alternative" across the water band on (0,5), but Sprint 22.5
    // cleared cols 7-8 to walkable sand for the cave-mouth corridor — the
    // east shore (cols 13-14 row 3) became reachable on foot through the
    // central grass band, leaving the raft route pointless. Reintroduce
    // with a real island reward if a future sprint wants raft content here.
    [],
  ));

  // Sprint 23a Item 2: (0,111) D4 stub interior retired. The D4 cave-mouth
  // warp now goes straight to the dungeon entrance room (0,-28); this stub
  // is unreachable. Kept so any save file mid-warp can still find the room
  // (defensive — saves don't actually reference 0,111 since no warp has
  // ever landed here under the unbuilt-dungeon gate that intercepted from
  // Sprint 18 onward).
  rooms.set('0,111', makeRoom(dungeon_entrance_interior,
    [],
    [],
    {},
    [createNPC('old_man', 7, 3, 'THIS DOOR IS GONE.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 0, y: 5 }, spawnX: 7 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 0, y: 5 }, spawnX: 8 * 16, spawnY: 6 * 16 }]
  ));

  // (-4,-1) Death Mountain Approach — Dungeon 5 entrance (Lizard).
  // Sprint 25 Item 1: cave-mouth warp now points DIRECTLY at the D5 entrance
  // (0,-35), matching the D4 pattern. The (0,112) stub interior is no longer
  // reachable from gameplay (kept in source for save back-compat). Entrance
  // gate (triforcePieces[3] + 50r toll) fires in engine.ts checkWarpTiles.
  // Sprint 34: warp tileRow moved 2 → 4 to align with the visible cave-mouth
  // (C tile) at (7,4). Sprint 22.5 had moved it to row 2 chasing a sprite-art
  // detail, but the screen template's C tile stayed at row 4 — kids walked
  // onto the cave mouth, expected to enter, and the warp never fired because
  // it lived on plain grass two tiles further north.
  rooms.set('-4,-1', makeRoom(screen_n4_n1,
    [createEnemy('lynel', 7, 5), createEnemy('wizzrobe', 4, 3), createEnemy('wizzrobe', 10, 7)],
    [createItem('blue_rupee', 7, 2)],
    // Sprint 31: added `up` exit to (-4,-2) Death Mountain Summit (D6).
    // The kid traverses up through the row-0 cols-7-8 passage opened in
    // screen_n4_n1 to reach the D6 cave-mouth.
    { up: { screenX: -4, screenY: -2 }, right: { screenX: -3, screenY: -1 }, down: { screenX: -4, screenY: 0 } },
    [],
    [{ tileCol: 7, tileRow: 4, targetScreen: { x: 0, y: -35 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Sprint 31: (-4,-2) Death Mountain Summit — D6 (Dragon) cave-mouth.
  // The screen_n4_n2 template has been earmarked for this since the
  // earliest world build (see template comment); Sprint 31 finally wires
  // it in. Cave-mouth tile (C) at row 4 col 7 warps to (0,-61) with the
  // kid spawning at row 5 (one tile south of the cave mouth, matching
  // the D5/D7/D8 cave-mouth convention). Reciprocal exit south to
  // (-4,-1). Two leevers + a wizzrobe set the harder tier expected of
  // a screen the kid only reaches AFTER clearing D5.
  rooms.set('-4,-2', makeRoom(screen_n4_n2,
    [createEnemy('leever', 5, 3), createEnemy('leever', 10, 7),
     createEnemy('wizzrobe', 7, 2)],
    [],
    { down: { screenX: -4, screenY: -1 } },
    [],
    [{ tileCol: 7, tileRow: 4, targetScreen: { x: 0, y: -61 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Dungeon 5 entrance cave (0,112)
  // Hotfix BUG 4: spawn one tile south of the (-4,-1) cave entrance (col 7 row 4).
  rooms.set('0,112', makeRoom(dungeon_entrance_interior,
    [],
    [],
    {},
    [createNPC('old_man', 7, 3, 'DUNGEON 5: THE LIZARD. THERE ARE SECRETS WHERE FAIRIES DONT LIVE.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -4, y: -1 }, spawnX: 7 * 16, spawnY: 5 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -4, y: -1 }, spawnX: 8 * 16, spawnY: 5 * 16 }]
  ));

  // Sprint 25 Item 3: D7 entrance overworld at (-4, 5). Cave mouth warps
  // DIRECTLY to (0,-47), matching the D4 pattern. Entrance gate
  // (triforcePieces[5] + 50r toll) fires in engine.ts checkWarpTiles.
  // The (0,114) stub interior is no longer reachable from gameplay.
  rooms.set('-4,5', makeRoom(screen_n4_5,
    // Sprint 28 Item 9: leever moved from (5, 3) (originally on a water
    // tile per the existing template) to (5, 1) on mainland north so it
    // sits on a valid grass tile.
    [createEnemy('leever', 5, 1), createEnemy('octorok', 11, 4), createEnemy('keese', 6, 7)],
    [createItem('blue_rupee', 12, 8)],
    {
      up:    { screenX: -4, screenY: 4 },
      right: { screenX: -3, screenY: 5 },
      // Sprint 28 Item 2: NEW left exit → (-5, 5) rupee-island screen.
      left:  { screenX: -5, screenY: 5 },
    },
    [],
    [{ tileCol: 7, tileRow: 5, targetScreen: { x: 0, y: -47 }, spawnX: 7 * 16, spawnY: 5 * 16 }],
    'overworld',
    // Sprint 28 Item 9: dock pair (12, 5) ↔ (8, 5) on row 5 routes the
    // raft across cols 9-11 of water onto the cave-island. Mainland
    // dock (12, 5) is reachable on foot from the right-exit landing
    // (col 15) or from rows 1-3 mainland north via col 12 row 4 = O.
    [
      { tileCol: 12, tileRow: 5, rideDir: 'left',  endCol: 8, endRow: 5 },
      { tileCol: 8,  tileRow: 5, rideDir: 'right', endCol: 12, endRow: 5 },
    ],
  ));

  // Sprint 18 Stream 1: D7 stub interior at (0, 114). Kept so any future
  // sprint that wires the actual D7 dungeon can drop in here cleanly.
  // Currently unreachable — the unbuilt-dungeon gate intercepts before
  // any warp lands here.
  rooms.set('0,114', makeRoom(dungeon_entrance_interior,
    [],
    [],
    {},
    [createNPC('old_man', 7, 3, 'DUNGEON 7: THE DEMON. WALK THROUGH THE WATERFALL.')],
    // Sprint 28.9.2 Item 5: spawnY moved row 6 → row 7. Row 6 of screen
    // (-4, 5) is the south water-moat band (cols 2-9 are W) — pre-fix
    // the kid spawned directly inside water on exit from this stub
    // interior, failing the warp-walkability test. The (0, 114) stub
    // is unreachable from gameplay (per the (-4, 5) cave-mouth comment
    // upstream) so the spawn coords here are theoretical, but the
    // warp-walkability invariant must still hold.
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -4, y: 5 }, spawnX: 7 * 16, spawnY: 7 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -4, y: 5 }, spawnX: 8 * 16, spawnY: 7 * 16 }]
  ));

  // Sprint 18 Stream 1: D9 entrance overworld at (1, 5). Cave mouth warps
  // to (0, 115). Unbuilt-dungeon gate intercepts; D9 is the FINAL dungeon
  // so a different message ("ALMOST THERE") fires when the kid has all
  // 8 prior triforce pieces.
  rooms.set('1,5', makeRoom(screen_1_5,
    [createEnemy('leever', 4, 4), createEnemy('leever', 11, 4), createEnemy('octorok', 7, 7)],
    // Sprint 28.6: ambient blue_rupee (13,8) removed; raft-island heart
    // kept as the dedicated reward destination.
    [
      createItem('heart', 2, 8),
    ],
    {
      left:  { screenX: 0, screenY: 5 },
      // Sprint 28 Item 4: NEW right exit → (2, 5) chain.
      right: { screenX: 2, screenY: 5 },
    },
    [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: 0, y: 115 }, spawnX: 7 * 16, spawnY: 5 * 16 },
      // Sprint 20 Item 5: D9-area puzzle warp (col 12 row 5 → 0,168).
      // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
      { tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 168 }, spawnX: 7 * 16, spawnY: 1 * 16 },
    ],
    'overworld',
    // Sprint 28 Item 4: SW raft-only island dock pair. Mainland dock
    // (10, 8) → island dock (4, 8) across cols 5-9 of water row 8.
    // The cols 5-9 row 8 + cols 1-5 rows 7+9 water moat fully isolates
    // the island from foot access; the kid can reach the heart only by
    // taking the raft.
    [
      { tileCol: 10, tileRow: 8, rideDir: 'left',  endCol: 4,  endRow: 8 },
      { tileCol: 4,  tileRow: 8, rideDir: 'right', endCol: 10, endRow: 8 },
    ],
  ));

  // Sprint 18 Stream 1: D9 stub interior at (0, 115). Same comment as
  // (0, 114) — placeholder for the future D9 wiring.
  rooms.set('0,115', makeRoom(dungeon_entrance_interior,
    [],
    [],
    {},
    [createNPC('old_man', 7, 3, 'DUNGEON 9: THE FINAL CHALLENGE.')],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: 1, y: 5 }, spawnX: 7 * 16, spawnY: 6 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: 1, y: 5 }, spawnX: 8 * 16, spawnY: 6 * 16 }]
  ));

  // (-3,2) Western Swamp
  rooms.set('-3,2', makeRoom(screen_n3_2,
    [createEnemy('leever', 5, 3), createEnemy('leever', 10, 7), createEnemy('octorok', 7, 5)],
    // Sprint 28.6: rupees halved (was 2 → 1).
    [createItem('rupee', 7, 3)],
    // Sprint 10: added down exit to new -3,3 (Western Beach Grove).
    { up: { screenX: -3, screenY: 1 }, right: { screenX: -2, screenY: 2 }, down: { screenX: -3, screenY: 3 } }
  ));

  // (2,3) Southeastern Ruins
  rooms.set('2,3', makeRoom(screen_2_3,
    [createEnemy('stalfos', 3, 3), createEnemy('stalfos', 12, 7), createEnemy('keese', 7, 5), createEnemy('keese', 5, 5)],
    // Sprint 28.6: heart removed (was 1 blue + 1 heart → 1 blue).
    [createItem('blue_rupee', 7, 5)],
    { up: { screenX: 2, screenY: 2 }, left: { screenX: 1, screenY: 2 } }
  ));

  // (-2,3) Western Coast — D2 cave at col 7 row 1; consolidated school at col 11 row 1.
  // Sprint 8 Item 6: the SCH_S tile now warps into the COMBINED school
  // interior at (0,202) which hosts both the spelling-woman and math-man NPCs.
  // Old separate (0,200) math and (0,201) spelling interiors are left as
  // orphan rooms (no door points at them anymore).
  rooms.set('-2,3', makeRoom(screen_n2_3,
    [createEnemy('octorok', 5, 2), createEnemy('leever', 10, 3)],
    [createItem('rupee', 8, 3)],
    // Sprint 10: added left exit to new -3,3 (sand passage on row 4).
    { up: { screenX: -2, screenY: 2 }, left: { screenX: -3, screenY: 3 } },
    [],
    [
      { tileCol: 7,  tileRow: 1, targetScreen: { x: 0, y: -10 }, spawnX: 7 * 16, spawnY: 8 * 16 },
      { tileCol: 11, tileRow: 1, targetScreen: { x: 0, y: 202 }, spawnX: 7 * 16, spawnY: 5 * 16 },
    ]
  ));

  // Sprint 10 — SW expansion (6 new screens forming a connected region).

  // (-3,3) Western Beach Grove: enters from -2,3 (right) and -3,2 (up).
  rooms.set('-3,3', makeRoom(screen_n3_3,
    [createEnemy('octorok', 4, 5), createEnemy('octorok', 11, 5), createEnemy('leever', 7, 7)],
    // Sprint 28.6: rupee+heart halved (was 1 rupee + 1 heart → 1 rupee).
    [createItem('rupee', 7, 5)],
    {
      up:    { screenX: -3, screenY: 2 },
      right: { screenX: -2, screenY: 3 },
      left:  { screenX: -4, screenY: 3 },
      down:  { screenX: -3, screenY: 4 },
    }
  ));

  // (-4,3) Far West Woodland: a denser thicket; only exits east + south.
  rooms.set('-4,3', makeRoom(screen_n4_3,
    [createEnemy('moblin', 5, 3), createEnemy('moblin', 10, 7), createEnemy('keese', 7, 5)],
    [createItem('blue_rupee', 7, 5)],
    {
      right: { screenX: -3, screenY: 3 },
      down:  { screenX: -4, screenY: 4 },
    }
  ));

  // (-3,4) SW Glade — bombable wall on row 0 col 7 hides a cave warp to (0,150).
  rooms.set('-3,4', makeRoom(screen_n3_4,
    [createEnemy('leever', 5, 5), createEnemy('octorok', 10, 5)],
    // Sprint 28.6: rupees halved (was 2 → 1).
    [createItem('rupee', 4, 4)],
    {
      up:    { screenX: -3, screenY: 3 },
      right: { screenX: -2, screenY: 4 },
      left:  { screenX: -4, screenY: 4 },
      down:  { screenX: -3, screenY: 5 },
    },
    [],
    [
      // Bombable-wall warp at row 0 col 7 → (0,150) hidden cave. Once the
      // wall is bombed (becomes grass), walking onto the tile triggers the
      // warp into the cave interior.
      { tileCol: 7, tileRow: 0, targetScreen: { x: 0, y: 150 }, spawnX: 7 * 16, spawnY: 9 * 16 },
      // Sprint 20 Item 5: D3-area puzzle warp (col 12 row 5 → 0,163).
      // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
      { tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 163 }, spawnX: 7 * 16, spawnY: 1 * 16 },
    ]
  ));

  // (-2,4) South Meadow — open passage between -3,4 and -1,4. No enemies
  // on the immediate path so it reads as a "rest" screen.
  rooms.set('-2,4', makeRoom(screen_n2_4,
    [createEnemy('leever', 7, 7)],
    // Sprint 28.6: rupee removed (was 1 rupee → 0; rest screen with no payout).
    [],
    {
      left:  { screenX: -3, screenY: 4 },
      right: { screenX: -1, screenY: 4 },
    }
  ));

  // (-4,4) Rocky Outcropping — denser rocks + gravestones, modest reward.
  // Sprint 18 Stream 1: down exit added → D7 entrance overworld (-4, 5).
  rooms.set('-4,4', makeRoom(screen_n4_4,
    [createEnemy('moblin', 7, 5), createEnemy('keese', 4, 4), createEnemy('keese', 11, 4)],
    [createItem('blue_rupee', 7, 6)],
    {
      up:    { screenX: -4, screenY: 3 },
      right: { screenX: -3, screenY: 4 },
      down:  { screenX: -4, screenY: 5 },
    },
    [],
    // Sprint 20 Item 5: D7-area puzzle warp (col 12 row 5 → 0,166).
    // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
    [{ tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 166 }, spawnX: 7 * 16, spawnY: 1 * 16 }]
  ));

  // (-3,5) Southern Coast — Sprint 15a Items 2 + 4 redesign.
  // Mainland holds the D3 cave entrance (warp at col 7 row 2 — Hotfix-4
  // moved it from col 4 to align with the canon PNG overlay). A water
  // gap separates mainland from a tiny island holding the relocated
  // heart container (Sprint 14 Item 2). Two dock tiles (cols 8 and 12,
  // row 5) connect the shores via the raft. Without the raft the kid
  // can step onto either dock but nothing happens.
  // Sprint 18 Stream 1: left exit added → D7 entrance overworld (-4, 5).
  rooms.set('-3,5', makeRoom(screen_n3_5,
    [createEnemy('octorok', 3, 7), createEnemy('octorok', 6, 8)],
    // Sprint 28.6: ambient heart+blue_rupee removed; raft-island heart_container kept.
    [createItem('heart_container', 13, 5)],
    {
      up: { screenX: -3, screenY: 4 },
      left: { screenX: -4, screenY: 5 },
    },
    [],
    [
      // Sprint 15a Item 2: D3 cave entrance warp → D3 entrance room (0,-18).
      // Hotfix-4: tileCol 4 → 7 to align with the canon PNG cave mouth.
      // Triforce-of-D2 + 50r toll enforced in checkWarpTiles.
      { tileCol: 7, tileRow: 2, targetScreen: { x: 0, y: -18 }, spawnX: 7 * 16, spawnY: 9 * 16 },
    ],
    'overworld',
    [
      // Sprint 15a Items 3 + 4: mainland dock → island dock and back.
      { tileCol: 8, tileRow: 5, rideDir: 'right', endCol: 12, endRow: 5 },
      { tileCol: 12, tileRow: 5, rideDir: 'left', endCol: 8, endRow: 5 },
    ],
  ));

  // ========================================================================
  // Sprint 28 — Southern Coast Raft Network: 4 reward islands (Items 2-5)
  // plus the (2,5) baseline for Items 6-8.
  // ========================================================================

  // Sprint 28 Item 2: (-5, 5) Westernmost coast — rupee-island reward.
  // Reachable on foot from (-4, 5) via right-edge scroll. Mainland (cols
  // 4-15) holds the dock at (11, 5); raft-only island (cols 1-3 row 5)
  // holds 1 red_rupee + 2 blue_rupees totalling 30 rupees per brief.
  rooms.set('-5,5', makeRoom(screen_n5_5,
    [createEnemy('octorok', 12, 7), createEnemy('leever', 8, 8)],
    // Sprint 28.6: rupees halved (was 30r → 15r). Cut both blues, keep red.
    [
      createItem('red_rupee', 2, 5),
    ],
    {
      right: { screenX: -4, screenY: 5 },
    },
    [],
    [],
    'overworld',
    [
      { tileCol: 11, tileRow: 5, rideDir: 'left',  endCol: 4,  endRow: 5 },
      { tileCol: 4,  tileRow: 5, rideDir: 'right', endCol: 11, endRow: 5 },
    ],
  ));

  // Sprint 28 Item 3: (-2, 5) Central coast — fairy-island reward.
  // Reachable on foot from (-1, 5) via right-edge scroll (NEW left exit
  // on (-1, 5)). Same dock geometry as (-5, 5). Fairy at (2, 5) on the
  // island; on pickup it fully heals + respawns 30 s later (existing
  // overworld fairy behaviour, see engine.ts:3706).
  rooms.set('-2,5', makeRoom(screen_n2_5,
    [createEnemy('octorok', 12, 7), createEnemy('leever', 8, 8)],
    [createItem('fairy', 2, 5)],
    {
      right: { screenX: -1, screenY: 5 },
    },
    [],
    [],
    'overworld',
    [
      { tileCol: 11, tileRow: 5, rideDir: 'left',  endCol: 4,  endRow: 5 },
      { tileCol: 4,  tileRow: 5, rideDir: 'right', endCol: 11, endRow: 5 },
    ],
  ));

  // Sprint 28 Item 8: (2, 5) Raft Cave overworld. Cave-mouth at tile
  // (2, 5) on a raft-only island. Mainland dock (11, 5) ↔ island dock
  // (4, 5) on row 5; cave-mouth warps to the (0, 116) cave interior.
  rooms.set('2,5', makeRoom(screen_2_5,
    [createEnemy('octorok', 7, 2), createEnemy('octorok', 12, 8)],
    // Sprint 28.6: ambient rupee removed.
    [],
    {
      left:  { screenX: 1, screenY: 5 },
      right: { screenX: 3, screenY: 5 },
    },
    [],
    [
      // Cave-mouth → Raft Cave interior. Spawn at (7, 9) — one tile
      // north of the stair tiles at row 10.
      { tileCol: 2, tileRow: 5, targetScreen: { x: 0, y: 116 }, spawnX: 7 * 16, spawnY: 9 * 16 },
    ],
    'overworld',
    [
      { tileCol: 11, tileRow: 5, rideDir: 'left',  endCol: 4,  endRow: 5 },
      { tileCol: 4,  tileRow: 5, rideDir: 'right', endCol: 11, endRow: 5 },
    ],
  ));

  // Sprint 28 Item 8: Raft Cave interior at (0, 116). Single-screen
  // cave; reached from (2, 5)'s raft-only cave-mouth. 2 octoroks + 1
  // keese for combat, 2 red + 2 blue rupees totalling 50 rupees per
  // brief. Stair tiles row 10 cols 7-8 warp back to the (2, 5) island
  // grass at tile (3, 5).
  rooms.set('0,116', makeRoom(screen_raft_cave,
    [
      createEnemy('octorok', 5, 4),
      createEnemy('octorok', 10, 4),
      createEnemy('keese',   7, 6),
    ],
    // Sprint 28.6: rupees halved (was 50r → 25r — keep 1 red + 1 blue).
    [
      createItem('red_rupee',  4, 5),
      createItem('blue_rupee', 7, 7),
    ],
    {},
    [],
    [
      { tileCol: 7, tileRow: 10, targetScreen: { x: 2, y: 5 }, spawnX: 3 * 16, spawnY: 5 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: 2, y: 5 }, spawnX: 3 * 16, spawnY: 5 * 16 },
    ],
    'cave',
  ));

  // Sprint 28 Item 5: (3, 5) Combat-island reward. Vertical dock pair
  // (7, 8) ↔ (7, 4) routes the raft up a single-column water channel
  // (col 7 rows 5-7) onto the island (cols 6-8 rows 2-4). Island arena
  // hosts 2 octoroks + 1 leever. 4 yellow rupees are placed on the
  // island as the post-fight payout — strict "drop on enemy death"
  // gating would need a new gateFlag (no engine refactors per brief),
  // so the rupees sit on the floor and are collected during/after the
  // fight. Reachable via left exit from (2, 5) (Item 8 baseline) and
  // right exit to (4, 5) (Item 6 east-end screen).
  rooms.set('3,5', makeRoom(screen_3_5,
    [
      // Island combat: 2 octoroks + 1 leever inside the cols 6-8 rows 2-4 box.
      createEnemy('octorok', 6, 2),
      createEnemy('octorok', 8, 3),
      createEnemy('leever',  7, 3),
    ],
    // Sprint 28.6: rupees halved (was 4 → 2).
    [
      createItem('rupee', 6, 3),
      createItem('rupee', 8, 4),
    ],
    // Sprint 35 Item 8c: `up` exit added → (3,4) Lily Pad path. The kid
    // who scrolls up from this raft-island arrives on the south half of
    // the lily pad screen (with single-tile water decorations), faces a
    // 1-tile water band across the middle, and bridges with the ladder
    // to reach a fairy-fountain cave + a purple_rupee on the north half.
    {
      left:  { screenX: 2, screenY: 5 },
      right: { screenX: 4, screenY: 5 },
      up:    { screenX: 3, screenY: 4 },
    },
    [],
    [],
    'overworld',
    [
      { tileCol: 7, tileRow: 8, rideDir: 'up',   endCol: 7, endRow: 4 },
      { tileCol: 7, tileRow: 4, rideDir: 'down', endCol: 7, endRow: 8 },
    ],
  ));

  // Sprint 28 Item 6: (4, 5) Easternmost coast — long-haul shortcut
  // dock pair. Same-screen ride spans 13 tiles on row 5, the longest
  // single-screen ride the engine geometry allows. Brief's cross-
  // screen "(-5, 5) ↔ (4, 5)" interpretation reinterpreted per audit
  // A4 — see SESSION_REPORT for the constraint analysis.
  // Sprint 36 Item 1: `up` exit added → (4,4) — first transit screen of
  // the new south-coast overworld chain leading to the Moat Town south
  // and east approach screens (5,4)/(7,2).
  rooms.set('4,5', makeRoom(screen_4_5,
    [createEnemy('octorok', 4, 2), createEnemy('leever', 11, 8)],
    // Sprint 28.6: ambient rupee removed.
    [],
    {
      left: { screenX: 3, screenY: 5 },
      up:   { screenX: 4, screenY: 4 },
    },
    [],
    [],
    'overworld',
    [
      { tileCol: 1,  tileRow: 5, rideDir: 'right', endCol: 14, endRow: 5 },
      { tileCol: 14, tileRow: 5, rideDir: 'left',  endCol: 1,  endRow: 5 },
    ],
  ));

  // (0,150) Hidden Cave reached by bombing the bombable wall on (-3,4).
  // Small payout: 3 rupees + a heart container as exploration reward.
  // Stairs on row 10 cols 7-8 warp back to (-3,4) one tile south of the
  // bombable-wall position (col 7 row 1 on -3,4 = grass, walkable).
  rooms.set('0,150', makeRoom(screen_hidden_cave,
    [],
    // Sprint 28.6: rupees halved (was 2 blue → 1) — heart_container kept.
    [createItem('blue_rupee', 5, 5), createItem('heart_container', 7, 5)],
    {},
    [],
    [
      { tileCol: 7, tileRow: 10, targetScreen: { x: -3, y: 4 }, spawnX: 7 * 16, spawnY: 1 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -3, y: 4 }, spawnX: 7 * 16, spawnY: 1 * 16 },
    ],
    'cave',
  ));

  // Sprint 22 Items 16-19: puzzle-box interior redesign. Each room hosts
  // 4 hard-hitting enemies; the exit warp at the room CENTER (col 7-8,
  // row 5) only fires when all 4 are dead (engine.ts gate). Per kill,
  // engine drops a single blue_rupee (5r) — total 20r per box. The
  // Sprint 18 push-puzzle reward layer is retired here (the cage geometry
  // and IB / PB tiles still render visually but no longer carry the
  // gated-blue_rupee or red_rupee jackpot — Item 18's 4×5r is the only
  // payout). Once the kid clears a room, room.enemies stay dead via the
  // standard mutation path so re-entry shows an empty room with the
  // exit already accessible. Kid lands at the bombed entry tile on
  // exit (one tile south of the blue-block they bombed).
  function setupPuzzleBox(room: Room): Room {
    room.puzzleBoxRoom = true;
    // Sprint 22.7 Item 5: force the warp-tile pair (col 7-8 row 5) to a
    // jail-door tile. Three of the nine layouts (puzzle_t / puzzle_cross /
    // puzzle_z) had wall tiles here, which made the center warp physically
    // unreachable — Sprint 22.5's stair overlay was painting on top of a
    // wall the kid couldn't step on. JD is engine-walkable once enemies are
    // clear (collidesForPlayerMove gates on enemies-alive); the renderer
    // shows it as a cage wall pre-clear and as the barred door post-clear.
    room.tiles[5][7] = JD as TileType;
    room.tiles[5][8] = JD as TileType;
    // Sprint 23c Item 7: carve a vertical corridor (rows 3-4 cols 7-8) to F
    // floor. Without this, six of the nine cage layouts (square/t/cross/
    // diamond/z/h/donut) sealed the JD off from the outer combat area —
    // even after killing every enemy, the kid couldn't physically reach
    // the JD to warp out. The corridor + the row-1 spawn (see entry warps)
    // give a clear line: spawn at top → fight enemies in outer ring → walk
    // down through the corridor → step on JD to exit. Cage IBs/PBs were
    // retired in Sprint 22.7 anyway so clobbering them here is benign.
    for (let r = 3; r <= 4; r++) {
      for (let c = 7; c <= 8; c++) {
        const t = room.tiles[r][c];
        if (t === 7 || t === 18 || t === 19) {
          room.tiles[r][c] = 6 as TileType; // dungeon_floor
        }
      }
    }
    return room;
  }

  // D1-area puzzle (square cage). Source: (1, 1) col 12 row 5.
  rooms.set('0,160', setupPuzzleBox(makeRoom(screen_puzzle_square,
    [createEnemy('darknut', 3, 2), createEnemy('darknut', 12, 2),
     createEnemy('stalfos', 3, 8), createEnemy('stalfos', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: 1, y: 1 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: 1, y: 1 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // D2-area puzzle (T-shape cage). Source: (-2, 2) col 12 row 5.
  rooms.set('0,161', setupPuzzleBox(makeRoom(screen_puzzle_t,
    [createEnemy('darknut', 3, 2), createEnemy('darknut', 12, 2),
     createEnemy('wizzrobe', 3, 8), createEnemy('wizzrobe', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: -2, y: 2 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: -2, y: 2 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // D5-area puzzle (cross cage). Source: (-3, 0) col 3 row 3.
  rooms.set('0,162', setupPuzzleBox(makeRoom(screen_puzzle_cross,
    [createEnemy('darknut', 3, 2), createEnemy('darknut', 12, 2),
     createEnemy('lynel', 3, 8), createEnemy('lynel', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: -3, y: 0 }, spawnX: 3 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: -3, y: 0 }, spawnX: 3 * 16, spawnY: 4 * 16 },
    ],
    'cave')));

  // D3 area (L-shape). Source: (-3, 4) col 12 row 5.
  rooms.set('0,163', setupPuzzleBox(makeRoom(screen_puzzle_l,
    [createEnemy('darknut', 3, 2), createEnemy('darknut', 12, 2),
     createEnemy('wizzrobe', 3, 8), createEnemy('wizzrobe', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: -3, y: 4 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: -3, y: 4 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // D4 area (diamond). Source: (0, 4) col 12 row 5.
  rooms.set('0,164', setupPuzzleBox(makeRoom(screen_puzzle_diamond,
    [createEnemy('wizzrobe', 3, 2), createEnemy('wizzrobe', 12, 2),
     createEnemy('darknut', 3, 8), createEnemy('darknut', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: 0, y: 4 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: 0, y: 4 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // D6 area (Z-shape). Source: (3, 2) col 12 row 5.
  rooms.set('0,165', setupPuzzleBox(makeRoom(screen_puzzle_z,
    [createEnemy('darknut', 3, 2), createEnemy('darknut', 12, 2),
     createEnemy('lynel', 3, 8), createEnemy('lynel', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: 3, y: 2 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: 3, y: 2 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // D7 area (H-shape). Source: (-4, 4) col 12 row 5.
  rooms.set('0,166', setupPuzzleBox(makeRoom(screen_puzzle_h,
    [createEnemy('wizzrobe', 3, 2), createEnemy('wizzrobe', 12, 2),
     createEnemy('darknut', 3, 8), createEnemy('darknut', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: -4, y: 4 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: -4, y: 4 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // D8 area (donut). Source: (3, -1) col 12 row 5.
  rooms.set('0,167', setupPuzzleBox(makeRoom(screen_puzzle_donut,
    [createEnemy('wizzrobe', 3, 2), createEnemy('wizzrobe', 12, 2),
     createEnemy('lynel', 3, 8), createEnemy('lynel', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: 3, y: -1 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: 3, y: -1 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // D9 area (U-shape). Source: (1, 5) col 12 row 5.
  rooms.set('0,168', setupPuzzleBox(makeRoom(screen_puzzle_u,
    [createEnemy('lynel', 3, 2), createEnemy('lynel', 12, 2),
     createEnemy('darknut', 3, 8), createEnemy('darknut', 12, 8)],
    [],
    {}, [],
    [
      { tileCol: 7, tileRow: 5, targetScreen: { x: 1, y: 5 }, spawnX: 12 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 5, targetScreen: { x: 1, y: 5 }, spawnX: 12 * 16, spawnY: 6 * 16 },
    ],
    'cave')));

  // Sprint 22 Item 8: orphan (0,201) spelling-school interior REMOVED for
  // the same reason as (0,200) — Sprint 8 Item 6 merged the two schools
  // into (0,202). Engine helpers still treat y=201 as a school
  // defensively (canSpawnMathMonsterAt, isGateableTarget).

  // Sprint 8 Item 6/7: COMBINED school interior (0,202).
  //   Woman NPC (left, col 4 row 4)  → spelling battery
  //   Man NPC   (right, col 11 row 4) → math battery
  // Stairs at row 10 cols 7-8 warp back to (-2,3) one tile south of the
  // combined-school door (col 11 row 1 → spawn at col 11 row 2).
  rooms.set('0,202', makeRoom(screen_school_interior,
    [],
    [],
    {},
    [
      createNPC('school_woman', 4, 4, ''),
      createNPC('school_man', 11, 4, ''),
    ],
    [
      { tileCol: 7, tileRow: 10, targetScreen: { x: -2, y: 3 }, spawnX: 11 * 16, spawnY: 2 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -2, y: 3 }, spawnX: 11 * 16, spawnY: 2 * 16 },
    ],
    'cave',
  ));

  // (1,4) Southeast Coast
  rooms.set('1,4', makeRoom(screen_1_4,
    [createEnemy('octorok', 5, 2), createEnemy('leever', 10, 3)],
    [],
    { up: { screenX: 1, screenY: 2 }, left: { screenX: 0, screenY: 4 } }
  ));

  // (-1,5) Far South — hidden potion cave
  rooms.set('-1,5', makeRoom(screen_n1_5,
    [createEnemy('leever', 5, 3), createEnemy('leever', 10, 3)],
    [createItem('blue_rupee', 7, 2)],
    {
      up:   { screenX: -1, screenY: 4 },
      // Sprint 28 Item 3: NEW left exit → (-2, 5) fairy-island screen.
      left: { screenX: -2, screenY: 5 },
    },
    [],
    [{ tileCol: 7, tileRow: 4, targetScreen: { x: 0, y: 113 }, spawnX: 7 * 16, spawnY: 5 * 16 }]
  ));

  // Far south potion cave (0,113) — secret shop
  // Hotfix BUG 4: spawn one tile south of the (-1,5) cave entrance (col 7 row 4).
  rooms.set('0,113', makeRoom(screen_potion_shop,
    [],
    [],
    {},
    [createMerchant(7, 3, 'THIS AINT CHEAP, FRIEND.', [
      { type: 'heart_container', cost: 200, sold: false },
      { type: 'shield', cost: 50, sold: false },
    ])],
    [{ tileCol: 7, tileRow: 10, targetScreen: { x: -1, y: 5 }, spawnX: 7 * 16, spawnY: 5 * 16 },
     { tileCol: 8, tileRow: 10, targetScreen: { x: -1, y: 5 }, spawnX: 8 * 16, spawnY: 5 * 16 }]
  ));

  // (3,2) Far East Valley
  rooms.set('3,2', makeRoom(screen_3_2,
    [createEnemy('darknut', 5, 4), createEnemy('darknut', 10, 6), createEnemy('lynel', 7, 5)],
    // Sprint 28.6: rupees halved (was 2 blue → 1).
    [createItem('blue_rupee', 7, 2)],
    { up: { screenX: 3, screenY: 1 }, left: { screenX: 2, screenY: 2 } },
    [],
    // Sprint 20 Item 5: D6-area puzzle warp (col 12 row 5 → 0,165).
    // Sprint 23c Item 7: spawnY moved row 5 → row 1 (avoid JD softlock — see (1,1) note).
    [{ tileCol: 12, tileRow: 5, targetScreen: { x: 0, y: 165 }, spawnX: 7 * 16, spawnY: 1 * 16 }]
  ));

  // ===== DUNGEON 1 — "The Eagle" (NES-accurate) =====

  // Entrance (0,-2): stairs warp back to overworld
  rooms.set('0,-2', makeRoom(d1_entrance,
    [],
    [],
    { up: { screenX: 0, screenY: -3 }, left: { screenX: -1, screenY: -2 }, right: { screenX: 1, screenY: -2 } },
    [],
    [
      // Sprint 27-pre.1 Item 1: spawnY 3 → 4 to land the kid on tile (7,4)
      // (was landing on (7,6) per playtest — old (7,3) value visually drifted
      // south after warpEmerge; tile (7,4) reads as a clean cave-mouth approach).
      { tileCol: 7, tileRow: 9, targetScreen: { x: 0, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: 0, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: 0, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: 0, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
    ],
    'dungeon'
  ));

  // West of entrance (-1,-2): 3 Keese → Key + Heart (FIX 10: 1 heart per enemy room)
  rooms.set('-1,-2', makeRoom(d1_keese_room,
    [createEnemy('keese', 5, 4), createEnemy('keese', 8, 6), createEnemy('keese', 11, 3)],
    // Sprint 28.6: heart removed (D1 audit).
    [createItem('key', 7, 5)],
    { right: { screenX: 0, screenY: -2 } },
    [], [], 'dungeon'
  ));

  // East of entrance (1,-2): 5 Stalfos, Key + Heart (FIX 10)
  rooms.set('1,-2', makeRoom(d1_stalfos_east,
    [createEnemy('stalfos', 4, 3), createEnemy('stalfos', 7, 5), createEnemy('stalfos', 10, 4), createEnemy('stalfos', 6, 7), createEnemy('stalfos', 11, 6)],
    [createItem('key', 7, 5), createItem('heart', 12, 5)],
    { left: { screenX: 0, screenY: -2 } },
    [], [], 'dungeon'
  ));

  // Above entrance (0,-3): 3 Stalfos + Key (Sprint 37 hotfix)
  // Sprint 28.6: heart removed.
  // Sprint 37 hotfix Item 1: extra yellow key added here. Pre-fix D1 had 4
  // keys and 6 locked-door rooms; the canonical entrance → old-man →
  // boss path needs 3 keys, leaving only +1 spare. Suboptimal play (e.g.,
  // taking the (-1,-4) nLocked detour instead of bombing (0,-4) north
  // wall to reach (0,-6)) burned the spare and left the kid stuck at
  // (-1,-5) wLocked with no key. Placing the new key in (0,-3) — the
  // forced-pass room between the entrance and (0,-4) — adds one buffer
  // key on every routing, on a room that previously had no items. (0,-3)
  // is NOT the boss / old-man / red-door / heart-container room.
  rooms.set('0,-3', makeRoom(d1_stalfos_above,
    [createEnemy('stalfos', 5, 4), createEnemy('stalfos', 8, 6), createEnemy('stalfos', 10, 3)],
    [createItem('key', 7, 5)],
    { down: { screenX: 0, screenY: -2 }, up: { screenX: 0, screenY: -4 } },
    [], [], 'dungeon'
  ));

  // 5 Stalfos + Key room (0,-4) — FIX 10: heart + fairy (d1_r4)
  rooms.set('0,-4', makeRoom(d1_stalfos_key,
    [createEnemy('stalfos', 4, 3), createEnemy('stalfos', 7, 5), createEnemy('stalfos', 10, 4), createEnemy('stalfos', 6, 7), createEnemy('stalfos', 11, 6)],
    [createItem('key', 7, 5), createItem('heart', 3, 5), createItem('fairy', 12, 5)],
    { down: { screenX: 0, screenY: -3 }, up: { screenX: 0, screenY: -6 }, right: { screenX: 1, screenY: -4 }, left: { screenX: -1, screenY: -4 } },
    [], [], 'dungeon'
  ));

  // Compass room (1,-4) + Heart (FIX 10)
  // Sprint 22 Item 12: map relocates HERE (closer to entrance) — was at
  // (0,-6) — and compass moves to (0,-6) (farther from entrance). The
  // d1_compass / d1_map_room templates are kept under their old names
  // for stability; the swap is data-only.
  // Sprint 27-pre.1 Item 4: D1 map removed — Map + Compass should drop in
  // D2+ only (D1 is the introductory dungeon — no map/compass UI gating
  // is in scope for it). D2 already has its own map at (1,-11) and
  // compass at (0,-14), so this is a removal-only change. Heart drop is
  // preserved so the room still rewards the kid for visiting it.
  rooms.set('1,-4', makeRoom(d1_compass,
    [createEnemy('keese', 3, 3), createEnemy('keese', 5, 5), createEnemy('keese', 7, 4), createEnemy('keese', 9, 6), createEnemy('keese', 11, 3), createEnemy('keese', 4, 7), createEnemy('keese', 10, 7), createEnemy('keese', 12, 5)],
    // Sprint 28.6: heart removed (D1 audit).
    [],
    { left: { screenX: 0, screenY: -4 }, up: { screenX: 1, screenY: -6 } },
    [], [], 'dungeon'
  ));

  // West of stalfos key room (-1,-4) + Heart (FIX 10)
  // Sprint 27-pre.1 Item 2: removed orphan `w: true` door — there is no
  // (-2,-4) screen to receive the west exit, so the door carved a 1-tile
  // alcove (cols 0-1 rows 4-6) that the kid could walk into and bonk on
  // wall. ensureRoomBorders only re-fills col 0 (not col 1), so col 1
  // rows 4-6 stayed open as a dead-end. Without `w`, the perimeter wall
  // is solid the whole way down — closes the border.
  // Sprint 27.4: bombable west-wall + 4-bomb anti-soft-lock pickup.
  //   - Bombable cluster at cols 0-1 rows 4-5 (tile B = 10, the
  //     persistent one-shot bombable used for D1 secret passages).
  //     One bomb's blast radius (24px + 8px tile-fudge ≈ 2 tiles)
  //     clears all 4 cells, opening a 2-row gap for the kid to walk
  //     west off the screen — easier than a single-row gap which
  //     would need grid-perfect pos.y alignment.
  //   - exits.left wired to (-2,-4); the engine's left-edge transition
  //     fires once the kid clears the bombed wall.
  //   - bomb_pickup at (2,4) — adjacent to the bombable cluster so the
  //     "wall + bombs" reading is one glance. createItem flags the
  //     pickup as collected on touch (existing pattern; no respawn).
  //   - Wall destruction itself uses recordTileMutation (the existing
  //     persist-per-dungeon-visit mechanism). True save-across-sessions
  //     persistence would require new save plumbing — left for a
  //     follow-up; per-visit persistence covers normal play here since
  //     the kid rarely fully exits and re-enters D1 mid-run.
  rooms.set('-1,-4', makeRoom(
    dungeonRoom({ e: true, nLocked: true }, (t) => {
      t[3][4] = X; t[3][11] = X;
      t[7][4] = X; t[7][11] = X;
      t[4][0] = B; t[4][1] = B;
      t[5][0] = B; t[5][1] = B;
    }),
    [createEnemy('keese', 4, 3), createEnemy('keese', 6, 5), createEnemy('keese', 8, 4), createEnemy('keese', 10, 6), createEnemy('keese', 5, 7), createEnemy('keese', 11, 3)],
    // Sprint 38: bomb_pickup at (2,4) restored. Sprint 28.9 removed it on
    // the assumption "default 3 bombs is enough" — but the canonical return
    // path from old-man at (-2,-5) lands the kid at (-1,-4) col 0, with the
    // east bomb wall the only escape. A kid who burned bombs en route was
    // hard soft-locked. Restoring the pickup matches Sprint 27.4's design.
    [createItem('heart', 7, 5), createItem('bomb_pickup', 2, 4)],
    { right: { screenX: 0, screenY: -4 }, up: { screenX: -1, screenY: -5 }, left: { screenX: -2, screenY: -4 } },
    [], [], 'dungeon'
  ));

  // Sprint 27.4: placeholder corridor (-2,-4) — destination of the
  // bombable-wall opening at (-1,-4) col 0. East door (cols 14-15
  // rows 4-6) carved by `e: true` lines up with the kid's arrival
  // edge: the left-exit puts pos.x at maxX-2 ≈ col 14. Single-screen
  // single-reward layout — a fairy + a heart — reads as "reward room"
  // without committing to a deeper west wing. exits.right is
  // reciprocal so the kid can walk back. If a future sprint extends
  // the west wing, swap the fairy/heart for proper enemies + items
  // and add up/down/left exits as needed.
  rooms.set('-2,-4', makeRoom(
    dungeonRoom({ e: true }, (t) => {
      t[3][5] = X; t[3][10] = X;
      t[7][5] = X; t[7][10] = X;
    }),
    [],
    // Sprint 28.6: heart removed (fairy is the reward).
    [createItem('fairy', 7, 5)],
    { right: { screenX: -1, screenY: -4 } },
    [], [], 'dungeon'
  ));

  // Gel push-block room (-1,-5) + Heart (FIX 10)
  rooms.set('-1,-5', makeRoom(d1_gel_block,
    [createEnemy('keese', 5, 4), createEnemy('keese', 8, 6), createEnemy('keese', 10, 3)],
    // Sprint 28.6: heart removed (D1 audit).
    [],
    { right: { screenX: -1, screenY: -4 }, left: { screenX: -2, screenY: -5 } },
    [], [], 'dungeon'
  ));

  // Old Man room (-2,-5) — Sprint 16 Item 1: gives ONLY the fire sword
  // (sets fireSwordTaken). Sprint 18 Stream 6: red_key drop relocated here
  // (was previously gated in 1,-6) so the key drops in the SAME room as the
  // dungeon-item NPC. Still gated on hasFireSword — invisible until the kid
  // takes the handoff. Drop at col 11, row 5 — east of NPC, on plain floor.
  rooms.set('-2,-5', makeRoom(d1_oldman,
    [],
    [createGatedItem('red_key', 11, 5, 'hasFireSword')],
    { right: { screenX: -1, screenY: -5 } },
    [createNPC('old_man', 7, 4, 'TAKE THIS. IT WILL HELP YOU.', 'fire_sword')],
    [], 'dungeon'
  ));

  // Compass room (0,-6) — Sprint 22 Item 12: was the map room; compass
  // moves here (farther from entrance than the map at 1,-4).
  // Sprint 27-pre.1 Item 4: D1 compass removed (paired with the D1 map
  // removal at (1,-4)). D2 already has its own compass at (0,-14). Heart
  // drop preserved so the room still rewards exploration.
  rooms.set('0,-6', makeRoom(d1_map_room,
    [createEnemy('keese', 4, 3), createEnemy('keese', 7, 5), createEnemy('keese', 10, 4), createEnemy('keese', 6, 7), createEnemy('keese', 11, 6)],
    [createItem('heart', 10, 5)],
    { down: { screenX: 0, screenY: -4 }, up: { screenX: 0, screenY: -7 }, right: { screenX: 1, screenY: -6 }, left: { screenX: -1, screenY: -5 } },
    [], [], 'dungeon'
  ));

  // Stalfos narrow walkway (0,-7) — FIX 10: heart + fairy (d1_r7)
  // Sprint 22 Item 13: key removed — this room is OFF the canonical path
  // (kid never has to come here on the way to the boss). Including the
  // key inflated D1's spare-key count above the +1 max.
  rooms.set('0,-7', makeRoom(d1_stalfos_narrow,
    [createEnemy('stalfos', 5, 4), createEnemy('stalfos', 8, 6), createEnemy('stalfos', 10, 3)],
    // Sprint 28.6: heart removed (fairy stays).
    [createItem('fairy', 12, 5)],
    { down: { screenX: 0, screenY: -6 }, up: { screenX: 0, screenY: -8 } },
    [], [], 'dungeon'
  ));

  // Goriya room (0,-8) + Heart (FIX 10)
  // Sprint 22 Item 13: key removed — off the canonical path.
  rooms.set('0,-8', makeRoom(d1_goriya,
    [createEnemy('moblin', 5, 4), createEnemy('moblin', 8, 6), createEnemy('moblin', 10, 3)],
    [createItem('heart', 12, 5)],
    { down: { screenX: 0, screenY: -7 }, left: { screenX: -1, screenY: -8 } },
    [], [], 'dungeon'
  ));

  // Blade Trap / Bow room (-1,-8) + Heart (FIX 10)
  // Sprint 27-pre.1 Items 7+8: blade traps moved off the perimeter pillars
  // (which were removed) — new spawns at (3,2),(12,2),(3,8),(12,8) put
  // them on plain floor with retract clearance.
  // Sprint 33 Item 5: side-room (-2,-8) deleted (orphan / not connected via
  // the exit graph from the D1 entrance). Warp tile config dropped along
  // with the room registration; the d1_blade_trap template's leftover ST
  // tile at (3,5) becomes inert decoration.
  // Sprint 33 Item 9: bombable wall added to north edge — kid bombs the
  // B pair at (1, 7-8) to reveal the (-1,-7) yellow-rupee cache. North
  // outer row (col 7-8) carved to F so the screen-scroll edge is open
  // post-bomb; row 1 carries the B tiles that physically gate the path.
  {
    const r = makeRoom(d1_blade_trap,
      [createEnemy('blade_trap', 3, 2), createEnemy('blade_trap', 12, 2), createEnemy('blade_trap', 3, 8), createEnemy('blade_trap', 12, 8)],
      // Sprint 28.6: heart removed (D1 audit).
      [],
      { right: { screenX: 0, screenY: -8 }, up: { screenX: -1, screenY: -7 } },
      [],
      [], // Sprint 33 Item 5: warp to (-2,-8) removed — target room deleted.
      'dungeon'
    );
    r.tiles[0][7] = F as TileType; r.tiles[0][8] = F as TileType; // carve north outer
    r.tiles[1][7] = B as TileType; r.tiles[1][8] = B as TileType; // bombable inner
    rooms.set('-1,-8', r);
  }

  // Sprint 33 Item 9: D1 yellow-rupee cache (-1,-7). Reachable only by
  // bombing the north wall of (-1,-8). 10 yellow rupees in a 5×2 stagger
  // matching the D2 (1,-13) reference layout. No enemies — pure reward.
  rooms.set('-1,-7', makeRoom(d33_cache_s,
    [],
    [
      createItem('rupee', 3, 4), createItem('rupee', 5, 4), createItem('rupee', 7, 4), createItem('rupee', 10, 4), createItem('rupee', 12, 4),
      createItem('rupee', 4, 5), createItem('rupee', 6, 5), createItem('rupee', 9, 5), createItem('rupee', 11, 5), createItem('rupee', 13, 5),
    ],
    { down: { screenX: -1, screenY: -8 } },
    [], [], 'dungeon'
  ));

  // Boomerang room (1,-6) — Sprint 6 Item 3: the regular boomerang pickup
  // was removed. Ice boomerang is D1's only boomerang (gifted by the silent
  // old man at (-2,-5), Sprint 5 Item 6). Heart reward kept.
  // Sprint 18 Stream 6: red_key drop relocated to (-2,-5) (the fire-sword
  // NPC room) — Stream 6 rule: red_key always drops in the same room as the
  // dungeon-item NPC. Hotfix key drop (col 3 row 5) stays so the kid still
  // has a key to spend on the (1,-6)→(2,-6) east-locked door.
  rooms.set('1,-6', makeRoom(d1_boomerang,
    [createEnemy('moblin', 5, 4), createEnemy('moblin', 8, 6), createEnemy('moblin', 10, 3)],
    // Sprint 28.6: heart removed (key stays).
    [createItem('key', 3, 5)],
    { down: { screenX: 1, screenY: -4 }, right: { screenX: 2, screenY: -6 }, left: { screenX: 0, screenY: -6 } },
    [], [], 'dungeon'
  ));

  // Wallmaster room (2,-6) + Heart (FIX 10)
  // Sprint 22 Item 13: key removed — by this point the kid has already
  // used their last regular key on the (1,-6) east-locked door, and the
  // remaining (2,-6) → (2,-7) crossing is RED. A spare key here would
  // sit in the inventory unused.
  rooms.set('2,-6', makeRoom(d1_wallmaster,
    [createEnemy('wallmaster', 5, 4), createEnemy('wallmaster', 8, 6), createEnemy('wallmaster', 10, 3)],
    [createItem('heart', 3, 5)],
    { left: { screenX: 1, screenY: -6 }, up: { screenX: 2, screenY: -7 } },
    [], [], 'dungeon'
  ));

  // Boss room (2,-7): Aquamentus
  const bossRoom = makeRoom(d1_boss,
    [],
    [],
    { down: { screenX: 2, screenY: -6 }, right: { screenX: 3, screenY: -7 } },
    [], [], 'dungeon'
  );
  bossRoom.boss = {
    // Sprint 28.6: HP × 1.5 (round up): 6 → 9.
    type: 'aquamentus',
    pos: { x: 10 * 16, y: 4 * 16 },
    width: 32, height: 32,
    direction: 'left',
    health: 9, maxHealth: 9,
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
  };
  rooms.set('2,-7', bossRoom);

  // Triforce room (3,-7) — Sprint 16 Item 4: pre-placed triforce pickup
  // removed. Aquamentus drops the piece in the boss room (2,-7) on defeat
  // via handleBossDefeat (default branch). Leaving the room walkable for
  // parity with D2's (0,-16) empty alcove post-Sprint 16.
  rooms.set('3,-7', makeRoom(d1_triforce,
    [],
    [],
    { left: { screenX: 2, screenY: -7 } },
    [], [], 'dungeon'
  ));

  // ===== DUNGEON 2 — "The Moon" — Sprint 28.9.4 pacing rebuild =====
  // 12 rooms; see template comments above for the layout overview. Bow
  // chain: (-1,-13) NPC → hasBow → arrow at bullseye in (1,-12) → red_key
  // drops → opens RED door at (0,-14) → Dodongo at (0,-15) → triforce.
  // Pre-rebuild inventory in `D2_OLD_INVENTORY.md`.

  // Entrance (0,-10): 2 keese. South exits warp back to overworld (-2,3).
  rooms.set('0,-10', makeRoom(d2_entrance,
    [createEnemy('keese', 5, 4), createEnemy('keese', 10, 6)],
    [],
    { up: { screenX: 0, screenY: -11 } },
    [],
    [
      // Sprint 27-pre.1 Item 1: spawn (col-matching, row 2) → (6, 4) so the
      // kid lands on the playtest-canon tile (one tile SW of the (-2,3) cave
      // mouth) instead of directly on the cave-overlap tile.
      { tileCol: 7, tileRow: 9,  targetScreen: { x: -2, y: 3 }, spawnX: 6 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 9,  targetScreen: { x: -2, y: 3 }, spawnX: 6 * 16, spawnY: 4 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: -2, y: 3 }, spawnX: 6 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -2, y: 3 }, spawnX: 6 * 16, spawnY: 4 * 16 },
    ],
    'dungeon'
  ));

  // Spine R1 (0,-11): SPINE KEY drop. 2 keese (was 3 stalfos). Three
  // exits — north spine, east to map, west to compass wing. The kid's
  // first real left/right decision in D2.
  rooms.set('0,-11', makeRoom(d2_r1,
    [createEnemy('keese', 5, 4), createEnemy('keese', 10, 6)],
    [createItem('key', 7, 2)],
    {
      up:    { screenX: 0,  screenY: -12 },
      down:  { screenX: 0,  screenY: -10 },
      right: { screenX: 1,  screenY: -11 },
      left:  { screenX: -1, screenY: -11 },
    },
    [], [], 'dungeon'
  ));

  // Map room (1,-11): MAP item. 2 darknut + 2 keese — beefier than the old
  // east_wing_1 wizzrobe room but minus the wallmaster. Two exits — west
  // back to spine, north into the bullseye chamber. Sprint 28.7 Item 2's
  // 2× HP / aggressive tuning is dropped along with the wallmaster; the
  // 4-enemy mix is challenging at base stats.
  rooms.set('1,-11', makeRoom(d2_r2_map,
    [
      createEnemy('darknut', 5, 4), createEnemy('darknut', 10, 6),
      createEnemy('keese', 4, 7), createEnemy('keese', 11, 3),
    ],
    [createItem('map', 7, 5)],
    { left: { screenX: 0, screenY: -11 }, up: { screenX: 1, screenY: -12 } },
    [], [], 'dungeon'
  ));

  // East-wing combat chamber (1,-12): 2 darknut. North wall has a bombable
  // wall (placed in the d2_east_wing_combat template via `n: true` carve +
  // B overwrite at row 0 cols 7-8); bombing it opens the way north into
  // the rupee cache at (1,-13). NO wallmaster, NO bullseye, NO red_key —
  // red_key now lives in the bow chamber (-1,-13), bullseye lives in (0,-14).
  rooms.set('1,-12', makeRoom(d2_east_wing_combat,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [],
    { down: { screenX: 1, screenY: -11 }, up: { screenX: 1, screenY: -13 } },
    [], [], 'dungeon'
  ));

  // East-wing rupee cache (1,-13): empty room with 10 single-rupee pickups
  // across rows 4-5. Reachable only by bombing the north wall of (1,-12);
  // pure side-content reward, no enemies, no required progression items.
  rooms.set('1,-13', makeRoom(
    dungeonRoom({ s: true }, () => {}),
    [],
    [
      createItem('rupee', 3, 4), createItem('rupee', 5, 4), createItem('rupee', 7, 4), createItem('rupee', 10, 4), createItem('rupee', 12, 4),
      createItem('rupee', 4, 5), createItem('rupee', 6, 5), createItem('rupee', 9, 5), createItem('rupee', 11, 5), createItem('rupee', 13, 5),
    ],
    { down: { screenX: 1, screenY: -12 } },
    [], [], 'dungeon'
  ));

  // Spine R3 (0,-12): 2 darknut. North door is REGULAR-LOCKED — kid spends
  // the (0,-11) spine key here. No west exit anymore (was a hole-to-nowhere
  // pre-Sprint-28.4 anyway).
  // Sprint 33 Item 3c: Dodongo bow-only hint NPC. Placed mid-spine before
  // the bow pickup (-1,-13) and the boss room (0,-15) so the kid sees the
  // hint while still routing toward the bow handoff.
  // Sprint 36 Item 6: stale NPC removed (Sprint 33 Item 3c "BOW FOR
  // THE WIN!" hint at tile (7,3)). Hint redundant with the (0,-13) bow
  // giver one room north; user flagged as clutter in playtest.
  rooms.set('0,-12', makeRoom(d2_r3,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [],
    { up: { screenX: 0, screenY: -13 }, down: { screenX: 0, screenY: -11 } },
    [],
    [], 'dungeon'
  ));

  // West-wing compass room (-1,-11): 4 gels + COMPASS. East to spine,
  // north into the wing corridor.
  rooms.set('-1,-11', makeRoom(d2_compass,
    [createEnemy('gel', 5, 4), createEnemy('gel', 10, 4), createEnemy('gel', 5, 7), createEnemy('gel', 10, 7)],
    [createItem('compass', 7, 5)],
    { right: { screenX: 0, screenY: -11 }, up: { screenX: -1, screenY: -12 } },
    [], [], 'dungeon'
  ));

  // West-wing corridor (-1,-12): 2 darknut. Connects compass south to
  // bow chamber north. (Pre-rebuild this was a blade-trap dead end.)
  rooms.set('-1,-12', makeRoom(d2_r4,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [],
    { up: { screenX: -1, screenY: -13 }, down: { screenX: -1, screenY: -11 } },
    [], [], 'dungeon'
  ));

  // Spine R5 (0,-13): 3 darknut — mid-spine combat. No east exit (the old
  // (1,-13) wallmaster room is gone). Pure n+s.
  rooms.set('0,-13', makeRoom(d2_r5,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5), createEnemy('darknut', 7, 7)],
    [],
    { up: { screenX: 0, screenY: -14 }, down: { screenX: 0, screenY: -12 } },
    [], [], 'dungeon'
  ));

  // West-wing bow chamber (-1,-13): old_man NPC gives the bow. NO enemies.
  // South only — destination room. Kid backtracks south to compass, east
  // to spine, then heads east. Red_key drop is colocated with the bow
  // handoff (standard d-item pattern: NPC hands over the dungeon item, the
  // dungeon's gating key drops on the floor in the same room) — gated on
  // hasBow so it only materializes after the kid takes the handoff.
  // Sprint 33 Item 9: bombable wall on west edge — kid bombs the B pair
  // at (4-6, 1) to reveal the (-2,-13) yellow-rupee cache. West outer
  // col 0 carved to F so the screen-scroll edge is open post-bomb.
  {
    const r = makeRoom(d2_r7_bow,
      [],
      // Sprint 28.9.5 hotfix: regenerateUnless='hasRedKey' makes the floor drop
      // re-pickable on dungeon re-entry if hasRedKey is somehow false but the
      // item's collectedItems entry persists in the save. Belt-and-suspenders
      // protection against P0 progression lock-out.
      [createGatedItem('red_key', 11, 5, 'hasBow', 'hasRedKey')],
      { down: { screenX: -1, screenY: -12 }, left: { screenX: -2, screenY: -13 } },
      [createNPC('old_man', 7, 5, 'TAKE THE BOW.', 'bow')],
      [], 'dungeon'
    );
    r.tiles[4][0] = F as TileType; r.tiles[5][0] = F as TileType; r.tiles[6][0] = F as TileType;
    r.tiles[4][1] = B as TileType; r.tiles[5][1] = B as TileType; r.tiles[6][1] = B as TileType;
    rooms.set('-1,-13', r);
  }

  // Sprint 33 Item 9: D2 yellow-rupee cache (-2,-13). Reached only by
  // bombing the west wall of (-1,-13). 10 yellow rupees, no enemies.
  rooms.set('-2,-13', makeRoom(d33_cache_e,
    [],
    [
      createItem('rupee', 3, 4), createItem('rupee', 5, 4), createItem('rupee', 7, 4), createItem('rupee', 10, 4), createItem('rupee', 12, 4),
      createItem('rupee', 4, 5), createItem('rupee', 6, 5), createItem('rupee', 9, 5), createItem('rupee', 11, 5), createItem('rupee', 13, 5),
    ],
    { right: { screenX: -1, screenY: -13 } },
    [], [], 'dungeon'
  ));

  // Spine R6 (0,-14): RED door room. 3 gels (was 4 — slightly lighter
  // since the kid has spent ~12 rooms of D2 by now). North door is RED;
  // kid uses red_key (picked up in the bow chamber) to open it.
  //
  // Sprint 33 Item 2: bullseye gate fully enforced. Pre-Sprint-33 a single
  // BE at (1,7) was set up to block the doorway approach, but the kid could
  // simply sidestep through col 8 row 1 (open floor). The new gate is a
  // 4-BE block at the only physical chokepoint to the RD tiles — rows 1-2
  // cols 7-8, the door carve corridor. The carve from `n: true` is the
  // only opening in row 1 (the rest of row 1 is wall), so the RD pair at
  // (0, 7-8) is reachable ONLY through this 2x2 BE block. Kid must shoot
  // a BE in each column to clear the path. Same shoot-to-pass intent as
  // the D5..D8 wall-pillar BE rings, adapted to d2_r6's pre-existing
  // door-carve geometry (no new wall pillar — the surrounding row-1 wall
  // already serves as the pillar boundary).
  {
    const r = makeRoom(d2_r6_red_door,
      [createEnemy('gel', 5, 4), createEnemy('gel', 10, 4), createEnemy('gel', 7, 7)],
      [],
      { up: { screenX: 0, screenY: -15 }, down: { screenX: 0, screenY: -13 } },
      [], [], 'dungeon'
    );
    r.tiles[1][7] = BE as TileType;       // doorway gate — col 7 (existing)
    r.tiles[1][8] = BE as TileType;       // doorway gate — col 8 (was open — the sidestep bypass)
    r.tiles[2][7] = BE as TileType;       // row-2 reinforcement col 7
    r.tiles[2][8] = BE as TileType;       // row-2 reinforcement col 8
    rooms.set('0,-14', r);
  }

  // Spine R8 (0,-15) — Boss: Dodongo. N locked until boss death.
  const d2BossRoom = makeRoom(d2_r8_boss,
    [],
    [],
    {
      up:    { screenX: 0,  screenY: -16 },
      down:  { screenX: 0,  screenY: -14 },
    },
    [], [], 'dungeon'
  );
  d2BossRoom.boss = {
    // Sprint 17 Item 7: Dodongo is now arrow-only (5-hit kill). Sword=0,
    // arrows damage 1 per axis-perpendicular hit, bombs still stun.
    // HP segmented bar (Item 8) shows 5 segments, one per remaining hit.
    // Sprint 28.6: HP × 1.5 (round up): 5 → 8. Five-arrow kill becomes eight.
    type: 'dodongo',
    pos: { x: 7 * 16, y: 5 * 16 },
    width: 32, height: 24,
    direction: 'left',
    health: 8, maxHealth: 8,
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
    stunTimer: 0,
  };
  rooms.set('0,-15', d2BossRoom);

  // R9 Triforce (0,-16): Sprint 16 Item 4 removed the pre-placed triforce.
  // The Dodongo defeat handler now spawns it inside the boss room (parity
  // with D1 / D3). This room is reachable only after Dodongo dies (the N
  // door of the boss room unlocks then) and is now an empty alcove.
  rooms.set('0,-16', makeRoom(d2_r9_triforce,
    [],
    [],
    { down: { screenX: 0, screenY: -15 } },
    [], [], 'dungeon'
  ));

  // ===== DUNGEON 3 — "The Manji" (Sprint 15a) =====
  // 14 rooms in a Manji-ish cross. Vertical spine y=-18..-25, with two
  // horizontal arms at y=-21 (small) and y=-23 (long). Boss room (0,-25)
  // is an empty placeholder for Sprint 15a — Sprint 15b adds Manhandla
  // and the triforce piece. Canon enemy substitutions documented in
  // SESSION_REPORT.

  // Entrance (0,-18): stairs warp back to overworld (-3,5).
  rooms.set('0,-18', makeRoom(d3_entrance,
    [],
    [],
    { up: { screenX: 0, screenY: -19 } },
    [],
    [
      // Stairs at row 9-10 cols 7-8 → overworld (-3,5) one tile south of
      // the cave (col 7 row 2) so re-entry doesn't immediately re-warp.
      // Hotfix-4: spawn col 4 → 7 to track the cave-tile move.
      // Sprint 27-pre.1 Item 1: spawn (7,3) → (8,4) per playtest — the kid
      // visually drifted onto the cave-mouth overlap; (8,4) is the canon
      // post-warp landing, one tile SE of the cave.
      { tileCol: 7, tileRow: 9, targetScreen: { x: -3, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: -3, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: -3, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -3, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
    ],
    'dungeon'
  ));

  // Approach 1 (0,-19): 3 Keese (Bubble sub) — heart drop.
  rooms.set('0,-19', makeRoom(d3_approach1,
    [createEnemy('keese', 4, 4), createEnemy('keese', 11, 5), createEnemy('keese', 7, 7)],
    [createItem('heart', 7, 5)],
    { up: { screenX: 0, screenY: -20 }, down: { screenX: 0, screenY: -18 } },
    [], [], 'dungeon'
  ));

  // Map room (0,-20): 4 Gels (Zol sub) + MAP. Sprint 22 Item 12: was the
  // compass room — swapped with the (1,-21) east arm so the map is closer
  // to the entrance than the compass. Template name (d3_compass) stays
  // for stability; the swap is data-only.
  rooms.set('0,-20', makeRoom(d3_compass,
    [createEnemy('gel', 5, 4), createEnemy('gel', 10, 4), createEnemy('gel', 5, 7), createEnemy('gel', 10, 7)],
    // Sprint 28.6: heart removed (D3 audit) — map stays.
    [createItem('map', 7, 5)],
    { up: { screenX: 0, screenY: -21 }, down: { screenX: 0, screenY: -19 } },
    [], [], 'dungeon'
  ));

  // Center hub (0,-21): 2 Stalfos (Vire sub).
  // Sprint 22 Item 13: key removed. D3 has no locked doors on the
  // canonical path (only a red door pre-boss). Drop replaced with a
  // blue rupee so the encounter still has a reward.
  // Sprint 36 Item 6: stale NPC removed (Sprint 28.6 Item 3 bottle-
  // puzzle foreshadow at tile (3,3); brief flagged as approx (2,3)).
  // Hint is redundant — the kid discovers the multi-hit-wall mechanic
  // organically; user flagged as clutter in playtest.
  rooms.set('0,-21', makeRoom(d3_center_hub,
    [createEnemy('stalfos', 5, 5), createEnemy('stalfos', 10, 5)],
    [createItem('blue_rupee', 7, 5)],
    {
      up: { screenX: 0, screenY: -22 },
      down: { screenX: 0, screenY: -20 },
      left: { screenX: -1, screenY: -21 },
      right: { screenX: 1, screenY: -21 },
    },
    [],
    [], 'dungeon'
  ));

  // West key room (-1,-21): 3 Stalfos (Vire sub) + heart.
  // Sprint 18 Stream 5: NE bombable alcove holds a blue rupee (5r) for the
  // kid who spots the cracks and bombs through.
  rooms.set('-1,-21', makeRoom(d3_west_key,
    [createEnemy('stalfos', 5, 4), createEnemy('stalfos', 7, 6), createEnemy('stalfos', 10, 5)],
    [createItem('heart', 3, 5), createItem('blue_rupee', 12, 2)],
    { right: { screenX: 0, screenY: -21 } },
    [], [], 'dungeon'
  ));

  // Compass room (1,-21): 3 Keese (Bubble sub) + COMPASS. Sprint 22 Item
  // 12: swapped with (0,-20) so the compass is farther from the entrance
  // than the map. Sprint 18 Stream 5 SE bombable alcove still holds a
  // heart pickup.
  rooms.set('1,-21', makeRoom(d3_east_map,
    [createEnemy('keese', 4, 3), createEnemy('keese', 11, 7), createEnemy('keese', 7, 5)],
    // Sprint 28.6: hearts halved (was 2 → 1) — compass stays.
    // Sprint 28.7 Item 14: empty tile at (12, 7) populated with a
    // 5-rupee blue_rupee — the SE alcove (Sprint 18 Stream 5 bombable
    // alcove) was already a designated reward zone, so the blue rupee
    // matches the room's "compass + small reward" payout pattern.
    [createItem('compass', 7, 5), createItem('heart', 12, 5), createItem('blue_rupee', 12, 7)],
    { left: { screenX: 0, screenY: -21 } },
    [], [], 'dungeon'
  ));

  // Approach 2 (0,-22): 4 Gels (Zol sub).
  rooms.set('0,-22', makeRoom(d3_approach2,
    [createEnemy('gel', 5, 4), createEnemy('gel', 10, 4), createEnemy('gel', 5, 7), createEnemy('gel', 10, 7)],
    // Sprint 28.6: heart removed (D3 audit).
    [],
    { up: { screenX: 0, screenY: -23 }, down: { screenX: 0, screenY: -21 } },
    [], [], 'dungeon'
  ));

  // Top hub (0,-23): 2 Darknuts. Wider horizontal arm with two side rooms each direction.
  rooms.set('0,-23', makeRoom(d3_top_hub,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [createItem('heart', 7, 5)],
    {
      up: { screenX: 0, screenY: -24 },
      down: { screenX: 0, screenY: -22 },
      left: { screenX: -1, screenY: -23 },
      right: { screenX: 1, screenY: -23 },
    },
    [], [], 'dungeon'
  ));

  // Top inner west (-1,-23): Wallmaster.
  rooms.set('-1,-23', makeRoom(d3_top_w_inner,
    [createEnemy('wallmaster', 5, 4), createEnemy('wallmaster', 10, 6)],
    // Sprint 28.6: heart removed (D3 audit).
    [],
    { right: { screenX: 0, screenY: -23 }, left: { screenX: -2, screenY: -23 } },
    [], [], 'dungeon'
  ));

  // Top outer west (-2,-23): 3 Stalfos (Vire sub).
  // Sprint 18 Stream 5: SW bombable alcove holds a bomb pickup (4 bombs).
  // Sprint 22 Item 13: key removed (D3 has no locked doors on the
  // canonical path; the bomb-alcove reward is the room's payoff).
  // Sprint 33 Item 9: bombable wall on west edge → (-3,-23) yellow-rupee cache.
  {
    const r = makeRoom(d3_top_w_outer,
      [createEnemy('stalfos', 5, 4), createEnemy('stalfos', 8, 6), createEnemy('stalfos', 11, 5)],
      [createItem('bomb_pickup', 2, 8), createItem('heart', 7, 5)],
      { right: { screenX: -1, screenY: -23 }, left: { screenX: -3, screenY: -23 } },
      [], [], 'dungeon'
    );
    r.tiles[4][0] = F as TileType; r.tiles[5][0] = F as TileType; r.tiles[6][0] = F as TileType;
    r.tiles[4][1] = B as TileType; r.tiles[5][1] = B as TileType; r.tiles[6][1] = B as TileType;
    rooms.set('-2,-23', r);
  }

  // Sprint 33 Item 9: D3 yellow-rupee cache (-3,-23) — bomb-gated west wing.
  rooms.set('-3,-23', makeRoom(d33_cache_e,
    [],
    [
      createItem('rupee', 3, 4), createItem('rupee', 5, 4), createItem('rupee', 7, 4), createItem('rupee', 10, 4), createItem('rupee', 12, 4),
      createItem('rupee', 4, 5), createItem('rupee', 6, 5), createItem('rupee', 9, 5), createItem('rupee', 11, 5), createItem('rupee', 13, 5),
    ],
    { right: { screenX: -2, screenY: -23 } },
    [], [], 'dungeon'
  ));

  // Top inner east (1,-23): Darknut + Keese.
  rooms.set('1,-23', makeRoom(d3_top_e_inner,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5), createEnemy('keese', 7, 3)],
    // Sprint 28.6: heart removed (D3 audit).
    [],
    { left: { screenX: 0, screenY: -23 }, right: { screenX: 2, screenY: -23 } },
    [], [], 'dungeon'
  ));

  // Top outer east (2,-23): Sprint 16 Item 3 — adds the raft NPC. Old man
  // gives the raft on Z/Enter (sets hasRaft + raftTaken). The kid clears the
  // 3 Gels for room safety, takes the key, then talks to the NPC. This is
  // the canon "deepest east arm" room — 7 rooms in from the D3 entrance.
  // Sprint 18 Stream 6: gated red_key drop relocated here from (0,-24) so
  // it co-locates with the raft NPC. Drop at col 11, row 7 — clear of the
  // existing key at (7,5) and the corner pillars at t[3,7][5,10].
  // Sprint 22 Item 13: key removed — D3 has no locked doors on the
  // canonical path (red door pre-boss is consumed by the gated red_key
  // already placed here, not a regular key). Drop replaced with a heart.
  rooms.set('2,-23', makeRoom(d3_top_e_outer,
    [createEnemy('gel', 5, 4), createEnemy('gel', 8, 6), createEnemy('gel', 11, 5)],
    [createItem('heart', 7, 5), createGatedItem('red_key', 11, 7, 'hasRaft')],
    { left: { screenX: 1, screenY: -23 } },
    [createNPC('old_man', 7, 3, 'TAKE THE RAFT.', 'raft')],
    [], 'dungeon'
  ));

  // Pre-boss (0,-24): 2 Darknuts + 2 Gels. North door is RED (Sprint 16
  // Item 3). Sprint 18 Stream 6: red_key drop moved up to the raft NPC's
  // room (2,-23) so it co-locates with the dungeon-item NPC.
  rooms.set('0,-24', makeRoom(d3_pre_boss,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5),
     createEnemy('gel', 4, 7), createEnemy('gel', 11, 7)],
    [createItem('heart', 7, 5), createItem('fairy', 12, 5)],
    { up: { screenX: 0, screenY: -25 }, down: { screenX: 0, screenY: -23 } },
    [], [], 'dungeon'
  ));

  // Boss room (0,-25): Sprint 15b Item 2 — Manhandla boss live.
  // 4 independently-killable heads at the cardinal sub-quadrants of a
  // 32x32 body sprite. Heads fire boss_fireball every ~120 frames
  // (staggered). Triforce-of-D3 spawns on full defeat (handleBossDefeat
  // → engine.ts case 'manhandla'); pickup warps the kid to (-3,5).
  // No exit warps in this room — the kid leaves via the triforce flow
  // or by walking back south through the (0,-24) red door, which the
  // kid's red_key consumed on the way in (Sprint 16 Item 3).
  // Sprint 28.7 Item 15B: fairy-bottle hidden room is now (1, -25),
  // reached via a normal right-edge scroll once the 3-cell MHB corridor
  // at row 5 cols 13-15 is cleared. The Sprint 28.6 warp at (14, 5) is
  // gone. Right-edge transition is allowed by the seal (target y is
  // still -25, within D3) per the seal-allowance rule in
  // checkScreenTransition.
  const d3BossRoom = makeRoom(d3_boss,
    [],
    [],
    {
      down:  { screenX: 0, screenY: -24 },
      right: { screenX: 1, screenY: -25 },
    },
    [],
    [],
    'dungeon'
  );
  d3BossRoom.boss = {
    // Sprint 28.6: HP × 1.5 (round up): 8 → 12. Each head 2 → 3.
    type: 'manhandla',
    pos: { x: 7 * 16, y: 4 * 16 },
    width: 32, height: 32,
    direction: 'down',
    health: 12, maxHealth: 12,       // 4 heads × 3 HP each
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
    // Sprint 28.9.6 Item 5: drift speed +10% (0.4 → 0.44). Body now also
    // re-orients toward an active bomb in updateBoss.
    driftDx: 0.44, driftDy: 0.44,
    heads: [
      // Top, bottom, left, right — staggered fire timers so all 4 heads
      // don't volley simultaneously.
      { offsetX: 8,  offsetY: 0,  health: 3, maxHealth: 3, dead: false, fireTimer: 60,  fireDir: 'up'    },
      { offsetX: 8,  offsetY: 16, health: 3, maxHealth: 3, dead: false, fireTimer: 90,  fireDir: 'down'  },
      { offsetX: 0,  offsetY: 8,  health: 3, maxHealth: 3, dead: false, fireTimer: 120, fireDir: 'left'  },
      { offsetX: 16, offsetY: 8,  health: 3, maxHealth: 3, dead: false, fireTimer: 150, fireDir: 'right' },
    ],
  };
  rooms.set('0,-25', d3BossRoom);

  // Sprint 28.7 Item 15B: D3 hidden fairy-bottle room at (1, -25).
  // Reached via right-edge scroll from the D3 boss room (0, -25) once
  // the kid clears the 3-cell MHB corridor at row 5 cols 13-15. Single
  // dungeon screen with the one-time fairy_bottle pickup at (7, 5);
  // left-edge scroll returns to the boss room. NO warps — the kid
  // moves between rooms via normal scroll-edge transitions.
  rooms.set('1,-25', makeRoom(
    dungeonRoom({ w: true }, () => {}),
    [],
    [createItem('fairy_bottle', 7, 5)],
    { left: { screenX: 0, screenY: -25 } },
    [], [], 'dungeon'
  ));

  // ===== DUNGEON 4 "THE SNAKE" =====================================================
  // Sprint 23a — 9 rooms on y=-28..-34 spine + east/west wings off the hub.
  // Path: (0,-28) entrance → (0,-29) approach+map → (0,-30) compass+key (LOCKED N)
  //   → (0,-31) hub (stepladder NPC + gated red_key)
  //     → wing (-1,-31) heart-container alcove (bombable)
  //     → wing (1,-31) east key (Vires sub)
  //   → (0,-32) combat room (Sprint 28.9.7: water bridge removed)
  //   → (0,-33) pre-boss (RED door north)
  //   → (0,-34) boss room — Gleeok (Sprint 23b/c). No exit warps; kid
  //     leaves via triforce-pickup fanfare (engine.ts case 'triforce',
  //     sc.y=-34 → spawn at (0,5) col 7 row 3, same emergence as D1-D3).
  // Canon substitutions: Vire→Stalfos, Like-Like→Wallmaster, Wizzrobe Blue→
  //   Wizzrobe, Zol→Gel, Bubble→Keese. See SESSION_REPORT for the full table.

  // Entrance (0,-28): stairs warp back to overworld (0,5).
  rooms.set('0,-28', makeRoom(d4_entrance,
    [],
    [],
    { up: { screenX: 0, screenY: -29 } },
    [],
    [
      // Sprint 27-pre.1 Item 1: spawn (7-8, 6) → (8, 4) per playtest — the
      // (0,5) row-3 dock-band would auto-board the kid onto the raft when
      // landing too far north; landing at (8,4) is the safe meadow row.
      { tileCol: 7, tileRow: 9, targetScreen: { x: 0, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: 0, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: 0, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: 0, y: 5 }, spawnX: 8 * 16, spawnY: 4 * 16 },
    ],
    'dungeon'
  ));

  // Approach (0,-29): 3 Keese (Bubble sub) + MAP. Map is closer to entrance
  // than compass, per the Sprint 22 Item 12 rule.
  rooms.set('0,-29', makeRoom(d4_approach1_map,
    [createEnemy('keese', 4, 4), createEnemy('keese', 11, 5), createEnemy('keese', 7, 7)],
    // Sprint 28.6: heart removed (D4 audit) — map stays.
    [createItem('map', 7, 5)],
    { up: { screenX: 0, screenY: -30 }, down: { screenX: 0, screenY: -28 } },
    [], [], 'dungeon'
  ));

  // Compass + key (0,-30): 3 Gels (Zol sub) + Compass + Key. North door is
  // LOCKED — kid uses the key here on the way up to the hub.
  rooms.set('0,-30', makeRoom(d4_compass_key,
    [createEnemy('gel', 5, 4), createEnemy('gel', 10, 4), createEnemy('gel', 7, 7)],
    [createItem('compass', 7, 5), createItem('key', 12, 5)],
    { up: { screenX: 0, screenY: -31 }, down: { screenX: 0, screenY: -29 } },
    [], [], 'dungeon'
  ));

  // Hub (0,-31): Sprint 36 Item 18 — wallmasters replaced with darknuts.
  // Brief calls for "no wallmasters" in D4 to align with the D5+ canon
  // rule; the like-like flavour was Sprint 22 placeholder anyway.
  rooms.set('0,-31', makeRoom(d4_hub,
    [createEnemy('darknut', 5, 4), createEnemy('darknut', 10, 6)],
    [createGatedItem('red_key', 11, 7, 'hasStepladder')],
    {
      up: { screenX: 0, screenY: -32 },
      down: { screenX: 0, screenY: -30 },
      left: { screenX: -1, screenY: -31 },
      right: { screenX: 1, screenY: -31 },
    },
    [createNPC('old_man', 7, 3, 'TAKE THE STEPLADDER.', 'stepladder')],
    [], 'dungeon'
  ));

  // West wing (-1,-31): Sprint 23a Item 5 heart container alcove. Two
  // Stalfos (Vire sub) guard the room; the heart container sits in the
  // SW bombable alcove (rows 7-8 cols 2-3) — kid bombs t[7][4] to enter.
  // Sprint 33 Item 9: bombable wall on west edge → (-2,-31) yellow-rupee cache.
  // Sprint 36 Item 18: north `up` exit added → (-1,-32) west loop room.
  // North edge cols 7-8 row 1 are bombable; bombing opens the loop into
  // the new (-1,-32) room which itself bombs into (0,-32).
  {
    const r = makeRoom(d4_heart_alcove,
      [createEnemy('stalfos', 8, 4), createEnemy('stalfos', 9, 6)],
      [createItem('blue_rupee', 2, 7)],
      {
        right: { screenX: 0, screenY: -31 },
        left:  { screenX: -2, screenY: -31 },
        up:    { screenX: -1, screenY: -32 },
      },
      [], [], 'dungeon'
    );
    r.tiles[4][0] = F as TileType; r.tiles[5][0] = F as TileType; r.tiles[6][0] = F as TileType;
    r.tiles[4][1] = B as TileType; r.tiles[5][1] = B as TileType; r.tiles[6][1] = B as TileType;
    // Sprint 36 Item 18: north bombable pair for the new loop.
    r.tiles[1][7] = B as TileType; r.tiles[1][8] = B as TileType;
    rooms.set('-1,-31', r);
  }

  // Sprint 33 Item 9: D4 yellow-rupee cache (-2,-31) — bomb-gated west wing.
  rooms.set('-2,-31', makeRoom(d33_cache_e,
    [],
    [
      createItem('rupee', 3, 4), createItem('rupee', 5, 4), createItem('rupee', 7, 4), createItem('rupee', 10, 4), createItem('rupee', 12, 4),
      createItem('rupee', 4, 5), createItem('rupee', 6, 5), createItem('rupee', 9, 5), createItem('rupee', 11, 5), createItem('rupee', 13, 5),
    ],
    { right: { screenX: -1, screenY: -31 } },
    [], [], 'dungeon'
  ));

  // East wing (1,-31): 3 Stalfos (Vire sub) + a fairy + heart drop. A
  // breather room before the kid commits to the water-bridge.
  // Sprint 36 Item 18: north `up` exit added → (1,-32) east loop room.
  // North bombable pair (cols 7-8 row 1) closes the maze loop back to
  // the (0,-32) hub via the new east loop.
  {
    const r = makeRoom(d4_east_wing,
      [createEnemy('stalfos', 4, 4), createEnemy('stalfos', 7, 6), createEnemy('stalfos', 11, 5)],
      [createItem('fairy', 12, 5)],
      {
        left: { screenX: 0, screenY: -31 },
        up:   { screenX: 1, screenY: -32 },
      },
      [], [], 'dungeon'
    );
    r.tiles[1][7] = B as TileType; r.tiles[1][8] = B as TileType;
    rooms.set('1,-31', r);
  }

  // (0,-32): Sprint 28.9.7 deprecated the water strip; Sprint 36 Item 18
  // re-purposes this as the maze hub. Bombable wall pairs on BOTH side
  // walls connect to the new (-1,-32) and (1,-32) loop rooms — kid bombs
  // through, picks up loot, and the loop rooms re-emerge into the spine
  // via reciprocal bombable walls into (-1,-31) / (1,-31).
  {
    const r = makeRoom(d4_water_bridge,
      [createEnemy('wizzrobe', 4, 3), createEnemy('wizzrobe', 11, 7),
       createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
      [],
      {
        up: { screenX: 0, screenY: -33 },
        down: { screenX: 0, screenY: -31 },
        left:  { screenX: -1, screenY: -32 },
        right: { screenX:  1, screenY: -32 },
      },
      [], [], 'dungeon'
    );
    // Bombable walls at row 5 — west edge col 1 (kid bombs to enter
    // (-1,-32)) and east edge col 14 (kid bombs to enter (1,-32)).
    r.tiles[5][1]  = B as TileType;
    r.tiles[5][14] = B as TileType;
    rooms.set('0,-32', r);
  }

  // Sprint 36 Item 18: NEW — west loop (-1,-32). Reachable via the
  // (0,-32) west bombable wall AND via a north bombable wall on
  // (-1,-31). Closes a maze loop back to the main spine. Holds a
  // heart_container as the loop's reward.
  {
    const r = makeRoom(d4_heart_alcove,
      [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
      [createItem('heart_container', 7, 5)],
      {
        right: { screenX:  0, screenY: -32 },
        down:  { screenX: -1, screenY: -31 },
      },
      [], [], 'dungeon'
    );
    // Bombable wall on south edge col 7-8 lets the kid drop INTO
    // (-1,-31) without backtracking through (0,-32).
    r.tiles[9][7] = B as TileType;
    r.tiles[9][8] = B as TileType;
    rooms.set('-1,-32', r);
  }

  // Sprint 36 Item 18: NEW — east loop (1,-32). Reachable via the
  // (0,-32) east bombable wall AND via a north bombable wall on
  // (1,-31). Holds a 50-rupee tier blue rupee cluster as the loop
  // reward (plus a fairy for the kid who took the long way).
  {
    const r = makeRoom(d4_east_wing,
      [createEnemy('darknut', 4, 5), createEnemy('wizzrobe', 11, 5)],
      [createItem('blue_rupee', 5, 4), createItem('blue_rupee', 9, 4),
       createItem('blue_rupee', 7, 6), createItem('fairy', 12, 5)],
      {
        left: { screenX: 0, screenY: -32 },
        down: { screenX: 1, screenY: -31 },
      },
      [], [], 'dungeon'
    );
    r.tiles[9][7] = B as TileType;
    r.tiles[9][8] = B as TileType;
    rooms.set('1,-32', r);
  }

  // Pre-boss (0,-33): 2 Darknuts + 2 Keese. North door is RED (Sprint 16
  // unified rule). The kid's red_key (from the hub stepladder NPC's gated
  // drop) is consumed when stepping on the door.
  rooms.set('0,-33', makeRoom(d4_pre_boss,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5),
     createEnemy('keese', 4, 7), createEnemy('keese', 11, 7)],
    [createItem('heart', 7, 5), createItem('fairy', 12, 5)],
    { up: { screenX: 0, screenY: -34 }, down: { screenX: 0, screenY: -32 } },
    [], [], 'dungeon'
  ));

  // Boss room (0,-34): Sprint 23b Items 1+2 — Gleeok boss live.
  // 4 splayed heads at fixed offsets around a 32x32 body. Each head has
  // 4 HP (16 sword hits to clear). Heads bob sinusoidally and fire
  // boss_fireball ('gleeok_shot') every 1.8-2.4s, staggered. Body is
  // INVULNERABLE — only heads can be damaged (per-head hit detection in
  // damageGleeokHead). Last-head death triggers a 1.5s 'dying' anim,
  // then handleBossDefeat spawns the triforce piece. Pickup warps the
  // kid to (0,5) one tile south of the D4 cave mouth — see Sprint 22.7
  // Item 4 egress spec. No exit warps in this room (kid leaves via the
  // triforce flow or south door back to pre-boss).
  // Sprint 35 Item 8d: "Flooded throne" — 4 cosmetic 1-tile water tiles
  // in interior corners (rows 2/8, cols 2/13). They flank the arena
  // without blocking Gleeok body or head positions (which sit at rows
  // 4-5 cols 5-10 per the head offset math above). Kids without a
  // stepladder simply walk around them; with the ladder they could step
  // across, but no path forces the choice.
  // Sub-item 8d's "mid-D4 water-band room" is intentionally NOT added:
  // the (0,-32) bridge that previously held that role was removed in
  // Sprint 28.9.7 ("stepladder mechanic unreliable in playtest"). The
  // replacement waits for the deferred Sprint 34 D4 rebuild rather than
  // re-introducing the same regression.
  const d4BossRoom = makeRoom(d4_boss,
    [],
    [],
    { down: { screenX: 0, screenY: -33 } },
    [], [],
    'dungeon'
  );
  d4BossRoom.boss = {
    // Sprint 28.6: HP × 1.5: 16 → 24. Each head 4 → 6.
    // Sprint 28.9.8: pos.y 32 → 64. Body was pinned against the north
    // wall (rows 2-3); dropping it 2 rows down (rows 4-5) puts body
    // center at canvas pixel (128, 80) and gives the kid more visible
    // dodge room below. Vertical projectile pattern (A) now reads as
    // "fired from the middle of the room" rather than "from the wall."
    // Head offsets are unchanged — they're relative to body.pos so the
    // entire splay translates with the body.
    type: 'gleeok',
    pos: { x: 7 * 16, y: 4 * 16 },
    width: 32, height: 32,
    direction: 'down',
    health: 24, maxHealth: 24,        // 4 heads × 6 HP each
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
    gleeokPhase: 'active',
    gleeokDyingTimer: 0,
    heads: [
      // 2 heads splayed left of body, 2 right. Splay row matches the
      // body's vertical center (offsetY=8). bobPhase staggered so heads
      // don't all peak/trough simultaneously. fireTimer staggered 30..120
      // so the first volley arrives over ~2 seconds, not all at once.
      // fireDir starts 'down' but is rewritten every frame to track the
      // player (see updateBoss gleeok branch).
      { offsetX: -32, offsetY: 8, health: 6, maxHealth: 6, dead: false, fireTimer: 30,  fireDir: 'down', bobPhase: 0 },
      { offsetX: -16, offsetY: 8, health: 6, maxHealth: 6, dead: false, fireTimer: 60,  fireDir: 'down', bobPhase: Math.PI / 2 },
      { offsetX: 32,  offsetY: 8, health: 6, maxHealth: 6, dead: false, fireTimer: 90,  fireDir: 'down', bobPhase: Math.PI },
      { offsetX: 48,  offsetY: 8, health: 6, maxHealth: 6, dead: false, fireTimer: 120, fireDir: 'down', bobPhase: 3 * Math.PI / 2 },
    ],
  };
  // Sprint 35 Item 8d: cosmetic flooded-throne corners.
  d4BossRoom.tiles[2][2]  = W;
  d4BossRoom.tiles[2][13] = W;
  d4BossRoom.tiles[8][2]  = W;
  d4BossRoom.tiles[8][13] = W;
  rooms.set('0,-34', d4BossRoom);

  // ===== DUNGEON 5 "THE LIZARD" =====================================================
  // Sprint 30: rebuilt from Sprint 25 stubs. y range -35..-46. 12 rooms.
  // 10-spine (with one non-adjacent jump -41 → -44) + 2 wings (map / compass).
  // Map and compass live in the wings (effort-to-reach per locked rule).
  // Boss Gohma at (0,-46), 4 HP, eye-only-vulnerable to ARROWS.
  // Old D5 (Sprint 25, y=-35..-40) and old D6 (Sprint 25, y=-41..-46) deleted
  // wholesale; see D5_OLD_INVENTORY.md.

  // (0,-35) Entrance. South stairs warp out to overworld (-4,-1).
  rooms.set('0,-35', makeRoom(d5_entrance,
    [createEnemy('keese', 4, 4), createEnemy('keese', 11, 5)],
    // 1 key drop on the floor — used at the (0,-38) keyed door.
    [createItem('key', 7, 5)],
    { up: { screenX: 0, screenY: -36 } },
    [],
    [
      { tileCol: 7, tileRow: 9, targetScreen: { x: -4, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: -4, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: -4, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -4, y: -1 }, spawnX: 7 * 16, spawnY: 4 * 16 },
    ],
    'dungeon'
  ));

  // (0,-36) Bombable wall #1 — north scroll blocked until bombed.
  rooms.set('0,-36', makeRoom(d5_bombable_1,
    [createEnemy('keese', 4, 7), createEnemy('keese', 11, 7), createEnemy('gel', 7, 5)],
    [],
    { up: { screenX: 0, screenY: -37 }, down: { screenX: 0, screenY: -35 } },
    [], [], 'dungeon'
  ));

  // (0,-37) Hub — 4 exits. North continues spine; east/west are item wings.
  rooms.set('0,-37', makeRoom(d5_hub,
    [createEnemy('darknut', 5, 4), createEnemy('darknut', 10, 4), createEnemy('gel', 7, 7)],
    [],
    {
      up: { screenX: 0, screenY: -38 },
      down: { screenX: 0, screenY: -36 },
      left: { screenX: -1, screenY: -37 },
      right: { screenX: 1, screenY: -37 },
    },
    [], [], 'dungeon'
  ));

  // (-1,-37) MAP wing — west dead-end. 3 goriya guarding the map.
  // Sprint 33 Item 9: bombable wall on west edge → (-2,-37) blue-rupee cache.
  {
    const r = makeRoom(d5_map_wing,
      [createEnemy('goriya', 5, 4), createEnemy('goriya', 8, 6), createEnemy('goriya', 11, 5)],
      [createItem('map', 7, 5)],
      { right: { screenX: 0, screenY: -37 }, left: { screenX: -2, screenY: -37 } },
      [], [], 'dungeon'
    );
    r.tiles[4][0] = F as TileType; r.tiles[5][0] = F as TileType; r.tiles[6][0] = F as TileType;
    r.tiles[4][1] = B as TileType; r.tiles[5][1] = B as TileType; r.tiles[6][1] = B as TileType;
    rooms.set('-1,-37', r);
  }

  // Sprint 36 Item 17: D5 (-2,-37) — dino-egg key room. Replaces the
  // Sprint 33 Item 9 blue-rupee cache. The kid bombs through (-1,-37)
  // col 1 to enter; inside they face one hard-blue darknut (HP 8,
  // aggressive=true; guaranteedDrop bomb_pickup) and the dino egg at
  // (10, 4). The darknut's bombs crack the egg (hp=10, bomb=2 →
  // 5 bombs); the egg hatches a regular yellow KEY (not red_key).
  // The key was the missing piece blocking D5 progression — without
  // this room the kid hit the first locked door with no key.
  //
  // The room only has one exit (right back to (-1,-37) bombable wall
  // gap), so the brief's "doors don't open until cleared" gating is
  // implicit at the room scope — the kid has no other way out.
  {
    const r = makeRoom(d33_cache_e,
      [
        // Hard-blue darknut: 2× HP (4 → 8), aggressive cadence, and
        // guaranteed bomb_pickup on death so the kid can crack the egg.
        Object.assign(createEnemy('darknut', 4, 6), {
          health: 8,
          aggressive: true,
          guaranteedDrop: 'bomb_pickup' as const,
        }),
      ],
      [],
      { right: { screenX: -1, screenY: -37 } },
      [], [], 'dungeon'
    );
    r.egg = {
      pos: { x: 10 * 16, y: 4 * 16 },
      width: 16, height: 16,
      hp: 10, maxHp: 10,
      active: true, hatched: false,
      hatchItems: ['key'],
    };
    rooms.set('-2,-37', r);
  }

  // (1,-37) COMPASS wing — east dead-end. 2 wizzrobes guarding the compass.
  rooms.set('1,-37', makeRoom(d5_compass_wing,
    [createEnemy('wizzrobe', 4, 4), createEnemy('wizzrobe', 11, 6)],
    [createItem('compass', 7, 5)],
    { left: { screenX: 0, screenY: -37 } },
    [], [], 'dungeon'
  ));

  // (0,-38) Keyed door north — consumes the (0,-35) key drop.
  rooms.set('0,-38', makeRoom(d5_keyed_door,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [],
    { up: { screenX: 0, screenY: -39 }, down: { screenX: 0, screenY: -37 } },
    [], [], 'dungeon'
  ));

  // (0,-39) Bullseye gate + EGG room. Sprint 35 Item 2 retires the direct
  // red_key floor drop in favour of an egg the kid must crack to hatch
  // red_key + purple_rupee.
  //
  // Geometry stays the same — two BE rings:
  //   1. Row 1 cols 7-8 — north-doorway gate (kid must shoot to leave N).
  //   2. Cardinal neighbours of the EGG pillar at (col=11, row=7):
  //      (10,7), (12,7), (11,6), (11,8). The kid shoots one of those BE
  //      tiles to open a clip-pickup line to the egg over the wall pillar.
  //      The wall pillar is retained so the kid never stands on the egg
  //      cell — keeps the bullseye ring as the only way to land hits.
  //
  // Old man dialogue: 'FOR THE BRAVE.' He no longer hands over an item; on
  // first interaction the room's egg flips active=true. Egg has 10 HP;
  // sword=1, arrow=1, bomb=2. On hp<=0 the egg hatches → red_key +
  // purple_rupee spawn at the egg position; egg.hatched=true persists.
  {
    const r = makeRoom(d5_redkey_npc,
      [createEnemy('wizzrobe', 4, 5), createEnemy('wizzrobe', 11, 5)],
      [],
      { up: { screenX: 0, screenY: -40 }, down: { screenX: 0, screenY: -38 } },
      [{
        type: 'old_man', pos: { x: 4 * 16, y: 3 * 16 }, width: 16, height: 16,
        message: 'FOR THE BRAVE.', given: false, spawnsEgg: true,
      }],
      [], 'dungeon'
    );
    r.tiles[1][7] = BE as TileType;
    r.tiles[1][8] = BE as TileType;
    r.tiles[7][10] = BE as TileType;
    r.tiles[7][12] = BE as TileType;
    r.tiles[6][11] = BE as TileType;
    r.tiles[8][11] = BE as TileType;
    r.egg = {
      pos: { x: 11 * 16, y: 7 * 16 },
      width: 16, height: 16,
      hp: 10, maxHp: 10,
      active: false, hatched: false,
    };
    rooms.set('0,-39', r);
  }

  // (0,-40) Bombable wall #2 — north scroll blocked until bombed.
  rooms.set('0,-40', makeRoom(d5_bombable_2,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [],
    { up: { screenX: 0, screenY: -41 }, down: { screenX: 0, screenY: -39 } },
    [], [], 'dungeon'
  ));

  // (0,-41) Heart-pickup alcove + onward to (0,-44) — non-adjacent jump.
  // The "alcove" is just a heart on the floor; kid grabs it and continues N.
  rooms.set('0,-41', makeRoom(d5_alcove_jump,
    [createEnemy('lynel', 7, 5)],
    [createItem('heart', 4, 5)],
    // n→(0,-44) is a non-adjacent screen scroll — narratively the kid
    // descends a staircase that runs two screens deep before resurfacing.
    // Engine supports arbitrary {screenX, screenY} on exits.
    { up: { screenX: 0, screenY: -44 }, down: { screenX: 0, screenY: -40 } },
    [], [], 'dungeon'
  ));

  // (0,-44) Deep approach — rupee cluster + heavy guard (darknut + lynel).
  rooms.set('0,-44', makeRoom(d5_deep,
    [createEnemy('darknut', 5, 4), createEnemy('darknut', 10, 4), createEnemy('lynel', 7, 7)],
    [createItem('blue_rupee', 4, 5), createItem('blue_rupee', 7, 5), createItem('red_rupee', 11, 5)],
    // s→(0,-41) closes the non-adjacent jump back to the alcove room.
    { up: { screenX: 0, screenY: -45 }, down: { screenX: 0, screenY: -41 } },
    [], [], 'dungeon'
  ));

  // (0,-45) Pre-boss — RED door north consumes red_key from (0,-39).
  rooms.set('0,-45', makeRoom(d5_pre_boss,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [createItem('fairy', 12, 5)],
    { up: { screenX: 0, screenY: -46 }, down: { screenX: 0, screenY: -44 } },
    [], [], 'dungeon'
  ));

  // (0,-46) Gohma boss arena. 4 HP, eye-only-vulnerable to arrows when open.
  // No projectiles — pure timing/dodge fight. Horizontal patrol speed 0.5.
  // Per-room ephemeral fields gohma_eye_state / gohma_eye_timer drive the
  // open/closed cycle; not persisted in saves (recreated by buildWorldMap).
  const d5BossRoom = makeRoom(d5_boss,
    [],
    [],
    { down: { screenX: 0, screenY: -45 } },
    [], [],
    'dungeon'
  );
  d5BossRoom.boss = {
    type: 'gohma',
    pos: { x: 7 * 16, y: 4 * 16 },
    width: 32, height: 32,
    direction: 'right',     // initial patrol direction
    health: 4, maxHealth: 4,
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
    gohma_eye_state: 'closed',
    gohma_eye_timer: 0,
  };
  rooms.set('0,-46', d5BossRoom);

  // ===== DUNGEON 6 "THE DRAGON" ====================================================
  // Sprint 31 — 12-room branched maze, y=-61..-72. Lanmola boss at (0,-72).
  // Critical-path gates: keyed door at (0,-63), bombable wall at (0,-64),
  // bullseye + old man red_key at (0,-65), bombable wall at (0,-66), red
  // door at (0,-71). Wings: map (-1,-63), compass (1,-63), rupee (-1,-65),
  // heart (1,-65). See d6_* template comments above for layout rationale.

  // (0,-61) Entrance — south scroll warps to overworld (-4,-2) cave-mouth.
  rooms.set('0,-61', makeRoom(d6_entrance,
    [],
    [],
    { up: { screenX: 0, screenY: -62 } },
    [],
    [
      { tileCol: 7, tileRow: 9, targetScreen: { x: -4, y: -2 }, spawnX: 7 * 16, spawnY: 5 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: -4, y: -2 }, spawnX: 8 * 16, spawnY: 5 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: -4, y: -2 }, spawnX: 7 * 16, spawnY: 5 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -4, y: -2 }, spawnX: 8 * 16, spawnY: 5 * 16 },
    ],
    'dungeon'
  ));

  // (0,-62) Approach — drops the floor key consumed at the (0,-63) lock.
  // Light intro mix: keese×2 + gel×2 (filler tier).
  rooms.set('0,-62', makeRoom(d6_approach,
    [createEnemy('keese', 4, 4), createEnemy('keese', 11, 4),
     createEnemy('gel', 7, 5), createEnemy('gel', 7, 7)],
    [createItem('key', 7, 5)],
    { up: { screenX: 0, screenY: -63 }, down: { screenX: 0, screenY: -61 } },
    [], [], 'dungeon'
  ));

  // (0,-63) Keyed-door junction — heavy darknut guard at the lock. East
  // and west exits open the map + compass wings.
  rooms.set('0,-63', makeRoom(d6_keyed_door,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [],
    {
      up: { screenX: 0, screenY: -64 },
      down: { screenX: 0, screenY: -62 },
      left: { screenX: -1, screenY: -63 },
      right: { screenX: 1, screenY: -63 },
    },
    [], [], 'dungeon'
  ));

  // (-1,-63) MAP wing — west dead-end. 2 goriya + 1 wizzrobe guard the map.
  // Sprint 33 Item 9: bombable wall on west edge → (-2,-63) blue-rupee cache.
  {
    const r = makeRoom(d6_map_wing,
      [createEnemy('goriya', 5, 4), createEnemy('goriya', 8, 6),
       createEnemy('wizzrobe', 11, 5)],
      [createItem('map', 7, 5)],
      { right: { screenX: 0, screenY: -63 }, left: { screenX: -2, screenY: -63 } },
      [], [], 'dungeon'
    );
    r.tiles[4][0] = F as TileType; r.tiles[5][0] = F as TileType; r.tiles[6][0] = F as TileType;
    r.tiles[4][1] = B as TileType; r.tiles[5][1] = B as TileType; r.tiles[6][1] = B as TileType;
    rooms.set('-1,-63', r);
  }

  // Sprint 33 Item 9: D6 blue-rupee cache (-2,-63) — bomb-gated west wing.
  rooms.set('-2,-63', makeRoom(d33_cache_e,
    [],
    [
      createItem('blue_rupee', 3, 4), createItem('blue_rupee', 5, 4), createItem('blue_rupee', 7, 4), createItem('blue_rupee', 10, 4), createItem('blue_rupee', 12, 4),
      createItem('blue_rupee', 4, 5), createItem('blue_rupee', 6, 5), createItem('blue_rupee', 9, 5), createItem('blue_rupee', 11, 5), createItem('blue_rupee', 13, 5),
    ],
    { right: { screenX: -1, screenY: -63 } },
    [], [], 'dungeon'
  ));

  // (1,-63) COMPASS wing — east dead-end. 2 wizzrobes guard the compass.
  rooms.set('1,-63', makeRoom(d6_compass_wing,
    [createEnemy('wizzrobe', 4, 4), createEnemy('wizzrobe', 11, 6)],
    [createItem('compass', 7, 5)],
    { left: { screenX: 0, screenY: -63 } },
    [], [], 'dungeon'
  ));

  // (0,-64) Bombable wall #1 — keese + gel filler on the bombing puzzle.
  rooms.set('0,-64', makeRoom(d6_bombable_1,
    [createEnemy('keese', 4, 7), createEnemy('keese', 11, 7),
     createEnemy('gel', 5, 5), createEnemy('gel', 10, 5)],
    [],
    { up: { screenX: 0, screenY: -65 }, down: { screenX: 0, screenY: -63 } },
    [], [], 'dungeon'
  ));

  // (0,-65) Bullseye gate + old man red_key NPC. Two BE rings (mirrors D5
  // Sprint 28.9.10): row 1 cols 7-8 gate the north doorway, and the four
  // cardinal neighbours of the red_key wall pillar at (col=11, row=7) —
  // (10,7), (12,7), (11,6), (11,8) — gate the pickup itself. Replaces the
  // pre-Sprint-28.9.10 hasBow gate (always-true once the kid leaves D2).
  // East/west exits to heart + rupee dead-ends. Wizzrobe×2 ranged threat.
  {
    const r = makeRoom(d6_bullseye_oldman,
      [createEnemy('wizzrobe', 4, 5), createEnemy('wizzrobe', 11, 5)],
      [createItem('red_key', 11, 7)],
      {
        up: { screenX: 0, screenY: -66 },
        down: { screenX: 0, screenY: -64 },
        left: { screenX: -1, screenY: -65 },
        right: { screenX: 1, screenY: -65 },
      },
      [createNPC('old_man', 4, 3, 'AIM TRUE. THE EYE BLOCKS THE WAY.', 'red_key')],
      [], 'dungeon'
    );
    r.tiles[1][7] = BE as TileType;
    r.tiles[1][8] = BE as TileType;
    r.tiles[7][10] = BE as TileType;
    r.tiles[7][12] = BE as TileType;
    r.tiles[6][11] = BE as TileType;
    r.tiles[8][11] = BE as TileType;
    rooms.set('0,-65', r);
  }

  // (1,-65) HEART + RED RING dead-end. Sprint 35 Item 5: this east wing
  // becomes the canonical home of the D6 second old man — gives red_ring
  // (1.5-heart cap). The legacy darknut/goriya combat was removed (old
  // man rooms are non-combat by convention) and the floor heart kept so
  // the dead-end still has its low-tier consolation pickup.
  rooms.set('1,-65', makeRoom(d6_heart_alcove,
    [],
    [createItem('heart', 7, 5)],
    { left: { screenX: 0, screenY: -65 } },
    [createNPC('old_man', 4, 3, 'TAKE IT. STAND STRONG.', 'red_ring')],
    [], 'dungeon'
  ));

  // (-1,-65) FLOODED RUPEE SUB-BASEMENT — Sprint 35 Item 8e repurpose.
  // Was: wizzrobe + goriya guarding a 30r tier cluster (3 mixed rupees).
  // Now: a single vertical water column at col 7 (rows 1-9) cuts the
  // room east/west. Kid enters from the east (col 15 spawn) and needs
  // the stepladder to bridge col 7 westward. West half (cols 1-6) holds
  // 30 blue_rupees (=150r) arranged in a 6×5 grid spread across rows
  // 2-7. Combat is removed — this is a pure puzzle reward room and the
  // surrounding D6 spine already supplies the dungeon's combat density.
  // Pre-ladder kid can scroll in but can't reach the cache; post-ladder
  // they scoop the entire 150r in one visit.
  {
    const r = makeRoom(d6_rupee_alcove,
      [],
      [],
      { right: { screenX: 0, screenY: -65 } },
      [], [], 'dungeon'
    );
    for (let row = 1; row <= 9; row++) r.tiles[row][7] = W;
    for (let row = 2; row <= 7; row++) {
      for (let col = 1; col <= 5; col++) {
        r.items.push(createItem('blue_rupee', col, row));
      }
    }
    rooms.set('-1,-65', r);
  }

  // (0,-66) Bombable wall #2 — north scroll bridges the non-adjacent jump
  // to (0,-71) (4 empty screens between, narratively a long staircase).
  rooms.set('0,-66', makeRoom(d6_bombable_2,
    [createEnemy('darknut', 5, 5), createEnemy('gel', 7, 5),
     createEnemy('gel', 7, 7), createEnemy('keese', 11, 4)],
    [],
    { up: { screenX: 0, screenY: -71 }, down: { screenX: 0, screenY: -65 } },
    [], [], 'dungeon'
  ));

  // (0,-71) Pre-boss — RED door north consumes red_key from (0,-65) NPC.
  // Heavy boss-approach guard: lynel + 2 darknuts.
  rooms.set('0,-71', makeRoom(d6_pre_boss,
    [createEnemy('lynel', 7, 5), createEnemy('darknut', 4, 7),
     createEnemy('darknut', 11, 7)],
    [],
    { up: { screenX: 0, screenY: -72 }, down: { screenX: 0, screenY: -66 } },
    [], [], 'dungeon'
  ));

  // (0,-72) Lanmola boss arena. 8 HP, sword-vulnerable always, no
  // projectiles. Per-room ephemeral fields (moveTimer / attackTimer /
  // hurtTimer / phase) drive the AI state-machine in updateBoss; not
  // persisted in saves (rebuilt by buildWorldMap on every screen load).
  const d6BossRoom = makeRoom(d6_boss,
    [],
    [],
    { down: { screenX: 0, screenY: -71 } },
    [], [],
    'dungeon'
  );
  d6BossRoom.boss = {
    type: 'lanmola',
    pos: { x: 7 * 16, y: 4 * 16 },
    width: 16, height: 16,        // serpent body box (renderer draws 16x16)
    direction: 'right',           // initial heading
    health: 8, maxHealth: 8,
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
  };
  rooms.set('0,-72', d6BossRoom);

  // ===== DUNGEON 7 "THE DEMON" =====================================================
  // Sprint 32 full rebuild. 12 rooms in y=-47..-54 (entrance + boss
  // unchanged so DUNGEON_RESPAWN_RESET / RED_DOOR_TO_DUNGEON / roomToDungeon
  // / dungeonEntranceFor stay valid). Replaces the Sprint 25 8-room linear
  // spine. Branched-with-purpose: 4 wings off the bombable_1 (-49) and
  // bullseye/OM (-51) junctions; map+compass off-spine; bullseye-gated
  // red_key matching Sprint 28.9.10 D5/D6; 2 bombable walls + 1 keyed door
  // on the critical path; 1 heart dead-end + 1 rupee dead-end; all hard-
  // tier enemies (darknut/wizzrobe/lynel + keese/gel filler), no wallmasters.

  // (0,-47) Entrance. South-warp tiles back to the (-4,5) overworld
  // cave-mouth (Sprint 25 Item 3 wiring; UNCHANGED).
  rooms.set('0,-47', makeRoom(d7_entrance,
    [],
    [],
    { up: { screenX: 0, screenY: -48 } },
    [],
    [
      { tileCol: 7, tileRow: 9, targetScreen: { x: -4, y: 5 }, spawnX: 7 * 16, spawnY: 3 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: -4, y: 5 }, spawnX: 8 * 16, spawnY: 3 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: -4, y: 5 }, spawnX: 7 * 16, spawnY: 3 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: -4, y: 5 }, spawnX: 8 * 16, spawnY: 3 * 16 },
    ],
    'dungeon'
  ));

  // (0,-48) Approach — light combat lobby that drops the floor `key`
  // consumed at (0,-50). Hard-tier filler.
  rooms.set('0,-48', makeRoom(d7_approach,
    [createEnemy('keese', 4, 4), createEnemy('keese', 11, 5), createEnemy('darknut', 7, 7)],
    [createItem('key', 7, 5)],
    { up: { screenX: 0, screenY: -49 }, down: { screenX: 0, screenY: -47 } },
    [], [], 'dungeon'
  ));

  // (0,-49) Bombable wall #1 + map/rupee junction. Interior wall row 2
  // cols 2-13 with B at cols 7-8 blocks N transit until bombed. East/
  // west exits remain free so the kid can collect the map + rupee
  // detours before committing a bomb to continue north.
  rooms.set('0,-49', makeRoom(d7_bombable_1,
    [createEnemy('wizzrobe', 5, 5), createEnemy('wizzrobe', 10, 5),
     createEnemy('gel', 7, 7)],
    [],
    {
      up: { screenX: 0, screenY: -50 },
      down: { screenX: 0, screenY: -48 },
      left: { screenX: -1, screenY: -49 },
      right: { screenX: 1, screenY: -49 },
    },
    [], [], 'dungeon'
  ));

  // (-1,-49) MAP wing — west dead-end. Hard combat (darknut + wizzrobe).
  // Sprint 33 Item 9: bombable wall on west edge → (-2,-49) blue-rupee cache.
  {
    const r = makeRoom(d7_map_wing,
      [createEnemy('darknut', 5, 5), createEnemy('wizzrobe', 11, 5)],
      [createItem('map', 7, 5)],
      { right: { screenX: 0, screenY: -49 }, left: { screenX: -2, screenY: -49 } },
      [], [], 'dungeon'
    );
    r.tiles[4][0] = F as TileType; r.tiles[5][0] = F as TileType; r.tiles[6][0] = F as TileType;
    r.tiles[4][1] = B as TileType; r.tiles[5][1] = B as TileType; r.tiles[6][1] = B as TileType;
    rooms.set('-1,-49', r);
  }

  // Sprint 33 Item 9: D7 blue-rupee cache (-2,-49) — bomb-gated west wing.
  rooms.set('-2,-49', makeRoom(d33_cache_e,
    [],
    [
      createItem('blue_rupee', 3, 4), createItem('blue_rupee', 5, 4), createItem('blue_rupee', 7, 4), createItem('blue_rupee', 10, 4), createItem('blue_rupee', 12, 4),
      createItem('blue_rupee', 4, 5), createItem('blue_rupee', 6, 5), createItem('blue_rupee', 9, 5), createItem('blue_rupee', 11, 5), createItem('blue_rupee', 13, 5),
    ],
    { right: { screenX: -1, screenY: -49 } },
    [], [], 'dungeon'
  ));

  // (1,-49) SACRIFICIAL PIT — Sprint 35 Item 8f repurpose.
  // Was: 2 blue + 1 red rupee (~30r) guarded by lynel + goriya.
  // Now: a 3×3 water pit decorates the centre (rows 4-6 cols 7-9) for
  // atmosphere; the 4 interior corners (col 1 row 1, col 14 row 1,
  // col 1 row 9, col 14 row 9) each hold a blue_rupee. Each corner is
  // ringed by two single-tile water gates (one orthogonal each) so the
  // stepladder is required from either approach direction. Combat
  // removed — pure puzzle reward room. Total = 20r (4×5), down from
  // 30r; the gating mechanic is the new value, and D7 already has the
  // (-2,-49) bombable rupee cache for additional currency.
  {
    const r = makeRoom(d7_rupee_alcove,
      [],
      [
        createItem('blue_rupee', 1, 1),
        createItem('blue_rupee', 14, 1),
        createItem('blue_rupee', 1, 9),
        createItem('blue_rupee', 14, 9),
      ],
      { left: { screenX: 0, screenY: -49 } },
      [], [], 'dungeon'
    );
    // Per-corner water gates (one orthogonal pair each, no two-tile
    // band — ladder bridges both approach directions).
    r.tiles[1][2]  = W; r.tiles[2][1]  = W; // NW gates
    r.tiles[1][13] = W; r.tiles[2][14] = W; // NE gates
    r.tiles[9][2]  = W; r.tiles[8][1]  = W; // SW gates
    r.tiles[9][13] = W; r.tiles[8][14] = W; // SE gates
    // 3×3 cosmetic pit at the centre.
    for (let row = 4; row <= 6; row++) {
      for (let col = 7; col <= 9; col++) {
        r.tiles[row][col] = W;
      }
    }
    rooms.set('1,-49', r);
  }

  // (0,-50) Keyed-door chokepoint — interior L tiles row 2 cols 7-8.
  // Heavy darknut guard at the lock.
  rooms.set('0,-50', makeRoom(d7_keyed_door,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    [],
    { up: { screenX: 0, screenY: -51 }, down: { screenX: 0, screenY: -49 } },
    [], [], 'dungeon'
  ));

  // (0,-51) Bullseye gate + old_man red_key NPC + compass/heart junction.
  // 4 BE tiles ring the red_key wall pillar at (col=11, row=7) — same
  // Sprint 28.9.10 pattern as D5 (0,-39) and D6 (0,-65). The kid shoots
  // each BE with the bow to clear the cardinal pickup approaches; only
  // then can they collide with the red_key tile. NPC dialogue mirrors
  // the D5/D6 hint. East/west exits to compass + heart wings.
  {
    const r = makeRoom(d7_bullseye_oldman,
      [createEnemy('wizzrobe', 4, 5), createEnemy('wizzrobe', 11, 5)],
      [createItem('red_key', 11, 7)],
      {
        up: { screenX: 0, screenY: -52 },
        down: { screenX: 0, screenY: -50 },
        left: { screenX: -1, screenY: -51 },
        right: { screenX: 1, screenY: -51 },
      },
      [createNPC('old_man', 4, 3, 'AIM TRUE. THE EYE BLOCKS THE WAY.', 'red_key')],
      [], 'dungeon'
    );
    r.tiles[7][10] = BE as TileType;
    r.tiles[7][12] = BE as TileType;
    r.tiles[6][11] = BE as TileType;
    r.tiles[8][11] = BE as TileType;
    rooms.set('0,-51', r);
  }

  // (-1,-51) COMPASS wing — west dead-end. Hard combat.
  rooms.set('-1,-51', makeRoom(d7_compass_wing,
    [createEnemy('wizzrobe', 5, 5), createEnemy('darknut', 11, 5)],
    [createItem('compass', 7, 5)],
    { right: { screenX: 0, screenY: -51 } },
    [], [], 'dungeon'
  ));

  // (1,-51) HEART + BLUE RING dead-end. Sprint 35 Item 6: this east wing
  // becomes the canonical home of the D7 second old man — gives blue_ring
  // (1-heart cap, stricter than red). Mirrors the Sprint 35 Item 5 D6
  // (1,-65) repurpose: heart pickup retained, enemies removed (old-man
  // rooms are non-combat), new NPC added.
  rooms.set('1,-51', makeRoom(d7_heart_alcove,
    [],
    [createItem('heart', 7, 5)],
    { left: { screenX: 0, screenY: -51 } },
    [createNPC('old_man', 4, 3, "TRUE WARRIOR'S COLOR.", 'blue_ring')],
    [], 'dungeon'
  ));

  // (0,-52) Bombable wall #2 — second interior bomb gate before the
  // pre-boss. Filler combat (gel + keese) so the bombing puzzle has
  // ambient pressure.
  rooms.set('0,-52', makeRoom(d7_bombable_2,
    [createEnemy('gel', 5, 5), createEnemy('gel', 10, 5),
     createEnemy('keese', 4, 7), createEnemy('keese', 11, 7)],
    [],
    { up: { screenX: 0, screenY: -53 }, down: { screenX: 0, screenY: -51 } },
    [], [], 'dungeon'
  ));

  // (0,-53) Pre-boss — RED door north consumes the red_key from (0,-51).
  // Heavy boss-approach guard: lynel + 2 darknuts.
  rooms.set('0,-53', makeRoom(d7_pre_boss,
    [createEnemy('lynel', 7, 5), createEnemy('darknut', 4, 7),
     createEnemy('darknut', 11, 7)],
    [],
    { up: { screenX: 0, screenY: -54 }, down: { screenX: 0, screenY: -52 } },
    [], [], 'dungeon'
  ));

  // (0,-54) Patra boss arena. 3-head floating boss with heads[] structure
  // — body drifts, heads each fire boss_fireballs on staggered timers.
  // Sprint 33 Item 4: HP retune 24 → 12 (3 heads × 4 HP). The Sprint 28.6
  // ×1.5 inflation (15 → 24) was never validated in playtest; the new
  // values bring Patra in line with the kid's typical bow load by D7.
  // Body invulnerable; only heads damageable via damageManhandlaHead.
  const d7BossRoom = makeRoom(d7_boss,
    [],
    [],
    { down: { screenX: 0, screenY: -53 } },
    [], [],
    'dungeon'
  );
  d7BossRoom.boss = {
    type: 'patra',
    pos: { x: 7 * 16, y: 4 * 16 },
    width: 32, height: 32,
    direction: 'down',
    health: 12, maxHealth: 12,
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
    driftDx: 0.4, driftDy: 0.3,
    heads: [
      { offsetX: 0,  offsetY: 0,  health: 4, maxHealth: 4, dead: false, fireTimer: 60,  fireDir: 'left'  },
      { offsetX: 16, offsetY: 0,  health: 4, maxHealth: 4, dead: false, fireTimer: 100, fireDir: 'right' },
      { offsetX: 8,  offsetY: 16, health: 4, maxHealth: 4, dead: false, fireTimer: 140, fireDir: 'down'  },
    ],
  };
  rooms.set('0,-54', d7BossRoom);

  // ===== DUNGEON 8 "THE LION" ======================================================
  // Sprint 26 Item 1 — 6-spine + 2-wing pattern. Hub at (0,-58) opens east/west
  // wings, plus n→pre_boss, s→compass.
  // Boss: Lion — stalk + charge predator. 14 HP, always vulnerable.
  rooms.set('0,-55', makeRoom(d8_entrance,
    [],
    [],
    { up: { screenX: 0, screenY: -56 } },
    [],
    [
      // Sprint 27-pre.1 Item 1: D8 dungeon-exit warps land kid at (4,6)
      // (was (5,4) per the original D8 build). New landing matches the
      // canon (4,-1) cave-mouth layout — col 4 row 6 sits on a clean
      // grass tile south-west of the cave overlay.
      { tileCol: 7, tileRow: 9, targetScreen: { x: 4, y: -1 }, spawnX: 4 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 9, targetScreen: { x: 4, y: -1 }, spawnX: 4 * 16, spawnY: 6 * 16 },
      { tileCol: 7, tileRow: 10, targetScreen: { x: 4, y: -1 }, spawnX: 4 * 16, spawnY: 6 * 16 },
      { tileCol: 8, tileRow: 10, targetScreen: { x: 4, y: -1 }, spawnX: 4 * 16, spawnY: 6 * 16 },
    ],
    'dungeon'
  ));

  rooms.set('0,-56', makeRoom(d8_approach,
    [createEnemy('darknut', 5, 4), createEnemy('darknut', 10, 5), createEnemy('wizzrobe', 7, 7)],
    [createItem('map', 7, 5)],
    { up: { screenX: 0, screenY: -57 }, down: { screenX: 0, screenY: -55 } },
    [], [], 'dungeon'
  ));

  rooms.set('0,-57', makeRoom(d8_compass,
    [createEnemy('lynel', 7, 5), createEnemy('wizzrobe', 4, 7), createEnemy('wizzrobe', 11, 7)],
    [createItem('compass', 5, 5), createItem('key', 11, 5)],
    { up: { screenX: 0, screenY: -58 }, down: { screenX: 0, screenY: -56 } },
    [], [], 'dungeon'
  ));

  // Sprint 32 B1: bullseye-gated red_key. Pre-Sprint-32 the red_key sat
  // on plain floor at (col=7, row=7) un-gated; the kid grabbed it on
  // first walk-through (same class of bug just patched in D5/D6 by
  // Sprint 28.9.10 and just now in D7 by Sprint 32 part A). Fix: move
  // the red_key onto the wall pillar at (col=11, row=7) (added to
  // d8_hub above), surround with a 4-tile BE ring at the cardinal
  // neighbours, and add an old_man NPC with the canonical hint dialogue.
  // Bow + 4 arrows now required to clear the ring.
  {
    const r = makeRoom(d8_hub,
      [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
      [createItem('red_key', 11, 7)],
      {
        up: { screenX: 0, screenY: -59 },
        down: { screenX: 0, screenY: -57 },
        left: { screenX: -1, screenY: -58 },
        right: { screenX: 1, screenY: -58 },
      },
      [createNPC('old_man', 4, 3, 'AIM TRUE. THE EYE BLOCKS THE WAY.', 'red_key')],
      [], 'dungeon'
    );
    r.tiles[7][10] = BE as TileType;
    r.tiles[7][12] = BE as TileType;
    r.tiles[6][11] = BE as TileType;
    r.tiles[8][11] = BE as TileType;
    rooms.set('0,-58', r);
  }

  // Sprint 32 B2: empty west wing gets a fairy reward. Pre-Sprint-32
  // the wing held a single lynel and no item (Sprint 28.6 audit had
  // removed the heart with no replacement), so the detour was pure
  // combat with no payoff. Fairy fits the lynel pairing — heavy hitter
  // → recovery — and sits at the canonical (col=4, row=5) reward spot.
  // Sprint 33 Item 9: bombable wall on west edge → (-2,-58) blue-rupee cache.
  {
    const r = makeRoom(d8_west,
      [createEnemy('lynel', 8, 5)],
      [createItem('fairy', 4, 5)],
      { right: { screenX: 0, screenY: -58 }, left: { screenX: -2, screenY: -58 } },
      [], [], 'dungeon'
    );
    r.tiles[4][0] = F as TileType; r.tiles[5][0] = F as TileType; r.tiles[6][0] = F as TileType;
    r.tiles[4][1] = B as TileType; r.tiles[5][1] = B as TileType; r.tiles[6][1] = B as TileType;
    rooms.set('-1,-58', r);
  }

  // Sprint 33 Item 9: D8 blue-rupee cache (-2,-58) — bomb-gated west wing.
  rooms.set('-2,-58', makeRoom(d33_cache_e,
    [],
    [
      createItem('blue_rupee', 3, 4), createItem('blue_rupee', 5, 4), createItem('blue_rupee', 7, 4), createItem('blue_rupee', 10, 4), createItem('blue_rupee', 12, 4),
      createItem('blue_rupee', 4, 5), createItem('blue_rupee', 6, 5), createItem('blue_rupee', 9, 5), createItem('blue_rupee', 11, 5), createItem('blue_rupee', 13, 5),
    ],
    { right: { screenX: -1, screenY: -58 } },
    [], [], 'dungeon'
  ));

  // (1,-58) east wing. Sprint 35 Item 7: this dead-end becomes the
  // canonical home of the D8 second old man, who hands over the
  // second_fairy_bottle (raises fairy storage from 1 to 2). Same
  // repurpose pattern as the D6/D7 ring wings: heart pickup retained,
  // legacy combat removed (old-man rooms are non-combat by convention).
  rooms.set('1,-58', makeRoom(d8_east,
    [],
    [createItem('heart', 11, 5)],
    { left: { screenX: 0, screenY: -58 } },
    [createNPC('old_man', 4, 3, 'ONE MORE FOR LUCK.', 'second_fairy_bottle')],
    [], 'dungeon'
  ));

  rooms.set('0,-59', makeRoom(d8_pre_boss,
    [createEnemy('darknut', 5, 5), createEnemy('darknut', 10, 5)],
    // Sprint 28.6: heart removed (D8 audit).
    [],
    { up: { screenX: 0, screenY: -60 }, down: { screenX: 0, screenY: -58 } },
    [], [], 'dungeon'
  ));

  // Boss room (0,-60): Lion. 32x32 body, 14 HP, stalk-then-charge AI with
  // periodic 3-fireball roar fan. Always vulnerable to sword/arrow/bomb;
  // damage routes through the default boss branch.
  const d8BossRoom = makeRoom(d8_boss,
    [],
    [],
    { down: { screenX: 0, screenY: -59 } },
    [], [],
    'dungeon'
  );
  d8BossRoom.boss = {
    // Sprint 28.6: HP × 1.5: 14 → 21.
    type: 'lion',
    pos: { x: 7 * 16, y: 4 * 16 },
    width: 32, height: 32,
    direction: 'down',
    health: 21, maxHealth: 21,
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0, hurtTimer: 0,
  };
  rooms.set('0,-60', d8BossRoom);

  // Sprint 22.5 Item 7: per-dungeon adjacent schools (D3..D9). D2 is already
  // covered by the existing (0,202) school reached via SCH_S on its entrance
  // screen (-2,3). For the 7 newer dungeons we add a SCH_S door tile on a
  // chosen adjacent overworld screen + a unique interior at y=203..209 with
  // its own exit warp pointing back to the source. Each interior mirrors the
  // (0,202) layout: spelling-woman NPC at col 4 row 4, math-man at col 11
  // row 4, stairs at row 10 cols 7-8 warping back to the source.
  function addAdjacentSchool(
    sourceKey: string, doorCol: number, doorRow: number,
    interiorY: number,
  ): void {
    const src = rooms.get(sourceKey);
    if (!src) return;
    src.tiles[doorRow][doorCol] = SCH_S as TileType;
    src.warps = src.warps ?? [];
    src.warps.push({
      tileCol: doorCol, tileRow: doorRow,
      targetScreen: { x: 0, y: interiorY },
      spawnX: 7 * 16, spawnY: 5 * 16,
    });
    // Re-run border safety so the school-door tile on a screen edge is
    // preserved as a warp opening (ensureRoomBorders skips warp-cells).
    // Most additions are at row 1, well inside the border; keep this
    // defensive in case of future edits.
    const [sx, sy] = sourceKey.split(',').map(Number);
    rooms.set(sourceKey, src);
    void sx; void sy; // keys retained for log clarity if needed
    // Register the interior. Exit warp returns the kid one tile south of
    // the door tile they came in through.
    rooms.set(`0,${interiorY}`, makeRoom(screen_school_interior,
      [],
      [],
      {},
      [
        createNPC('school_woman', 4, 4, ''),
        createNPC('school_man', 11, 4, ''),
      ],
      [
        { tileCol: 7, tileRow: 10, targetScreen: { x: parseInt(sourceKey.split(',')[0], 10), y: parseInt(sourceKey.split(',')[1], 10) }, spawnX: doorCol * 16, spawnY: (doorRow + 1) * 16 },
        { tileCol: 8, tileRow: 10, targetScreen: { x: parseInt(sourceKey.split(',')[0], 10), y: parseInt(sourceKey.split(',')[1], 10) }, spawnX: doorCol * 16, spawnY: (doorRow + 1) * 16 },
      ],
      'cave',
    ));
  }
  // Sprint 22.5 Items 5+6: ghost-collision cleanup along the new warp
  // approach corridors. For dungeons whose canon PNG places the cave
  // mouth at top-center but the prior tile grid had water / cave tiles
  // along the kid's vertical path, clear those tiles so the kid can
  // walk south→north into the new warp position. D7 and D9 are not
  // touched: their canon PNGs do not unambiguously identify a single
  // cave-mouth cell, so the warps stay at the prior coords pending a
  // future content-art pass.
  function clearTileTo(roomKey: string, col: number, row: number, t: TileType): void {
    const r = rooms.get(roomKey);
    if (!r) return;
    if (row < 0 || row >= r.tiles.length) return;
    if (col < 0 || col >= (r.tiles[row]?.length ?? 0)) return;
    r.tiles[row][col] = t;
  }
  // D4 (0,5): cave-mouth warp at row 4 cols 7-8 (Sprint 28.9.3 hotfix —
  // moved from row 2 to align with the PNG archway visual). The rows-2-3
  // sand corridor stays cleared so the kid can walk south through the
  // water band from the (0,4) north entry → row 4 warp. Legacy C tile
  // at (7, 5) cleared to grass (now decorative-only since the renderer
  // composites the PNG over the (7, 5) anchor regardless of underlying
  // tile).
  clearTileTo('0,5', 7, 2, 3 as TileType); clearTileTo('0,5', 8, 2, 3 as TileType);
  clearTileTo('0,5', 7, 3, 3 as TileType); clearTileTo('0,5', 8, 3, 3 as TileType);
  clearTileTo('0,5', 7, 5, 0 as TileType);
  // D5 (-4,-1): canonical C tile at row 4 col 7 — the visible cave mouth
  // and the warp tile per the Sprint 34 realignment. No clear; the screen
  // template's C tile must persist so the underlying tile reads as a
  // cave-entrance (matches the renderer's DUNGEON_ENTRANCE_TILE entry and
  // the D6/D7/D8 convention).
  // Sprint 22.5 had wiped this tile to grass under the false premise that
  // the cave mouth lived at row 2 col 7; that assumption never matched
  // the screen template or the renderer overlay. Sprint 34 removes the
  // wipe and re-points the warp to (7,4).
  // D6 (2,2): canonical C tile at row 5 col 7 — the visible cave mouth
  // and (per Sprint 35 hotfix) the warp tile pointing into D6 (0,-61).
  // Sprint 22.5 had wiped this tile to grass under the false premise
  // that the cave mouth lived at row 2 col 7; that assumption never
  // matched the screen template or the renderer overlay. The wipe is
  // removed so the underlying tile reads as cave_entrance and matches
  // the renderer's DUNGEON_ENTRANCE_TILE entry.
  // D8 (4,-1): cave mouth at col 4 row 4 (left wall). Old cave at row 4
  // col 7 becomes grass. The corridor between south-arrival and the new
  // warp is already grass; the cluster of solid R rocks at col 3 rows 3-4
  // would block direct west approach so clear the col 3 row 4 rock to
  // open a one-tile-wide approach to the new warp.
  clearTileTo('4,-1', 7, 4, 0 as TileType);
  clearTileTo('4,-1', 3, 4, 0 as TileType);

  // Sprint 22.5 Item 6 / Sprint 28.9.3 hotfix: D4 reverse warp from inside
  // the dungeon entrance interior (0,-28) → (0,5). With the (0,5) cave
  // warp now at row 4, the reverse spawn lands at row 5 (one tile SOUTH
  // of the warp) so the kid doesn't immediately re-trigger the warp on
  // emergence. spawnX stays col 7.
  {
    const d4Interior = rooms.get('0,-28');
    if (d4Interior?.warps) {
      for (const w of d4Interior.warps) {
        if (w.targetScreen.x === 0 && w.targetScreen.y === 5) {
          w.spawnX = 7 * 16;
          w.spawnY = 5 * 16;
        }
      }
    }
  }

  addAdjacentSchool('-3,4',  2, 3, 203); // D3 — adjacent to (-3,5). Cluster lives at col 12 row 5; col 2 row 3 is on a tree row but col 2 itself is grass.
  addAdjacentSchool('-1,5',  2, 1, 204); // D4 — adjacent to (0,5). Empty south meadow with a hidden potion-cave warp; col 2 row 1 is grass.
  addAdjacentSchool('-4,0',  2, 1, 205); // D5 — adjacent to (-4,-1). Tree-bordered field; col 2 row 1 is grass.
  addAdjacentSchool('2,3',   2, 1, 206); // D6 — adjacent to (2,2). Southeastern Ruins; col 2 row 1 is grass.
  // Sprint 28.9.2 Item 5: doorCol shifted 2 → 3. Col 2 row 2 of (-4, 4)
  // is a rock (R) per screen_n4_4 row 2: [T,R,R,O,O,G,O,O,O,O,G,O,O,R,R,T].
  // The school spawn-back is (doorCol, doorRow+1), so the pre-fix kid
  // exited the school directly into a rock and the warp-walkability
  // test failed. Col 3 row 1 is grass and col 3 row 2 is grass — clean.
  addAdjacentSchool('-4,4',  3, 1, 207); // D7 — adjacent to (-4,5). Rocky outcropping; col 3 row 1+2 are both grass.
  addAdjacentSchool('4,0',   2, 1, 208); // D8 — adjacent to (4,-1). Open field; col 2 row 1 is grass.
  addAdjacentSchool('1,4',   2, 1, 209); // D9 — adjacent to (1,5). Southeast Coast; col 2 row 1 is grass.

  // Post-process: ensure every scroll exit has walkable tiles on the destination edge
  const SOLID_TILES = new Set([1, 2, 4, 7, 9, 10, 11, 12]);
  for (const [, room] of rooms) {
    for (const [dir, target] of Object.entries(room.exits)) {
      if (!target) continue;
      const destKey = `${target.screenX},${target.screenY}`;
      const dest = rooms.get(destKey);
      if (!dest) continue;
      const t = dest.tiles;
      // Open 2-tile gap on the arrival edge
      if (dir === 'up') {
        // Player arrives from bottom
        if (SOLID_TILES.has(t[SCREEN_ROWS - 1][7])) t[SCREEN_ROWS - 1][7] = 0 as TileType;
        if (SOLID_TILES.has(t[SCREEN_ROWS - 1][8])) t[SCREEN_ROWS - 1][8] = 0 as TileType;
      } else if (dir === 'down') {
        if (SOLID_TILES.has(t[0][7])) t[0][7] = 0 as TileType;
        if (SOLID_TILES.has(t[0][8])) t[0][8] = 0 as TileType;
      } else if (dir === 'left') {
        if (SOLID_TILES.has(t[4][SCREEN_COLS - 1])) t[4][SCREEN_COLS - 1] = 0 as TileType;
        if (SOLID_TILES.has(t[5][SCREEN_COLS - 1])) t[5][SCREEN_COLS - 1] = 0 as TileType;
        if (SOLID_TILES.has(t[6][SCREEN_COLS - 1])) t[6][SCREEN_COLS - 1] = 0 as TileType;
      } else if (dir === 'right') {
        if (SOLID_TILES.has(t[4][0])) t[4][0] = 0 as TileType;
        if (SOLID_TILES.has(t[5][0])) t[5][0] = 0 as TileType;
        if (SOLID_TILES.has(t[6][0])) t[6][0] = 0 as TileType;
      }
    }
  }

  // Sprint 27.2: the Sprint 27-pre.1 Item 14 entrance-screen post-pass
  // (rows 1-9 / cols 1-13 rock+tree clear on the 9 dungeon-entrance
  // screens) is gone. It existed only to detach canonical collision
  // from the JPG/PNG overlay artwork those screens used to render, and
  // the JPG overlay itself was removed in this same sprint. The
  // canonical procedural tiles now render as authored — no invisible
  // rocks because there are no PNGs hiding them.

  // Sprint 36 Item 10: re-seal (-2,1) row 0 col 7. The generic
  // post-process loop above opens cols 7-8 of row 0 (the "down" arrival
  // gap from (-2,-1)). Per playtest, the col-7 grass square reads as a
  // misleading "open square that leads nowhere" — re-rocking it tightens
  // the gap to col 8 only, which still receives the scroll-down kid.
  {
    const r = rooms.get('-2,1');
    if (r) r.tiles[0][7] = 1 as TileType; // R = rock
  }

  // Sprint 28.7 Item 15A: re-seal the D3 boss-room east corridor.
  // The generic post-process loop above opened cols 0/15 rows 4-6 of
  // (0, -25) and (1, -25) to grass (walkable) for the new right/left
  // exit pair. We only want row 5 walkable — rows 4 and 6 must stay
  // dungeon walls so the kid can't bypass the 3-cell MHB corridor by
  // walking around it on row 4 or row 6.
  {
    const bossRoom = rooms.get('0,-25');
    if (bossRoom) {
      bossRoom.tiles[4][15] = 7 as TileType;
      bossRoom.tiles[6][15] = 7 as TileType;
    }
    const hiddenRoom = rooms.get('1,-25');
    if (hiddenRoom) {
      hiddenRoom.tiles[4][0] = 7 as TileType;
      hiddenRoom.tiles[6][0] = 7 as TileType;
    }
  }

  return rooms;
}
