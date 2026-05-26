// Sprint 27: build-time grade switch.
//
// VITE_GRADE picks the content bank baked into the dist. One Netlify deploy
// per grade — no URL params, no runtime toggles, no per-profile field. The
// kid visits the URL their family was given; localStorage isolation falls
// out of the per-origin bookmark.
//
// Default unset = "k" (kindergarten — original Sprint 1-26 content).

export type Grade = "k" | "g1" | "g2" | "g3";

export const GRADE: Grade = (import.meta.env.VITE_GRADE as Grade) || "k";

// Block Math Room is a kindergarten concept-mastery activity, gated by the
// Jester (Sprint 21). Past K, kids don't need decomposition drilling, so the
// post-D2 Jester arming is suppressed. The Block Math Room and Jester code
// stay intact and testable for grade k via debugSpawnJester().
export const JESTER_ENABLED: boolean = GRADE === "k";
