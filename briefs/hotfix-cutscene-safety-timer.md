# Hotfix — cutscene safety timer cuts every video at 5 seconds

CRITICAL — VERIFY WORKING DIRECTORY FIRST:
Run pwd / Get-Location. If not C:\dev-local\legend-open-quest, STOP and report.

Branch off `cutscene-fixes-and-flow`. New branch: `hotfix-cutscene-safety-timer`. Single-item brief, single commit. Run npm test, npx tsc --noEmit, npm run build before merging.

## The bug (verified in code at src/Cutscene.tsx line 61)

```ts
const safety = window.setTimeout(fireOnce, 5000);
return () => { window.clearTimeout(safety); };
```

This safety timer fires `fireOnce` after 5 seconds REGARDLESS of whether the video is actively playing. The intent (per the comment) was "fail-safe if video never starts." But as written, it fires unconditionally — including for videos longer than 5 seconds that are playing perfectly.

PLAYTEST EVIDENCE: kid loaded the game, saw the intro cutscene get cut off after ~6 seconds, but the new intro video is much longer. Console logs confirmed:

```
[Cutscene] onPlay (title-card.mp4)
[Cutscene] onCanPlay (title-card.mp4)
```

…video plays normally, then 5 seconds later fireOnce executes from the safety timer and kills it.

## The fix

The safety timer should ONLY fire if the video never reaches a playing state. Once `onCanPlay` or `onPlay` fires, cancel the safety timer — let `onEnded` and `onError` be the only legitimate completion paths.

Restructure the safety logic in src/Cutscene.tsx:

1. Set the safety timer for 5 seconds as before.
2. In the `onCanPlay` and `onPlay` handlers, ALSO clear the safety timer. Once the video proves it can play, the safety net is no longer needed.
3. The 500ms post-error completion delay (lines 52 and 95) stays as-is — those handle real failure.

Pseudocode change:

```ts
// At top of useEffect:
let safetyTimer: number | undefined;

// After tryPlay:
safetyTimer = window.setTimeout(fireOnce, 5000);

// In handlers (onCanPlay, onPlay):
const clearSafety = () => {
  if (safetyTimer !== undefined) {
    window.clearTimeout(safetyTimer);
    safetyTimer = undefined;
  }
};

// onCanPlay → clearSafety()
// onPlay → clearSafety()
// onEnded → clearSafety() + fireOnce()
```

The safety only triggers if 5 seconds pass with NEITHER onCanPlay nor onPlay firing — which is the actual "video is broken" scenario.

## Tests

Add to existing cutscene_component.test.ts (or create cutscene_safety_timer.test.ts):
- video that fires onCanPlay within 5s does NOT get cut off by safety timer
- video that NEVER fires onCanPlay (simulated) DOES get fireOnce called by safety after 5s
- video that fires onCanPlay then plays for 30 seconds completes naturally on onEnded
- safety timer is cleared on component unmount (existing behavior preserved)

Existing tests must still pass — verify the 5s-no-events fail-safe is preserved.

## Commit message

"Hotfix: cutscene safety timer only fires when video fails to start (was cutting all videos at 5s)"

DO NOT push or merge. User playtests, then merges.

## Manual playtest checklist (in commit message)

- Cold load → title card video plays for ~6 seconds → ends naturally → title screen
- Click New Game → save-slot picker → empty slot → profile setup → intro cutscene plays full ~30s → ends naturally → game starts
- Continue → no cutscene (existing behavior)
- Each dungeon-item cutscene plays its full duration before game resumes
