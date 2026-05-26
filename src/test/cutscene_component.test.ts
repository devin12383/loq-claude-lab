import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, screen, cleanup, act } from '@testing-library/react';
import { createElement } from 'react';
import Cutscene from '../Cutscene';

describe('Cutscene component', () => {
  it('renders a <video> element with src resolved to /cutscenes/<filename>', () => {
    render(createElement(Cutscene, { src: 'test.mp4', onComplete: () => {} }));
    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    expect(video.tagName).toBe('VIDEO');
    expect(video.getAttribute('src')).toBe('/cutscenes/test.mp4');
    cleanup();
  });

  it('does not render any control UI', () => {
    render(createElement(Cutscene, { src: 'test.mp4', onComplete: () => {} }));
    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    // HTML5 controls attribute is absent → no skip / pause / scrub UI.
    expect(video.hasAttribute('controls')).toBe(false);
    cleanup();
  });

  it('fires onComplete when the video ends', () => {
    const onComplete = vi.fn();
    render(createElement(Cutscene, { src: 'test.mp4', onComplete }));
    const video = screen.getByTestId('cutscene-video');
    fireEvent.ended(video);
    expect(onComplete).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('fires onComplete after a 500ms grace window when the video errors so the game never gets stuck', () => {
    vi.useFakeTimers();
    try {
      const onComplete = vi.fn();
      render(createElement(Cutscene, { src: 'missing.mp4', onComplete }));
      const video = screen.getByTestId('cutscene-video');
      fireEvent.error(video);
      expect(onComplete).not.toHaveBeenCalled();
      act(() => { vi.advanceTimersByTime(500); });
      expect(onComplete).toHaveBeenCalledTimes(1);
      cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('autoPlay attribute is set so the cutscene starts without user input', () => {
    render(createElement(Cutscene, { src: 'test.mp4', onComplete: () => {} }));
    const video = screen.getByTestId('cutscene-video') as HTMLVideoElement;
    expect(video.autoplay).toBe(true);
    cleanup();
  });
});
