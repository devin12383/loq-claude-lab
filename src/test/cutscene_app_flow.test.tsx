import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, fireEvent, screen, cleanup, act } from '@testing-library/react';
import { createElement } from 'react';
import GameCanvas from '../components/GameCanvas';
import { createProfileWithName } from '../game/save';

beforeEach(() => {
  localStorage.clear();
});

// Stub canvas.getContext for jsdom (returns a no-op 2D context shim) so the
// game loop's renderer can run without throwing on a null context.
function stubCanvasContext() {
  const noop = () => {};
  const ctxShim = new Proxy({}, {
    get(_, prop) {
      if (prop === 'canvas') return null;
      if (prop === 'createImageData' || prop === 'getImageData') {
        return () => ({ data: new Uint8ClampedArray(4) });
      }
      if (prop === 'measureText') return () => ({ width: 0 });
      return noop;
    },
  });
  HTMLCanvasElement.prototype.getContext = function () { return ctxShim as unknown as CanvasRenderingContext2D; } as never;
}

describe('cutscene app flow', () => {
  it('cold mount renders the title-card cutscene over the game canvas', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/cutscenes/title-card.mp4');
    cleanup();
  });

  it('after title-card ends the overlay disappears (game becomes interactable)', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    const video = screen.getByTestId('cutscene-video');
    act(() => { fireEvent.ended(video); });
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    cleanup();
  });

  it('does NOT re-fire any cutscene after the title-card has played out', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    const video = screen.getByTestId('cutscene-video');
    act(() => { fireEvent.ended(video); });
    // No further cutscene should appear without a New Game trigger.
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    cleanup();
  });

  it('an unrecoverable video error (e.g., missing file) clears the overlay after the 500ms grace window', () => {
    vi.useFakeTimers();
    try {
      stubCanvasContext();
      render(createElement(GameCanvas));
      const video = screen.getByTestId('cutscene-video');
      act(() => { fireEvent.error(video); });
      // Still on screen during the grace window.
      expect(screen.queryByTestId('cutscene-overlay')).not.toBeNull();
      act(() => { vi.advanceTimersByTime(500); });
      expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
      cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('walking through New Game (no existing save) fires the intro cutscene', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    // Cold-load title-card plays first; end it so the keyboard handler
    // unblocks and the title-screen flow is reachable.
    act(() => { fireEvent.ended(screen.getByTestId('cutscene-video')); });
    // Title → slot picker (any non-modifier key advances).
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    // Slot picker → name entry (slot 0 is empty, no save → name entry path).
    act(() => { fireEvent.keyDown(window, { key: '1' }); });
    // Name entry → submitName (empty buffer falls back to "PLAYER 1").
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });

    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/cutscenes/intro-cutscene.mp4');
    cleanup();
  });

  it('Continue (slot has a save) does NOT fire any cutscene', () => {
    stubCanvasContext();
    // Pre-seed a save in slot 0 so the slot-picker takes the Continue path.
    createProfileWithName(0, 'TEST', {
      health: 8, maxHealth: 8,
      rupees: 0, keys: 0, bombs: 0,
      hasSword: false, hasFireSword: false,
      hasBoomerang: true, hasIceBoomerang: false, hasMediumIceBoomerang: false,
      hasShield: true, hasUpgradedShield: false, hasShieldUpgrade: false,
      hasRedKey: false, hasBlueRing: false,
      hasBow: false, arrows: 0,
      arrowBurstCount: 0, arrowBurstCooldownEnd: 0,
      seenPushHint: false, seenBombHint: false, seenArrowCooldownHint: false,
      hasRaft: false, fireSwordTaken: false, bowTaken: false, raftTaken: false,
      triforcePieces: [false, false, false, false, false, false, false, false, false],
      knowsNumberBonds: false, knowsSpelling: false, spelledWords: [],
      shieldDurability: 99, shieldMaxDurability: 99,
      selectedItem: 'boomerang',
      collectedItems: {}, deadEnemies: {}, unlockedDoors: {}, npcGiven: {},
    });
    render(createElement(GameCanvas));
    // End the cold-load title-card.
    act(() => { fireEvent.ended(screen.getByTestId('cutscene-video')); });
    // Title → slot picker.
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    // Slot picker → playing (slot 0 has save → Continue path, no name entry).
    act(() => { fireEvent.keyDown(window, { key: '1' }); });
    // After Continue, no cutscene overlay should be on screen.
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    cleanup();
  });
});
