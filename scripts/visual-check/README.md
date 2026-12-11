# Visual check tooling (dev only)

Headless Chrome, driven over the DevTools protocol, against the local dev server
(`npm run dev`, http://localhost:3000). Uses a throwaway profile in `./profile`, so it never
touches the real browser's saved Applications data. Output PNGs land in `./out` (2x scale).

Why this exists: the Claude desktop in-app browser pane is ~300px wide, so emulated desktop
screenshots render too small to review. This produces real 1440/1024/375px captures.

- `node scripts/visual-check/capture-opportunities.mjs` — feed default, selected role Overview,
  selected role Aora tab (opens Granola/Synthesia/Motorway first so Fit shows cached analyses).
- `node scripts/visual-check/capture-workspace.mjs <width> <height> <interested|opened|applied>` —
  seeds a Granola record in the throwaway profile and captures the Application Workspace.
- `node scripts/visual-check/functional-check.mjs` — clicks through tabs, filter panel, save,
  interested, and the full continue → opened → Not yet → applied → reload → undo flow.

Note: opening a role that hasn't been analysed triggers a real (paid) OpenAI analysis.
Granola, Synthesia, Motorway, Monzo (Lead PD Growth) and Palantir are usually cached server-side
while the dev server stays up.
