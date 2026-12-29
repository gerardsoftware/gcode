# feat(web): move workspace tabs between the main, bottom and side panels

## Problem

Switching between a file, terminal and browser in one panel hides the view needed for comparison. A user reading a diff may want to keep the terminal visible while switching files.

## Change

Give each panel its own active tab. Open a panel from the tab bar, then drag a tab or choose **Move to** to relocate it. Opening an existing view from another panel moves it there without creating a second copy.

## Surfaces

- Web / desktop: The tab bar, tab menu and command palette expose panel placement. Dragging also works across tab bars.
- Mobile (`apps/mobile`): Panel placement and the corresponding commands are missing.
- Nitro (`apps/mobile-nitro`): Panel placement and the corresponding commands are missing.
- Shared logic in `client-runtime`: Placement and restoration still live in the web panel store. Reusable state rules need to move into the shared runtime.
- Agents (MCP tool): Placement affects the local layout. It does not create a new server command.

## Scope

This changes the workspace layout. T3 Code excludes outside UI overhauls. A smaller proposal needs a maintainer request and should leave the unrelated global font change out.

## Verification

All 53 tests in `rightPanelStore.test.ts` passed. They confirmed that moving tabs preserves each panel’s selection and that a reopened tab returns to its original panel.

The browser toggle still checks the side panel alone. Verify it in all three panels, along with tab clicks on a second macOS display and terminal visibility behind a maximized panel. Capture before and after screenshots and a 60 fps MP4 showing a split, a drag and a close.

Audit and PR draft by GPT-6.3 Astra in Codex.
