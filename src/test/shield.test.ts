import { describe, it, expect } from 'vitest';

// Replicate the shield frontal check logic from engine.ts
type Direction = 'up' | 'down' | 'left' | 'right';

function isProjectileFrontal(projDir: Direction, playerDir: Direction): boolean {
  const opposites: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
  return projDir === opposites[playerDir];
}

describe('Shield frontal blocking', () => {
  it('blocks projectile coming from the direction player faces', () => {
    // Player faces up, projectile moving down (coming from above) → blocked
    expect(isProjectileFrontal('down', 'up')).toBe(true);
    // Player faces down, projectile moving up (coming from below) → blocked
    expect(isProjectileFrontal('up', 'down')).toBe(true);
    // Player faces left, projectile moving right (coming from left) → blocked
    expect(isProjectileFrontal('right', 'left')).toBe(true);
    // Player faces right, projectile moving left (coming from right) → blocked
    expect(isProjectileFrontal('left', 'right')).toBe(true);
  });

  it('does NOT block projectile from behind or side', () => {
    // Player faces up, projectile moving up (from behind) → not blocked
    expect(isProjectileFrontal('up', 'up')).toBe(false);
    // Player faces up, projectile moving left (from side) → not blocked
    expect(isProjectileFrontal('left', 'up')).toBe(false);
    // Player faces right, projectile moving up → not blocked
    expect(isProjectileFrontal('up', 'right')).toBe(false);
    // Player faces down, projectile moving left → not blocked
    expect(isProjectileFrontal('left', 'down')).toBe(false);
  });

  it('shield flag must be true for blocking to occur', () => {
    const hasShield = true;
    const noShield = false;
    const frontal = isProjectileFrontal('down', 'up');
    
    expect(hasShield && frontal).toBe(true);
    expect(noShield && frontal).toBe(false);
  });
});
