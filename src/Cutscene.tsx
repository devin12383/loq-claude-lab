import { useEffect, useRef } from 'react';

export interface CutsceneProps {
  src: string;
  onComplete: () => void;
}

// Generic fullscreen cutscene player. ONE component handles every cutscene —
// see src/cutsceneTriggers.ts for the registry that decides WHICH cutscene
// fires WHEN. The kid cannot skip; the only exit is onEnded (or onError, which
// fires onComplete after a brief delay so the game never gets stuck behind a
// missing video, but slowly enough that a transient blip doesn't strobe past
// the kid invisibly).
//
// Autoplay: tries unmuted first; if the browser's autoplay policy blocks
// (e.g., the very first cutscene on a cold load with no prior user gesture),
// falls back to muted, which all browsers allow. Subsequent cutscenes after
// any user input typically succeed unmuted.
//
// onComplete is captured into a ref so the play/safety effect doesn't re-run
// on every parent render. Otherwise the parent (GameCanvas) creating a new
// arrow function each tick would re-trigger v.muted=false → v.play() in the
// middle of an already-playing cutscene.
export default function Cutscene({ src, onComplete }: CutsceneProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);
  // Safety-timer id lives in a ref so the JSX media-event handlers can clear
  // it. Originally the timer was a local in the play() useEffect, which meant
  // it fired unconditionally after 5s — including for videos that were
  // already playing perfectly. Playtest reported every cutscene cut at ~5s.
  // Now: the timer is the fail-safe ONLY for videos that never reach a
  // playing state (silently-stalled load, unsupported codec, etc.). The
  // first onCanPlay/onPlay tears it down.
  const safetyTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);

  // Single-fire guard: any of {onEnded, onError-after-delay, 5s safety,
  // double-rejected play()} could call onComplete; only the first wins.
  const fireOnce = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  };

  const clearSafety = () => {
    if (safetyTimerRef.current !== undefined) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = undefined;
    }
  };

  useEffect(() => {
    completedRef.current = false;
    const v = videoRef.current;
    if (!v) return;
    console.log(`[Cutscene] mounted, src=${src}`);
    v.muted = false;
    const tryPlay = v.play();
    if (tryPlay && typeof tryPlay.catch === 'function') {
      tryPlay.catch((err: unknown) => {
        console.log(`[Cutscene] unmuted play() rejected (${(err as Error)?.name ?? 'unknown'}), retrying muted`);
        v.muted = true;
        v.play().catch((err2: unknown) => {
          console.warn(`[Cutscene] muted play() also rejected (${(err2 as Error)?.name ?? 'unknown'}), giving up after 500ms`);
          window.setTimeout(fireOnce, 500);
        });
      });
    }
    // Safety net for the worst case where neither 'ended' nor 'error' ever
    // fires AND the video never reaches a playing state (e.g., a hung
    // network request, an unsupported codec that silently stalls). 5s is
    // the spec's threshold for "the game should not be stuck behind a
    // missing video." Cleared by unmount, by the next src change, or — most
    // importantly — by the first onCanPlay/onPlay event proving the video
    // actually loaded. See clearSafety in the JSX handlers below.
    safetyTimerRef.current = window.setTimeout(fireOnce, 5000);
    return clearSafety;
    // Intentionally only [src]: onComplete is read through onCompleteRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return (
    <div
      data-testid="cutscene-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: '#000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <video
        ref={videoRef}
        data-testid="cutscene-video"
        src={`/cutscenes/${src}`}
        autoPlay
        playsInline
        onCanPlay={() => {
          console.log(`[Cutscene] onCanPlay (${src})`);
          // Video has loaded enough to start playing — tear down the
          // 5s fail-safe so it doesn't cut a long cutscene off mid-play.
          clearSafety();
        }}
        onPlay={() => {
          console.log(`[Cutscene] onPlay (${src})`);
          clearSafety();
        }}
        onEnded={() => {
          console.log(`[Cutscene] onEnded (${src}), calling onComplete`);
          clearSafety();
          fireOnce();
        }}
        onError={(e) => {
          const mediaErr = (e.currentTarget as HTMLVideoElement).error;
          console.warn(`[Cutscene] onError (${src}): code=${mediaErr?.code ?? '?'} msg=${mediaErr?.message ?? '?'} — completing in 500ms`);
          clearSafety();
          window.setTimeout(fireOnce, 500);
        }}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          background: '#000',
        }}
      />
    </div>
  );
}
