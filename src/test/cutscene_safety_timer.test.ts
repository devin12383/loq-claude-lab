import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, screen, cleanup, act } from '@testing-library/react';
import { createElement } from 'react';
import Cutscene from '../Cutscene';

// Regression suite for the playtest hotfix where the 5-second safety net
// was firing fireOnce unconditionally, cutting every cutscene off at ~5s
// even when the video was playing perfectly. The safety must ONLY fire
// when the video never reaches a playing state. Once onCanPlay or onPlay
// fires, the safety net is torn down and only onEnded / onError can
// complete the cutscene.
describe('cutscene safety timer', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); cleanup(); });

  it('a video that fires onCanPlay within 5s is NOT cut off by the safety timer', () => {
    const onComplete = vi.fn();
    render(createElement(Cutscene, { src: 'long-video.mp4', onComplete }));
    const video = screen.getByTestId('cutscene-video');
    // Video has loaded enough to start playing.
    act(() => { fireEvent.canPlay(video); });
    // Once the video proves it can play, the safety net is dropped.
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('a video that fires onCanPlay then plays 30 seconds completes naturally on onEnded (not by the safety net)', () => {
    const onComplete = vi.fn();
    render(createElement(Cutscene, { src: 'long-video.mp4', onComplete }));
    const video = screen.getByTestId('cutscene-video');
    act(() => { fireEvent.canPlay(video); });
    // 30 seconds of playback — well past the original 5s safety window.
    act(() => { vi.advanceTimersByTime(30000); });
    expect(onComplete).not.toHaveBeenCalled();
    // Natural completion when the video reaches its end.
    act(() => { fireEvent.ended(video); });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('onPlay alone (without a preceding onCanPlay) is enough to clear the safety net', () => {
    const onComplete = vi.fn();
    render(createElement(Cutscene, { src: 'video.mp4', onComplete }));
    const video = screen.getByTestId('cutscene-video');
    act(() => { fireEvent.play(video); });
    act(() => { vi.advanceTimersByTime(10000); });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('a video that NEVER fires onCanPlay/onPlay still gets onComplete from the 5s safety net (regression guard for the original fail-safe)', () => {
    const onComplete = vi.fn();
    render(createElement(Cutscene, { src: 'silently-stalled.mp4', onComplete }));
    // No canplay, no play, no ended, no error — simulate a hang.
    expect(onComplete).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('safety timer is cleared on component unmount (no late onComplete after the component is gone)', () => {
    const onComplete = vi.fn();
    const { unmount } = render(createElement(Cutscene, { src: 'video.mp4', onComplete }));
    unmount();
    act(() => { vi.advanceTimersByTime(10000); });
    expect(onComplete).not.toHaveBeenCalled();
  });
});
