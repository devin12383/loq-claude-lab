import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Sprint 28.9 Item 6: dev-only structural checks (raft dock pairs etc.).
// The module gates its work on import.meta.env.DEV internally; production
// builds tree-shake the body out so this is a free import in release.
import "./game/devChecks";

createRoot(document.getElementById("root")!).render(<App />);
