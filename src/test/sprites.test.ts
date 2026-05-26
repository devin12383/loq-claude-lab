import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { ENEMY_SPRITES, BOSS_SPRITES, LINK_SPRITES, ITEM_SPRITES, NPC_SPRITES } from '../game/spriteMap';

// Sprint 23c Item 2: lock-in that every Enemy['type'] in types.ts has at
// least one ENEMY_SPRITES entry, and that every sprite path resolves to a
// real file under public/. Catches "renderer drew nothing because the GIF
// 404'd" regressions, which are the most likely explanation for the
// playtest "checkerboard transparency / programmatic drawing" complaint.
const PUBLIC_ROOT = join(process.cwd(), 'public');

const ENEMY_TYPES = [
  'octorok', 'moblin', 'keese', 'stalfos', 'darknut', 'wizzrobe',
  'lynel', 'leever', 'blade_trap', 'wallmaster', 'goriya', 'gel',
] as const;

function resolvePublic(spritePath: string): string {
  // Sprite paths in spriteMap.ts are absolute web paths starting with `/`.
  // Strip the leading slash so node-side path.join treats them as relative
  // to the public/ folder.
  const rel = spritePath.replace(/^\//, '');
  return join(PUBLIC_ROOT, rel);
}

describe('sprite map — Sprint 23c Item 2 lock-in', () => {
  it('every Enemy["type"] has at least one ENEMY_SPRITES entry', () => {
    for (const t of ENEMY_TYPES) {
      const matches = Object.keys(ENEMY_SPRITES).filter((k) => k.startsWith(t));
      expect(matches.length, `enemy type ${t} should map to at least one sprite key`).toBeGreaterThan(0);
    }
  });

  it('every ENEMY_SPRITES path resolves to a real file under public/', () => {
    for (const [k, v] of Object.entries(ENEMY_SPRITES)) {
      const fp = resolvePublic(v);
      expect(existsSync(fp), `${k} → ${v} (resolved ${fp})`).toBe(true);
    }
  });

  it('every BOSS_SPRITES path resolves to a real file under public/', () => {
    for (const [k, v] of Object.entries(BOSS_SPRITES)) {
      const fp = resolvePublic(v);
      expect(existsSync(fp), `${k} → ${v} (resolved ${fp})`).toBe(true);
    }
  });

  it('every LINK_SPRITES path resolves to a real file under public/', () => {
    for (const [k, v] of Object.entries(LINK_SPRITES)) {
      const fp = resolvePublic(v);
      expect(existsSync(fp), `${k} → ${v} (resolved ${fp})`).toBe(true);
    }
  });

  it('every ITEM_SPRITES path resolves to a real file under public/', () => {
    for (const [k, v] of Object.entries(ITEM_SPRITES)) {
      const fp = resolvePublic(v);
      expect(existsSync(fp), `${k} → ${v} (resolved ${fp})`).toBe(true);
    }
  });

  it('every NPC_SPRITES path resolves to a real file under public/', () => {
    for (const [k, v] of Object.entries(NPC_SPRITES)) {
      const fp = resolvePublic(v);
      expect(existsSync(fp), `${k} → ${v} (resolved ${fp})`).toBe(true);
    }
  });

  it('Gleeok boss sprite is wired (Sprint 23b/23c)', () => {
    expect(BOSS_SPRITES.gleeok).toBeTruthy();
    expect(existsSync(resolvePublic(BOSS_SPRITES.gleeok))).toBe(true);
  });
});
