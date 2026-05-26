import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen, cleanup, act } from '@testing-library/react';
import { createElement } from 'react';
import GameCanvas from '../components/GameCanvas';
import { createProfileWithName, type SaveData } from '../game/save';

beforeEach(() => {
  localStorage.clear();
});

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

function freshSaveData(): SaveData {
  return {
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
  };
}

// Helper: end the cold-load title-card cutscene so the title screen is
// reachable. Every test-case below starts with a hard-mount of GameCanvas,
// which always plays the title-card first.
function endTitleCard() {
  act(() => { fireEvent.ended(screen.getByTestId('cutscene-video')); });
}

// Regression suite for the intro-cutscene timing bug discovered in playtest:
// the kid clicked New Game and the intro played BEFORE the slot/profile
// setup screen, then played AGAIN after profile setup completed. Per design
// the intro must fire ONCE, AFTER profile setup, on a FRESH save slot only.
// The fix lives in submitName: snapshot hasSaveInSlot(slot) BEFORE writing
// the profile, only fire the cutscene when isFreshSlot is true.
describe('cutscene: intro fires once, after profile setup, on fresh slot only', () => {
  it('full New Game flow: title → slot picker → empty slot → name entry → submit → intro plays', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    endTitleCard();
    // title → slot picker (any non-modifier key advances).
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    // slot picker → name_entry (slot 1 is empty → name entry path).
    act(() => { fireEvent.keyDown(window, { key: '1' }); });
    // name_entry → submitName (empty buffer falls back to "PLAYER 1").
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/cutscenes/intro-cutscene.mp4');
    cleanup();
  });

  it('NO cutscene fires between New Game click and profile-setup completion', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    endTitleCard();
    // title → slot picker.
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    // slot picker → name entry (empty slot).
    act(() => { fireEvent.keyDown(window, { key: '1' }); });
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    // Type a couple of letters in the name buffer — still no cutscene.
    act(() => { fireEvent.keyDown(window, { key: 'a' }); });
    act(() => { fireEvent.keyDown(window, { key: 'b' }); });
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    // Submit → NOW the intro fires.
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/cutscenes/intro-cutscene.mp4');
    cleanup();
  });

  it('Continue (slot 0 has a save) → loads save → NO cutscene', () => {
    stubCanvasContext();
    createProfileWithName(0, 'TEST', freshSaveData());
    render(createElement(GameCanvas));
    endTitleCard();
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    // Slot 0 is filled → Continue path → no name entry, no cutscene.
    act(() => { fireEvent.keyDown(window, { key: '1' }); });
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    cleanup();
  });

  it('save-slot picker → pick FILLED slot 2 directly → game resumes → NO cutscene', () => {
    stubCanvasContext();
    createProfileWithName(1, 'PLAYER B', freshSaveData());
    render(createElement(GameCanvas));
    endTitleCard();
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    // Slot 2 (1-indexed → '2' key) has a save → Continue path → no cutscene.
    act(() => { fireEvent.keyDown(window, { key: '2' }); });
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    cleanup();
  });
});
