import { GameState, Room, Player, Enemy, Projectile, Item, NPC, Boss, Bomb, Boomerang, Egg, TileType, Direction, TILE_SIZE, SCREEN_COLS, SCREEN_ROWS, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT } from './types';
import { isExitBlocked, arrowBurstCooldownFrames, roomToDungeon, getPatraTargetHeadIndex } from './engine';
import { ENEMY_SPRITES, BOSS_SPRITES, LINK_SPRITES, NPC_SPRITES, ITEM_SPRITES } from './spriteMap';

// Image cache for GIF sprites
const imageCache = new Map<string, HTMLImageElement>();

function loadImage(src: string): HTMLImageElement {
  if (imageCache.has(src)) return imageCache.get(src)!;
  const img = new Image();
  img.src = src;
  imageCache.set(src, img);
  return img;
}

/**
 * Preload all GIF sprites into imageCache before the game loop starts.
 * Call once on component mount so sprites are decoded before first draw.
 * Covers all spriteMap exports plus hardcoded attack/item paths not in spriteMap.
 */
export function preloadSprites(): void {
  const allSpriteMaps = [
    LINK_SPRITES, ENEMY_SPRITES, ITEM_SPRITES, NPC_SPRITES, BOSS_SPRITES,
  ] as const;
  for (const map of allSpriteMaps) {
    for (const src of Object.values(map)) {
      if (typeof src === 'string' && !imageCache.has(src)) {
        const img = new Image();
        img.src = src;
        imageCache.set(src, img);
      }
    }
  }

  // Attack sprites referenced by literal path inside renderPlayer (not in spriteMap)
  const extraSprites = [
    '/sprites/link/Link (Normal) (Front) - Wooden Sword1.gif',
    '/sprites/link/Link (Normal) (Front) - Wooden Sword2.gif',
    '/sprites/link/Link (Normal) (Left) - Wooden Sword1.gif',
    '/sprites/link/Link (Normal) (Left) - Wooden Sword2.gif',
    '/sprites/link/Link (Normal) (Back) - Wooden Sword.gif',
  ];
  for (const src of extraSprites) {
    if (!imageCache.has(src)) {
      const img = new Image();
      img.src = src;
      imageCache.set(src, img);
    }
  }
}

// Keep tile/environment images for rendering that don't have GIF replacements
const rockImg = new Image();
rockImg.src = '/sprites/rock.png';
const floorImg = new Image();
floorImg.src = '/sprites/floor.png';
const treeImg = new Image();
treeImg.src = '/sprites/tree_sprite.png';
const caveImg = new Image();
caveImg.src = '/sprites/cave_entrance.png';
const waterImg = new Image();
waterImg.src = '/sprites/water.png';
const sandImg = new Image();
sandImg.src = '/sprites/sand.png';
const pathImg = new Image();
pathImg.src = '/sprites/path.png';
const gravestoneImg = new Image();
gravestoneImg.src = '/sprites/gravestone.png';
const fenceImg = new Image();
fenceImg.src = '/sprites/fence.png';
const dungeonFloorImg = new Image();
dungeonFloorImg.src = '/sprites/dungeon_floor.png';
const dungeonWallImg = new Image();
dungeonWallImg.src = '/sprites/dungeon_wall.png';
const stairsImg = new Image();
stairsImg.src = '/sprites/stairs.png';
const lockedDoorImg = new Image();
lockedDoorImg.src = '/sprites/locked_door.png';
const swordImg = new Image();
swordImg.src = '/sprites/sword.png';
const shieldImg = new Image();
shieldImg.src = '/sprites/shield.png';
const fireballImg = new Image();
fireballImg.src = '/sprites/fireball.png';
const explosionImg = new Image();
explosionImg.src = '/sprites/explosion.png';
const fireImg = new Image();
fireImg.src = '/sprites/fire.png';
const heartImg = new Image();
heartImg.src = '/sprites/heart.png';

// Sprint 27.2: dungeon-entrance JPG overlay system removed. The Sprint 20
// Item 7 PNGs (one per dungeon entrance, painted over the procedural tile
// grid) caused recurring invisible-collision bugs where the canonical tile
// data didn't match the painted artwork. Sprint 22.7 hotfix-2 tried to
// color-key the PNGs, Sprint 27-pre.1 Item 14 tried to clear cols 1-13 of
// the canon grid; neither fully worked.
//
// Sprint 27.5: re-introduces a NEW set of transparent 32×32 PNGs at
// `/sprites/dungeon-entrances/d{1..9}_entrance.png` (no .bak suffix —
// .s27_2bak/.hf2bak/.s22bak files are the old broken JPGs). The new
// PNGs are pure decoration that composite over the canonical cave tile.
// Collision is unchanged — still tied to the canonical `C` tile and
// surrounding terrain only. NO per-pixel collision is derived from PNG
// content. The render pass:
//   1. Canonical tile loop draws (existing — including the C cave tile).
//   2. Pulsing green halo paints over the cave-tile area (footprint =
//      entrance + 1 tile in each direction = 4×4 tiles for the 32×32
//      PNG centered on the C tile).
//   3. Entrance PNG draws on top of the halo (32×32, centered on the
//      canonical C tile).
// Halo alpha pulses 0.15 ↔ 0.50 at ~1 Hz off `state.gameFrame` (NOT
// Date.now() — would desync from gameplay pause). PNG load is
// fail-soft: missing image just skips the PNG draw, halo + canonical
// tile still render.
const dungeonEntranceImages: Record<string, HTMLImageElement> = {};
{
  // Mapping = (overworld screen key) → (dungeon number, canonical C
  // tile col, canonical C tile row). Coords mirror the SCREEN.tile
  // entries documented in the Sprint 22.7 dungeon-ingress audit; they
  // are the warp tile (the "cave mouth") on each overworld entrance.
  // Verified 2026-05-03 against maps.ts cave-back-and-forth warps
  // and the engine.ts post-triforce warp table.
  const entrances: { coord: string; n: number }[] = [
    { coord:  '0,-1', n: 1 },
    { coord: '-2,3',  n: 2 },
    { coord: '-3,5',  n: 3 },
    { coord:  '0,5',  n: 4 },
    { coord: '-4,-1', n: 5 },
    { coord:  '2,2',  n: 6 },
    { coord: '-4,5',  n: 7 },
    { coord:  '4,-1', n: 8 },
    { coord:  '1,5',  n: 9 },
  ];
  for (const e of entrances) {
    const img = new Image();
    let warned = false;
    img.onerror = () => {
      if (!warned) {
        warned = true;
        // Fail-soft: log once, never throw. Halo + canonical tile
        // still render via the procedural path.
        console.warn(`[Sprint 27.5] missing entrance PNG: d${e.n}_entrance.png — halo + canonical tile will render`);
      }
    };
    img.src = `/sprites/dungeon-entrances/d${e.n}_entrance.png`;
    dungeonEntranceImages[e.coord] = img;
  }
}

// Sprint 27.5: per-entrance canonical C tile coords (col, row). Used by
// the halo + PNG draw to position the decoration on the cave-mouth tile
// without re-walking the room.tiles array. Synced with the
// dungeonEntranceImages map above.
const DUNGEON_ENTRANCE_TILE: Record<string, [number, number]> = {
  '0,-1':  [7, 2], // D1
  '-2,3':  [7, 1], // D2
  '-3,5':  [7, 2], // D3
  '0,5':   [7, 5], // D4 — C at row 5 per screen_0_5
  '-4,-1': [7, 4], // D5 — C at row 4 per screen_n4_n1
  '2,2':   [7, 5], // D6 — C at row 5 per screen_2_2
  '-4,5':  [7, 5], // D7 — C at row 5 per screen_n4_5
  '4,-1':  [7, 4], // D8 — C at row 4 per screen_4_n1
  '1,5':   [7, 5], // D9 — C at row 5 per screen_1_5
};

// Sprint 28.6 Item 3: pulsing purple halo at the D3 boss-room multi-hit
// bombable wall. 2×2-tile footprint centered on the middle cell at
// col 14 row 5. Pulse alpha 0.15 ↔ 0.50 at ~1 Hz off `state.gameFrame`
// (NOT Date.now() — would desync from gameplay pause). Visibility gates:
//   - only renders if the kid has BOTH MAP and COMPASS for D3 (the
//     "midmap reveal" rule)
//   - hidden once hasFairyBottle === true
//   - hidden if the boss is alive (kid is fighting Manhandla; halo
//     would distract from the fight + the wall isn't reachable yet
//     since the boss body sits in front of it)
function drawFairyBottleHalo(
  ctx: CanvasRenderingContext2D,
  room: Room,
  player: Player,
  gameFrame: number,
): void {
  if (player.hasFairyBottle) return;
  // Boss must be dead (post-kill state, kid in tutorial-puzzle phase).
  if (!room.boss?.dead) return;
  // Map + compass for D3 both required.
  const mapOwned = !!(player.mapPickedUpForDungeon ?? {})['D3'];
  const compassOwned = !!(player.compassPickedUpForDungeon ?? {})['D3'];
  if (!mapOwned || !compassOwned) return;
  // 2×2 footprint centered on the middle multi-hit cell at (col 14, row 5).
  const cellX = 14 * TILE_SIZE;
  const cellY = 5 * TILE_SIZE;
  const cx = cellX + TILE_SIZE / 2;
  const cy = cellY + TILE_SIZE / 2;
  const haloSize = 2 * TILE_SIZE;
  const haloX = cx - haloSize / 2;
  const haloY = cy - haloSize;
  // Alpha pulse: 0.15 ↔ 0.50 at ~1 Hz (60-frame period at 60 fps).
  const phase = 0.5 + 0.5 * Math.sin(gameFrame * Math.PI / 30);
  const alpha = 0.15 + 0.35 * phase;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloSize);
  grad.addColorStop(0, `rgba(149, 64, 255, ${alpha})`);   // #9540FF
  grad.addColorStop(1, 'rgba(149, 64, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(haloX, haloY, haloSize, haloSize * 1.5);
}

// Sprint 28.9.2 Item 8 — backlog: wire entrance art for every existing
// shop. The 9 shopN_entrance.png assets at /sprites/shop-entrances/ have
// been staged for several sprints but only Sprint 29 wired one (slot 1
// for the new D5-area shop at (-2, -1) — that work lives on the Sprint 29
// branch). This pass covers every OTHER shop on the merge-target branch.
//
// Assignment table (overworld coord → PNG slot). Slots assigned in
// order with no aesthetic preference because the PNGs are blind to us
// here; future tweaks can shuffle slots without code changes elsewhere.
//   slot 1 — RESERVED for Sprint 29 (-2, -1) D5-area Ice Sword + Bow
//   slot 2 — (-1, 0) early shop (heart, bomb, arrows)
//   slot 3 — (-2, 1) mid shop (heart container, etc.)
//   slot 4 — (-4, 0) late shop (shield, potions)
//   slot 5 — (-1, 5) secret potion shop (Far South hidden cave)
//   slots 6-9 — UNUSED, reserved for future shops
//
// Render contract mirrors drawDungeonEntranceArt: a 32×32 PNG centered
// on the warp tile, no halo (shops have no canonical halo color), no
// collision change. Render is fail-soft on missing PNGs.
const shopEntranceImages: Record<string, HTMLImageElement> = {};
const SHOP_ENTRANCE_TILE: Record<string, [number, number]> = {
  '-1,0': [7, 2], // Early shop (warps to (-2, 0))
  '-2,1': [7, 7], // Mid shop (warps to (0, 103))
  '-4,0': [7, 8], // Late shop (warps to (0, 110))
  '-1,5': [7, 4], // Secret potion shop (warps to (0, 113))
};
const SHOP_ENTRANCE_SLOT: Record<string, number> = {
  '-1,0': 2,
  '-2,1': 3,
  '-4,0': 4,
  '-1,5': 5,
};
{
  for (const coord of Object.keys(SHOP_ENTRANCE_TILE)) {
    const slot = SHOP_ENTRANCE_SLOT[coord];
    const img = new Image();
    let warned = false;
    img.onerror = () => {
      if (!warned) {
        warned = true;
        console.warn(`[Sprint 28.9.2] missing shop entrance PNG: shop${slot}_entrance.png — canonical shop tile still renders`);
      }
    };
    img.src = `/sprites/shop-entrances/shop${slot}_entrance.png`;
    shopEntranceImages[coord] = img;
  }
}

function drawShopEntranceArt(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
): void {
  const key = `${screenX},${screenY}`;
  const tile = SHOP_ENTRANCE_TILE[key];
  if (!tile) return;
  const [col, row] = tile;
  const tileCenterX = col * TILE_SIZE + TILE_SIZE / 2;
  const tileCenterY = row * TILE_SIZE + TILE_SIZE / 2;
  const img = shopEntranceImages[key];
  if (img && img.complete && img.naturalWidth > 0) {
    const pngSize = 2 * TILE_SIZE;
    const pngX = tileCenterX - pngSize / 2;
    const pngY = tileCenterY - pngSize / 2;
    ctx.drawImage(img, pngX, pngY, pngSize, pngSize);
  }
}

export function getShopEntranceTile(screenX: number, screenY: number): [number, number] | undefined {
  return SHOP_ENTRANCE_TILE[`${screenX},${screenY}`];
}

export function getShopEntranceSlot(screenX: number, screenY: number): number | undefined {
  return SHOP_ENTRANCE_SLOT[`${screenX},${screenY}`];
}

function drawDungeonEntranceArt(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  gameFrame: number,
): void {
  const key = `${screenX},${screenY}`;
  const tile = DUNGEON_ENTRANCE_TILE[key];
  if (!tile) return;
  const [col, row] = tile;
  const tileCenterX = col * TILE_SIZE + TILE_SIZE / 2;
  const tileCenterY = row * TILE_SIZE + TILE_SIZE / 2;

  // Halo geometry — 4×4 tiles (64×64) centered on the entrance tile.
  // Clipped to the game-area bounds so it never extends off-screen.
  const haloSize = 4 * TILE_SIZE;
  let haloX = tileCenterX - haloSize / 2;
  let haloY = tileCenterY - haloSize / 2;
  let haloW = haloSize;
  let haloH = haloSize;
  const gameW = SCREEN_COLS * TILE_SIZE;
  const gameH = SCREEN_ROWS * TILE_SIZE;
  if (haloX < 0) { haloW += haloX; haloX = 0; }
  if (haloY < 0) { haloH += haloY; haloY = 0; }
  if (haloX + haloW > gameW) haloW = gameW - haloX;
  if (haloY + haloH > gameH) haloH = gameH - haloY;
  if (haloW <= 0 || haloH <= 0) {
    // Edge case: entrance fully off-screen (shouldn't happen in
    // practice — every entrance C tile is interior — but safe).
  } else {
    // Pulse alpha 0.15 → 0.50 at ~1 Hz (60-frame period at 60 fps).
    // Uses gameFrame so pause/slow-motion freezes the animation
    // alongside gameplay; Date.now() would tick through pauses.
    const phase = 0.5 + 0.5 * Math.sin(gameFrame * Math.PI / 30);
    const alpha = 0.15 + 0.35 * phase;
    // Radial gradient for soft falloff at the halo edge — center
    // bright, edges fading to transparent. Cheap on canvas2D.
    const cx = tileCenterX;
    const cy = tileCenterY;
    const radius = haloSize / 2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(60, 200, 80, ${alpha})`);
    grad.addColorStop(1, 'rgba(60, 200, 80, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(haloX, haloY, haloW, haloH);
  }

  // PNG draw — 32×32 centered on the canonical entrance tile center.
  // Skipped silently if the image hasn't loaded (or 404'd) — the halo
  // + canonical cave tile still convey "entrance here."
  const img = dungeonEntranceImages[key];
  if (img && img.complete && img.naturalWidth > 0) {
    const pngSize = 2 * TILE_SIZE;
    const pngX = tileCenterX - pngSize / 2;
    const pngY = tileCenterY - pngSize / 2;
    ctx.drawImage(img, pngX, pngY, pngSize, pngSize);
  }
}

// NES 2C02-accurate color palette — all values snapped to real NES output
const TILE_COLORS: Record<TileType, string> = {
  0: '#F8E8B8',  // overworld grass — NES Zelda 1 flat tan/sand ground
  1: '#A81000',  // brown-orange rock/mountain (NES $17)
  2: '#0058F8',  // deep water blue (NES $12)
  3: '#F8D878',  // sandy/shore (NES $28)
  4: '#F8E8B8',  // tree base (matches grass)
  5: '#A81000',  // cave surround (brown rock)
  6: '#000000',  // dungeon floor (NES $0F)
  7: '#6888FC',  // dungeon wall — NES Zelda 1 blue-grey (NES $12 variant)
  8: '#503000',  // stairs (NES $38)
  9: '#E45C10',  // locked door (NES $27)
  10: '#6888FC', // bombable wall (same blue as dungeon wall)
  11: '#F8E8B8', // gravestone (grass base)
  12: '#F8E8B8', // fence (grass base)
  13: '#C8A860', // path — NES Zelda 1 dirt path color
  14: '#F8E8B8', // math school base (grass) — door drawn on top
  15: '#F8E8B8', // spelling school base (grass)
  16: '#F83800', // Sprint 9 Item 3: red door — crimson base
  17: '#0058F8', // Sprint 15a Item 3: dock — water base behind the planks (drawDock paints planks over)
  18: '#C0784C', // Sprint 18 Stream 3: pushable block — warm tan base
  19: '#6888FC', // Sprint 18 Stream 4: invisible bombable — same blue as wall
  20: '#A02020', // Sprint 22 Item 16: red puzzle block (drawColoredBlock paints over)
  21: '#207020', // Sprint 22 Item 16: green puzzle block (drawColoredBlock paints over)
  22: '#000000', // Sprint 22.7 Item 2: jail door — black void behind the bars
  23: '#6888FC', // Sprint 27-pre.1 Item 7: refillable bombable brick — same blue as bombable wall
};

export function render(ctx: CanvasRenderingContext2D, state: GameState) {
  // Force pixel-perfect rendering — no bilinear/bicubic smoothing on any sprite
  ctx.imageSmoothingEnabled = false;
  (ctx.canvas as HTMLCanvasElement).style.imageRendering = 'pixelated';
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  if (state.gamePhase === 'title') { renderTitle(ctx); return; }
  if (state.gamePhase === 'slot_picker') { renderSlotPicker(ctx, state); return; }
  if (state.gamePhase === 'name_entry') { renderNameEntry(ctx, state); return; }
  if (state.gamePhase === 'continue_screen') { renderContinueScreen(ctx); return; }
  if (state.gamePhase === 'gameover') { renderGameOver(ctx); return; }
  if (state.gamePhase === 'win') { renderWin(ctx); return; }

  renderHUD(ctx, state.player, state.currentScreen, state.exploredRooms, state.gameFrame ?? 0);
  ctx.save();
  ctx.translate(0, HUD_HEIGHT);

  // Clip to game area (below HUD)
  const gameW = SCREEN_COLS * TILE_SIZE;
  const gameH = SCREEN_ROWS * TILE_SIZE;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, gameW, gameH);
  ctx.clip();

  const trans = state.screenTransition;
  if (trans && trans.active) {
    // Smooth scrolling transition — render both old and new rooms
    const prevRoom = state.rooms.get(`${trans.prevScreen.x},${trans.prevScreen.y}`);
    const newRoom = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
    const p = trans.progress;

    let oldOffX = 0, oldOffY = 0, newOffX = 0, newOffY = 0;
    switch (trans.direction) {
      case 'right': oldOffX = -p; newOffX = gameW - p; break;
      case 'left':  oldOffX = p;  newOffX = -gameW + p; break;
      case 'down':  oldOffY = -p; newOffY = gameH - p; break;
      case 'up':    oldOffY = p;  newOffY = -gameH + p; break;
    }

    // Draw old room sliding out
    // BUG 4: Strict bounds check — skip render if room is fully off-screen
    if (prevRoom && oldOffX > -gameW && oldOffX < gameW && oldOffY > -gameH && oldOffY < gameH) {
      ctx.save(); ctx.translate(oldOffX, oldOffY);
      renderRoom(ctx, prevRoom, trans.prevScreen.x, trans.prevScreen.y, state.gameFrame ?? 0);
      renderItems(ctx, prevRoom.items, state.player, prevRoom, trans.prevScreen);
      renderNPCs(ctx, prevRoom.npcs);
      renderEnemies(ctx, prevRoom.enemies);
      ctx.restore();
    }
    // Draw new room sliding in
    // BUG 4: Strict bounds check — skip render if room is fully off-screen
    if (newRoom && newOffX > -gameW && newOffX < gameW && newOffY > -gameH && newOffY < gameH) {
      ctx.save(); ctx.translate(newOffX, newOffY);
      renderRoom(ctx, newRoom, state.currentScreen.x, state.currentScreen.y, state.gameFrame ?? 0);
      renderItems(ctx, newRoom.items, state.player, newRoom, state.currentScreen);
      renderNPCs(ctx, newRoom.npcs);
      renderEnemies(ctx, newRoom.enemies);
      // Render player sliding in with the new room
      renderPlayer(ctx, state.player);
      ctx.restore();
    }
  } else if (state.blockMathRoom) {
    // Sprint 21 Item 6: Block Math Room takes over the game viewport.
    // No world room rendered — we paint our own walls + floor + divider
    // + brick wall + spawn pad + blocks + bombs + rupees + fairy + player.
    renderBlockMathRoom(ctx, state);
    if (state.activeMessage) renderMessage(ctx, state.activeMessage);
  } else {
    const key = `${state.currentScreen.x},${state.currentScreen.y}`;
    const room = state.rooms.get(key);
    if (room) {
      renderRoom(ctx, room, state.currentScreen.x, state.currentScreen.y, state.gameFrame ?? 0);
      // Sprint 28.6 Item 3: pulsing purple halo at the D3 boss-room
      // multi-hit bombable wall, drawn between the room tiles and items.
      // Visibility gates inside the helper.
      if (state.currentScreen.x === 0 && state.currentScreen.y === -25) {
        drawFairyBottleHalo(ctx, room, state.player, state.gameFrame ?? 0);
      }
      renderItems(ctx, room.items, state.player, room, state.currentScreen);
      // Sprint 35 Item 2: draw the D5 egg between items and NPCs so a
      // hatched egg's red_key + purple_rupee items render UNDER the egg
      // sprite (egg already despawns/hides on hatched=true, so this is
      // mostly bookkeeping). Egg renderer no-ops on missing/inactive/
      // hatched egg.
      if (room.egg) renderEgg(ctx, room.egg, state.gameFrame ?? 0);
      renderNPCs(ctx, room.npcs);
      renderEnemies(ctx, room.enemies);
      if (room.boss) renderBoss(ctx, room.boss);
    }
    renderProjectiles(ctx, state.projectiles);
    renderBombs(ctx, state.bombs);
    if (state.boomerang) renderBoomerang(ctx, state.boomerang);
    if (state.mathMonster) renderMathMonster(ctx, state.mathMonster);
    // Sprint 21: Jester (only outside encounters; the encounter overlay
    // covers the playfield anyway, but we skip the draw to avoid a flicker
    // behind the dim layer).
    if (state.jester && !state.encounter) renderJester(ctx, state.jester);
    // Sprint 15a Item 3 / Sprint 22.6: draw the wooden raft under Link
    // during a ride. Reads the canonical Player.ridingRaft state.
    if (state.player.ridingRaft?.active) renderRaftPlatform(ctx, state.player);
    // Sprint 23a Item 3: draw the stepladder under Link when he's bridging
    // a water tile. Falls through cleanly when he's on land.
    {
      const curRoom = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
      if (curRoom) renderStepladderUnderFeet(ctx, state.player, curRoom.tiles);
    }
    renderPlayer(ctx, state.player);
    renderPreSwordBarriers(ctx, state);

    // Sprint 11 (continue-safety follow-up) Item 3: removed the persistent
    // "THE MOON" banner overlay that was drawn on every D2 screen. Dungeon
    // identity is conveyed by the music track + the existing minimap +
    // the entrance fanfare.

    if (state.encounter) {
      renderEncounter(ctx, state.encounter);
    } else if (state.activeMessage) {
      renderMessage(ctx, state.activeMessage);
    }
  }

  ctx.restore(); // clip
  ctx.restore();
}

// Sprint 3: render an inverted-Triforce-gold number-bond triangle, or a spelling card.
function renderEncounter(ctx: CanvasRenderingContext2D, enc: import('./types').EducationalEncounter) {
  const gameW = SCREEN_COLS * TILE_SIZE;
  const gameH = SCREEN_ROWS * TILE_SIZE;

  // Dim playfield so the puzzle pops
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, gameW, gameH);

  if (enc.question.kind === 'number_bond') {
    renderNumberBond(ctx, enc, gameW, gameH);
  } else if (enc.question.kind === 'word_problem') {
    // Sprint 17 Finishup Item 4: school MATH NPC battery uses word problems.
    renderWordProblem(ctx, enc, gameW, gameH);
  } else {
    renderSpellingCard(ctx, enc, gameW, gameH);
  }

  // Bug-fix v2 Item 2: removed the right/wrong feedback flash overlays
  // (was a green / red translucent screen tint while feedbackTimer ticked
  // down). User reported the flashes felt off; the encounter dismissal
  // and the SFX (rupee jingle on right, damage sfx on wrong) carry the
  // feedback. Spelling-card already shows a dedicated red X on wrong
  // letters, which stays.
}

// Sprint 12: triforce_number_bond.png retired (moved to .s12bak). The
// asset's baked-in placeholder digits ("5/4/?") rendered UNDER our
// canvas-drawn numbers, producing the doubled / overlapping look the
// user reported. Replaced with a fully procedural draw matching
// reference/design/triforce_number_bond.html.

function renderNumberBond(
  ctx: CanvasRenderingContext2D,
  enc: import('./types').EducationalEncounter,
  gameW: number,
  gameH: number,
) {
  if (enc.question.kind !== 'number_bond') return;
  const q = enc.question.data;

  // ---- Card geometry. The HTML uses a square parchment card; we mirror
  // that and center it in the game viewport.
  const cardSize = Math.min(gameW, gameH) - 8; // 8 px breathing room
  const cardX = Math.round((gameW - cardSize) / 2);
  const cardY = Math.round((gameH - cardSize) / 2);

  // ---- HTML PARCHMENT BACKGROUND (Item 2)
  // Linear-gradient(145deg, #ecdcb0 0%, #e0c890 30%, #d8bc7c 55%, #e0ca94 80%, #ecdcb0 100%).
  // Approximated with a vertical canvas gradient (close enough at this scale).
  ctx.save();
  // Drop shadow under the card
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardSize, cardY + cardSize);
  grad.addColorStop(0,    '#ecdcb0');
  grad.addColorStop(0.30, '#e0c890');
  grad.addColorStop(0.55, '#d8bc7c');
  grad.addColorStop(0.80, '#e0ca94');
  grad.addColorStop(1,    '#ecdcb0');
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardSize, cardSize);
  ctx.restore();

  // Border frame (HTML: inset 10px, 3px solid rgba(190,155,65,0.4))
  // — scaled down for our smaller card.
  ctx.strokeStyle = 'rgba(190, 155, 65, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cardX + 3.5, cardY + 3.5, cardSize - 7, cardSize - 7);
  ctx.strokeStyle = 'rgba(190, 155, 65, 0.22)';
  ctx.strokeRect(cardX + 5.5, cardY + 5.5, cardSize - 11, cardSize - 11);

  // Corner frame marks (HTML: 28×28 with 3-px L-shape, rgba(190,155,65,0.45))
  ctx.fillStyle = 'rgba(190, 155, 65, 0.45)';
  const cornerSize = 8, cornerInset = 8, cornerThick = 1;
  // Each corner is a small "L" pointing into the card.
  const drawCornerL = (x: number, y: number, sx: number, sy: number) => {
    // sx/sy are the direction the L's arms extend: +1 right/down, -1 left/up.
    const x0 = sx > 0 ? x : x - cornerSize + cornerThick;
    const y0 = sy > 0 ? y : y - cornerSize + cornerThick;
    ctx.fillRect(x0, y, cornerSize, cornerThick);          // horizontal arm
    ctx.fillRect(x, y0, cornerThick, cornerSize);          // vertical arm
  };
  drawCornerL(cardX + cornerInset,            cardY + cornerInset,            +1, +1);
  drawCornerL(cardX + cardSize - cornerInset, cardY + cornerInset,            -1, +1);
  drawCornerL(cardX + cornerInset,            cardY + cardSize - cornerInset, +1, -1);
  drawCornerL(cardX + cardSize - cornerInset, cardY + cardSize - cornerInset, -1, -1);

  // Triforce watermark at top center (HTML: 7% width, opacity 0.16, gold).
  const triWmW = Math.round(cardSize * 0.10);
  const triWmH = Math.round(triWmW * 52 / 60);
  const triWmX = cardX + Math.round((cardSize - triWmW) / 2);
  const triWmY = cardY + Math.round(cardSize * 0.04);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#aa8c37';
  // Three triangles (top, bottom-left, bottom-right) per HTML watermark.
  const px = (n: number) => triWmX + Math.round(triWmW * n / 60);
  const py = (n: number) => triWmY + Math.round(triWmH * n / 52);
  ctx.beginPath();
  ctx.moveTo(px(30), py(0));   ctx.lineTo(px(45), py(26)); ctx.lineTo(px(15), py(26));
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px(15), py(26));  ctx.lineTo(px(30), py(52)); ctx.lineTo(px(0),  py(52));
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px(45), py(26));  ctx.lineTo(px(60), py(52)); ctx.lineTo(px(30), py(52));
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // ---- TRIANGLE GEOMETRY (Item 3)
  // HTML viewBox 0..1000. Vertices: (240,280), (760,280), (500,760).
  // Map % of card → pixel coords.
  const triLeftX  = cardX + Math.round(cardSize * 0.24);
  const triRightX = cardX + Math.round(cardSize * 0.76);
  const triTopY   = cardY + Math.round(cardSize * 0.28);
  const triBotX   = cardX + Math.round(cardSize * 0.50);
  const triBotY   = cardY + Math.round(cardSize * 0.76);

  // Triangle interior fill (HTML oFill gradient: #eca838 → #de9020 → #d07c18).
  const triGrad = ctx.createLinearGradient(triBotX, triTopY, triBotX, triBotY);
  triGrad.addColorStop(0,   '#eca838');
  triGrad.addColorStop(0.5, '#de9020');
  triGrad.addColorStop(1,   '#d07c18');
  ctx.fillStyle = triGrad;
  ctx.beginPath();
  ctx.moveTo(triLeftX, triTopY);
  ctx.lineTo(triRightX, triTopY);
  ctx.lineTo(triBotX, triBotY);
  ctx.closePath();
  ctx.fill();

  // Triangle gold edge bars (HTML stroke-width 34 in 1000-viewBox = 3.4% of card).
  const barWidth = Math.max(2, Math.round(cardSize * 0.034));
  const barGrad = ctx.createLinearGradient(triBotX, triTopY, triBotX, triBotY);
  barGrad.addColorStop(0,   '#e8c840');
  barGrad.addColorStop(0.5, '#c89828');
  barGrad.addColorStop(1,   '#b48820');
  ctx.strokeStyle = barGrad;
  ctx.lineWidth = barWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(triLeftX, triTopY);  ctx.lineTo(triRightX, triTopY); // top bar
  ctx.moveTo(triLeftX, triTopY);  ctx.lineTo(triBotX, triBotY);   // left bar
  ctx.moveTo(triRightX, triTopY); ctx.lineTo(triBotX, triBotY);   // right bar
  ctx.stroke();

  // ---- "?" always at the bottom tip; known numbers on the top corners.
  let topLeftVal: number;
  let topRightVal: number;
  if (q.missing === 'whole') {
    topLeftVal = q.partA;
    topRightVal = q.partB;
  } else if (q.missing === 'partB') {
    topLeftVal = q.whole;
    topRightVal = q.partA;
  } else {
    topLeftVal = q.whole;
    topRightVal = q.partB;
  }

  // ---- CIRCLES (Item 3)
  // HTML: outer r=58, inner r=46 (in 1000-viewBox). Outer = 5.8% of width,
  // inner = 4.6%. Outer fill is rGrad (#f0d860 → #c89020 → #a07018), inner
  // fill is nGrad (#f2b840 → #e49428 → #d48420), inner has a 2-px stroke at
  // rgba(255,240,180,0.3).
  const circleOuterR = Math.max(6, Math.round(cardSize * 0.058));
  const circleInnerR = Math.max(4, Math.round(cardSize * 0.046));
  const drawCircle = (cx: number, cy: number) => {
    // Outer ring
    const og = ctx.createLinearGradient(cx, cy - circleOuterR, cx, cy + circleOuterR);
    og.addColorStop(0,   '#f0d860');
    og.addColorStop(0.5, '#c89020');
    og.addColorStop(1,   '#a07018');
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(cx, cy, circleOuterR, 0, Math.PI * 2); ctx.fill();
    // Inner fill
    const ig = ctx.createLinearGradient(cx, cy - circleInnerR, cx, cy + circleInnerR);
    ig.addColorStop(0,   '#f2b840');
    ig.addColorStop(0.5, '#e49428');
    ig.addColorStop(1,   '#d48420');
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(cx, cy, circleInnerR, 0, Math.PI * 2); ctx.fill();
    // Inner stroke
    ctx.strokeStyle = 'rgba(255, 240, 180, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, circleInnerR, 0, Math.PI * 2); ctx.stroke();
  };
  drawCircle(triLeftX,  triTopY);
  drawCircle(triRightX, triTopY);
  drawCircle(triBotX,   triBotY);

  // ---- NUMBERS / CURSOR
  // Sprint 17 Item 3: digits use the SPELLING PRACTICE header bitmap font,
  // BLACK fill, anchored to circle center via the bitmap helper (which already
  // computes textAlign-center / integer positions). Operator (rendered below)
  // keeps its Sprint 12 styling.
  ctx.save();
  const digitScale = 2; // 5x5 glyph * 2 = 10px tall, fits inside r=8 circle.
  const digitH = 5 * digitScale;
  const drawDigitCentered = (s: string, cx: number, cy: number) => {
    const x = Math.round(cx);
    const y = Math.round(cy - digitH / 2);
    drawBitmapTextCentered(ctx, s, x, y, '#000000', digitScale);
  };

  // Top-left and top-right slots: known operands.
  drawDigitCentered(String(topLeftVal),  triLeftX,  triTopY);
  drawDigitCentered(String(topRightVal), triRightX, triTopY);

  // Bottom-tip (the missing/answer slot). Three states:
  //   1) typed digits present  → draw digits, no cursor
  //   2) buffer empty          → blinking "_" cursor in same font (~500 ms)
  const buf = enc.inputBuffer ?? '';
  if (buf.length > 0) {
    drawDigitCentered(buf, triBotX, triBotY);
  } else {
    const cursorOn = Math.floor(Date.now() / 500) % 2 === 0;
    if (cursorOn) {
      drawDigitCentered('_', triBotX, triBotY);
    }
  }

  // ---- OPERATOR (Item 6)
  // HTML: SVG rect-based glyph in viewBox 100×100, fill=#5a3a08 opacity=0.55,
  // sized at clamp(52,11.7vw,117) — 11.7% of card width. Inside that 100×100
  // box the bars are 80%-wide × 20%-tall. So the visible glyph footprint is
  // ~11.7% × ~11.7% of card, with bar thickness ~2.34% of card.
  // Operator centered on triangle interior centroid (HTML uses top:44% left:50%).
  const opSize = Math.round(cardSize * 0.117);
  const barH = Math.round(opSize * 0.18);
  const barLen = Math.round(opSize * 0.86);
  const opCx = cardX + Math.round(cardSize * 0.50);
  // Triangle interior centroid is roughly (0.50, 0.50) of the triangle's
  // bounding box; HTML positions at 0.44 of the WHOLE card top. Match that.
  const opCy = cardY + Math.round(cardSize * 0.46);
  ctx.fillStyle = 'rgba(90, 58, 8, 0.55)';
  // Horizontal bar (always present for both + and −)
  ctx.fillRect(opCx - Math.floor(barLen / 2),
               opCy - Math.floor(barH / 2),
               barLen, barH);
  if (q.missing === 'whole') {
    // Plus → also vertical bar
    ctx.fillRect(opCx - Math.floor(barH / 2),
                 opCy - Math.floor(barLen / 2),
                 barH, barLen);
  }
  ctx.restore();

  // ---- Item 7: NO title banner. NO hint text. The card alone is the UI.
}

function renderSpellingCard(
  ctx: CanvasRenderingContext2D,
  enc: import('./types').EducationalEncounter,
  gameW: number,
  gameH: number,
) {
  if (enc.question.kind !== 'spelling') return;
  const q = enc.question.data;
  const cardX = 16, cardY = 12, cardW = gameW - 32, cardH = gameH - 24;

  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#F8D878';
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX + 1, cardY + 1, cardW - 2, cardH - 2);

  const sTitle =
    enc.source === 'gate'   ? 'SPELL TO PASS' :
    enc.source === 'school' ? 'SPELLING PRACTICE' :
                              'SPELL THE WORD';
  drawBitmapTextCentered(ctx, sTitle, gameW / 2, cardY + 8, '#F8D878');

  // Sprint 8 Item 9: school spelling = FREE-TYPED letter input. Big emoji
  // prompt + underscored slots; correct letters lock in; wrong letter brief
  // red X flash overlay; no advance, no penalty. Multiple-choice path kept
  // for any non-school spelling source.
  if (enc.source === 'school') {
    const target = q.word; // lowercase, e.g. "cat"
    const typed = enc.typedLetters ?? '';

    // Sprint 27: g1 school-spelling carries an OpenMoji PNG filename in
    // q.image; draw the bitmap centered. K (no q.image) keeps the system-
    // emoji glyph from q.prompt unchanged.
    if (q.image) {
      const img = loadImage(`/sprites/openmoji/72x72/${q.image}`);
      const drawSize = 48;
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(
          img,
          Math.round(gameW / 2 - drawSize / 2),
          cardY + 22,
          drawSize,
          drawSize,
        );
      }
    } else {
      ctx.save();
      ctx.fillStyle = '#FCFCFC';
      ctx.font = '36px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const emoji = q.prompt.split(/\s+/)[0];
      ctx.fillText(emoji, gameW / 2, cardY + 22);
      ctx.font = '10px sans-serif';
      ctx.fillStyle = '#B8B8B8';
      const hint = q.prompt.replace(emoji, '').trim();
      if (hint) ctx.fillText(hint, gameW / 2, cardY + 64);
      ctx.restore();
    }

    // Sprint 17 Item 1: typed letters and "_" placeholder slots use the same
    // bitmap font as the "SPELLING PRACTICE" header, sized ~2× the header so
    // they read clearly without the chunky-blur the prior 32px TrueType had.
    // Positions are rounded to integers to avoid sub-pixel blur.
    ctx.save();
    const letterScale = 2; // header = scale 1; typed letters slightly larger
    const glyphW = 5 * letterScale;
    const glyphH = 5 * letterScale;
    const slotSpacing = 14;
    const totalW = (target.length - 1) * slotSpacing + glyphW;
    const firstX = Math.round(gameW / 2 - totalW / 2);
    const slotY = Math.round(cardY + 105);
    for (let i = 0; i < target.length; i++) {
      const sx = Math.round(firstX + i * slotSpacing);
      const ch = i < typed.length ? typed[i].toUpperCase() : '_';
      drawBitmapText(ctx, ch, sx, slotY, '#fff8df', letterScale);
    }
    // Wrong-letter X flash — overlay the next slot for ~12 frames.
    const flashFrame = enc.wrongLetterFlashAt ?? 0;
    if (flashFrame > 0) {
      const nextIdx = typed.length;
      if (nextIdx < target.length) {
        const sx = Math.round(firstX + nextIdx * slotSpacing);
        drawBitmapText(ctx, 'X', sx, slotY, '#F83800', letterScale);
      }
    }
    ctx.restore();
    void glyphH;

    drawBitmapTextCentered(ctx, 'TYPE THE LETTERS', gameW / 2, gameH - 24, '#B8B8B8');
    return;
  }

  // Legacy multiple-choice path (used by any non-school spelling encounter).
  ctx.save();
  ctx.fillStyle = '#FCFCFC';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(q.prompt, gameW / 2, cardY + 24);
  ctx.restore();

  const baseY = cardY + 56;
  const rowH = 18;
  for (let i = 0; i < q.choices.length; i++) {
    const y = baseY + i * rowH;
    const selected = enc.selectedChoice === i;
    ctx.fillStyle = selected ? '#503000' : '#000000';
    ctx.fillRect(cardX + 14, y, cardW - 28, rowH - 4);
    if (selected) {
      ctx.strokeStyle = '#F8D878';
      ctx.lineWidth = 1;
      ctx.strokeRect(cardX + 14, y, cardW - 28, rowH - 4);
    }
    drawBitmapText(ctx, `${i + 1}.`, cardX + 20, y + 3, '#F8D878');
    drawBitmapText(ctx, q.choices[i].toUpperCase(), cardX + 36, y + 3, '#FCFCFC');
  }

  drawBitmapTextCentered(ctx, 'PRESS 1-4 OR ENTER', gameW / 2, gameH - 24, '#B8B8B8');
}

// Sprint 17 Finishup Item 4 — word-problem encounter card. Same dark panel
// + gold border as the spelling card, header in the bitmap font, prompt
// wrapped to the card width, digit input slot below, faded equation hint
// at the bottom (e.g. "3 + 2 = ?"). Mirrors the digit-input visuals from
// the number-bond bottom slot but in a dedicated card so the prompt has
// real estate.
function renderWordProblem(
  ctx: CanvasRenderingContext2D,
  enc: import('./types').EducationalEncounter,
  gameW: number,
  gameH: number,
) {
  if (enc.question.kind !== 'word_problem') return;
  const q = enc.question.data;
  const cardX = 16, cardY = 12, cardW = gameW - 32, cardH = gameH - 24;

  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#F8D878';
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX + 1, cardY + 1, cardW - 2, cardH - 2);

  // Sprint 27: header switches by source so the same word-problem card
  // serves Math Monster (g1 arithmetic), warp gates (g1 arithmetic), and
  // the school math NPC (k word problems / g1 word problems).
  const wpTitle =
    enc.source === 'monster' ? 'MATH MONSTER' :
    enc.source === 'gate'    ? 'MATH GATE'    :
                               'WORD PROBLEM';
  drawBitmapTextCentered(ctx, wpTitle, gameW / 2, cardY + 8, '#F8D878');

  // Wrap the prompt by words. Bitmap glyph footprint at scale 1 is 6 px wide
  // (5 + 1 gap), so the usable card width (cardW - 16 padding both sides)
  // gives us cardW/6 ≈ 36 chars per line — keep a safety margin at 33.
  const maxCharsPerLine = 33;
  const words = q.prompt.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxCharsPerLine) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);

  const lineH = 8;          // 5px glyph + 3px breathing
  const promptTopY = cardY + 22;
  for (let i = 0; i < lines.length; i++) {
    drawBitmapTextCentered(ctx, lines[i].toUpperCase(), gameW / 2, promptTopY + i * lineH, '#FCFCFC');
  }

  // Digit input slot — bitmap scale 2 black on light fill, blinking "_"
  // when empty. Mirrors the number-bond bottom-tip styling.
  const slotW = 30, slotH = 16;
  const slotX = Math.round(gameW / 2 - slotW / 2);
  const slotY = Math.round(cardY + cardH - 48);
  ctx.fillStyle = '#fff8df';
  ctx.fillRect(slotX, slotY, slotW, slotH);
  ctx.strokeStyle = '#8a5714';
  ctx.lineWidth = 1;
  ctx.strokeRect(slotX + 0.5, slotY + 0.5, slotW - 1, slotH - 1);

  const buf = enc.inputBuffer ?? '';
  const digitScale = 2;
  const digitH = 5 * digitScale;
  const cy = slotY + Math.round(slotH / 2);
  if (buf.length > 0) {
    drawBitmapTextCentered(ctx, buf, Math.round(gameW / 2), cy - Math.round(digitH / 2), '#000000', digitScale);
  } else {
    const cursorOn = Math.floor(Date.now() / 500) % 2 === 0;
    if (cursorOn) {
      drawBitmapTextCentered(ctx, '_', Math.round(gameW / 2), cy - Math.round(digitH / 2), '#000000', digitScale);
    }
  }

  // Sprint 20 Item 3: faded equation hint removed. Showing "3 + 2 = ?"
  // defeats the reading-comprehension challenge of word problems. The
  // equation field stays in the JSON for answer validation; it just
  // never renders.
  drawBitmapTextCentered(ctx, 'TYPE THE ANSWER + ENTER', gameW / 2, gameH - 12, '#B8B8B8');
}

function renderPreSwordBarriers(ctx: CanvasRenderingContext2D, state: GameState) {
  const gameW = SCREEN_COLS * TILE_SIZE;
  const gameH = SCREEN_ROWS * TILE_SIZE;
  const dirs: Direction[] = ['up', 'down', 'left', 'right'];
  const pulse = 0.25 + 0.15 * Math.sin(Date.now() / 400);

  for (const dir of dirs) {
    if (!isExitBlocked(state, dir)) continue;

    ctx.save();
    ctx.globalAlpha = pulse;

    const iconSize = 12;
    const sLoaded = swordImg.complete && swordImg.naturalWidth > 0;
    const hLoaded = shieldImg.complete && shieldImg.naturalWidth > 0;

    if (dir === 'left' || dir === 'right') {
      const x = dir === 'left' ? 0 : gameW - iconSize;
      const count = Math.floor(gameH / iconSize);
      for (let i = 0; i < count; i++) {
        const y = i * iconSize;
        if (i % 2 === 0 && sLoaded) ctx.drawImage(swordImg, x, y, iconSize, iconSize);
        else if (hLoaded) ctx.drawImage(shieldImg, x, y, iconSize, iconSize);
      }
      ctx.globalAlpha = pulse * 0.5;
      ctx.fillStyle = '#F8D878';
      ctx.fillRect(dir === 'left' ? 0 : gameW - 2, 0, 2, gameH);
    } else {
      const y = dir === 'up' ? 0 : gameH - iconSize;
      const count = Math.floor(gameW / iconSize);
      for (let i = 0; i < count; i++) {
        const x = i * iconSize;
        if (i % 2 === 0 && sLoaded) ctx.drawImage(swordImg, x, y, iconSize, iconSize);
        else if (hLoaded) ctx.drawImage(shieldImg, x, y, iconSize, iconSize);
      }
      ctx.globalAlpha = pulse * 0.5;
      ctx.fillStyle = '#F8D878';
      ctx.fillRect(0, dir === 'up' ? 0 : gameH - 2, gameW, 2);
    }
    ctx.restore();
  }
}

// Draw a single pixel (scaled to tile)
function px(ctx: CanvasRenderingContext2D, bx: number, by: number, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(bx + x, by + y, 1, 1);
}

// Sprint 22 Item 2: collision audit overlay. window.debugShowCollision()
// toggles this flag from the console.
const SOLID_TILES_OVERLAY: TileType[] = [1, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21];
function drawCollisionOverlay(ctx: CanvasRenderingContext2D, room: Room) {
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#FF0000';
  for (let r = 0; r < SCREEN_ROWS; r++) {
    for (let c = 0; c < SCREEN_COLS; c++) {
      const t = room.tiles[r][c];
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      if (SOLID_TILES_OVERLAY.includes(t)) {
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      } else if (t === 2) {
        // Tint deep-water cells (only-deep blocks; shore is walkable).
        let allWater = true;
        const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
        for (const [dr, dc] of dirs) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr >= SCREEN_ROWS || nc < 0 || nc >= SCREEN_COLS) { allWater = false; break; }
          if (room.tiles[nr][nc] !== 2) { allWater = false; break; }
        }
        if (allWater) ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      }
    }
  }
  ctx.restore();
}

function renderRoom(ctx: CanvasRenderingContext2D, room: Room, screenX?: number, screenY?: number, gameFrame?: number) {
  // Sprint 27.2: JPG-overlay short-circuit removed. All overworld screens
  // (including the 9 dungeon-entrance screens) render via the canonical
  // procedural tile loop below. The cave-mouth (tile 5) on each entrance
  // screen is drawn by drawCave like any other cave tile.
  // Sprint 27.5: after the tile loop, the 9 entrance screens get a
  // pulsing green halo + a 32×32 PNG decoration on top of the halo.
  // See drawDungeonEntranceArt header. Collision unchanged.
  const isCave = room.roomType === 'cave';
  const isDungeon = room.roomType === 'dungeon';

  for (let r = 0; r < SCREEN_ROWS; r++) {
    for (let c = 0; c < SCREEN_COLS; c++) {
      const tile = room.tiles[r][c];
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      // Base fill — always use flat color for grass (tile 0) and transparent-sprite tiles
      // NOTE: floorImg was 1920×1920 AI image — bypassed in favor of flat NES color
      // BUG 6: tile 3 (sand) also treated as flat grass — no sandy texture
      const needsFloorBase = tile === 1 || tile === 3 || tile === 4 || tile === 5 || tile === 11 || tile === 12 || tile === 18 || tile === 20 || tile === 21;
      if (isCave || isDungeon) {
        // Cave/dungeon: all non-wall tiles get black floor base
        ctx.fillStyle = '#000000';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      } else if (needsFloorBase || tile === 0) {
        // Overworld grass ground: flat NES-accurate tan (sand uses same color as grass)
        ctx.fillStyle = TILE_COLORS[0];
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      } else {
        ctx.fillStyle = TILE_COLORS[tile];
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      }

      if (tile === 0) {
        // skip — base fill handles grass
      } else if (tile === 3) {
        // BUG 6: Sand tile — render as flat grass (#F8E8B8), no texture or image
        // Base fill (needsFloorBase includes tile 3) already drew the flat color above
      } else if (tile === 4) {
        drawTree(ctx, x, y, r, c);
      } else if (tile === 1) {
        drawBoulder(ctx, x, y);
      } else if (tile === 2) {
        drawWater(ctx, x, y);
      } else if (tile === 5) {
        drawCave(ctx, x, y);
      } else if (tile === 6) {
        // Dungeon/cave floor — flat black (#000000), FIX 3: no texture in caves
        drawDungeonFloor(ctx, x, y, r, c, isCave);
      } else if (tile === 7) {
        // FIX 3: Cave walls = dark brown #8B4513, dungeon walls = blue #6888FC
        drawDungeonWall(ctx, x, y, r, c, room.tiles, isCave);
      } else if (tile === 8) {
        // Stairs / exit opening — render as black floor in caves (just a gap)
        if (isCave) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        } else {
          drawDungeonStairs(ctx, x, y);
        }
      } else if (tile === 9) {
        drawLockedDoor(ctx, x, y);
      } else if (tile === 10) {
        drawBombableWall(ctx, x, y, r, c, room.tiles);
      } else if (tile === 11) {
        drawGravestone(ctx, x, y);
      } else if (tile === 12) {
        drawFence(ctx, x, y);
      } else if (tile === 13) {
        drawPath(ctx, x, y, r, c);
      } else if (tile === 14) {
        drawSchool(ctx, x, y, 'math');
      } else if (tile === 15) {
        drawSchool(ctx, x, y, 'spelling');
      } else if (tile === 16) {
        // Sprint 9 Item 3: red door — same geometry as locked door, red tint.
        drawRedDoor(ctx, x, y);
      } else if (tile === 17) {
        // Sprint 15a Item 3: dock — wood planks on water.
        drawDock(ctx, x, y);
      } else if (tile === 18) {
        // Sprint 18 Stream 3: pushable block — distinct from rock 1.
        drawPushableBlock(ctx, x, y);
      } else if (tile === 19) {
        // Sprint 18 Stream 4: invisible bombable wall — renders identically
        // to a normal dungeon wall (no cracks, no bomb insignia). The kid
        // has to GUESS which cage block is bombable.
        drawDungeonWall(ctx, x, y, r, c, room.tiles, isCave);
      } else if (tile === 20) {
        // Sprint 22 Item 16: red decorative block.
        drawColoredBlock(ctx, x, y, '#D03030', '#A02020');
      } else if (tile === 21) {
        // Sprint 22 Item 16: green decorative block.
        drawColoredBlock(ctx, x, y, '#30A030', '#207020');
      } else if (tile === 22) {
        // Sprint 22.7 Item 2: jail door. Conditional render in puzzle-box
        // interiors — paint as a normal cage wall while any enemy is still
        // alive (so the goal tile blends in with the cage), then reveal the
        // barred door once the room is cleared. Outside puzzle interiors
        // (i.e. the post-bomb overworld puzzle entrance), always render.
        const inLivePuzzle = room.puzzleBoxRoom === true
          && room.enemies.length > 0
          && room.enemies.some(e => !e.dead);
        if (inLivePuzzle) {
          drawDungeonWall(ctx, x, y, r, c, room.tiles, isCave);
        } else {
          drawJailDoor(ctx, x, y);
        }
      } else if (tile === 23) {
        // Sprint 27-pre.1 Item 7: refillable bombable brick. Renders as a
        // standard bombable wall (visible cracks) so the kid recognises
        // it as bomb-able. Engine bomb logic destroys it normally, but
        // checkScreenTransition restores it on screen re-entry — so this
        // sprite reappears every visit.
        drawBombableWall(ctx, x, y, r, c, room.tiles);
      } else if (tile === 24) {
        // Sprint 28.6 Item 3: multi-hit bombable block. Each cell is one
        // bomb. The 3-stack wall in the D3 boss room shows 3 → 2 → 1 → 0
        // blocks as the kid bombs each in sequence (each cell is its own
        // tile, so destruction visually removes one block from the stack).
        // Paint distinct from tile 23 (refillable brick) — solid blue-grey
        // brick with a subtle highlight, evoking "this needs more than
        // one hit."
        drawMultiHitBombable(ctx, x, y);
      } else if (tile === 25) {
        // Sprint 28.9.4 Item 5: bullseye target. Concentric red/white/black
        // rings on a dungeon-wall base — the kid reads it as "shoot here."
        drawBullseye(ctx, x, y, r, c, room.tiles, isCave);
      }
    }
  }
  // Sprint 27.5: pulsing halo + entrance PNG composite on top of the
  // canonical tile grid for the 9 dungeon-entrance overworld screens.
  // No-op for any other room (DUNGEON_ENTRANCE_TILE returns undefined).
  if (screenX !== undefined && screenY !== undefined) {
    drawDungeonEntranceArt(ctx, screenX, screenY, gameFrame ?? 0);
    // Sprint 28.9.3 hotfix: shop entrance art disabled — placeholder PNGs
    // don't match aesthetic. Re-enable when proper art lands.
    // (Registries SHOP_ENTRANCE_TILE / SHOP_ENTRANCE_SLOT and the helper
    // exports getShopEntranceTile / getShopEntranceSlot remain wired so
    // re-enabling is a one-line uncomment.)
    // drawShopEntranceArt(ctx, screenX, screenY);
  }
  // Sprint 28.6 Item 3: pulsing PURPLE halo for the D3 boss-room
  // multi-hit-bombable wall — drawn from the top-level render() call
  // site (it needs player state, which renderRoom doesn't have).
  // Sprint 22 Item 2: collision overlay (debug). Painted last so it sits
  // on top of every tile graphic. Toggled via window.debugShowCollision().
  const dbgFlag = (window as unknown as { __debugShowCollision?: boolean }).__debugShowCollision;
  if (dbgFlag) drawCollisionOverlay(ctx, room);
  // Sprint 27.5: drawDungeonWarpDebugDot + DUNGEON_WARP_DOT removed
  // (Sprint 22.7 TEMP marker is no longer needed — entrance art now
  // self-marks via the pulsing halo).
}

// Sprint 22.7 Item 2: jail door — barred cell door rendered as a 16x16 tile.
// NES-pixel-block style: dark stone arch frame around 3 vertical iron bars
// over a black void. Same visual language as Zelda 1's barred-cell sprites.
// Walkable; the warp on top of it triggers the entry/exit. Used both for
// the post-bomb overworld puzzle entrance and the puzzle interior exit.
function drawJailDoor(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Black void inside the cell
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, 16, 16);
  // Stone arch frame — outer dark grey
  ctx.fillStyle = '#585858';
  ctx.fillRect(x, y, 16, 2);          // top lintel
  ctx.fillRect(x, y, 2, 16);          // left jamb
  ctx.fillRect(x + 14, y, 2, 16);     // right jamb
  ctx.fillRect(x, y + 14, 16, 2);     // bottom sill
  // Stone highlight — top-left light edge
  ctx.fillStyle = '#A8A8A8';
  ctx.fillRect(x + 2, y + 2, 12, 1);
  ctx.fillRect(x + 2, y + 2, 1, 12);
  // Three vertical iron bars
  ctx.fillStyle = '#C0C0C0';
  ctx.fillRect(x + 4,  y + 3, 1, 11);
  ctx.fillRect(x + 7,  y + 3, 2, 11); // center bar slightly thicker
  ctx.fillRect(x + 11, y + 3, 1, 11);
  // Bar shadows on the right side for a hint of depth
  ctx.fillStyle = '#787878';
  ctx.fillRect(x + 5,  y + 3, 1, 11);
  ctx.fillRect(x + 9,  y + 3, 1, 11);
  ctx.fillRect(x + 12, y + 3, 1, 11);
}

// Sprint 15a Item 3: dock tile — sand base + horizontal wood planks.
// Sprint 22.6: dock — sand-colored base with 3 horizontal brown bands.
// NES-pixel-block style (flat colors, no shading). Visually distinct from
// WATER (blue) and from land grass/sand so the kid can read the dock as
// "the boarding tile" at a glance.
function drawDock(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Sand base
  ctx.fillStyle = '#F8E8B8';
  ctx.fillRect(x, y, 16, 16);
  // 3 horizontal brown plank bands
  ctx.fillStyle = '#8B5A2B';
  ctx.fillRect(x, y + 2,  16, 3);
  ctx.fillRect(x, y + 7,  16, 3);
  ctx.fillRect(x, y + 12, 16, 3);
}

// Sprint 3: small house with a labeled door — green roof for math, blue for spelling
function drawSchool(ctx: CanvasRenderingContext2D, x: number, y: number, kind: 'math' | 'spelling') {
  const roof = kind === 'math' ? '#38B838' : '#5878F8';
  const wall = '#F8D878';
  const trim = '#A85820';
  // Roof
  ctx.fillStyle = roof;
  ctx.fillRect(x + 1, y + 1, 14, 4);
  ctx.fillStyle = trim;
  ctx.fillRect(x, y + 4, 16, 1);
  // Wall
  ctx.fillStyle = wall;
  ctx.fillRect(x + 1, y + 5, 14, 11);
  // Door
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 6, y + 9, 4, 7);
  // Window/sign
  ctx.fillStyle = '#FCFCFC';
  ctx.fillRect(x + 2, y + 6, 3, 2);
  ctx.fillRect(x + 11, y + 6, 3, 2);
  // Subject letter on door (M / S) in tiny pixels
  ctx.fillStyle = '#F8D878';
  if (kind === 'math') {
    ctx.fillRect(x + 6, y + 6, 1, 2);
    ctx.fillRect(x + 7, y + 7, 1, 1);
    ctx.fillRect(x + 8, y + 7, 1, 1);
    ctx.fillRect(x + 9, y + 6, 1, 2);
  } else {
    ctx.fillRect(x + 7, y + 6, 2, 1);
    ctx.fillRect(x + 6, y + 7, 1, 1);
    ctx.fillRect(x + 7, y + 7, 2, 1);
    ctx.fillRect(x + 9, y + 8, 1, 1);
    ctx.fillRect(x + 6, y + 9, 3, 1);
  }
}

function drawDungeonFloor(ctx: CanvasRenderingContext2D, x: number, y: number, _r: number, _c: number, _isCave = false) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
}

function drawDungeonWall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: number, tiles: TileType[][], isCave = false) {
  if (isCave) {
    // FIX 2: Chunky NES mountain rock texture — dark brown base with lighter brown highlights
    ctx.fillStyle = '#5C3317';  // Dark brown base
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

    // Lighter brown highlights for chunky rock effect
    ctx.fillStyle = '#8B4513';
    // Top-left rock
    ctx.fillRect(x + 1, y + 1, 4, 4);
    // Top-right rock
    ctx.fillRect(x + 11, y + 1, 4, 4);
    // Bottom-left rock
    ctx.fillRect(x + 2, y + 10, 4, 5);
    // Bottom-right rock
    ctx.fillRect(x + 10, y + 11, 4, 4);
    // Center rocks
    ctx.fillRect(x + 6, y + 5, 4, 4);
    ctx.fillRect(x + 1, y + 6, 3, 3);
    ctx.fillRect(x + 12, y + 7, 3, 3);

    return;
  }

  // NES Zelda 1 dungeon walls: solid blue-grey (#6888FC)
  // Outer border row/col uses burnt orange (#B85800) like NES dungeon surround
  const isOuterEdge = r === 0 || r === SCREEN_ROWS - 1 || c === 0 || c === SCREEN_COLS - 1;
  ctx.fillStyle = isOuterEdge ? '#B85800' : '#6888FC';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Subtle mortar lines for inner walls
  if (!isOuterEdge) {
    ctx.fillStyle = '#4060C8';
    ctx.fillRect(x, y + 8, TILE_SIZE, 1);
    ctx.fillRect(x + 8, y, 1, 8);
  }

  // Inner edge shadows facing the room
  const isFloor = (tr: number, tc: number) => {
    if (tr < 0 || tr >= SCREEN_ROWS || tc < 0 || tc >= SCREEN_COLS) return false;
    const t = tiles[tr][tc];
    return t === 6 || t === 8 || t === 9;
  };
  ctx.fillStyle = '#000000';
  if (isFloor(r + 1, c)) ctx.fillRect(x, y + 15, TILE_SIZE, 1);
  if (isFloor(r - 1, c)) ctx.fillRect(x, y, TILE_SIZE, 1);
  if (isFloor(r, c + 1)) ctx.fillRect(x + 15, y, 1, TILE_SIZE);
  if (isFloor(r, c - 1)) ctx.fillRect(x, y, 1, TILE_SIZE);
}

function drawDungeonStairs(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (stairsImg.complete && stairsImg.naturalWidth > 0) {
    ctx.drawImage(stairsImg, x, y, TILE_SIZE, TILE_SIZE);
    return;
  }
  // Fallback
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#AC7C00' : '#503000';
    ctx.fillRect(x + 1, y + i * 4, TILE_SIZE - 2, 3);
    ctx.fillStyle = '#F8B800';
    ctx.fillRect(x + 1, y + i * 4, TILE_SIZE - 2, 1);
  }
  ctx.fillStyle = '#503000';
  ctx.fillRect(x, y, 1, TILE_SIZE);
  ctx.fillRect(x + 15, y, 1, TILE_SIZE);
}

/** Bug-hunt fix: paint a tint on a sprite without bleeding the tint onto
 *  the surrounding tile. Uses a tiny cached offscreen canvas so 'source-atop'
 *  composites against the sprite alone (not the main canvas where the tile
 *  is already drawn opaque under the sprite's transparent corners).
 */
const _tintCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
function drawTintedSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number, dy: number, dw: number, dh: number,
  tintCss: string,
  tintAlpha: number,
) {
  if (!_tintCanvas) { ctx.drawImage(img, dx, dy, dw, dh); return; }
  if (_tintCanvas.width < dw) _tintCanvas.width = dw;
  if (_tintCanvas.height < dh) _tintCanvas.height = dh;
  const tctx = _tintCanvas.getContext('2d')!;
  tctx.imageSmoothingEnabled = false;
  tctx.clearRect(0, 0, _tintCanvas.width, _tintCanvas.height);
  tctx.globalCompositeOperation = 'source-over';
  tctx.globalAlpha = 1;
  tctx.drawImage(img, 0, 0, dw, dh);
  tctx.globalCompositeOperation = 'source-atop';
  tctx.globalAlpha = tintAlpha;
  tctx.fillStyle = tintCss;
  tctx.fillRect(0, 0, dw, dh);
  tctx.globalCompositeOperation = 'source-over';
  tctx.globalAlpha = 1;
  ctx.drawImage(_tintCanvas, 0, 0, dw, dh, dx, dy, dw, dh);
}

/** Sprint 5 Item 7: render the real sprite for a shop item inside the
 *  merchant's stall. Falls back to a small coloured square if the sprite
 *  image hasn't finished decoding yet (still better than the old pure-
 *  white placeholder). Accepts a subset of Item['type'] that a shop can sell.
 */
function drawShopItemSprite(ctx: CanvasRenderingContext2D, type: string, x: number, y: number) {
  const size = 16; // Sprint 6 Item 7: bumped from 12 to 16 for clearer reading
  const tryDraw = (img: HTMLImageElement): boolean => {
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, x, y, size, size);
      return true;
    }
    return false;
  };
  switch (type) {
    case 'heart':
      if (tryDraw(heartImg)) return;
      break;
    case 'bomb_pickup':
      if (tryDraw(loadImage(ITEM_SPRITES.bomb))) return;
      break;
    case 'arrow_bundle':
      // Small arrow glyph
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x, y + 5, size - 2, 2);
      ctx.fillStyle = '#7C7C7C';
      ctx.fillRect(x + size - 3, y + 4, 2, 4);
      return;
    case 'arrow_capacity_upgrade': {
      // Sprint 28.5: bow icon + tiny gold "+1" indicator (mirrors the
      // shield_upgrade glyph). Procedural — same simple bow strokes the
      // HUD uses so the shop slot matches the kid's HUD bow icon.
      ctx.strokeStyle = '#AC7C00';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2 + 1, 5, -Math.PI / 3, Math.PI / 3, false);
      ctx.stroke();
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 2, y + size / 2 + 1, size - 4, 1);
      // "+1" gold indicator in the corner
      ctx.fillStyle = '#F8D878';
      ctx.fillRect(x + size - 2, y, 1, 3);
      ctx.fillRect(x + size - 3, y + 1, 3, 1);
      return;
    }
    case 'fire_sword':
      if (swordImg.complete && swordImg.naturalWidth > 0) {
        // Bug-hunt fix: tint via offscreen canvas so the red overlay clips
        // to the blade's opaque pixels rather than painting a red square
        // over the whole 16x16 slot.
        // Sprint 6 Item 6 simplified the in-world fire sword visual to
        // crimson-only (no flame/particles), so the shop slot follows
        // suit — no flicker spark either.
        drawTintedSprite(ctx, swordImg, x, y, size, size, '#C80000', 0.55);
        return;
      }
      break;
    case 'shield_upgrade':
      if (shieldImg.complete && shieldImg.naturalWidth > 0) {
        ctx.drawImage(shieldImg, x, y, size, size);
        // Tiny "+1" indicator
        ctx.fillStyle = '#F8D878';
        ctx.fillRect(x + size - 2, y, 1, 3);
        ctx.fillRect(x + size - 3, y + 1, 3, 1);
        return;
      }
      break;
    // Sprint 9 Item 4: ice_boomerang / medium_ice_boomerang shop slots
    // removed.
    case 'blue_ring':
    case 'red_ring': {
      // Sprint 9 Item 7: small ring icon (procedural).
      // Sprint 35 Items 3+4: red_ring shares the same shape with a tier
      // tint swap. Both colours mirror the floor-sprite case below so the
      // shop-icon and floor-pickup reads stay consistent.
      const ringColor = type === 'red_ring' ? '#F83800' : '#0058F8';
      const gemColor  = type === 'red_ring' ? '#F8B0A0' : '#3CBCFC';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size / 2 - 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = gemColor;
      ctx.fillRect(x + size / 2 - 1, y + size / 2 - 4, 2, 2);
      return;
    }
    case 'heart_container': {
      if (heartImg.complete && heartImg.naturalWidth > 0) {
        ctx.drawImage(heartImg, x, y, size, size);
        ctx.fillStyle = '#F8D878';
        ctx.fillRect(x + size - 2, y, 1, 3);
        ctx.fillRect(x + size - 3, y + 1, 3, 1);
        return;
      }
      break;
    }
    case 'boomerang': {
      const img = loadImage(ITEM_SPRITES.boomerang);
      if (img && tryDraw(img)) return;
      break;
    }
    case 'key': {
      const img = loadImage(ITEM_SPRITES.key);
      if (img && tryDraw(img)) return;
      break;
    }
    case 'shield':
      if (tryDraw(shieldImg)) return;
      break;
    case 'small_shield':
      // Sprint 22 Item 20: standard shield icon, no embellishment.
      if (tryDraw(shieldImg)) return;
      break;
    case 'big_shield':
      // Sprint 22 Item 20: shield + tiny gold "+1" indicator (mirrors the
      // legacy shield_upgrade glyph).
      if (shieldImg.complete && shieldImg.naturalWidth > 0) {
        ctx.drawImage(shieldImg, x, y, size, size);
        ctx.fillStyle = '#F8D878';
        ctx.fillRect(x + size - 2, y, 1, 3);
        ctx.fillRect(x + size - 3, y + 1, 3, 1);
        return;
      }
      break;
    // Sprint 27.6: three new tiered shields, drawn as tinted shield icons
    // so the kid can tell them apart at a glance in the shop.
    case 'wood_shield':
      if (shieldImg.complete && shieldImg.naturalWidth > 0) {
        ctx.drawImage(shieldImg, x, y, size, size);
        ctx.fillStyle = '#C08038';                      // wood-brown wash
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
        ctx.globalAlpha = 1.0;
        return;
      }
      break;
    case 'magic_shield':
      if (shieldImg.complete && shieldImg.naturalWidth > 0) {
        ctx.drawImage(shieldImg, x, y, size, size);
        ctx.fillStyle = '#A858F8';                      // purple magic wash
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
        ctx.globalAlpha = 1.0;
        return;
      }
      break;
    case 'mirror_shield':
      if (shieldImg.complete && shieldImg.naturalWidth > 0) {
        ctx.drawImage(shieldImg, x, y, size, size);
        ctx.fillStyle = '#B8E8F8';                      // pale cyan mirror sheen
        ctx.globalAlpha = 0.6;
        ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
        ctx.globalAlpha = 1.0;
        return;
      }
      break;
    case 'fairy': {
      // Sprint 33 Item 7: shop slot uses the same NPC_SPRITES.fairy asset
      // the world / dungeon fairies render with (no slot icon was wired
      // when Sprint 28.6 added the fairy buy slot to the early shop, so
      // it fell through to the white-square fallback).
      const img = loadImage(NPC_SPRITES.fairy);
      if (tryDraw(img)) return;
      break;
    }
  }
  // Last-resort fallback: small tinted square (better than pure white).
  const fallback: Record<string, string> = {
    heart: '#F83800', bomb_pickup: '#000000', arrow_bundle: '#FCFCFC',
    fire_sword: '#F83800', shield: '#0058F8', shield_upgrade: '#58D8F8',
    small_shield: '#0058F8', big_shield: '#0078F8',
    wood_shield: '#C08038', magic_shield: '#A858F8', mirror_shield: '#B8E8F8',
    blue_ring: '#0058F8', fairy: '#F878F8',
    heart_container: '#F83800', boomerang: '#AC7C00', key: '#F8D878',
  };
  ctx.fillStyle = fallback[type] ?? '#FCFCFC';
  ctx.fillRect(x + 2, y + 2, 8, 8);
}

function drawLockedDoor(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (lockedDoorImg.complete && lockedDoorImg.naturalWidth > 0) {
    ctx.drawImage(lockedDoorImg, x, y, TILE_SIZE, TILE_SIZE);
    return;
  }
  // Fallback
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = '#AC7C00';
  ctx.fillRect(x + 1, y + 1, 14, 14);
  ctx.fillStyle = '#FCA044';
  ctx.fillRect(x + 2, y + 2, 12, 12);
  ctx.fillStyle = '#000';
  ctx.fillRect(x + 7, y + 5, 2, 2);
  ctx.fillRect(x + 7, y + 7, 2, 4);
}

/** Sprint 9 Item 3: red-tinted variant of the locked door, opens with hasRedKey. */
function drawRedDoor(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Black backing
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  // Crimson body
  ctx.fillStyle = '#881400';
  ctx.fillRect(x + 1, y + 1, 14, 14);
  ctx.fillStyle = '#F83800';
  ctx.fillRect(x + 2, y + 2, 12, 12);
  // Black keyhole + slot (same shape as locked door so it reads as a door)
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 7, y + 5, 2, 2);
  ctx.fillRect(x + 7, y + 7, 2, 4);
  // Tiny red gem highlight on the lock plate
  ctx.fillStyle = '#FCA044';
  ctx.fillRect(x + 7, y + 4, 2, 1);
}

// Sprint 18 Stream 3: pushable block. Distinct from rock 1: lighter base
// (warm sand-tan), inset square outline, and 4 small "pivot dots" at the
// corners to suggest something the kid can shove. Visible cracks intentional —
// distinguishes it from immovable wall tiles.
function drawPushableBlock(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Base: warm tan, lighter than rock
  ctx.fillStyle = '#C0784C';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  // Inner block (suggests a movable cube)
  ctx.fillStyle = '#E0A878';
  ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  // Highlight on top + left
  ctx.fillStyle = '#F8D8B0';
  ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, 1);
  ctx.fillRect(x + 2, y + 2, 1, TILE_SIZE - 4);
  // Shadow on bottom + right
  ctx.fillStyle = '#8C5430';
  ctx.fillRect(x + 2, y + TILE_SIZE - 3, TILE_SIZE - 4, 1);
  ctx.fillRect(x + TILE_SIZE - 3, y + 2, 1, TILE_SIZE - 4);
  // Four corner pivot dots (signals "push me")
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 4,  y + 4,  1, 1);
  ctx.fillRect(x + 11, y + 4,  1, 1);
  ctx.fillRect(x + 4,  y + 11, 1, 1);
  ctx.fillRect(x + 11, y + 11, 1, 1);
}

// Sprint 22 Item 16: solid colored decorative block (red and green variants
// surrounding a puzzle-box bombable entrance). Same geometry as the canon
// dungeon wall but with parameterized hue + a darker shadow tone for
// contrast. NOT bombable — engine.ts bomb logic only matches tiles 10/19.
function drawColoredBlock(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  baseColor: string, shadowColor: string,
) {
  ctx.fillStyle = shadowColor;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = baseColor;
  ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  // Top-left highlight
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, 1);
  ctx.fillRect(x + 2, y + 2, 1, TILE_SIZE - 4);
  // Bottom-right shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x + 2, y + TILE_SIZE - 3, TILE_SIZE - 4, 1);
  ctx.fillRect(x + TILE_SIZE - 3, y + 2, 1, TILE_SIZE - 4);
}

function drawBombableWall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: number, tiles: TileType[][]) {
  // Base: same as dungeon wall
  drawDungeonWall(ctx, x, y, r, c, tiles);
  
  // Crack pattern — diagonal cracks across the wall
  ctx.fillStyle = '#000000';
  // Main crack - X shape
  ctx.fillRect(x + 4, y + 3, 1, 1);
  ctx.fillRect(x + 5, y + 4, 1, 1);
  ctx.fillRect(x + 6, y + 5, 1, 1);
  ctx.fillRect(x + 7, y + 6, 2, 1);
  ctx.fillRect(x + 9, y + 5, 1, 1);
  ctx.fillRect(x + 10, y + 4, 1, 1);
  ctx.fillRect(x + 11, y + 3, 1, 1);
  // Lower crack
  ctx.fillRect(x + 9, y + 7, 1, 1);
  ctx.fillRect(x + 10, y + 8, 1, 1);
  ctx.fillRect(x + 6, y + 7, 1, 1);
  ctx.fillRect(x + 5, y + 8, 1, 1);
  // Side cracks
  ctx.fillRect(x + 3, y + 6, 1, 1);
  ctx.fillRect(x + 12, y + 6, 1, 1);

  // Lighter crack highlights
  ctx.fillStyle = '#503000';
  ctx.fillRect(x + 5, y + 3, 1, 1);
  ctx.fillRect(x + 10, y + 3, 1, 1);
  ctx.fillRect(x + 7, y + 5, 2, 1);
  ctx.fillRect(x + 5, y + 7, 1, 1);
  ctx.fillRect(x + 10, y + 7, 1, 1);
  
  // Tiny bomb insignia at bottom center — a small circle with a fuse
  ctx.fillStyle = '#000000';
  // Bomb body (3x3 circle)
  ctx.fillRect(x + 6, y + 10, 4, 3);
  ctx.fillRect(x + 7, y + 9, 2, 1);
  ctx.fillRect(x + 7, y + 13, 2, 1);
  // Fuse
  ctx.fillStyle = '#503000';
  ctx.fillRect(x + 8, y + 9, 1, 1);
  ctx.fillRect(x + 9, y + 8, 1, 1);
  // Fuse spark
  ctx.fillStyle = '#AC7C00';
  ctx.fillRect(x + 10, y + 8, 1, 1);
}

// Sprint 28.6 Item 3: multi-hit bombable block. Visually distinct from
// tile 10 (bombable wall, cracked) and tile 23 (refillable brick) — a
// solid blue-grey brick with mortar lines. Each cell is its own brick;
// the 3-stack wall in the D3 boss room renders as 3 separate bricks
// stacked vertically. Bomb destruction removes one brick per blast.
function drawMultiHitBombable(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Base brick body — slate blue (#5878A8), mortar lines slightly darker.
  ctx.fillStyle = '#5878A8';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  // Mortar lines: top + bottom + middle horizontal, cross verticals.
  ctx.fillStyle = '#3858A0';
  ctx.fillRect(x,     y,     TILE_SIZE, 1);
  ctx.fillRect(x,     y + 7, TILE_SIZE, 1);
  ctx.fillRect(x,     y + TILE_SIZE - 1, TILE_SIZE, 1);
  ctx.fillRect(x + 4, y + 1, 1, 6);   // upper-row vertical
  ctx.fillRect(x + 12, y + 1, 1, 6);  // upper-row vertical
  ctx.fillRect(x + 8, y + 8, 1, 7);   // lower-row vertical (offset stagger)
  // Brick highlights — top edge of each brick lighter
  ctx.fillStyle = '#88A8D0';
  ctx.fillRect(x + 1, y + 1, 3, 1);
  ctx.fillRect(x + 5, y + 1, 7, 1);
  ctx.fillRect(x + 13, y + 1, 2, 1);
  ctx.fillRect(x + 1, y + 8, 7, 1);
  ctx.fillRect(x + 9, y + 8, 6, 1);
}

function drawBullseye(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  r: number, c: number,
  tiles: TileType[][],
  isCave: boolean,
) {
  // Paint the dungeon wall underneath so the bullseye sits flush with the
  // surrounding wall row.
  drawDungeonWall(ctx, x, y, r, c, tiles, isCave);
  // Concentric rings, centered. NES-canon palette: red center, white middle,
  // black outer rim. 14×14 inset so a 1-pixel wall border still shows.
  const cx = x + 8, cy = y + 8;
  // Outer black rim
  ctx.fillStyle = '#000000';
  ctx.fillRect(cx - 7, cy - 7, 14, 14);
  // White middle ring
  ctx.fillStyle = '#FCFCFC';
  ctx.fillRect(cx - 5, cy - 5, 10, 10);
  // Inner black ring
  ctx.fillStyle = '#000000';
  ctx.fillRect(cx - 3, cy - 3, 6, 6);
  // Red center (NES Zelda-1 hot red)
  ctx.fillStyle = '#D82800';
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
}

function drawGravestone(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (gravestoneImg.complete && gravestoneImg.naturalWidth > 0) {
    ctx.drawImage(gravestoneImg, x, y, TILE_SIZE, TILE_SIZE);
    return;
  }
  ctx.fillStyle = '#00A800';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = '#BCBCBC';
  ctx.fillRect(x + 3, y + 3, 10, 11);
  ctx.fillRect(x + 4, y + 2, 8, 12);
  ctx.fillRect(x + 5, y + 1, 6, 1);
}

function drawFence(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (fenceImg.complete && fenceImg.naturalWidth > 0) {
    ctx.drawImage(fenceImg, x, y, TILE_SIZE, TILE_SIZE);
    return;
  }
  ctx.fillStyle = '#00A800';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = '#AC7C00';
  ctx.fillRect(x + 1, y + 3, 3, 10);
  ctx.fillRect(x + 12, y + 3, 3, 10);
  ctx.fillRect(x, y + 5, TILE_SIZE, 2);
  ctx.fillRect(x, y + 10, TILE_SIZE, 2);
}

function drawPath(ctx: CanvasRenderingContext2D, x: number, y: number, _r: number, _c: number) {
  // Flat NES-accurate dirt path color — bypass pathImg (textured orange brick sprite)
  ctx.fillStyle = '#C8A860';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
}

function drawBoulder(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (rockImg.complete && rockImg.naturalWidth > 0) {
    ctx.drawImage(rockImg, x, y, TILE_SIZE, TILE_SIZE);
  } else {
    // Fallback if image not loaded yet
    ctx.fillStyle = '#A81000';
    ctx.fillRect(x + 2, y + 1, 12, 14);
    ctx.fillStyle = '#FCA044';
    ctx.fillRect(x + 3, y + 2, 10, 4);
  }
}

function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, _row: number, _col: number) {
  if (treeImg.complete && treeImg.naturalWidth > 0) {
    ctx.drawImage(treeImg, x, y, TILE_SIZE, TILE_SIZE);
  } else {
    // Fallback green square
    ctx.fillStyle = '#00A800';
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  }
}

function drawWater(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (waterImg.complete && waterImg.naturalWidth > 0) {
    // Animate by alternating draw position slightly
    const t = Math.floor(Date.now() / 400) % 2;
    ctx.drawImage(waterImg, x, y, TILE_SIZE, TILE_SIZE);
    // Overlay animated wave shimmer
    if (t === 1) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#3CBCFC';
      ctx.fillRect(x, y + 4, TILE_SIZE, 2);
      ctx.fillRect(x, y + 10, TILE_SIZE, 2);
      ctx.globalAlpha = 1;
    }
    return;
  }
  ctx.fillStyle = '#0058F8';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  const t = Math.floor(Date.now() / 400) % 2;
  ctx.fillStyle = '#3CBCFC';
  const wy = t * 2;
  ctx.fillRect(x, y + 2 + wy, TILE_SIZE, 3);
  ctx.fillRect(x, y + 10 - wy, TILE_SIZE, 3);
}

function drawCave(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // NES Zelda cave — brown rock face with black opening
  ctx.fillStyle = '#A81000';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = '#FCA044';
  ctx.fillRect(x + 1, y, 14, 3);
  // Dark cave opening — large black arch
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 3, y + 4, 10, 12);
  ctx.fillRect(x + 4, y + 2, 8, 2);
  ctx.fillRect(x + 5, y + 1, 6, 2);
  // Stone arch highlight
  ctx.fillStyle = '#FCA044';
  ctx.fillRect(x + 4, y + 0, 8, 1);
  ctx.fillRect(x + 2, y + 3, 1, 13);
  ctx.fillRect(x + 13, y + 3, 1, 13);
  // Shadow inside arch
  ctx.fillStyle = '#881400';
  ctx.fillRect(x + 1, y + 3, 1, 13);
  ctx.fillRect(x + 14, y + 3, 1, 13);
}

/**
 * Draw a full-size canvas-primitive sword extending from Link in the given direction.
 * Called after the GIF draw in the attack block — guaranteed visible even if GIF hasn't decoded.
 */
function drawCanvasSword(ctx: CanvasRenderingContext2D, tx: number, ty: number, dir: string, fire: boolean = false): void {
  // Bug-fix v2 Item 3:
  //   1) Blade trimmed another 25% (11 px → 8 px). Total reduction from
  //      the original 14 px = ~43%.
  //   2) "Attached to hand" — the previous layout drew a separate handle
  //      at the FAR end of the blade (away from Link's body), leaving a
  //      visible 1-2 px gap between Link's hand position and the blade.
  //      This rewrite: only guard + blade (no separate handle); guard sits
  //      right at Link's body edge, blade extends OUT from there with no
  //      gap. The Link attack GIF already draws the hilt/grip in his hand.
  const bladeColor = fire ? '#C80000' : '#C0C0C0';
  const guardColor = fire ? '#881400' : '#808080';
  ctx.imageSmoothingEnabled = false;
  if (dir === 'down' || dir === 'south') {
    // Guard at Link's body bottom (y+13..14), blade extends DOWN from y+15.
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 4, ty + 13, 9, 2);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx + 7, ty + 15, 3, 8);
  } else if (dir === 'up' || dir === 'north') {
    // Guard at Link's body top (y+1..2), blade extends UP from y-7.
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 4, ty + 1, 9, 2);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx + 7, ty - 7, 3, 8);
  } else if (dir === 'left' || dir === 'west') {
    // Guard at Link's body left (x+1..2), blade extends LEFT from x-7.
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 1, ty + 4, 2, 9);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx - 7, ty + 7, 8, 3);
  } else {
    // right / east — mirrored
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 13, ty + 4, 2, 9);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx + 15, ty + 7, 8, 3);
  }
}

/**
 * Draw a small (half-size) canvas sword on Link's hip — shown while walking with hasSword.
 */
function drawCanvasSwordSmall(ctx: CanvasRenderingContext2D, tx: number, ty: number, dir: string, fire: boolean = false): void {
  // Bug-fix v2 Item 3: hip-carry blade trimmed 25% more (5 px → 4 px) to
  // stay in sync with the shorter strike blade. Slim guard, no separate
  // handle (Link's hip in the GIF reads as the grip).
  const bladeColor = fire ? '#C80000' : '#C0C0C0';
  const guardColor = fire ? '#881400' : '#808080';
  ctx.imageSmoothingEnabled = false;
  if (dir === 'down' || dir === 'south') {
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 12, ty + 8, 4, 1);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx + 13, ty + 9, 2, 4);
  } else if (dir === 'up' || dir === 'north') {
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 12, ty + 9, 4, 1);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx + 13, ty + 5, 2, 4);
  } else if (dir === 'left' || dir === 'west') {
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 8, ty + 12, 1, 4);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx + 4, ty + 13, 4, 2);
  } else {
    ctx.fillStyle = guardColor; ctx.fillRect(tx + 7, ty + 12, 1, 4);
    ctx.fillStyle = bladeColor; ctx.fillRect(tx + 8, ty + 13, 4, 2);
  }
}

// Sprint 15a Item 3: draws a small wooden raft under Link during a raft
// ride. No canon sprite is bundled into public/sprites/ — keeping the
// platform procedural matches the dock tile and avoids a runtime asset.
function renderRaftPlatform(ctx: CanvasRenderingContext2D, player: Player) {
  const { x, y } = player.pos;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Plank body — 18 px wide, 6 px tall, sitting just below Link's feet.
  const px = x - 1;
  const py = y + 11;
  ctx.fillStyle = '#8B5A2B';
  ctx.fillRect(px, py, 18, 6);
  // Two darker plank grooves for stripe.
  ctx.fillStyle = '#5C3A1B';
  ctx.fillRect(px, py + 2, 18, 1);
  ctx.fillRect(px, py + 4, 18, 1);
  // Highlight along the top
  ctx.fillStyle = '#B07A4B';
  ctx.fillRect(px, py, 18, 1);
  ctx.restore();
}

// Sprint 23a Item 3: draw the canon Stepladder.gif under Link's feet when
// he's standing on a water tile with the stepladder. Visual cue that the
// 1-tile bridge is in use; mirrors the renderRaftPlatform pattern (called
// from the same playing-state render block, just before renderPlayer).
function renderStepladderUnderFeet(
  ctx: CanvasRenderingContext2D,
  player: Player,
  tiles: TileType[][],
) {
  if (!player.hasStepladder) return;
  // Sample the tile under the player's centre. If any of the 4 corners is
  // water, the kid is mid-cross — draw the ladder.
  const cx = player.pos.x + 8;
  const cy = player.pos.y + 8;
  const col = Math.floor(cx / 16);
  const row = Math.floor(cy / 16);
  if (row < 0 || row >= tiles.length || col < 0 || col >= tiles[0].length) return;
  if (tiles[row][col] !== 2) return;
  const img = loadImage(ITEM_SPRITES.ladder);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (img.complete && img.naturalWidth > 0) {
    // 16x16 ladder centered on the player's feet tile.
    ctx.drawImage(img, player.pos.x, player.pos.y, 16, 16);
  } else {
    // Fallback: ladder rails + 3 rungs, brown, on the player's tile.
    const px = player.pos.x;
    const py = player.pos.y;
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(px + 3,  py + 1, 2, 14);
    ctx.fillRect(px + 11, py + 1, 2, 14);
    ctx.fillRect(px + 3,  py + 4,  10, 1);
    ctx.fillRect(px + 3,  py + 8,  10, 1);
    ctx.fillRect(px + 3,  py + 12, 10, 1);
  }
  ctx.restore();
}

function renderPlayer(ctx: CanvasRenderingContext2D, player: Player) {
  const { x, y } = player.pos;
  ctx.imageSmoothingEnabled = false;

  // BUG 3: Flash every 100ms (was 83ms). Alternates between normal and blue-ring sprite.
  const flashFrame = player.invincible && Math.floor(Date.now() / 100) % 2 === 0;

  // Sword receive animation — Link holds the item above his head for 1.5 s.
  // Sprint 6 Item 1: draw an actual sword sprite above his hands so the
  // pickup reads clearly. Previously only the "arms up" Link sprite drew,
  // leaving his hands empty.
  if (player.receivingItem) {
    const itemFrame = Math.floor(Date.now() / 150) % 2;
    const itemSrc = itemFrame === 0 ? LINK_SPRITES.item_1 : LINK_SPRITES.item_2;
    const img = loadImage(itemSrc);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    const dw = Math.round(img.naturalWidth / 2) || 16;
    const dh = Math.round(img.naturalHeight / 2) || 16;
    ctx.drawImage(img, x + 8 - Math.round(dw / 2), y + 8 - Math.round(dh / 2), dw, dh);
    // Sprint 17 Item 10: choose the overhead sprite based on receivingItemKind.
    // Default = sword (preserves Sprint 6 behavior). raft = canon Raft1.gif.
    // Sprint 23a Item 4: stepladder = canon Stepladder.gif (spriteMap 'ladder').
    if (player.receivingItemKind === 'raft') {
      const raftImg = loadImage(ITEM_SPRITES.raft);
      if (raftImg.complete && raftImg.naturalWidth > 0) {
        ctx.drawImage(raftImg, x, y - 12, 16, 12);
      } else {
        // Fallback: brown rectangle plank pointing up.
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(x + 2, y - 11, 12, 10);
        ctx.fillStyle = '#5a3a08';
        ctx.fillRect(x + 2, y - 11, 12, 1);
        ctx.fillRect(x + 2, y - 2,  12, 1);
      }
    } else if (player.receivingItemKind === 'stepladder') {
      const ladderImg = loadImage(ITEM_SPRITES.ladder);
      if (ladderImg.complete && ladderImg.naturalWidth > 0) {
        ctx.drawImage(ladderImg, x + 2, y - 12, 12, 14);
      } else {
        // Fallback: ladder rails + 3 rungs.
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(x + 4,  y - 11, 2, 12);
        ctx.fillRect(x + 10, y - 11, 2, 12);
        ctx.fillRect(x + 4,  y - 9,  8, 1);
        ctx.fillRect(x + 4,  y - 5,  8, 1);
        ctx.fillRect(x + 4,  y - 1,  8, 1);
      }
    } else if (player.receivingItemKind === 'red_ring' || player.receivingItemKind === 'blue_ring') {
      // Sprint 35 Items 5+6: ring overhead overlay during the D6/D7 NPC
      // handoffs. Procedural concentric ring with a centred gem; matches
      // the colours used for the floor sprite + shop icon so the kid sees
      // the same object whether it's in inventory, on the floor, or held
      // overhead during pickup.
      const ringColor = player.receivingItemKind === 'red_ring' ? '#F83800' : '#0058F8';
      const gemColor  = player.receivingItemKind === 'red_ring' ? '#F8B0A0' : '#80D0F8';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 8, y - 5, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = gemColor;
      ctx.fillRect(x + 7, y - 9, 2, 2);
    } else if (player.receivingItemKind === 'second_fairy_bottle') {
      // Sprint 35 Item 7: second-bottle overhead overlay. Mirrors the
      // floor-sprite teal-bottle look used for fairy_bottle, with a small
      // gold "2" diacritic so the kid recognises it as the second one.
      ctx.fillStyle = '#80D0E0';
      ctx.fillRect(x + 6, y - 11, 4, 2);
      ctx.fillRect(x + 4, y - 9,  8, 1);
      ctx.fillRect(x + 4, y - 8,  1, 7);
      ctx.fillRect(x + 11, y - 8, 1, 7);
      ctx.fillRect(x + 4, y - 1,  8, 1);
      ctx.fillStyle = '#F8B8E8';
      ctx.fillRect(x + 7, y - 5, 2, 2);
      ctx.fillStyle = '#F8D878';
      ctx.fillRect(x + 12, y - 11, 1, 3); // tiny "2" tick
      ctx.fillRect(x + 13, y - 9,  1, 1);
    } else if (swordImg.complete && swordImg.naturalWidth > 0) {
      ctx.drawImage(swordImg, x + 4, y - 10, 8, 12);
    } else {
      // Fallback: canvas-primitive sword pointing up, drawn above the head.
      ctx.fillStyle = '#C0C0C0';
      ctx.fillRect(x + 7, y - 10, 2, 10);
      ctx.fillStyle = '#808080';
      ctx.fillRect(x + 5, y - 1, 6, 2);
      ctx.fillStyle = '#8B4513';
      ctx.fillRect(x + 7, y + 1, 2, 3);
    }
    ctx.restore();
    return;
  }

  // Attack sprites — early-return block.
  // attackTimer counts DOWN: ATTACK_DURATION(12) → 0.
  // Sprint 9 Item 9: re-tuned to a 3-frame WIND-UP + 9-frame STRIKE split.
  // Frame 1 (Wooden Sword1, sword raised) shows for the first 3 frames;
  // Frame 2 (Wooden Sword2, sword extended) holds for the remaining 9 frames
  // so the strike phase reads as a deliberate stab rather than a flicker.
  if (player.attacking) {
    const frame = (player.attackTimer || 0) > 9 ? '1' : '2';
    const dir = player.direction || 'down';
    let src: string;
    if (dir === 'down') {
      src = `/sprites/link/Link (Normal) (Front) - Wooden Sword${frame}.gif`;
    } else if (dir === 'up') {
      src = `/sprites/link/Link (Normal) (Back) - Wooden Sword.gif`;
    } else if (dir === 'left') {
      src = `/sprites/link/Link (Normal) (Left) - Wooden Sword${frame}.gif`;
    } else {
      // 'right' — mirror the left sprite
      src = `/sprites/link/Link (Normal) (Left) - Wooden Sword${frame}.gif`;
    }

    const img = loadImage(src);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Draw unconditionally — preloadSprites() ensures the image is decoded before first attack.
    // || 16 guards against naturalWidth=0 on the rare frame before decode completes.
    const dw = Math.round(img.naturalWidth / 2) || 16;
    const dh = Math.round(img.naturalHeight / 2) || 16;
    if (dir === 'right') {
      ctx.translate(x + dw, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, dw, dh);
    } else {
      ctx.drawImage(img, x, y, dw, dh);
    }

    ctx.restore();

    // Canvas-primitive sword overlay — drawn AFTER ctx.restore() so the right-direction
    // translate/scale from the GIF block does not affect it.  Always visible regardless
    // of whether the GIF has finished decoding.
    ctx.save();
    drawCanvasSword(ctx, x, y, dir, player.hasFireSword);
    ctx.restore();

    return;
  }

  // BUG 2: Walk sprites — only reached when player.attacking is false.
  const walkFrame = Math.floor(Date.now() / 200) % 2;
  const walkVar = walkFrame === 0 ? '1' : '2';
  let spriteSrc: string;
  let flipH = false;
  switch (player.direction) {
    case 'up':    spriteSrc = LINK_SPRITES.walk_back; break;
    case 'left':  spriteSrc = LINK_SPRITES[`walk_left_${walkVar}` as keyof typeof LINK_SPRITES]; break;
    case 'right': spriteSrc = LINK_SPRITES[`walk_left_${walkVar}` as keyof typeof LINK_SPRITES]; flipH = true; break;
    default:      spriteSrc = LINK_SPRITES[`walk_front_${walkVar}` as keyof typeof LINK_SPRITES]; break;
  }

  // BUG 3: Select blue ring sprite for the invincibility flash frame (walk-sized, body position)
  let blueSrc: string;
  switch (player.direction) {
    case 'up':    blueSrc = LINK_SPRITES.blue_back; break;
    case 'left':  blueSrc = LINK_SPRITES.blue_left_1; break;
    case 'right': blueSrc = LINK_SPRITES.blue_left_1; break; // will flipH below
    default:      blueSrc = LINK_SPRITES.blue_front_1; break;
  }

  const img = loadImage(spriteSrc);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  if (flashFrame) {
    // BUG 3: Flash frame — draw blue ring sprite at body (x, y). No attack offsets here.
    // NEVER use source-atop or fillRect overlay — that caused the grey rectangle artifact.
    const blueImg = loadImage(blueSrc);
    if (blueImg.complete && blueImg.naturalWidth > 0) {
      const bw = Math.round(blueImg.naturalWidth / 2);
      const bh = Math.round(blueImg.naturalHeight / 2);
      if (flipH) {
        ctx.translate(x + bw, y);
        ctx.scale(-1, 1);
        ctx.drawImage(blueImg, 0, 0, bw, bh);
      } else {
        ctx.drawImage(blueImg, x, y, bw, bh);
      }
    } else if (img.complete && img.naturalWidth > 0) {
      // Fallback: blue ring not loaded — brightness filter on walk sprite
      ctx.filter = 'brightness(10)';
      const dw = Math.round(img.naturalWidth / 2);
      const dh = Math.round(img.naturalHeight / 2);
      if (flipH) {
        ctx.translate(x + dw, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, dw, dh);
      } else {
        ctx.drawImage(img, x, y, dw, dh);
      }
      ctx.filter = 'none';
    } else {
      // Fallback: procedural white flash silhouette
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 4, y + 3, 8, 13);
    }
  } else {
    // Normal walk frame
    if (img.complete && img.naturalWidth > 0) {
      // Draw at half natural size: GIFs are 2x NES scale → 1x NES on canvas.
      const dw = Math.round(img.naturalWidth / 2);
      const dh = Math.round(img.naturalHeight / 2);
      if (flipH) {
        ctx.translate(x + dw, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, dw, dh);
      } else {
        ctx.drawImage(img, x, y, dw, dh);
      }
    } else {
      // Fallback: minimal NES-style Link silhouette
      ctx.fillStyle = '#00A800';
      ctx.fillRect(x + 4, y + 6, 8, 6);
      ctx.fillStyle = '#F8C878';
      ctx.fillRect(x + 5, y + 3, 6, 4);
      ctx.fillStyle = '#503000';
      ctx.fillRect(x + 4, y + 12, 3, 3);
      ctx.fillRect(x + 9, y + 12, 3, 3);
    }
  }

  ctx.restore();

  // FIX 2: Small carried sword on Link's hip — visible whenever he has the sword and is walking.
  // Half-size version of the attack sword so it reads as "carried" rather than "swinging".
  if (player.hasSword) {
    ctx.save();
    drawCanvasSwordSmall(ctx, x, y, player.direction || 'down', player.hasFireSword);
    ctx.restore();
  }
}

function renderEnemies(ctx: CanvasRenderingContext2D, enemies: Enemy[]) {
  const gameW = SCREEN_COLS * TILE_SIZE;
  const gameH = SCREEN_ROWS * TILE_SIZE;
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.stunTimer > 0 && Math.floor(Date.now() / 80) % 2 === 0) continue;

    const { x, y } = e.pos;
    // BUG 4: Skip enemies outside the game area to prevent bleed
    if (x < -TILE_SIZE || x > gameW + TILE_SIZE || y < -TILE_SIZE || y > gameH + TILE_SIZE) continue;
    const frame = Math.floor(Date.now() / 200) % 2;

    // FIX 11: Ensure clean composite mode before every enemy sprite draw
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;

    switch (e.type) {
      case 'octorok': drawOctorok(ctx, x, y, frame, e.direction); break;
      case 'moblin': drawMoblin(ctx, x, y, frame, e.direction); break;
      case 'keese': drawKeese(ctx, x, y, e.direction); break;
      case 'stalfos': drawStalfos(ctx, x, y, frame, e.direction); break;
      case 'darknut': drawDarknut(ctx, x, y, frame, e.direction); break;
      case 'wizzrobe': drawWizzrobe(ctx, x, y, frame, e.direction); break;
      case 'lynel': drawLynel(ctx, x, y, frame, e.direction); break;
      case 'leever': drawLeever(ctx, x, y, frame, e.direction); break;
      case 'blade_trap': drawBladeTrap(ctx, x, y, e.direction); break;
      case 'wallmaster': drawWallmaster(ctx, x, y, frame, e.direction); break;
      case 'goriya': drawGoriya(ctx, x, y, frame, e.direction); break;
      case 'gel': drawGel(ctx, x, y, frame); break;
    }
    // FIX 11: Reset composite mode after each enemy draw
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Sprint 9 Item 4: frozen-enemy overlay removed (ice boomerang gone).
  }
}

function drawOctorok(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  let spriteSrc: string;
  let flipH = false;

  switch (direction) {
    case 'down': spriteSrc = ENEMY_SPRITES.octorok_red_front; break;
    case 'up': spriteSrc = ENEMY_SPRITES.octorok_red_front; break;
    case 'left': spriteSrc = ENEMY_SPRITES.octorok_red_left; break;
    case 'right': spriteSrc = ENEMY_SPRITES.octorok_red_left; flipH = true; break;
    default: spriteSrc = ENEMY_SPRITES.octorok_red_front;
  }

  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.save();
  if (flipH) {
    ctx.translate(x + 16, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, 16, 16);
  } else {
    ctx.drawImage(img, x, y, 16, 16);
  }
  ctx.restore();
}

function drawMoblin(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  let spriteSrc: string;
  let flipH = false;

  switch (direction) {
    case 'down': spriteSrc = ENEMY_SPRITES.moblin_red_front; break;
    case 'up': spriteSrc = ENEMY_SPRITES.moblin_red_back; break;
    case 'left': spriteSrc = ENEMY_SPRITES.moblin_red_left; break;
    case 'right': spriteSrc = ENEMY_SPRITES.moblin_red_left; flipH = true; break;
    default: spriteSrc = ENEMY_SPRITES.moblin_red_front;
  }

  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.save();
  if (flipH) {
    ctx.translate(x + 16, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, 16, 16);
  } else {
    ctx.drawImage(img, x, y, 16, 16);
  }
  ctx.restore();
}

function drawKeese(ctx: CanvasRenderingContext2D, x: number, y: number, direction: Direction) {
  const spriteSrc = ENEMY_SPRITES.keese_red;
  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.drawImage(img, x, y, 16, 16);
}

function drawStalfos(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  const spriteSrc = ENEMY_SPRITES.stalfos;
  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.drawImage(img, x, y, 16, 16);
}
function drawDarknut(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  let spriteSrc: string;
  let flipH = false;

  switch (direction) {
    case 'down': spriteSrc = ENEMY_SPRITES.darknut_red_front; break;
    case 'up': spriteSrc = ENEMY_SPRITES.darknut_red_back; break;
    case 'left': spriteSrc = ENEMY_SPRITES.darknut_red_left; break;
    case 'right': spriteSrc = ENEMY_SPRITES.darknut_red_left; flipH = true; break;
    default: spriteSrc = ENEMY_SPRITES.darknut_red_front;
  }

  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.save();
  if (flipH) {
    ctx.translate(x + 16, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, 16, 16);
  } else {
    ctx.drawImage(img, x, y, 16, 16);
  }
  ctx.restore();
}

function drawWizzrobe(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  let spriteSrc: string;

  switch (direction) {
    case 'up': spriteSrc = ENEMY_SPRITES.wizzrobe_red_back; break;
    case 'down':
    case 'left':
    case 'right':
    default: spriteSrc = ENEMY_SPRITES.wizzrobe_red_front;
  }

  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  // Keep flicker effect
  const flicker = Math.sin(Date.now() / 150) > 0;
  ctx.globalAlpha = flicker ? 1 : 0.6;
  ctx.drawImage(img, x, y, 16, 16);
  ctx.globalAlpha = 1;
}

function drawLynel(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  let spriteSrc: string;
  let flipH = false;

  switch (direction) {
    case 'down': spriteSrc = ENEMY_SPRITES.lynel_red_front; break;
    case 'up': spriteSrc = ENEMY_SPRITES.lynel_red_back; break;
    case 'left': spriteSrc = ENEMY_SPRITES.lynel_red_left; break;
    case 'right': spriteSrc = ENEMY_SPRITES.lynel_red_left; flipH = true; break;
    default: spriteSrc = ENEMY_SPRITES.lynel_red_front;
  }

  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.save();
  if (flipH) {
    ctx.translate(x + 16, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, 16, 16);
  } else {
    ctx.drawImage(img, x, y, 16, 16);
  }
  ctx.restore();
}

function drawLeever(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  const phase = Math.sin(Date.now() / 300);
  const emerged = phase > -0.3;

  if (emerged) {
    const spriteSrc = ENEMY_SPRITES.leever_red;
    const img = loadImage(spriteSrc);
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, x, y, 16, 16);
    }
  }
  // Submerge animation is handled by emerge/submerge logic in game engine
}

function drawBladeTrap(ctx: CanvasRenderingContext2D, x: number, y: number, direction: Direction) {
  const spriteSrc = ENEMY_SPRITES.trap;
  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.drawImage(img, x, y, 16, 16);
}

function drawWallmaster(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  const spriteSrc = ENEMY_SPRITES.wallmaster;
  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;

  ctx.drawImage(img, x, y, 16, 16);
}

function drawGoriya(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, direction: Direction) {
  let spriteSrc: string;
  let flipH = false;
  switch (direction) {
    case 'down': spriteSrc = ENEMY_SPRITES.goriya_red_front; break;
    case 'up':   spriteSrc = ENEMY_SPRITES.goriya_red_back; break;
    case 'left': spriteSrc = ENEMY_SPRITES.goriya_red_left; break;
    case 'right': spriteSrc = ENEMY_SPRITES.goriya_red_left; flipH = true; break;
    default:     spriteSrc = ENEMY_SPRITES.goriya_red_front;
  }
  const img = loadImage(spriteSrc);
  if (!img.complete || img.naturalWidth === 0) return;
  ctx.save();
  if (flipH) {
    ctx.translate(x + 16, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, 16, 16);
  } else {
    ctx.drawImage(img, x, y, 16, 16);
  }
  ctx.restore();
}

function drawGel(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
  const img = loadImage(ENEMY_SPRITES.gel_green);
  if (!img.complete || img.naturalWidth === 0) return;
  ctx.drawImage(img, x, y, 16, 16);
}

// Sprint 35 Item 2: D5 egg renderer. Procedural — no sprite atlas yet.
// Draws an off-white oval with purple spots (per design call), then layers
// a crack overlay keyed off remaining HP. The egg only renders while
// active && !hatched; a hatched egg leaves nothing on-screen (the
// red_key + purple_rupee items push to room.items at hatch time, drawn
// by the standard renderItems pass).
//
// Crack stages by HP (10 max):
//   8-10 : pristine (no overlay)
//   5-7  : two hairline cracks
//   2-4  : visible breaks + a small dark "interior showing" patch
//   1    : near-shattered — broader cracks + larger dark patch
//
// gameFrame parameter unused for now; reserved for a subtle wobble bob if
// future polish wants it (matches the bob seen on item / fairy sprites).
function renderEgg(ctx: CanvasRenderingContext2D, egg: Egg, _gameFrame: number) {
  if (!egg.active || egg.hatched) return;
  ctx.imageSmoothingEnabled = false;
  const { x, y } = egg.pos;

  // Egg body — narrower-at-top, wider-at-bottom oval (12×14, asymmetric)
  // matching the chicken-egg silhouette the docs/egg_sprite_art_prompt.md
  // calls for. Sprint 36 Item 13: the previous symmetric oval read as
  // round/square in playtest; tightening the top by 2 pixels and flaring
  // the bottom row reads more clearly as "egg."
  ctx.fillStyle = '#F8E8C0'; // warm cream
  ctx.fillRect(x + 5,  y + 1,  6, 1);  // top — 6 px wide (was 8)
  ctx.fillRect(x + 4,  y + 2,  8, 1);
  ctx.fillRect(x + 3,  y + 3,  10, 1);
  ctx.fillRect(x + 2,  y + 4,  12, 8);
  ctx.fillRect(x + 3,  y + 12, 10, 1);
  ctx.fillRect(x + 3,  y + 13, 10, 1); // bottom — 10 px wide (was 8)
  ctx.fillRect(x + 4,  y + 14, 8, 1);  // extra bottom row for the flare

  // Highlight (top-left arc) — sells the round shape.
  ctx.fillStyle = '#FFFFE8';
  ctx.fillRect(x + 4, y + 3, 2, 1);
  ctx.fillRect(x + 3, y + 4, 1, 2);

  // Purple spots — the user-requested decoration. Six fixed-position
  // dots placed asymmetrically so the egg reads as patterned, not
  // checkered. Colour matches the purple_rupee tint (#A040E0) to tie
  // the egg visually to its hatch reward.
  ctx.fillStyle = '#A040E0';
  ctx.fillRect(x + 5,  y + 5,  2, 2);
  ctx.fillRect(x + 9,  y + 6,  2, 2);
  ctx.fillRect(x + 4,  y + 9,  2, 2);
  ctx.fillRect(x + 11, y + 9,  1, 2);
  ctx.fillRect(x + 7,  y + 10, 2, 1);
  ctx.fillRect(x + 9,  y + 11, 1, 1);

  // Crack overlay — only renders below 8 hp. Black 1-px lines layered
  // over the body in three escalating stages.
  if (egg.hp <= 7) {
    ctx.fillStyle = '#000000';
    // Stage 1 (hp 5-7): two hairline cracks.
    ctx.fillRect(x + 6,  y + 4,  1, 2);
    ctx.fillRect(x + 7,  y + 6,  1, 1);
    ctx.fillRect(x + 10, y + 7,  1, 2);
  }
  if (egg.hp <= 4) {
    // Stage 2 (hp 2-4): visible breaks + dark interior patch.
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 5,  y + 7,  3, 1);
    ctx.fillRect(x + 8,  y + 8,  4, 1);
    ctx.fillRect(x + 6,  y + 10, 1, 2);
    ctx.fillStyle = '#1C0820';
    ctx.fillRect(x + 7, y + 8, 3, 2);
  }
  if (egg.hp <= 1) {
    // Stage 3 (hp 1): near-shattered. Broader fault lines + a larger
    // void patch hint at the imminent hatch.
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 4,  y + 6,  3, 1);
    ctx.fillRect(x + 9,  y + 5,  4, 1);
    ctx.fillRect(x + 5,  y + 11, 4, 1);
    ctx.fillStyle = '#1C0820';
    ctx.fillRect(x + 6, y + 8, 5, 3);
  }
}

function renderNPCs(ctx: CanvasRenderingContext2D, npcs: NPC[]) {
  for (const npc of npcs) {
    const { x, y } = npc.pos;
    ctx.imageSmoothingEnabled = false;

    if (npc.type === 'school_man') {
      // Sprint 8 Item 7: school math teacher — old-man silhouette recoloured
      // (blue robe, white beard, no pointed hood) so it reads distinctly from
      // the dungeon-hint old men. Sprint 9 will replace with a proper sprite.
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 3, y, 10, 4);
      ctx.fillStyle = '#F8C878';
      ctx.fillRect(x + 4, y + 3, 8, 4);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 6, y + 4, 1, 1);
      ctx.fillRect(x + 10, y + 4, 1, 1);
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 7, y + 5, 2, 2);
      ctx.fillStyle = '#0058F8';
      ctx.fillRect(x + 2, y + 7, 12, 8);
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 5, y + 8, 6, 5);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 5, y + 14, 2, 2);
      ctx.fillRect(x + 9, y + 14, 2, 2);
    } else if (npc.type === 'school_woman') {
      // Sprint 17 Finishup Item 2: school woman sprite swapped to
      // school_woman_v2.png (the v1 female_teacher.png read unclearly during
      // the D1-D3 playtest). v2 stays at 16x16 for the existing scale.
      // Procedural fallback retained for the rare frame before decode.
      const img = loadImage('/sprites/npcs/school_woman_v2.png');
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, x, y, 16, 16);
      } else {
        // Procedural fallback (Sprint 8 design): brown hair + green dress.
        ctx.fillStyle = '#783000';
        ctx.fillRect(x + 3, y, 10, 7);
        ctx.fillRect(x + 2, y + 3, 12, 5);
        ctx.fillStyle = '#F8C878';
        ctx.fillRect(x + 5, y + 2, 6, 5);
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 6, y + 4, 1, 1);
        ctx.fillRect(x + 9, y + 4, 1, 1);
        ctx.fillStyle = '#783000';
        ctx.fillRect(x + 7, y + 6, 2, 1);
        ctx.fillStyle = '#00A800';
        ctx.fillRect(x + 2, y + 7, 12, 8);
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(x + 6, y + 7, 4, 1);
        ctx.fillStyle = '#006800';
        ctx.fillRect(x + 1, y + 13, 14, 2);
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 5, y + 15, 2, 1);
        ctx.fillRect(x + 9, y + 15, 2, 1);
      }
    } else if (npc.type === 'old_man') {
      // FIX 3: NES Zelda old man with visible white beard
      // White pointed hood/hat on top
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 3, y, 10, 5);      // Hood body
      ctx.fillRect(x + 7, y - 1, 2, 1);   // Pointed tip

      // Face - tan/orange skin tone
      ctx.fillStyle = '#F8C878';
      ctx.fillRect(x + 4, y + 3, 8, 4);   // Face area

      // Eyes
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 6, y + 4, 1, 1);   // Left eye
      ctx.fillRect(x + 10, y + 4, 1, 1);  // Right eye

      // WHITE BEARD - prominent in center of face
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 7, y + 5, 2, 2);   // Beard center

      // Red robe body
      ctx.fillStyle = '#F83800';
      ctx.fillRect(x + 2, y + 7, 12, 8);  // Main robe body

      // White chest/belly area - stands out from red robe
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 5, y + 8, 6, 5);   // White chest

      // Black legs/boots
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 5, y + 14, 2, 2);  // Left leg
      ctx.fillRect(x + 9, y + 14, 2, 2);  // Right leg
    } else if (npc.type === 'merchant') {
      // Use merchant GIF sprite
      const img = loadImage(NPC_SPRITES.merchant);
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, x, y, 16, 16);
      } else {
        // Fallback: green-robed figure
        ctx.fillStyle = '#00A800';
        ctx.fillRect(x + 3, y + 5, 10, 9);
        ctx.fillStyle = '#006800';
        ctx.fillRect(x + 4, y + 5, 8, 2);
        ctx.fillStyle = '#F8C878';
        ctx.fillRect(x + 5, y + 2, 6, 4);
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 6, y + 3, 1, 1);
        ctx.fillRect(x + 9, y + 3, 1, 1);
      }
      // Sprint 6 Item 7: horizontal NES-style row. 3 slots centered on the
      // screen with generous ~48 px spacing, a larger 16x16 icon per slot,
      // and the price centered directly below each icon. "Z=BUY" is drawn
      // once, centered under the whole row. "BUY SOMETHIN' WILL YA!" stays
      // above the merchant as before (Sprint 5 locked that).
      if (npc.shopItems) {
        drawBitmapText(ctx, "BUY SOMETHIN'", x - 56, y - 20, '#F8D878');
        drawBitmapText(ctx, 'WILL YA!', x - 32, y - 12, '#F8D878');
        const slots = npc.shopItems;
        const iconSize = 16;
        const slotSpacing = 48;
        const rowCenter = SCREEN_COLS * TILE_SIZE / 2;
        const rowY = y + 28; // one row of tiles below the merchant
        const totalW = (slots.length - 1) * slotSpacing;
        const firstX = Math.round(rowCenter - totalW / 2 - iconSize / 2);
        for (let i = 0; i < slots.length; i++) {
          const si = slots[i];
          if (si.sold) continue;
          const ix = firstX + i * slotSpacing;
          drawShopItemSprite(ctx, si.type, ix, rowY);
          // Price centered under the icon (~4 px below)
          const priceText = String(si.cost);
          const priceW = bitmapTextWidth(priceText, 1);
          drawBitmapText(ctx, priceText, Math.round(ix + iconSize / 2 - priceW / 2), rowY + iconSize + 4, '#FCFCFC');
        }
        // Sprint 23c Item 3: kid-readable shop instructions. Was just "Z=BUY"
        // — playtest showed users didn't realise walking south exits. The two
        // lines now spell out both verbs so a first-time visitor doesn't get
        // stuck. The exit warps at row 9-10 cols 7-8 stay unchanged.
        const instrW1 = bitmapTextWidth('Z OR ENTER TO BUY', 1);
        const instrW2 = bitmapTextWidth('WALK SOUTH TO EXIT', 1);
        drawBitmapText(ctx, 'Z OR ENTER TO BUY', Math.round(rowCenter - instrW1 / 2), rowY + iconSize + 14, '#FCFCFC');
        drawBitmapText(ctx, 'WALK SOUTH TO EXIT', Math.round(rowCenter - instrW2 / 2), rowY + iconSize + 24, '#7C7C7C');
      }
    } else if (npc.type === 'fire') {
      // NES Zelda cave flames — use sprite for authentic look with flickering animation
      const flicker = Math.floor(Date.now() / 120) % 3;
      const flickerYOffset = [0, -1, -2][flicker];

      if (fireImg.complete && fireImg.naturalWidth > 0) {
        // Use fire sprite at proper size with flicker animation
        ctx.drawImage(fireImg, x, y + flickerYOffset, 16, 16);
      } else {
        // Fallback: procedural flame
        ctx.fillStyle = '#F83800';
        ctx.fillRect(x + 3, y + 1 + flickerYOffset, 10, 8);
        ctx.fillStyle = '#FCA044';
        ctx.fillRect(x + 4, y + 3 + flickerYOffset, 8, 6);
        ctx.fillStyle = '#F8D878';
        ctx.fillRect(x + 5, y + 5 + flickerYOffset, 6, 3);
      }
    }
  }
}

function renderBoss(ctx: CanvasRenderingContext2D, boss: Boss) {
  if (boss.dead) return;
  const { x, y } = boss.pos;
  ctx.imageSmoothingEnabled = false;

  const hurt = boss.hurtTimer > 0 && Math.floor(Date.now() / 60) % 2 === 0;
  if (hurt) ctx.globalAlpha = 0.6;

  // Sprint 25 Items 1-3: three new bosses use procedural pixel-art (no
  // image assets shipped). Render them inline before the sprite-based
  // path; they early-return with their own HP-bar render.
  if (boss.type === 'gohma') {
    // Single eye, 32x32. Closed phase: thin slit. Open phase: bright iris.
    const open = boss.phase === 1;
    // Body — chitin shell.
    ctx.fillStyle = '#7C7C7C';
    ctx.fillRect(x, y, 32, 32);
    ctx.fillStyle = '#5C5C5C';
    ctx.fillRect(x + 2, y + 2, 28, 28);
    // Eye background.
    ctx.fillStyle = open ? '#FCFCFC' : '#000000';
    ctx.fillRect(x + 6, y + 10, 20, 12);
    if (open) {
      // Iris + pupil — vulnerable.
      ctx.fillStyle = '#F83800';
      ctx.fillRect(x + 12, y + 12, 8, 8);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 14, y + 14, 4, 4);
    } else {
      // Closed slit.
      ctx.fillStyle = '#5C5C5C';
      ctx.fillRect(x + 6, y + 14, 20, 4);
    }
    if (hurt) ctx.globalAlpha = 1;
    // HP bar — phase indicator: red when vulnerable, gray when closed.
    {
      const barW = 30, barX = Math.round(x + 1), barY = Math.round(y - 6);
      ctx.fillStyle = '#000000';
      ctx.fillRect(barX, barY, barW, 3);
      ctx.fillStyle = open ? '#F83800' : '#7C7C7C';
      ctx.fillRect(barX, barY, Math.max(0, (boss.health / boss.maxHealth) * barW), 3);
    }
    return;
  }

  if (boss.type === 'lanmola') {
    // Serpent — body + head. Render head + a 2-segment trailing tail
    // tracking direction. 16x16 body box.
    const phase = Math.floor(Date.now() / 90) % 2;
    // Trail segments behind the head.
    const back = (steps: number) => {
      switch (boss.direction) {
        case 'up':    return { dx: 0, dy: steps };
        case 'down':  return { dx: 0, dy: -steps };
        case 'left':  return { dx: steps, dy: 0 };
        case 'right': return { dx: -steps, dy: 0 };
      }
    };
    const t1 = back(8);
    const t2 = back(14);
    ctx.fillStyle = '#A04000';
    ctx.fillRect(x + t2.dx + 4, y + t2.dy + 4, 8, 8);
    ctx.fillStyle = '#D85800';
    ctx.fillRect(x + t1.dx + 3, y + t1.dy + 3, 10, 10);
    // Head.
    ctx.fillStyle = '#F87858';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = phase === 0 ? '#F8B800' : '#FCFCFC';
    ctx.fillRect(x + 4, y + 4, 8, 8);
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 6, y + 6, 4, 4);
    if (hurt) ctx.globalAlpha = 1;
    {
      const barW = 30, barX = Math.round(x + 1), barY = Math.round(y - 6);
      ctx.fillStyle = '#000000';
      ctx.fillRect(barX, barY, barW, 3);
      ctx.fillStyle = '#F83800';
      ctx.fillRect(barX, barY, Math.max(0, (boss.health / boss.maxHealth) * barW), 3);
    }
    return;
  }

  if (boss.type === 'lion') {
    // Sprint 26 Item 1: Lion — golden mane around an orange body, eyes +
    // muzzle pixel-glyph. Phase 1 (charging) tints the mane red so the
    // kid can read the threat at a glance.
    const charging = boss.phase === 1;
    // Mane (outer ring).
    ctx.fillStyle = charging ? '#D85800' : '#F8B800';
    ctx.fillRect(x, y, 32, 32);
    // Body (inner block).
    ctx.fillStyle = '#F87858';
    ctx.fillRect(x + 6, y + 6, 20, 20);
    // Eyes.
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 10, y + 12, 3, 3);
    ctx.fillRect(x + 19, y + 12, 3, 3);
    // Muzzle.
    ctx.fillStyle = '#FCFCFC';
    ctx.fillRect(x + 12, y + 18, 8, 5);
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 15, y + 19, 2, 2);
    // Fangs — only flash during charge to telegraph the dash.
    if (charging) {
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(x + 13, y + 22, 2, 2);
      ctx.fillRect(x + 17, y + 22, 2, 2);
    }
    if (hurt) ctx.globalAlpha = 1;
    {
      const barW = 30, barX = Math.round(x + 1), barY = Math.round(y - 6);
      ctx.fillStyle = '#000000';
      ctx.fillRect(barX, barY, barW, 3);
      ctx.fillStyle = '#F83800';
      ctx.fillRect(barX, barY, Math.max(0, (boss.health / boss.maxHealth) * barW), 3);
    }
    return;
  }

  if (boss.type === 'patra') {
    // Floating multi-eye. 32x32 body — render the central pupil-orb,
    // then each live head as a 16x16 mini-eye at its offset.
    ctx.fillStyle = '#3858E8';
    ctx.fillRect(x + 8, y + 8, 16, 16);
    ctx.fillStyle = '#FCFCFC';
    ctx.fillRect(x + 12, y + 12, 8, 8);
    ctx.fillStyle = '#F83800';
    ctx.fillRect(x + 14, y + 14, 4, 4);
    if (boss.heads) {
      for (const head of boss.heads) {
        if (head.dead) continue;
        const hx = x + head.offsetX;
        const hy = y + head.offsetY;
        ctx.fillStyle = '#3858E8';
        ctx.fillRect(hx + 1, hy + 1, 14, 14);
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(hx + 4, hy + 4, 8, 8);
        ctx.fillStyle = '#000000';
        ctx.fillRect(hx + 6, hy + 6, 4, 4);
      }
    }
    // Sprint 36 Item 9: hit indicator — yellow blinking arrow above
    // the active target head (lowest-HP alive head, ties broken by
    // lowest spawn-order). Disappears when every head is dead.
    const targetIdx = getPatraTargetHeadIndex(boss);
    if (targetIdx >= 0 && boss.heads) {
      const head = boss.heads[targetIdx];
      const blinkOn = Math.floor(Date.now() / 200) % 2 === 0;
      if (blinkOn) {
        const ax = Math.round(x + head.offsetX + 8);
        const ay = Math.round(y + head.offsetY - 6);
        // Downward-pointing yellow arrow caret (5px wide × 4px tall).
        ctx.fillStyle = '#FCFC00';
        ctx.fillRect(ax - 2, ay,     5, 1);
        ctx.fillRect(ax - 1, ay + 1, 3, 1);
        ctx.fillRect(ax,     ay + 2, 1, 1);
        // 1px black outline above for contrast.
        ctx.fillStyle = '#000000';
        ctx.fillRect(ax - 2, ay - 1, 5, 1);
      }
    }
    if (hurt) ctx.globalAlpha = 1;
    // 3-segment HP bar — one per head.
    if (boss.heads) {
      const segments = boss.heads.length;
      const segW = 9, segGap = 1;
      const totalW = segments * segW + (segments - 1) * segGap;
      const barX = Math.round(x + boss.width / 2 - totalW / 2);
      const barY = Math.round(y - 8);
      for (let i = 0; i < segments; i++) {
        const head = boss.heads[i];
        const ratio = head ? head.health / head.maxHealth : 0;
        const segX = barX + i * (segW + segGap);
        ctx.fillStyle = '#000000';
        ctx.fillRect(segX, barY, segW, 4);
        if (ratio > 0) {
          ctx.fillStyle = '#F83800';
          ctx.fillRect(segX, barY, Math.ceil(segW * ratio), 4);
        }
        ctx.strokeStyle = '#7C7C7C';
        ctx.lineWidth = 1;
        ctx.strokeRect(segX + 0.5, barY + 0.5, segW - 1, 3);
      }
    }
    return;
  }

  let spriteSrc: string;
  let flipH = false;
  if (boss.type === 'dodongo') {
    switch (boss.direction) {
      case 'left':  spriteSrc = BOSS_SPRITES.dodongo_left; break;
      case 'right': spriteSrc = BOSS_SPRITES.dodongo_left; flipH = true; break;
      case 'up':    spriteSrc = BOSS_SPRITES.dodongo_back; break;
      default:      spriteSrc = BOSS_SPRITES.dodongo_front; break;
    }
  } else if (boss.type === 'manhandla') {
    spriteSrc = BOSS_SPRITES.manhandla;
  } else if (boss.type === 'gleeok') {
    spriteSrc = BOSS_SPRITES.gleeok;
  } else {
    // Aquamentus: cycle the three breath frames
    const aFrame = Math.floor(Date.now() / 180) % 3;
    spriteSrc = aFrame === 0 ? BOSS_SPRITES.aquamentus_1
              : aFrame === 1 ? BOSS_SPRITES.aquamentus_2
              : BOSS_SPRITES.aquamentus_3;
  }
  const img = loadImage(spriteSrc);
  if (img.complete && img.naturalWidth > 0) {
    if (flipH) {
      ctx.save();
      ctx.translate(x + boss.width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, boss.width, boss.height);
      ctx.restore();
    } else {
      ctx.drawImage(img, x, y, boss.width, boss.height);
    }
  } else {
    ctx.fillStyle = boss.type === 'dodongo' ? '#F87858'
                  : boss.type === 'manhandla' ? '#3858E8'
                  : '#00A800';
    ctx.fillRect(x, y, boss.width, boss.height);
  }

  if (hurt) ctx.globalAlpha = 1;

  // Sprint 15b Item 1: Manhandla — mask out dead heads. The canon sprite
  // shows all 4 heads; once a head dies we fill its 16x16 quadrant with
  // the dungeon-floor color so it visually disappears.
  if (boss.type === 'manhandla' && boss.heads) {
    for (const head of boss.heads) {
      if (!head.dead) continue;
      ctx.fillStyle = '#000000'; // dungeon floor base
      ctx.fillRect(x + head.offsetX, y + head.offsetY, 16, 16);
    }
  }

  // Sprint 23c Item 8: Gleeok — dead-head feedback rendered at each
  // dead head's offset slot. During the 'dying' phase, fade out the
  // whole boss (90 frames). Body sprite renders behind the heads.
  // Sprint 28.9.8: dead heads now render as a darkened, drooped corpse
  // silhouette (gray + sunken-eye X marks, offset 4px down) instead of
  // the prior solid-black mask. Reads as "this head is dead — stop
  // swinging" rather than "void appeared." Live heads continue to be
  // covered by the canon body sprite.
  if (boss.type === 'gleeok' && boss.heads) {
    if (boss.gleeokPhase === 'dying') {
      const t = (boss.gleeokDyingTimer ?? 0) / 90;
      ctx.globalAlpha = Math.max(0, 1 - t);
    }
    for (const head of boss.heads) {
      if (!head.dead) continue;
      const droopY = 4;
      const hx = x + head.offsetX;
      const hy = y + head.offsetY + droopY;
      // Dark gray base — shadowed corpse.
      ctx.fillStyle = '#3C3C3C';
      ctx.fillRect(hx + 1, hy + 1, 14, 14);
      // Inner darker pit.
      ctx.fillStyle = '#000000';
      ctx.fillRect(hx + 4, hy + 4, 8, 8);
      // X-mark closed eyes — reads as dead.
      ctx.fillStyle = '#7C0000';
      ctx.fillRect(hx + 5, hy + 6, 2, 2);
      ctx.fillRect(hx + 9, hy + 6, 2, 2);
    }
    if (boss.gleeokPhase === 'dying') {
      ctx.globalAlpha = 1;
    }
  }

  // Health bar — Manhandla shows 4 segments (one per head, each 2 HP).
  // Sprint 17 Item 8: barX is now rounded to an integer so the +0.5 stroke
  // offset stays on a half-pixel grid (was producing a blurry double-line
  // when the boss-width/totalW math landed on a .5 origin).
  if (boss.type === 'manhandla' && boss.heads) {
    const segments = 4;
    const segW = 7, segGap = 1;
    const totalW = segments * segW + (segments - 1) * segGap;
    const barX = Math.round(x + boss.width / 2 - totalW / 2);
    const barY = Math.round(y - 8);
    for (let i = 0; i < segments; i++) {
      const head = boss.heads[i];
      const ratio = head ? head.health / head.maxHealth : 0;
      const segX = barX + i * (segW + segGap);
      ctx.fillStyle = '#000000';
      ctx.fillRect(segX, barY, segW, 4);
      if (ratio > 0) {
        ctx.fillStyle = '#F83800';
        ctx.fillRect(segX, barY, Math.ceil(segW * ratio), 4);
      }
      ctx.strokeStyle = '#7C7C7C';
      ctx.lineWidth = 1;
      ctx.strokeRect(segX + 0.5, barY + 0.5, segW - 1, 3);
    }
    return;
  }

  // Sprint 23c Item 8: Gleeok HP bar — 4 segments, one per head, each
  // showing 4 ticks (4 HP). Same shape as Manhandla but with a 16-tick
  // total resolution so the kid can see incremental damage on a head.
  if (boss.type === 'gleeok' && boss.heads) {
    const segments = 4;
    const segW = 7, segGap = 1;
    const totalW = segments * segW + (segments - 1) * segGap;
    const barX = Math.round(x + boss.width / 2 - totalW / 2);
    const barY = Math.round(y - 8);
    for (let i = 0; i < segments; i++) {
      const head = boss.heads[i];
      const ratio = head ? head.health / head.maxHealth : 0;
      const segX = barX + i * (segW + segGap);
      ctx.fillStyle = '#000000';
      ctx.fillRect(segX, barY, segW, 4);
      if (ratio > 0) {
        ctx.fillStyle = '#F83800';
        ctx.fillRect(segX, barY, Math.ceil(segW * ratio), 4);
      }
      ctx.strokeStyle = '#7C7C7C';
      ctx.lineWidth = 1;
      ctx.strokeRect(segX + 0.5, barY + 0.5, segW - 1, 3);
    }
    return;
  }

  // Health bar — Sprint 17 Item 7+8: Dodongo shows 5 segments (5-hit kill).
  if (boss.type === 'dodongo') {
    const segments = boss.maxHealth; // 5
    const displayed = Math.max(0, boss.health);
    const segW = 7, segGap = 1;
    const totalW = segments * segW + (segments - 1) * segGap;
    const barX = Math.round(x + boss.width / 2 - totalW / 2);
    const barY = Math.round(y - 8);
    for (let i = 0; i < segments; i++) {
      const segX = barX + i * (segW + segGap);
      ctx.fillStyle = i < displayed ? '#F83800' : '#000000';
      ctx.fillRect(segX, barY, segW, 4);
      ctx.strokeStyle = '#7C7C7C';
      ctx.lineWidth = 1;
      ctx.strokeRect(segX + 0.5, barY + 0.5, segW - 1, 3);
    }
  } else {
    // Sprint 17 Item 8: Aquamentus (D1) keeps the simple bar — D1 unchanged.
    const barW = 30, barX = Math.round(x + 1), barY = Math.round(y - 6);
    ctx.fillStyle = '#000000';
    ctx.fillRect(barX, barY, barW, 3);
    ctx.fillStyle = '#F83800';
    ctx.fillRect(barX, barY, Math.max(0, (boss.health / boss.maxHealth) * barW), 3);
  }
}

function renderBombs(ctx: CanvasRenderingContext2D, bombs: Bomb[]) {
  for (const bomb of bombs) {
    const { x, y } = bomb.pos;
    if (bomb.exploding) {
      const progress = 1 - (bomb.explosionTimer / 30);
      const size = 16 + progress * 24;
      const cx = x + 8 - size / 2;
      const cy = y + 8 - size / 2;
      ctx.globalAlpha = Math.max(0, 1 - progress * 0.8);
      if (explosionImg.complete && explosionImg.naturalWidth > 0) {
        ctx.drawImage(explosionImg, cx, cy, size, size);
      } else {
        ctx.fillStyle = progress < 0.3 ? '#FCFCFC' : '#F87858';
        ctx.fillRect(cx, cy, size, size);
      }
      ctx.globalAlpha = 1;
    } else {
      // Bomb sitting on ground — flashing as timer counts down
      const flash = bomb.timer < 30 && Math.floor(Date.now() / 100) % 2 === 0;
      
      // Bomb body
      ctx.fillStyle = flash ? '#FCFCFC' : '#000000';
      ctx.fillRect(x + 3, y + 4, 10, 10);
      ctx.fillRect(x + 4, y + 3, 8, 12);
      ctx.fillRect(x + 5, y + 2, 6, 14);
      // Highlight
      ctx.fillStyle = flash ? '#D8D8D8' : '#7C7C7C';
      ctx.fillRect(x + 5, y + 4, 3, 3);
      // Fuse
      ctx.fillStyle = '#AC7C00';
      ctx.fillRect(x + 7, y + 1, 2, 2);
      ctx.fillRect(x + 8, y + 0, 2, 1);
      // Fuse spark
      if (Math.floor(Date.now() / 150) % 2 === 0) {
        ctx.fillStyle = '#F87858';
        ctx.fillRect(x + 9, y - 1, 2, 2);
        ctx.fillStyle = '#F8B800';
        ctx.fillRect(x + 10, y - 1, 1, 1);
      }
    }
  }
}

// Sprint 8 Item 2: Math Monster now uses the polsvoice.gif sprite instead
// of the procedural red square.
const polsVoiceImg = new Image();
polsVoiceImg.src = '/sprites/enemies/polsvoice.gif';

// Sprint 21: Jester sprite. Illustrated front-facing sprite (~1024x1024
// source) — drawn at 32x32 so he reads as bigger and special.
const jesterImg = new Image();
jesterImg.src = '/sprites/enemies/jester.png';

function renderJester(ctx: CanvasRenderingContext2D, j: import('./types').Jester) {
  // Hotfix-2 Sprint 21 Item 2: while vanished (post-sword-hit, pre-reappear),
  // don't draw Jester or his HP bar. The vanishUntil timer is consulted in
  // engine update logic to gate contact damage / sword hits during the same
  // window, so the kid sees a fully consistent "Jester is gone" beat.
  if (j.vanishUntil && j.vanishUntil > 0) return;
  const { x, y } = j.pos;
  // Slight 1-px bob so he reads as alive on a still frame.
  const bob = Math.floor(Date.now() / 250) % 2 === 0 ? 0 : 1;
  const w = 32, h = 32;
  // Hotfix Sprint 21 Item 5: jester.png now ships with a real alpha
  // channel, so drawImage paints transparent edges over the floor cleanly
  // (no opaque background, no checker artifact). We never fillRect a
  // background under the sprite — the existing draw path was correct and
  // only needed the asset fix.
  if (jesterImg.complete && jesterImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(jesterImg, x - 8, y + bob - 8, w, h);
  } else {
    // Fallback procedural sprite (red diamond with a cap dot) — covers the
    // brief window before the asset decodes.
    ctx.fillStyle = '#A02828';
    ctx.fillRect(x, y + bob, 16, 16);
    ctx.fillStyle = '#F8E060';
    ctx.fillRect(x + 6, y + bob - 4, 4, 4);
  }
  // HP bar (subtle, only during knockback or when damaged).
  if (j.health < 7) {
    const barW = 24;
    const fill = Math.max(0, j.health) / 7;
    ctx.fillStyle = '#000';
    ctx.fillRect(x - 4, y - 6, barW, 3);
    ctx.fillStyle = '#F83838';
    ctx.fillRect(x - 4, y - 6, Math.round(barW * fill), 3);
  }
}

// Sprint 21 Item 6: render the Block Math Room. Self-contained — does not
// touch state.rooms. Layout: floor, walls, brick-wall band w/ target
// numeral, divider line, spawn pad + dest tile, blocks, bombs, rupees,
// fairy, player.
function renderBlockMathRoom(ctx: CanvasRenderingContext2D, state: import('./types').GameState) {
  const room = state.blockMathRoom;
  if (!room) return;
  const COLS = SCREEN_COLS;
  const ROWS = SCREEN_ROWS;

  // Floor
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, COLS * TILE_SIZE, ROWS * TILE_SIZE);

  // Walls (rows 0, ROWS-1, cols 0, COLS-1).
  ctx.fillStyle = '#6888FC';
  for (let c = 0; c < COLS; c++) {
    ctx.fillRect(c * TILE_SIZE, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillRect(c * TILE_SIZE, (ROWS - 1) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
  for (let r = 0; r < ROWS; r++) {
    ctx.fillRect(0, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    ctx.fillRect((COLS - 1) * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }

  // Brick wall section against the top wall (rows 0-1 inside the wall band).
  // Drawn over the top wall to make the target number visually distinct.
  drawBrickWall(ctx, room.target, room.state === 'completed');

  // Sprint 22 Item 7: decomposition tracker. Lists every A+B=N solution
  // for the current target directly under the brick wall. White text by
  // default; switches to saturated green as the kid finds each pair.
  // Skipped during the 'completed' phase — the brick is broken there and
  // the room turns into a pickup victory lap.
  if (room.state === 'active') {
    drawDecompositionTracker(ctx, room.target, room.foundPairs);
  }

  // Divider line between rows 5 and 6.
  ctx.fillStyle = '#F8E0A8';
  ctx.fillRect(TILE_SIZE, room.dividerY - 1, (COLS - 2) * TILE_SIZE, 2);

  // Spawn pad (yellow square, "+" icon).
  ctx.fillStyle = '#F8C840';
  ctx.fillRect(room.spawnPad.x, room.spawnPad.y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = '#000';
  ctx.fillRect(room.spawnPad.x + 7, room.spawnPad.y + 4, 2, 8);
  ctx.fillRect(room.spawnPad.x + 4, room.spawnPad.y + 7, 8, 2);

  // Destination tile (subtle outline so the kid knows where blocks spawn).
  ctx.strokeStyle = '#F8C840';
  ctx.lineWidth = 1;
  ctx.strokeRect(room.destPad.x + 1, room.destPad.y + 1, TILE_SIZE - 2, TILE_SIZE - 2);

  // Sprint 22.5 Item 3: blocks above the divider render red, blocks below
  // render blue. Visual contrast only — both halves still feed the same
  // decomposition check in submitDecomposition. The kid gets a clearer
  // counting cue ("4 reds + 2 blues") than a single tan tone gave.
  for (const blk of room.blocks) {
    if (blk.y < room.dividerY) {
      drawColoredBlock(ctx, blk.x, blk.y, '#D03030', '#A02020'); // red (above)
    } else {
      drawColoredBlock(ctx, blk.x, blk.y, '#3858E8', '#2030A8'); // blue (below)
    }
  }

  // Floor rupees + fairy.
  // Hotfix-3 Sprint 21 Item 5: use the canon renderItems pipeline (same
  // tinted-sprite path the overworld uses) instead of procedural blue
  // squares. The fairy is also pushed through renderItems for visual
  // parity. renderItems takes Item[] and consults sprite + tint per type.
  const floorItems: Item[] = [...room.rupees];
  if (room.fairy) floorItems.push(room.fairy);
  renderItems(ctx, floorItems);

  // Bombs (use the same drawing as renderBombs)
  renderBombs(ctx, room.bombs);

  // Player
  renderPlayer(ctx, state.player);

  // Helper text along the bottom while active.
  // Hotfix-3 Sprint 21 Item 4: split into two lines so nothing clips at
  // the canvas edges. Press Start 2P at 8px = 8px/char; the prior
  // "MAKE T   FOUND F/N   ENTER=SUBMIT" string was ~280px wide on a
  // 256px-wide canvas (~12px clipped each side).
  if (room.state === 'active') {
    const found = room.foundPairs.length;
    const need = (room.target === 8) ? 4 : 3;
    const barH = 22;                                       // taller bar for 2 lines
    // Sprint 28.9.1: shifted down one tile so the bar sits flush with the
    // bottom wall row (the BMR's HUD strip frame) instead of clipping the
    // last interior row above the wall. Bar bottom edge now == play-area
    // bottom edge (ROWS * TILE_SIZE), so the second text line lives inside
    // the bottom wall band, not on top of the play interior.
    const barY = ROWS * TILE_SIZE - barH;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, barY, COLS * TILE_SIZE, barH);
    ctx.fillStyle = '#FFF';
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = (COLS * TILE_SIZE) / 2;
    ctx.fillText(`MAKE ${room.target}`,                    cx, barY + 6);
    ctx.fillText(`FOUND ${found}/${need}   ENTER=SUBMIT`,  cx, barY + 16);
  }
}

// Sprint 22 Item 7: decomposition tracker for BMR. Lists every canonical
// (a, b) pair where a <= b and a + b = target, in ascending-a order.
// foundPairs uses the same "min+max" canonical key submitDecomposition
// records, so a match is exact-string. Found pairs render saturated green;
// unfound pairs render white. Same Press Start 2P font as the bottom HUD,
// at 6px (one tier smaller) so 4 lines fit cleanly in the barrier band.
function drawDecompositionTracker(
  ctx: CanvasRenderingContext2D,
  target: 6 | 7 | 8,
  foundPairs: string[],
) {
  const pairs: string[] = [];
  for (let a = 1; a <= Math.floor(target / 2); a++) {
    pairs.push(`${a}+${target - a}`);
  }
  ctx.save();
  ctx.font = '6px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = (SCREEN_COLS * TILE_SIZE) / 2;
  const startY = 20;          // just below the 16px brick band
  const lineH = 8;
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    const found = foundPairs.includes(pair);
    ctx.fillStyle = found ? '#00DD00' : '#F8F8F8';
    ctx.fillText(`${pair}=${target}`, cx, startY + i * lineH);
  }
  ctx.restore();
}

function drawBrickWall(ctx: CanvasRenderingContext2D, target: 6 | 7 | 8, broken: boolean) {
  // 2-row brick band painted on top of the dungeon-wall row. Hotfix-3
  // Sprint 21 Item 4: padded 16px (1 tile) on each side so the brick wall
  // doesn't extend edge-to-edge. The leftmost and rightmost wall tiles
  // stay as the regular blue dungeon wall, framing the brick band like
  // the brick "doorway" of a real dungeon entrance.
  const COLS = SCREEN_COLS;
  const PAD_X = TILE_SIZE; // 16px on each side
  const bandLeft = PAD_X;
  const bandRight = COLS * TILE_SIZE - PAD_X;
  const bandWidth = bandRight - bandLeft;
  if (broken) {
    ctx.fillStyle = '#503020';
    for (let c = 0; c < COLS; c++) {
      const x = c * TILE_SIZE;
      if (x < bandLeft || x >= bandRight) continue;
      ctx.fillRect(x + 2, 4 + (c % 3), 4, 4);
      ctx.fillRect(x + 8, 8 + (c % 2), 5, 5);
    }
    return;
  }
  // Bricks: rows of 16px wide, 8px tall, alternating offset. Clipped
  // to [bandLeft, bandRight] to leave the edge tiles bare.
  const brickW = 16, brickH = 8;
  ctx.save();
  ctx.beginPath();
  ctx.rect(bandLeft, 0, bandWidth, brickH * 2);
  ctx.clip();
  for (let row = 0; row < 2; row++) {
    const y = row * brickH;
    const off = row % 2 === 0 ? 0 : -8;
    // Iterate enough columns to cover the band even with the offset.
    for (let c = -1; c < COLS + 1; c++) {
      const x = c * brickW + off;
      ctx.fillStyle = '#A04830';
      ctx.fillRect(x, y, brickW - 1, brickH - 1);
      ctx.fillStyle = '#000';
      ctx.fillRect(x + brickW - 1, y, 1, brickH);
      ctx.fillRect(x, y + brickH - 1, brickW, 1);
    }
  }
  ctx.restore();
  // Target numeral painted in the center of the (padded) brick band.
  ctx.fillStyle = '#F8F8F8';
  ctx.font = '12px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(target), (COLS * TILE_SIZE) / 2, brickH);
}

function renderMathMonster(ctx: CanvasRenderingContext2D, m: import('./types').MathMonster) {
  const { x, y } = m.pos;
  // 200 ms bob (1 px) keeps the monster reading as alive even on a static GIF.
  const bob = Math.floor(Date.now() / 200) % 2 === 0 ? 0 : 1;
  if (polsVoiceImg.complete && polsVoiceImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(polsVoiceImg, x, y + bob, 16, 16);
    return;
  }
  // Fallback to the Sprint 6 procedural sprite if the gif hasn't decoded.
  ctx.fillStyle = '#881400';
  ctx.fillRect(x, y + bob, 14, 14);
  ctx.fillStyle = '#F83800';
  ctx.fillRect(x + 1, y + 1 + bob, 12, 12);
  ctx.fillStyle = '#FCFCFC';
  ctx.fillRect(x + 3, y + 4 + bob, 3, 3);
  ctx.fillRect(x + 8, y + 4 + bob, 3, 3);
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 4, y + 5 + bob, 1, 1);
  ctx.fillRect(x + 9, y + 5 + bob, 1, 1);
  ctx.fillStyle = '#F8D878';
  ctx.fillRect(x + 6, y + 9 + bob, 2, 4);
  ctx.fillRect(x + 5, y + 10 + bob, 4, 2);
}

function renderBoomerang(ctx: CanvasRenderingContext2D, boom: Boomerang) {
  const { x, y } = boom.pos;
  const frame = boom.spinFrame % 4;

  // Sprint 9 Item 4: ice variant removed; brown wood only.
  const color = '#AC7C00';
  const highlight = '#F8B800';
  const outline = '#503000';

  ctx.save();
  ctx.translate(x + 4, y + 4);
  
  // Rotate based on spin frame
  ctx.rotate((frame * Math.PI) / 2);
  
  // L-shaped boomerang sprite (centered at 0,0)
  // Outline
  ctx.fillStyle = outline;
  ctx.fillRect(-4, -4, 8, 3);
  ctx.fillRect(-4, -4, 3, 8);
  ctx.fillRect(-4, 1, 3, 3);
  ctx.fillRect(1, -4, 3, 3);
  
  // Main body
  ctx.fillStyle = color;
  ctx.fillRect(-3, -3, 6, 2);
  ctx.fillRect(-3, -3, 2, 6);
  
  // Highlight on top edges
  ctx.fillStyle = highlight;
  ctx.fillRect(-2, -3, 4, 1);
  ctx.fillRect(-3, -2, 1, 3);
  
  // Inner corner detail
  ctx.fillStyle = outline;
  ctx.fillRect(-1, -1, 1, 1);
  
  ctx.restore();
  
  // Trail sparkle
  if (boom.spinFrame % 3 === 0) {
    ctx.fillStyle = '#F8B800';
    ctx.fillRect(x + 3 + Math.random() * 3, y + 3 + Math.random() * 3, 1, 1);
  }
}

function renderMessage(ctx: CanvasRenderingContext2D, message: string) {
  // FIX 7: Dialog box at BOTTOM of screen - solid black rectangle, white Press Start 2P text, TWO LINES
  const boxY = SCREEN_ROWS * TILE_SIZE - 40;
  const boxX = 4;
  const boxWidth = SCREEN_COLS * TILE_SIZE - 8;
  const boxHeight = 38;

  // Solid black rectangle (no border, no rounded corners)
  ctx.fillStyle = '#000000';
  ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

  // White text in Press Start 2P style (bitmap font) - two lines
  // Split message into two lines for sword room dialog
  if (message.includes("DANGEROUS") && message.includes("TAKE THIS")) {
    drawBitmapTextCentered(ctx, "IT'S DANGEROUS TO GO ALONE!", SCREEN_COLS * TILE_SIZE / 2, boxY + 8, '#F8F8F8');
    drawBitmapTextCentered(ctx, "TAKE THIS.", SCREEN_COLS * TILE_SIZE / 2, boxY + 22, '#F8F8F8');
  } else {
    // For other messages, center single line
    drawBitmapTextCentered(ctx, message, SCREEN_COLS * TILE_SIZE / 2, boxY + 14, '#F8F8F8');
  }
}

function renderProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
  for (const p of projectiles) {
    if (p.fromPlayer) {
      if (p.projectileType === 'arrow') {
        // Arrow: 8px white/grey shaft oriented by direction
        ctx.fillStyle = '#FCFCFC';
        if (p.direction === 'left' || p.direction === 'right') {
          ctx.fillRect(p.pos.x, p.pos.y + 3, 8, 2);
          ctx.fillStyle = '#7C7C7C';
          const tipX = p.direction === 'right' ? p.pos.x + 6 : p.pos.x;
          ctx.fillRect(tipX, p.pos.y + 2, 2, 4);
        } else {
          ctx.fillRect(p.pos.x + 3, p.pos.y, 2, 8);
          ctx.fillStyle = '#7C7C7C';
          const tipY = p.direction === 'down' ? p.pos.y + 6 : p.pos.y;
          ctx.fillRect(p.pos.x + 2, tipY, 4, 2);
        }
      } else {
        // Sword beam: bright white/yellow beam — NES-accurate short beam sprite
        ctx.fillStyle = '#F8F878'; // NES yellow-white
        ctx.fillRect(p.pos.x + 3, p.pos.y + 3, 10, 10);
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(p.pos.x + 5, p.pos.y + 5, 6, 6);
      }
    } else if (p.projectileType === 'gleeok_shot') {
      // Sprint 28.9.8: hot-red recolor so Gleeok shots read distinctly
      // against the dungeon background. Hitbox + size + speed unchanged
      // (8x8 hitbox, 12x12 visual centered in the 16x16 sprite slot).
      ctx.fillStyle = '#D82800';
      ctx.fillRect(p.pos.x + 2, p.pos.y + 2, 12, 12);
      ctx.fillStyle = '#F87858';
      ctx.fillRect(p.pos.x + 5, p.pos.y + 5, 6, 6);
      ctx.fillStyle = '#FCA044';
      ctx.fillRect(p.pos.x + 7, p.pos.y + 7, 2, 2);
    } else {
      // Enemy/boss fireball
      if (fireballImg.complete && fireballImg.naturalWidth > 0) {
        ctx.drawImage(fireballImg, p.pos.x, p.pos.y, 16, 16);
      } else if (fireImg.complete && fireImg.naturalWidth > 0) {
        ctx.drawImage(fireImg, p.pos.x + 2, p.pos.y + 2, 12, 12);
      } else {
        ctx.fillStyle = '#AC7C00';
        ctx.fillRect(p.pos.x + 5, p.pos.y + 5, 6, 6);
        ctx.fillStyle = '#FCA044';
        ctx.fillRect(p.pos.x + 6, p.pos.y + 6, 4, 3);
      }
    }
  }
}

function renderItems(ctx: CanvasRenderingContext2D, items: Item[], player?: { hasFireSword: boolean; hasBow: boolean; hasRaft?: boolean; hasStepladder?: boolean; hasRedKey?: boolean; redDoorsOpened?: { [dungeonId: string]: boolean } }, room?: Room, screen?: { x: number; y: number }) {
  const gameW = SCREEN_COLS * TILE_SIZE;
  const gameH = SCREEN_ROWS * TILE_SIZE;
  for (const item of items) {
    // Sprint 28.9.5 hotfix: regenerateUnless overrides `collected: true` for
    // visibility when the kid lacks the named flag (e.g. D2 red_key when
    // hasRedKey is false). Otherwise treat collected as hidden.
    // Sprint 28.9.9: red_key items also stay visible when the dungeon's red
    // door has not yet been opened (redDoorsOpened[dungeonId] falsy). Once
    // the kid actually consumes the key on the door, they don't need it
    // anymore — collected-state semantics resume.
    if (item.collected) {
      const regen = item.regenerateUnless;
      const lacksFlag = regen && player && !player[regen];
      let respawnRedKey = false;
      if (item.type === 'red_key' && screen && player) {
        const dungeonId = roomToDungeon(screen.x, screen.y);
        if (dungeonId) {
          const opened = player.redDoorsOpened?.[dungeonId] ?? false;
          // Sprint 33 Item 1: also require !hasRedKey. Within-session
          // pickup (hasRedKey true, door not yet opened) must hide the
          // world sprite; the redDoorsOpened-based respawn is for save
          // round-trips on dungeon re-entry.
          if (!opened && !player.hasRedKey) respawnRedKey = true;
        }
      }
      if (!lacksFlag && !respawnRedKey) continue;
    }
    // Sprint 16: skip rendering gated drops (e.g. red_key gated on
    // hasFireSword) until the gate flag flips. Pickup logic skips them too.
    // Sprint 18 Stream 3: 'pushPuzzleSolved' is a synthetic gate evaluated
    // against the room's push-puzzle state.
    if (item.gateFlag) {
      if (item.gateFlag === 'pushPuzzleSolved') {
        if (!room || room.pushPuzzleInitialBlocks === undefined) continue;
        let remaining = 0;
        for (const tr of room.tiles) for (const t of tr) if (t === 18) remaining++;
        if (remaining > room.pushPuzzleInitialBlocks - 2) continue;
      } else if (player && !player[item.gateFlag]) continue;
      else if (!player) continue;
    }
    const { x, y } = item.pos;
    // BUG 4: Skip items outside the game area to prevent bleed
    if (x < -TILE_SIZE || x > gameW + TILE_SIZE || y < -TILE_SIZE || y > gameH + TILE_SIZE) continue;
    const bob = Math.sin(Date.now() / 300) * 2;
    ctx.imageSmoothingEnabled = false;

    switch (item.type) {
      case 'heart': {
        const img = loadImage(ITEM_SPRITES.heart);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 4, y + 4 + bob, 8, 8);
        } else {
          ctx.fillStyle = '#F83800';
          ctx.fillRect(x + 3, y + 3 + bob, 4, 3);
          ctx.fillRect(x + 9, y + 3 + bob, 4, 3);
          ctx.fillRect(x + 2, y + 5 + bob, 12, 4);
          ctx.fillRect(x + 3, y + 9 + bob, 10, 2);
          ctx.fillRect(x + 5, y + 11 + bob, 6, 2);
          ctx.fillRect(x + 7, y + 13 + bob, 2, 1);
          ctx.fillStyle = '#F87858';
          ctx.fillRect(x + 4, y + 4 + bob, 2, 2);
        }
        break;
      }
      case 'rupee':
      case 'blue_rupee':
      case 'red_rupee':
      case 'purple_rupee': {
        // Sprint 6 Item 8: three-tier rupees — yellow=1, blue=5, red=20.
        // Sprint 35 Item 1: fourth tier — purple=100. Tint #A040E0 reads
        // as a saturated violet against grass / dungeon floor; distinct
        // enough from the red (#F83800) and blue (#0078F8) tiers to avoid
        // confusion at a glance.
        // Bug-hunt fix: tint via offscreen canvas so 'source-atop' clips to
        // the sprite's opaque pixels alone — not the underlying tile (which
        // previously caused a visible tinted rectangle around the sprite).
        const tint = item.type === 'rupee'        ? '#F8D878'
                   : item.type === 'blue_rupee'   ? '#0078F8'
                   : item.type === 'red_rupee'    ? '#F83800'
                   : '#A040E0';
        const img = loadImage(ITEM_SPRITES.rupee);
        if (img.complete && img.naturalWidth > 0) {
          drawTintedSprite(ctx, img, x + 2, y + bob, 12, 14, tint, 0.7);
        } else {
          ctx.fillStyle = tint;
          ctx.fillRect(x + 7, y + 2 + bob, 2, 2);
          ctx.fillRect(x + 5, y + 4 + bob, 6, 2);
          ctx.fillRect(x + 4, y + 6 + bob, 8, 3);
          ctx.fillRect(x + 5, y + 9 + bob, 6, 2);
          ctx.fillRect(x + 7, y + 11 + bob, 2, 2);
        }
        break;
      }
      case 'key': {
        const img = loadImage(ITEM_SPRITES.key);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 4, y + 1 + bob, 8, 14);
        } else {
          ctx.fillStyle = '#F8B800';
          ctx.fillRect(x + 5, y + 2 + bob, 6, 5);
          ctx.fillRect(x + 7, y + 7 + bob, 2, 6);
        }
        break;
      }
      case 'red_key': {
        // Sprint 16: red_key floor pickup. Same shape as the gold key
        // floor visual, tinted crimson — matches the existing HUD red-key
        // icon (renderer.ts:2503) so the kid recognises it as the same
        // item.
        ctx.fillStyle = '#F83800';
        ctx.fillRect(x + 5, y + 2 + bob, 6, 5);
        ctx.fillRect(x + 7, y + 7 + bob, 2, 6);
        break;
      }
      case 'sword': {
        // FIX 3: Canvas-primitive sword — always visible, zero image-loading dependency.
        // Silver blade pointing UP, gold crossguard, brown handle. Black outline pops on dark floor.
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#303030';
        ctx.fillRect(x + 6, y + 1, 4, 13);   // dark outline shadow
        ctx.fillStyle = '#E0E0E0';
        ctx.fillRect(x + 7, y + 1, 2, 8);    // blade shaft
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(x + 7, y + 1, 1, 4);    // blade highlight
        ctx.fillStyle = '#A0A0A0';
        ctx.fillRect(x + 7, y + 8, 2, 1);    // blade tip
        ctx.fillStyle = '#F8B800';
        ctx.fillRect(x + 5, y + 9, 6, 2);    // gold crossguard
        ctx.fillStyle = '#AC7C00';
        ctx.fillRect(x + 5, y + 10, 6, 1);   // crossguard shadow
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(x + 7, y + 11, 2, 4);   // brown handle grip
        ctx.fillStyle = '#F8B800';
        ctx.fillRect(x + 6, y + 14, 4, 1);   // pommel
        ctx.restore();
        break;
      }
      case 'fairy': {
        const fairyBob = Math.sin(Date.now() / 200) * 3;
        const img = loadImage(NPC_SPRITES.fairy);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 2, y + fairyBob, 12, 14);
          const sparkle = Math.floor(Date.now() / 150) % 4;
          ctx.fillStyle = 'rgba(255, 255, 200, 0.7)';
          if (sparkle === 0) ctx.fillRect(x + 2, y + 3 + fairyBob, 1, 1);
          if (sparkle === 1) ctx.fillRect(x + 13, y + 5 + fairyBob, 1, 1);
          if (sparkle === 2) ctx.fillRect(x + 4, y + 12 + fairyBob, 1, 1);
          if (sparkle === 3) ctx.fillRect(x + 11, y + 1 + fairyBob, 1, 1);
        } else {
          ctx.fillStyle = '#F85898';
          ctx.fillRect(x + 6, y + 4 + fairyBob, 4, 6);
          ctx.fillRect(x + 7, y + 3 + fairyBob, 2, 8);
          ctx.fillStyle = '#A4E4FC';
          const wingFlap = Math.sin(Date.now() / 100) > 0;
          if (wingFlap) {
            ctx.fillRect(x + 2, y + 3 + fairyBob, 4, 3);
            ctx.fillRect(x + 10, y + 3 + fairyBob, 4, 3);
          } else {
            ctx.fillRect(x + 2, y + 6 + fairyBob, 4, 3);
            ctx.fillRect(x + 10, y + 6 + fairyBob, 4, 3);
          }
        }
        break;
      }
      case 'triforce': {
        const img = loadImage(ITEM_SPRITES.triforce);
        if (img.complete && img.naturalWidth > 0) {
          // Bug-hunt fix: dropped the inner 8x8 yellow fillRect "glow" — it
          // was rendering as a square box over the triforce sprite's
          // transparent corners. The alpha pulse alone is enough glow.
          const glow2 = 0.7 + Math.sin(Date.now() / 200) * 0.3;
          ctx.globalAlpha = glow2;
          ctx.drawImage(img, x + 2, y + 2 + bob, 12, 12);
          ctx.globalAlpha = 1;
        } else {
          const glow = Math.sin(Date.now() / 200) * 30 + 225;
          ctx.fillStyle = `rgb(${glow}, ${glow * 0.85}, 0)`;
          ctx.fillRect(x + 7, y + 1 + bob, 2, 2);
          ctx.fillRect(x + 5, y + 3 + bob, 6, 2);
          ctx.fillRect(x + 3, y + 5 + bob, 10, 2);
          ctx.fillRect(x + 1, y + 7 + bob, 14, 3);
        }
        break;
      }
      case 'bomb_pickup': {
        const img = loadImage(ITEM_SPRITES.bomb);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 3, y + 1 + bob, 10, 14);
        } else {
          ctx.fillStyle = '#000000';
          ctx.fillRect(x + 5, y + 5 + bob, 6, 7);
          ctx.fillRect(x + 6, y + 4 + bob, 4, 9);
          ctx.fillStyle = '#AC7C00';
          ctx.fillRect(x + 7, y + 2 + bob, 2, 3);
        }
        break;
      }
      case 'boomerang': {
        const img = loadImage(ITEM_SPRITES.boomerang);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 5, y + 4 + bob, 6, 8);
        } else {
          ctx.fillStyle = '#AC7C00';
          ctx.fillRect(x + 4, y + 3 + bob, 8, 2);
          ctx.fillRect(x + 4, y + 3 + bob, 2, 8);
        }
        break;
      }
      case 'bow': {
        const img = loadImage(ITEM_SPRITES.bow);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 2, y + 2 + bob, 12, 12);
        } else {
          ctx.strokeStyle = '#AC7C00';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x + 8, y + 8 + bob, 6, -Math.PI / 3, Math.PI / 3, false);
          ctx.stroke();
          ctx.fillStyle = '#FCFCFC';
          ctx.fillRect(x + 2, y + 8 + bob, 12, 1);
        }
        break;
      }
      case 'map': {
        const img = loadImage(ITEM_SPRITES.map);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 2, y + 2 + bob, 12, 12);
        } else {
          ctx.fillStyle = '#F8B800';
          ctx.fillRect(x + 3, y + 3 + bob, 10, 10);
        }
        break;
      }
      case 'compass': {
        const img = loadImage(ITEM_SPRITES.compass);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 2, y + 2 + bob, 12, 12);
        } else {
          ctx.fillStyle = '#0058F8';
          ctx.fillRect(x + 3, y + 3 + bob, 10, 10);
        }
        break;
      }
      case 'shield': {
        const img = loadImage(ITEM_SPRITES.key);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 1, y + bob, 14, 16);
        } else {
          ctx.fillStyle = '#0058F8';
          ctx.fillRect(x + 3, y + 2 + bob, 10, 12);
        }
        break;
      }
      case 'heart_container': {
        const pulse = Math.sin(Date.now() / 250) * 2;
        const img = loadImage(ITEM_SPRITES.heart);
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x + 2, y + 2 + bob + pulse, 12, 12);
        } else {
          ctx.fillStyle = '#F83800';
          ctx.fillRect(x + 2, y + 1 + bob + pulse, 5, 4);
          ctx.fillRect(x + 9, y + 1 + bob + pulse, 5, 4);
          ctx.fillRect(x + 1, y + 4 + bob + pulse, 14, 5);
          ctx.fillRect(x + 2, y + 9 + bob + pulse, 12, 2);
          ctx.fillRect(x + 4, y + 11 + bob + pulse, 8, 2);
          ctx.fillRect(x + 6, y + 13 + bob + pulse, 4, 1);
          ctx.fillStyle = '#FCFCFC';
          ctx.fillRect(x + 3, y + 2 + bob + pulse, 2, 2);
        }
        break;
      }
      case 'red_ring':
      case 'blue_ring': {
        // Sprint 35 Items 3+4: ring floor sprite — concentric procedural
        // ring with a centred gem. Tint differentiates the two tiers.
        const ringColor   = item.type === 'red_ring' ? '#F83800' : '#0058F8';
        const gemColor    = item.type === 'red_ring' ? '#F8B0A0' : '#80D0F8';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + 8, y + 8 + bob, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = gemColor;
        ctx.fillRect(x + 7, y + 4 + bob, 2, 2);
        break;
      }
      case 'fairy_bottle': {
        // Sprint 28.6 Item 3: D3 boss-room secret pickup. Floor sprite —
        // teal bottle with a small pink fairy dot inside. Slightly
        // bigger than the HUD slot so it reads as a "treasure" pickup.
        ctx.fillStyle = '#80D0E0';
        ctx.fillRect(x + 6, y + 3 + bob, 4, 2);   // neck
        ctx.fillRect(x + 4, y + 5 + bob, 8, 1);   // shoulders
        ctx.fillRect(x + 4, y + 6 + bob, 1, 7);   // left wall
        ctx.fillRect(x + 11, y + 6 + bob, 1, 7);  // right wall
        ctx.fillRect(x + 4, y + 12 + bob, 8, 1);  // base
        // Empty floor pickup — show as filled-with-fairy so the kid
        // sees the prize. (Pickup sets fairyBottleHasFairy=false but
        // the shopkeeper / fountains can fill it later.)
        ctx.fillStyle = '#F8B8E8';
        ctx.fillRect(x + 6, y + 8 + bob, 4, 3);
        ctx.fillStyle = '#F8D878';
        ctx.fillRect(x + 7, y + 7 + bob, 1, 1);
        ctx.fillRect(x + 9, y + 9 + bob, 1, 1);
        break;
      }
      // Sprint 5: 'candle' item removed.
      case 'clock': {
        // BUG 7: Clock item — NES-accurate gold clock face
        const cy2 = y + 8 + bob;
        ctx.fillStyle = '#F8B800'; // gold body
        ctx.fillRect(x + 4, cy2 - 5, 8, 8);
        ctx.fillRect(x + 3, cy2 - 4, 10, 6);
        ctx.fillStyle = '#503000'; // dark face
        ctx.fillRect(x + 5, cy2 - 4, 6, 6);
        // Clock hands
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(x + 7, cy2 - 4, 1, 3); // 12-o'clock hand (vertical)
        ctx.fillRect(x + 7, cy2 - 1, 2, 1); // 3-o'clock hand (horizontal)
        // Bells on top
        ctx.fillStyle = '#F8B800';
        ctx.fillRect(x + 5, cy2 - 7, 2, 2);
        ctx.fillRect(x + 9, cy2 - 7, 2, 2);
        break;
      }
    }
  }
}

// ── Bitmap pixel font (5×5 glyphs) for crisp HUD text ──
const GLYPH_W = 5;
const GLYPH_H = 5;
const GLYPHS: Record<string, number[]> = {
  'A': [0,1,1,1,0, 1,0,0,0,1, 1,1,1,1,1, 1,0,0,0,1, 1,0,0,0,1],
  'B': [1,1,1,1,0, 1,0,0,0,1, 1,1,1,1,0, 1,0,0,0,1, 1,1,1,1,0],
  'C': [0,1,1,1,0, 1,0,0,0,0, 1,0,0,0,0, 1,0,0,0,0, 0,1,1,1,0],
  'D': [1,1,1,0,0, 1,0,0,1,0, 1,0,0,0,1, 1,0,0,1,0, 1,1,1,0,0],
  'E': [1,1,1,1,1, 1,0,0,0,0, 1,1,1,0,0, 1,0,0,0,0, 1,1,1,1,1],
  'F': [1,1,1,1,1, 1,0,0,0,0, 1,1,1,0,0, 1,0,0,0,0, 1,0,0,0,0],
  'G': [0,1,1,1,0, 1,0,0,0,0, 1,0,1,1,1, 1,0,0,0,1, 0,1,1,1,0],
  'H': [1,0,0,0,1, 1,0,0,0,1, 1,1,1,1,1, 1,0,0,0,1, 1,0,0,0,1],
  'I': [1,1,1,1,1, 0,0,1,0,0, 0,0,1,0,0, 0,0,1,0,0, 1,1,1,1,1],
  'J': [0,0,0,0,1, 0,0,0,0,1, 0,0,0,0,1, 1,0,0,0,1, 0,1,1,1,0],
  'K': [1,0,0,1,0, 1,0,1,0,0, 1,1,0,0,0, 1,0,1,0,0, 1,0,0,1,0],
  'L': [1,0,0,0,0, 1,0,0,0,0, 1,0,0,0,0, 1,0,0,0,0, 1,1,1,1,1],
  'M': [1,0,0,0,1, 1,1,0,1,1, 1,0,1,0,1, 1,0,0,0,1, 1,0,0,0,1],
  'N': [1,0,0,0,1, 1,1,0,0,1, 1,0,1,0,1, 1,0,0,1,1, 1,0,0,0,1],
  'O': [0,1,1,1,0, 1,0,0,0,1, 1,0,0,0,1, 1,0,0,0,1, 0,1,1,1,0],
  'P': [1,1,1,1,0, 1,0,0,0,1, 1,1,1,1,0, 1,0,0,0,0, 1,0,0,0,0],
  'Q': [0,1,1,1,0, 1,0,0,0,1, 1,0,1,0,1, 1,0,0,1,0, 0,1,1,0,1],
  'R': [1,1,1,1,0, 1,0,0,0,1, 1,1,1,1,0, 1,0,1,0,0, 1,0,0,1,0],
  'S': [0,1,1,1,1, 1,0,0,0,0, 0,1,1,1,0, 0,0,0,0,1, 1,1,1,1,0],
  'T': [1,1,1,1,1, 0,0,1,0,0, 0,0,1,0,0, 0,0,1,0,0, 0,0,1,0,0],
  'U': [1,0,0,0,1, 1,0,0,0,1, 1,0,0,0,1, 1,0,0,0,1, 0,1,1,1,0],
  'V': [1,0,0,0,1, 1,0,0,0,1, 0,1,0,1,0, 0,1,0,1,0, 0,0,1,0,0],
  'W': [1,0,0,0,1, 1,0,0,0,1, 1,0,1,0,1, 1,1,0,1,1, 1,0,0,0,1],
  'X': [1,0,0,0,1, 0,1,0,1,0, 0,0,1,0,0, 0,1,0,1,0, 1,0,0,0,1],
  'Y': [1,0,0,0,1, 0,1,0,1,0, 0,0,1,0,0, 0,0,1,0,0, 0,0,1,0,0],
  'Z': [1,1,1,1,1, 0,0,0,1,0, 0,0,1,0,0, 0,1,0,0,0, 1,1,1,1,1],
  '0': [0,1,1,1,0, 1,0,0,1,1, 1,0,1,0,1, 1,1,0,0,1, 0,1,1,1,0],
  '1': [0,0,1,0,0, 0,1,1,0,0, 0,0,1,0,0, 0,0,1,0,0, 0,1,1,1,0],
  '2': [0,1,1,1,0, 1,0,0,0,1, 0,0,1,1,0, 0,1,0,0,0, 1,1,1,1,1],
  '3': [1,1,1,1,0, 0,0,0,0,1, 0,1,1,1,0, 0,0,0,0,1, 1,1,1,1,0],
  '4': [1,0,0,1,0, 1,0,0,1,0, 1,1,1,1,1, 0,0,0,1,0, 0,0,0,1,0],
  '5': [1,1,1,1,1, 1,0,0,0,0, 1,1,1,1,0, 0,0,0,0,1, 1,1,1,1,0],
  '6': [0,1,1,1,0, 1,0,0,0,0, 1,1,1,1,0, 1,0,0,0,1, 0,1,1,1,0],
  '7': [1,1,1,1,1, 0,0,0,1,0, 0,0,1,0,0, 0,1,0,0,0, 0,1,0,0,0],
  '8': [0,1,1,1,0, 1,0,0,0,1, 0,1,1,1,0, 1,0,0,0,1, 0,1,1,1,0],
  '9': [0,1,1,1,0, 1,0,0,0,1, 0,1,1,1,1, 0,0,0,0,1, 0,1,1,1,0],
  'x': [0,0,0,0,0, 1,0,0,0,1, 0,1,0,1,0, 0,0,1,0,0, 0,1,0,1,0],
  ':': [0,0,0,0,0, 0,0,1,0,0, 0,0,0,0,0, 0,0,1,0,0, 0,0,0,0,0],
  ' ': [0,0,0,0,0, 0,0,0,0,0, 0,0,0,0,0, 0,0,0,0,0, 0,0,0,0,0],
  '-': [0,0,0,0,0, 0,0,0,0,0, 1,1,1,1,1, 0,0,0,0,0, 0,0,0,0,0],
  '.': [0,0,0,0,0, 0,0,0,0,0, 0,0,0,0,0, 0,0,0,0,0, 0,0,1,0,0],
  '!': [0,0,1,0,0, 0,0,1,0,0, 0,0,1,0,0, 0,0,0,0,0, 0,0,1,0,0],
  '?': [0,1,1,1,0, 1,0,0,0,1, 0,0,1,1,0, 0,0,0,0,0, 0,0,1,0,0],
  '\'': [0,0,1,0,0, 0,0,1,0,0, 0,0,0,0,0, 0,0,0,0,0, 0,0,0,0,0],
  '&': [0,1,1,0,0, 1,0,0,1,0, 0,1,1,0,1, 1,0,0,1,0, 0,1,1,0,1],
  '+': [0,0,0,0,0, 0,0,1,0,0, 0,1,1,1,0, 0,0,1,0,0, 0,0,0,0,0],
  '>': [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,1,0,0,0, 1,0,0,0,0],
  'r': [0,0,0,0,0, 1,0,1,1,0, 1,1,0,0,0, 1,0,0,0,0, 1,0,0,0,0],
};

function bitmapTextWidth(text: string, scale = 1): number {
  return text.length * (GLYPH_W + 1) * scale - scale;
}

function drawBitmapTextCentered(ctx: CanvasRenderingContext2D, text: string, centerX: number, y: number, color: string, scale = 1) {
  const w = bitmapTextWidth(text, scale);
  drawBitmapText(ctx, text, Math.round(centerX - w / 2), y, color, scale);
}

function drawBitmapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, scale = 1) {
  ctx.fillStyle = color;
  let cx = x;
  for (const ch of text) {
    const g = GLYPHS[ch] || GLYPHS[ch.toUpperCase()];
    if (g) {
      for (let row = 0; row < GLYPH_H; row++) {
        for (let col = 0; col < GLYPH_W; col++) {
          if (g[row * GLYPH_W + col]) {
            ctx.fillRect(cx + col * scale, y + row * scale, scale, scale);
          }
        }
      }
    }
    cx += (GLYPH_W + 1) * scale;
  }
}

function renderHUD(ctx: CanvasRenderingContext2D, player: Player, currentScreen?: import('./types').Position, exploredRooms?: Set<string>, gameFrame: number = 0) {
  // BUG 1: Wrap in save/restore so HUD state (fillStyle, strokeStyle, lineWidth, globalAlpha)
  // cannot pollute the game area rendering below
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);
  ctx.clip();
  (ctx as any).imageSmoothingEnabled = false;

  // Background
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);

  // Border
  ctx.fillStyle = '#7C7C7C';
  ctx.fillRect(0, HUD_HEIGHT - 1, CANVAS_WIDTH, 1);

  // "LIFE" label
  drawBitmapText(ctx, 'LIFE', 8, 2, '#F83800');

  // Triforce pieces — 9 small triangles after the LIFE label
  {
    const baseX = 50, baseY = 2, pieceSize = 5, gap = 1;
    for (let i = 0; i < 9; i++) {
      const px = baseX + i * (pieceSize + gap);
      const py = baseY;
      ctx.fillStyle = player.triforcePieces?.[i] ? '#F8D878' : '#3C3C3C';
      // Small triangle
      ctx.fillRect(px + 2, py, 1, 1);
      ctx.fillRect(px + 1, py + 1, 3, 1);
      ctx.fillRect(px, py + 2, 5, 1);
      ctx.fillRect(px, py + 3, 5, 1);
    }
  }

  // Sprint 9 Item 11: hearts use the half-heart system. 1 heart = 2 health
  // units. Total visible hearts = ceil(maxHealth / 2). Each heart can be
  // FULL (2/2 health), HALF (1/2 — left side filled, right side dim) or
  // EMPTY (0/2 — fully dim).
  const heartsToShow = Math.ceil(player.maxHealth / 2);
  for (let i = 0; i < heartsToShow; i++) {
    const hx = 8 + i * 10;
    const hy = 14;
    const healthInThisHeart = Math.max(0, Math.min(2, player.health - i * 2));
    // Render base (full heart sprite) at appropriate alpha
    const baseAlpha = healthInThisHeart === 2 ? 1.0
                    : healthInThisHeart === 1 ? 1.0 // base draws full, half-overlay dims right
                    : 0.3;
    ctx.globalAlpha = baseAlpha;
    if (heartImg.complete && heartImg.naturalWidth > 0) {
      ctx.drawImage(heartImg, hx - 1, hy, 10, 10);
    } else {
      ctx.fillStyle = healthInThisHeart > 0 ? '#F83800' : '#000000';
      ctx.fillRect(hx, hy, 3, 2);
      ctx.fillRect(hx + 5, hy, 3, 2);
      ctx.fillRect(hx - 1, hy + 2, 10, 3);
      ctx.fillRect(hx + 1, hy + 5, 6, 2);
      ctx.fillRect(hx + 3, hy + 7, 2, 1);
    }
    ctx.globalAlpha = 1.0;
    // Half-heart: dim the RIGHT half of this heart so it reads as half-filled.
    if (healthInThisHeart === 1) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#000000';
      ctx.fillRect(hx + 4, hy, 5, 10);
      ctx.restore();
    }
  }

  // Rupee icon + count
  ctx.fillStyle = '#0078F8';
  ctx.fillRect(8, 30, 4, 6);
  ctx.fillRect(9, 29, 2, 1);
  ctx.fillRect(9, 36, 2, 1);
  drawBitmapText(ctx, `x${player.rupees}`, 16, 30, '#FCFCFC');

  // Key icon + count
  ctx.fillStyle = '#F8B800';
  ctx.fillRect(56, 29, 4, 3);
  ctx.fillRect(57, 32, 2, 5);
  ctx.fillRect(57, 35, 3, 1);
  drawBitmapText(ctx, `x${player.keys}`, 64, 30, '#FCFCFC');

  // Sprint 9 Item 2: red key icon (only shown when held). Same shape as the
  // gold key icon, tinted crimson, to the right of the regular key.
  if (player.hasRedKey) {
    ctx.fillStyle = '#F83800';
    ctx.fillRect(80, 29, 4, 3);
    ctx.fillRect(81, 32, 2, 5);
    ctx.fillRect(81, 35, 3, 1);
  }

  // Bomb icon + count
  ctx.fillStyle = '#000000';
  ctx.fillRect(96, 29, 6, 6);
  ctx.fillRect(97, 28, 4, 8);
  ctx.fillStyle = '#7C7C7C';
  ctx.fillRect(97, 30, 2, 2);
  ctx.fillStyle = '#AC7C00';
  ctx.fillRect(99, 27, 1, 2);
  drawBitmapText(ctx, `x${player.bombs}`, 104, 30, '#FCFCFC');

  // Sword indicator (A button)
  // Sprint 28.7 Item 12: shifted right (140 → 156) to clear the bow's
  // shots-remaining text. Sword icon and 'A' label align together.
  if (player.hasSword) {
    drawBitmapText(ctx, 'A', 156, 26, '#FCFCFC');
    if (swordImg.complete && swordImg.naturalWidth > 0) {
      ctx.drawImage(swordImg, 152, 33, 6, 12);
    } else {
      ctx.fillStyle = '#BCBCBC';
      ctx.fillRect(154, 33, 2, 8);
      ctx.fillStyle = '#F8B800';
      ctx.fillRect(152, 40, 6, 2);
    }
  }

  // Bow indicator (key '0').
  // Sprint 18 Stream 2: dim the icon while the burst cooldown is active.
  // Sprint 28.5: HUD displays shots-remaining-in-burst (xN). N counts
  // down each shot; once it reaches 0 the icon dims and a seconds-left
  // cooldown digit appears in place of xN until the burst recharges.
  // Sprint 28.7 Item 12: bow group shifted right (123 → 132) and the
  // shots-remaining text moved next to the bow icon vertically (instead
  // of stacked beneath) to de-crowd the bomb-count + bow region.
  if (player.hasBow) {
    const cdEnd = player.arrowBurstCooldownEnd ?? 0;
    const onCooldown = cdEnd > gameFrame;
    const cap = player.arrowBurstCapacity ?? 5;
    const shotsLeft = Math.max(0, cap - (player.arrowBurstCount ?? 0));
    const dimColor = onCooldown ? '#7C7C7C' : '#FCFCFC';
    const bowColor = onCooldown ? '#705438' : '#AC7C00';
    const bowX0 = 132;            // bowstring left edge
    drawBitmapText(ctx, '0', bowX0 + 3, 26, dimColor);
    ctx.strokeStyle = bowColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bowX0 + 4, 39, 4, -Math.PI / 3, Math.PI / 3, false);
    ctx.stroke();
    ctx.fillStyle = dimColor;
    ctx.fillRect(bowX0, 39, 9, 1); // bowstring / arrow
    if (onCooldown) {
      // Sprint 20 Item 2: clamp against a stale cdEnd left over from
      // save/load (gameFrame doesn't persist). Hard cap at the configured
      // cooldown for this capacity so the kid never sees ~500.
      const maxSec = Math.ceil(arrowBurstCooldownFrames(cap) / 60);
      const secondsLeft = Math.max(0, Math.min(maxSec, Math.ceil((cdEnd - gameFrame) / 60)));
      drawBitmapText(ctx, `${secondsLeft}s`, bowX0 + 12, 39, '#F83800');
    } else {
      drawBitmapText(ctx, `x${shotsLeft}`, bowX0 + 12, 39, '#FCFCFC');
    }
  }

  // B-button selected item indicator
  // Sprint 28.7 Item 12: shifted right (155 → 168) to clear the
  // sword indicator's new position.
  const bx = 168, by = 26;
  ctx.fillStyle = '#000000';
  ctx.fillRect(bx - 2, by, 18, 18);
  ctx.strokeStyle = '#7C7C7C';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx - 2, by, 18, 18);
  drawBitmapText(ctx, 'B', bx, by + 1, '#FCFCFC');

  // Draw selected item icon
  const ix = bx + 3, iy = by + 6;
  if (player.selectedItem === 'boomerang' && player.hasBoomerang) {
    ctx.fillStyle = '#AC7C00';
    ctx.fillRect(ix, iy, 5, 2);
    ctx.fillRect(ix, iy, 2, 5);
    ctx.fillStyle = '#F8B800';
    ctx.fillRect(ix + 1, iy, 3, 1);
  } else if (player.selectedItem === 'bomb') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(ix + 1, iy + 1, 5, 5);
    ctx.fillStyle = '#AC7C00';
    ctx.fillRect(ix + 3, iy, 1, 2);
  }
  // Sprint 5: candle HUD slot removed.
  // Tab hint
  drawBitmapText(ctx, 'TAB', bx - 2, by + 15, '#7C7C7C');

  // Shield indicator with durability bar.
  // Sprint 27.7: single shield slot. tier + durability live on the player.
  // Tier maps to a tint so the kid can tell shields apart at a glance:
  //   wood   → wood-brown #C08038
  //   magic  → blue       #0078F8 (legacy big-shield blue)
  //   mirror → cyan-mirror #B8E8F8
  // No tier owned → no shield icon, no bar.
  const shieldTier: 'wood' | 'magic' | 'mirror' | null = player.shield_tier ?? null;
  if (shieldTier) {
    const tierTint =
      shieldTier === 'mirror' ? '#B8E8F8' :
      shieldTier === 'magic'  ? '#0078F8' :
                                '#C08038';
    // Sprint 28.7 Item 12: shifted right (178 → 192) to clear the new
    // B-button slot at x=166-186.
    if (shieldImg.complete && shieldImg.naturalWidth > 0) {
      ctx.drawImage(shieldImg, 192, 29, 10, 12);
    } else {
      ctx.fillStyle = tierTint;
      ctx.fillRect(194, 31, 5, 8);
      ctx.fillRect(195, 30, 3, 10);
      ctx.fillStyle = '#F0D0B0';
      ctx.fillRect(196, 31, 1, 6);
      ctx.fillRect(194, 34, 5, 1);
    }
    const barW = 12;
    const tierMax =
      shieldTier === 'mirror' ? 80 :
      shieldTier === 'magic'  ? 40 :
                                20;
    const tierDur = player.shield_durability ?? 0;
    const durRatio = tierMax > 0 ? Math.min(1, tierDur / tierMax) : 0;
    ctx.fillStyle = '#000000';
    ctx.fillRect(192, 42, barW, 2);
    ctx.fillStyle = durRatio > 0.3 ? '#00A800' : '#F83800';
    ctx.fillRect(192, 42, Math.ceil(barW * durRatio), 2);
  }

  // Sprint 28.6 Item 3: fairy bottle HUD slot. Appears once the kid has
  // picked up the bottle from the D3 boss-room secret. Empty = clear
  // outline; full = bottle with a small pink dot for the stored fairy.
  // Sprint 28.7 Item 12: relocated from x=196 (collided with shield's
  // new x=192-204 slot) to row 1 (heart row) at x=176, y=14. With max
  // 8 hearts ending around x=88, there's clean space to the right.
  if (player.hasFairyBottle) {
    const bx2 = 176, by2 = 14;
    // Bottle outline (NES-tone teal)
    ctx.fillStyle = '#80D0E0';
    ctx.fillRect(bx2 + 2, by2,     3, 2);  // neck
    ctx.fillRect(bx2,     by2 + 2, 7, 1);  // shoulders
    ctx.fillRect(bx2,     by2 + 3, 1, 6);  // left wall
    ctx.fillRect(bx2 + 6, by2 + 3, 1, 6);  // right wall
    ctx.fillRect(bx2,     by2 + 9, 7, 1);  // base
    if (player.fairyBottleHasFairy) {
      // Stored fairy — small pink dot inside.
      ctx.fillStyle = '#F8B8E8';
      ctx.fillRect(bx2 + 2, by2 + 5, 3, 2);
      // Yellow sparkle accent
      ctx.fillStyle = '#F8D878';
      ctx.fillRect(bx2 + 3, by2 + 4, 1, 1);
    }
  }

  // Minimap — strictly isolated: explicit save/clip/restore so no state or draw call
  // can escape this block. Only colored dots are drawn here — never game sprites.
  // STEP 4 FIX: clip to exactly the minimap rect (max 80×60 per spec, actual 40×40).
  const mapX = CANVAS_WIDTH - 48;  // top-RIGHT corner of HUD
  const mapY = 4;
  const mapW = 40;
  const mapH = 40;
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX, mapY, mapW, mapH);
  ctx.clip();
  ctx.fillStyle = '#000000';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = '#7C7C7C';
  ctx.lineWidth = 1;
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  if (exploredRooms && currentScreen) {
    const isDungeon = currentScreen.y <= -2;
    // Sprint 17 Item 9: D2+ dungeons hide the minimap content until the
    // MAP item is picked up for the current dungeon visit. D1 unchanged.
    const dungeonId =
      currentScreen.y >= -8  && currentScreen.y <= -2  ? 'D1' :
      currentScreen.y >= -16 && currentScreen.y <= -10 ? 'D2' :
      currentScreen.y >= -25 && currentScreen.y <= -18 ? 'D3' : null;
    const dungeonHidesMinimap =
      isDungeon && dungeonId !== null && dungeonId !== 'D1' &&
      !(player.mapPickedUpForDungeon ?? {})[dungeonId];

    const cellW = isDungeon ? 5 : 4;
    const cellH = isDungeon ? 4 : 4;
    const centerX = mapX + mapW / 2;
    const centerY = mapY + mapH / 2;

    if (!dungeonHidesMinimap) {
      exploredRooms.forEach(key => {
        const [sx, sy] = key.split(',').map(Number);
        const rx = centerX + (sx - currentScreen.x) * cellW - cellW / 2;
        const ry = centerY + (sy - currentScreen.y) * cellH - cellH / 2;
        // Bounds check: only draw if dot is inside minimap area
        if (rx >= mapX && rx + cellW <= mapX + mapW && ry >= mapY && ry + cellH <= mapY + mapH) {
          ctx.fillStyle = isDungeon ? '#0058F8' : '#00A800';
          ctx.fillRect(rx, ry, cellW - 1, cellH - 1);
        }
      });

      const blink = Math.floor(Date.now() / 300) % 2 === 0;
      if (blink) {
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(centerX - 1, centerY - 1, 3, 3);
      } else {
        ctx.fillStyle = '#00FC00';
        ctx.fillRect(centerX - 1, centerY - 1, 3, 3);
      }

      // Sprint 17 Item 9: COMPASS dot at the dungeon's boss room, only when
      // both MAP and COMPASS are picked up for this dungeon. 3-pixel red dot
      // blinking at ~3 Hz (faster than the explored-room marker).
      if (isDungeon && (dungeonId === 'D2' || dungeonId === 'D3')) {
        const compassActive = !!(player.compassPickedUpForDungeon ?? {})[dungeonId];
        if (compassActive) {
          const bossRoom = dungeonId === 'D2' ? { x: 0, y: -15 } :
                                                 { x: 0, y: -25 };
          const compassBlink = Math.floor(Date.now() / 300) % 2 === 0;
          if (compassBlink) {
            const bx = Math.round(centerX + (bossRoom.x - currentScreen.x) * cellW - 1);
            const by = Math.round(centerY + (bossRoom.y - currentScreen.y) * cellH - 1);
            if (bx >= mapX && bx + 3 <= mapX + mapW && by >= mapY && by + 3 <= mapY + mapH) {
              ctx.fillStyle = '#F83800';
              ctx.fillRect(bx, by, 3, 3);
            }
          }
        }
      }
    }

    // Sprint 4 / 15b / Sprint 20 Item 4 / Sprint 22 Item 10: flashing red
    // waypoint dot pointing to the LOWEST-numbered dungeon whose triforce
    // piece the kid still needs. Earlier sprints tracked "count of pieces
    // collected" and indexed straight into the dungeon list — that logic
    // assumed pieces are collected in order, so a kid who somehow grabbed
    // D1+D3 before D2 (e.g. mid-dev save edits) would point at D4. Now we
    // find the first FALSE in pieces[] regardless of collection order.
    //   index 0 → D1 (0,-1)   1 → D2 (-2,3)    2 → D3 (-3,5)
    //   3 → D4 (0,5)          4 → D5 (-4,-1)   5 → D6 (2,2)
    //   6 → D7 (-4,5)         7 → D8 (4,-1)    8 → D9 (1,5)
    //   all true → no dot (game is won)
    if (!isDungeon) {
      const pieces = player.triforcePieces ?? [];
      const nextDungeonEntrances: { x: number; y: number }[] = [
        { x:  0, y: -1 }, // D1
        { x: -2, y:  3 }, // D2
        { x: -3, y:  5 }, // D3
        { x:  0, y:  5 }, // D4
        { x: -4, y: -1 }, // D5
        { x:  2, y:  2 }, // D6
        { x: -4, y:  5 }, // D7
        { x:  4, y: -1 }, // D8
        { x:  1, y:  5 }, // D9
      ];
      let nextIdx = -1;
      for (let i = 0; i < nextDungeonEntrances.length; i++) {
        if (!pieces[i]) { nextIdx = i; break; }
      }
      const target = nextIdx >= 0 ? nextDungeonEntrances[nextIdx] : null;
      if (target) {
        const waypointBlink = Math.floor(Date.now() / 500) % 2 === 0;
        if (waypointBlink) {
          const wx = centerX + (target.x - currentScreen.x) * cellW - 1;
          const wy = centerY + (target.y - currentScreen.y) * cellH - 1;
          // Sprint 27-pre.1 Item 12: previously the dot was hidden whenever
          // the next dungeon fell outside the minimap viewport — which made
          // the waypoint disappear "intermittently" any time the kid was
          // far enough from the next dungeon (most common after picking up
          // a triforce and warping to a different region). Now we clamp
          // the dot to the minimap edge so it always renders, indicating
          // the direction of the next dungeon even if its actual cell is
          // off-map. Same blink pacing.
          const wxClamped = Math.max(mapX, Math.min(mapX + mapW - 3, wx));
          const wyClamped = Math.max(mapY, Math.min(mapY + mapH - 3, wy));
          ctx.fillStyle = '#FF0000';
          ctx.fillRect(wxClamped, wyClamped, 3, 3);
        }
      }
    }
  }
  // End minimap — restore clip and state to outer HUD context
  ctx.restore();

  // BUG 1: Restore all state changed during HUD render
  ctx.restore();
}

function renderTitle(ctx: CanvasRenderingContext2D) {
  // Sprint 19 Stream 2: title screen text retitled to "LEGEND OPEN QUEST"
  // (per the project rename) and the press hint relaxed from "PRESS ENTER"
  // to "PRESS ANY KEY" to match the new advance-on-any-key behavior in
  // GameCanvas.
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = '#F8B800';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, CANVAS_WIDTH - 16, CANVAS_HEIGHT - 16);
  ctx.strokeStyle = '#AC7C00';
  ctx.strokeRect(12, 12, CANVAS_WIDTH - 24, CANVAS_HEIGHT - 24);

  drawBitmapTextCentered(ctx, 'LEGEND', CANVAS_WIDTH / 2, 35, '#F83800', 3);
  drawBitmapTextCentered(ctx, 'OPEN QUEST', CANVAS_WIDTH / 2, 62, '#F8B800', 3);

  // Sword + shield icon
  ctx.fillStyle = '#BCBCBC';
  ctx.fillRect(CANVAS_WIDTH / 2 - 1, 95, 2, 24);
  ctx.fillStyle = '#FCFCFC';
  ctx.fillRect(CANVAS_WIDTH / 2 - 1, 95, 2, 4);
  ctx.fillStyle = '#F8B800';
  ctx.fillRect(CANVAS_WIDTH / 2 - 6, 117, 12, 3);
  ctx.fillStyle = '#AC7C00';
  ctx.fillRect(CANVAS_WIDTH / 2 - 2, 120, 4, 6);

  ctx.fillStyle = '#0078F8';
  ctx.fillRect(CANVAS_WIDTH / 2 - 10, 100, 7, 12);
  ctx.fillStyle = '#F0D0B0';
  ctx.fillRect(CANVAS_WIDTH / 2 - 8, 103, 3, 6);

  const show = Math.floor(Date.now() / 500) % 2 === 0;
  if (show) {
    drawBitmapTextCentered(ctx, 'PRESS ANY KEY', CANVAS_WIDTH / 2, 150, '#FCFCFC', 2);
  }

  drawBitmapTextCentered(ctx, 'WASD:MOVE SPACE:SWORD B:ITEM TAB:SWAP', CANVAS_WIDTH / 2, 182, '#7C7C7C');
}

// Sprint 19 Stream 3: slot picker. Shows 3 rows; each filled row carries
// the profile's name + heart count + triforce count + last-played
// recency. The highlighted row blinks a small triforce indicator.
// Pending-erase prompt overlays the bottom of the screen with "ERASE
// SLOT N? Y/N".
function renderSlotPicker(ctx: CanvasRenderingContext2D, state: import('./types').GameState) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.strokeStyle = '#F8B800';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, CANVAS_WIDTH - 16, CANVAS_HEIGHT - 16);

  drawBitmapTextCentered(ctx, 'SELECT YOUR ADVENTURE', CANVAS_WIDTH / 2, 22, '#F8B800', 1);

  const flow = state.titleFlow ?? {};
  const hi = flow.highlightedSlot ?? 0;
  const blinkOn = Math.floor(Date.now() / 400) % 2 === 0;

  for (let i = 0; i < 3; i++) {
    const rowY = 50 + i * 40;
    const profile = loadProfileForRender(i);

    // Highlight bar
    if (i === hi) {
      ctx.fillStyle = '#222';
      ctx.fillRect(20, rowY - 4, CANVAS_WIDTH - 40, 32);
      ctx.strokeStyle = '#F8B800';
      ctx.lineWidth = 1;
      ctx.strokeRect(20, rowY - 4, CANVAS_WIDTH - 40, 32);
      // Triforce blink to the left
      if (blinkOn) {
        ctx.fillStyle = '#F8D878';
        ctx.fillRect(24, rowY + 10, 5, 5);
        ctx.fillRect(27, rowY + 5, 5, 5);
        ctx.fillRect(30, rowY + 10, 5, 5);
      }
    }

    // Slot number
    drawBitmapText(ctx, `${i + 1}.`, 42, rowY, '#FCFCFC', 1);

    if (!profile) {
      drawBitmapText(ctx, '- EMPTY SLOT -', 60, rowY, '#7C7C7C', 1);
      drawBitmapText(ctx, `PRESS ${i + 1} TO START`, 60, rowY + 12, '#7C7C7C', 1);
    } else {
      drawBitmapText(ctx, profile.name.padEnd(8, ' '), 60, rowY, '#FCFCFC', 1);
      const hp = profile.save?.maxHealth ?? 8;
      const hearts = Math.ceil(hp / 2);
      const trifCount = Array.isArray(profile.save?.triforcePieces)
        ? profile.save.triforcePieces.filter(Boolean).length : 0;
      drawBitmapText(ctx, `HRT:${hearts} TRI:${trifCount}/9`, 60, rowY + 12, '#F8D878', 1);
      drawBitmapText(ctx, formatRelativeDate(profile.lastPlayed), CANVAS_WIDTH - 88, rowY + 12, '#7C7C7C', 1);
    }
  }

  // Footer hints
  drawBitmapTextCentered(ctx, 'UP/DOWN: MOVE   ENTER: SELECT', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 30, '#7C7C7C', 1);
  drawBitmapTextCentered(ctx, 'E: ERASE FILLED SLOT',           CANVAS_WIDTH / 2, CANVAS_HEIGHT - 18, '#7C7C7C', 1);

  // Erase confirm overlay
  if (flow.pendingErase !== null && flow.pendingErase !== undefined) {
    const px = 30, py = CANVAS_HEIGHT / 2 - 24, pw = CANVAS_WIDTH - 60, ph = 48;
    ctx.fillStyle = '#000000';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#F83800';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    drawBitmapTextCentered(ctx, `ERASE SLOT ${flow.pendingErase + 1}?`, CANVAS_WIDTH / 2, py + 12, '#F83800', 1);
    drawBitmapTextCentered(ctx, 'Y: YES   N: NO', CANVAS_WIDTH / 2, py + 28, '#FCFCFC', 1);
  }
}

// Sprint 19 Stream 4: name entry. 8 letter slots, blink cursor on the
// next-empty slot. Reuses the spelling-encounter free-typed letter
// pattern for visual consistency.
function renderNameEntry(ctx: CanvasRenderingContext2D, state: import('./types').GameState) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.strokeStyle = '#F8B800';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, CANVAS_WIDTH - 16, CANVAS_HEIGHT - 16);

  drawBitmapTextCentered(ctx, 'ENTER YOUR NAME', CANVAS_WIDTH / 2, 38, '#F8D878', 2);

  const flow = state.titleFlow ?? {};
  const buf = (flow.nameBuffer ?? '').toUpperCase();

  const slotW = 18, slotGap = 4, totalW = 8 * slotW + 7 * slotGap;
  const startX = (CANVAS_WIDTH - totalW) / 2;
  const slotY = 80;
  const blinkOn = Math.floor(Date.now() / 400) % 2 === 0;

  for (let i = 0; i < 8; i++) {
    const sx = startX + i * (slotW + slotGap);
    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(sx, slotY, slotW, 22);
    ctx.strokeStyle = '#8a5714';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, slotY, slotW, 22);
    const ch = buf[i];
    if (ch) {
      drawBitmapText(ctx, ch, sx + 4, slotY + 5, '#fff8df', 2);
    } else if (i === buf.length && blinkOn) {
      drawBitmapText(ctx, '_', sx + 4, slotY + 5, '#fff8df', 2);
    }
  }

  drawBitmapTextCentered(ctx, 'A-Z TO TYPE   BACKSPACE TO DELETE', CANVAS_WIDTH / 2, 130, '#7C7C7C', 1);
  drawBitmapTextCentered(ctx, 'ENTER TO CONFIRM',                   CANVAS_WIDTH / 2, 144, '#7C7C7C', 1);
  drawBitmapTextCentered(ctx, '(EMPTY = "PLAYER 1/2/3")',           CANVAS_WIDTH / 2, 158, '#7C7C7C', 1);
  drawBitmapTextCentered(ctx, 'ESC: BACK TO SLOTS',                 CANVAS_WIDTH / 2, 172, '#7C7C7C', 1);
}

// Local helper: read a profile from localStorage by slot. Renderer is
// pure / synchronous, but localStorage reads are cheap and the slot
// picker only paints 3 rows per frame.
function loadProfileForRender(slotIndex: number): { name: string; lastPlayed: number; save: { maxHealth?: number; triforcePieces?: boolean[] } } | null {
  try {
    const raw = localStorage.getItem(`loq_slot_${slotIndex}`);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object' || !p.save) return null;
    return p;
  } catch {
    return null;
  }
}

function formatRelativeDate(timestamp: number): string {
  if (!timestamp || typeof timestamp !== 'number') return '';
  const ageMs = Date.now() - timestamp;
  const dayMs = 24 * 60 * 60 * 1000;
  if (ageMs < dayMs) return 'TODAY';
  const days = Math.floor(ageMs / dayMs);
  if (days === 1) return 'YESTERDAY';
  if (days < 7) return `${days} DAYS AGO`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} WEEKS AGO`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} MONTHS AGO`;
  return 'LONG AGO';
}

function renderContinueScreen(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = '#F8B800';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, CANVAS_WIDTH - 20, CANVAS_HEIGHT - 20);

  drawBitmapTextCentered(ctx, 'LEGEND OF STONE', CANVAS_WIDTH / 2, 40, '#F8B800', 2);

  // Heart icon
  ctx.fillStyle = '#F83800';
  ctx.fillRect(CANVAS_WIDTH / 2 - 5, 60, 4, 3);
  ctx.fillRect(CANVAS_WIDTH / 2 + 1, 60, 4, 3);
  ctx.fillRect(CANVAS_WIDTH / 2 - 6, 62, 12, 4);
  ctx.fillRect(CANVAS_WIDTH / 2 - 4, 66, 8, 2);
  ctx.fillRect(CANVAS_WIDTH / 2 - 2, 68, 4, 2);

  const sel = Math.floor(Date.now() / 500) % 2 === 0;

  drawBitmapTextCentered(ctx, 'CONTINUE', CANVAS_WIDTH / 2, 98, '#FCFCFC', 2);
  drawBitmapTextCentered(ctx, 'PRESS C OR 1', CANVAS_WIDTH / 2, 114, '#7C7C7C');

  drawBitmapTextCentered(ctx, 'NEW GAME', CANVAS_WIDTH / 2, 136, '#FCFCFC', 2);
  drawBitmapTextCentered(ctx, 'PRESS N OR 2', CANVAS_WIDTH / 2, 152, '#7C7C7C');

  if (sel) {
    drawBitmapText(ctx, '>', CANVAS_WIDTH / 2 - 65, 98, '#F8B800', 2);
  }
}

function renderGameOver(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawBitmapTextCentered(ctx, 'GAME OVER', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40, '#F83800', 3);

  // Skull icon
  ctx.fillStyle = '#BCBCBC';
  ctx.fillRect(CANVAS_WIDTH / 2 - 5, CANVAS_HEIGHT / 2 - 18, 10, 7);
  ctx.fillStyle = '#000';
  ctx.fillRect(CANVAS_WIDTH / 2 - 3, CANVAS_HEIGHT / 2 - 16, 2, 2);
  ctx.fillRect(CANVAS_WIDTH / 2 + 1, CANVAS_HEIGHT / 2 - 16, 2, 2);

  const show = Math.floor(Date.now() / 500) % 2 === 0;
  if (show) {
    drawBitmapTextCentered(ctx, 'ENTER: CONTINUE', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 6, '#FCFCFC');
  }

  drawBitmapTextCentered(ctx, 'N: NEW GAME', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 22, '#7C7C7C');
  drawBitmapTextCentered(ctx, 'ITEMS AND PROGRESS SAVED', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 38, '#7C7C7C');
}

function renderWin(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const glow = Math.sin(Date.now() / 300) * 30 + 225;
  const r = Math.round(glow);
  const g = Math.round(glow * 0.85);
  const glowColor = `rgb(${r}, ${g}, 0)`;

  drawBitmapTextCentered(ctx, "YOU'VE WON!", CANVAS_WIDTH / 2, 30, glowColor, 3);

  // Sprint 25 Item 4: 8-piece Triforce arrangement. Classic upward-pointing
  // Triforce composed of small triangles — one per recovered piece. We use
  // 4 large triangles arranged in a Triforce-of-Triforces (3 small forming
  // a Triforce + 1 inverted center hole). 8 pickup ticks orbit around the
  // big triangle to confirm "you got all 8."
  const cx = CANVAS_WIDTH / 2;
  const cy = CANVAS_HEIGHT / 2 - 4;
  const size = 70;
  const apexY = cy - size * 0.55;
  const baseY = cy + size * 0.45;
  const halfW = size * 0.6;

  // Outer triforce silhouette (gold).
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.moveTo(cx, apexY);
  ctx.lineTo(cx - halfW, baseY);
  ctx.lineTo(cx + halfW, baseY);
  ctx.closePath();
  ctx.fill();

  // Inverted center cutout (the canonical "hole" between the 3 sub-pieces).
  ctx.fillStyle = '#000000';
  const midY = (apexY + baseY) / 2;
  const innerHalf = halfW / 2;
  ctx.beginPath();
  ctx.moveTo(cx - innerHalf, midY);
  ctx.lineTo(cx + innerHalf, midY);
  ctx.lineTo(cx, baseY);
  ctx.closePath();
  ctx.fill();

  // 8 "piece collected" ticks around the perimeter.
  const tickColor = '#FCFCFC';
  ctx.fillStyle = tickColor;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const tx = cx + Math.cos(ang) * (size * 0.85);
    const ty = cy + Math.sin(ang) * (size * 0.85);
    ctx.fillRect(Math.round(tx - 1), Math.round(ty - 1), 3, 3);
  }

  drawBitmapTextCentered(ctx, 'ALL 8 TRIFORCE PIECES', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 60, '#FCFCFC', 1);
  drawBitmapTextCentered(ctx, 'CONGRATULATIONS!', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 44, '#FCFCFC', 2);

  const show = Math.floor(Date.now() / 500) % 2 === 0;
  if (show) {
    drawBitmapTextCentered(ctx, 'PRESS ENTER TO PLAY AGAIN', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 18, '#FCFCFC');
  }
}
