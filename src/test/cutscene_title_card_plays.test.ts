import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen, cleanup, act } from '@testing-library/react';
import { createElement } from 'react';
import GameCanvas from '../components/GameCanvas';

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

// Regression suite for the cold-load title-card bug discovered in playtest:
// the kid hard-refreshed the page, the title screen rendered immediately,
// and the title-card video never appeared. Root cause: onError on the
// <video> element fired onComplete instantly on a transient blip, so the
// state machine flipped back to null before the video had a chance to
// render a single frame. The fix delays onComplete by 500ms on error AND
// stabilizes the play() effect so it doesn't re-run on every parent render.
describe('cutscene: title card on cold load', () => {
  it('on App mount, the cutscene state machine sets currentCutscene to title-card.mp4', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/cutscenes/title-card.mp4');
    cleanup();
  });

  it('Cutscene component renders the overlay covering the viewport before any user input', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    const overlay = screen.queryByTestId('cutscene-overlay');
    expect(overlay).not.toBeNull();
    cleanup();
  });

  it('title screen does NOT render until cutscene onComplete fires (Enter is swallowed while overlay is up)', () => {
    stubCanvasContext();
    render(createElement(GameCanvas));
    // Enter on the title screen would normally advance to the slot picker.
    // While the cutscene overlay is up, the keyboard handler short-circuits
    // and swallows the keypress, so the title screen stays gated.
    act(() => { fireEvent.keyDown(window, { key: 'Enter' }); });
    expect(screen.queryByTestId('cutscene-overlay')).not.toBeNull();
    // End the cutscene → overlay clears → title screen is now interactable.
    act(() => { fireEvent.ended(screen.getByTestId('cutscene-video')); });
    expect(screen.queryByTestId('cutscene-overlay')).toBeNull();
    cleanup();
  });
});
