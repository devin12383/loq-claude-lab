import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { createElement } from 'react';
import Cutscene from '../Cutscene';
import GameCanvas from '../components/GameCanvas';
import * as audio from '../game/audio';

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

describe('cutscene error handling', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); cleanup(); });

  it('a video that never fires ended/error still completes within 5 seconds', () => {
    const onComplete = vi.fn();
    render(createElement(Cutscene, { src: 'definitely-missing.mp4', onComplete }));
    // No 'ended' / 'error' events fired — simulate a hung load.
    expect(onComplete).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('a 404 / load error fires onComplete after a 500ms grace window (so a transient blip does not strobe past the kid invisibly)', () => {
    const onComplete = vi.fn();
    render(createElement(Cutscene, { src: 'missing.mp4', onComplete }));
    act(() => { fireEvent.error(screen.getByTestId('cutscene-video')); });
    // Not yet — the grace window is 500ms.
    expect(onComplete).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(500); });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('rendering Cutscene with a clearly-invalid src does not throw', () => {
    expect(() => {
      render(createElement(Cutscene, { src: 'this-file-does-not-exist.mp4', onComplete: () => {} }));
    }).not.toThrow();
  });
});

describe('cutscene audio coordination', () => {
  beforeEach(() => { localStorage.clear(); });
  afterEach(() => { vi.restoreAllMocks(); cleanup(); });

  it('on mount with a pending title-card the audio module stopMusic is called when the cutscene clears (so the engine can pick the right track)', () => {
    stubCanvasContext();
    const stopSpy = vi.spyOn(audio, 'stopMusic');
    render(createElement(GameCanvas));
    // Title card is up. End it.
    act(() => { fireEvent.ended(screen.getByTestId('cutscene-video')); });
    // The onComplete handler stops the music so the engine's per-frame
    // startMusic dispatch can pick the right track on the next tick.
    expect(stopSpy).toHaveBeenCalled();
  });
});
