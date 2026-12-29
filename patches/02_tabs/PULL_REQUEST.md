# feat(web): move workspace tabs between the main, bottom and side panels

## Problem

Switching from a file to a terminal or browser in the same panel hides the file. Comparing two views requires repeatedly switching back and forth.

## Change

Give each panel its own tabs and selection. Use **Split down** or **Split right** to open a panel, then drag a tab into it or choose **Move to**. Closing and reopening a tab restores it in the same panel. Browser commands find the panel that owns the browser.

## Surfaces

- Web / desktop — Tab bars, menus, the command palette and keyboard shortcuts use the same panel selection.
- Mobile (`apps/mobile`) — The mobile client has no split tab bars or panel placement commands.
- Nitro (`apps/mobile-nitro`) — The Nitro client also lacks split tab bars and panel placement commands.
- Shared logic in `client-runtime` — Panel placement and restoration live in the web layout store. The shared session model is unchanged.
- Agents (MCP tool) — Browser previews opened by an agent reuse their panel. Moving a tab changes the local layout only.

## Scope

This changes how the workspace arranges existing views. It leaves the global font and provider sessions unchanged.

## Verification

In Chromium, I split the workspace below the editor and dragged `colors.ts` into the bottom panel. I closed the tab and pressed Ctrl+Shift+T. It reopened below `README.md`, which stayed visible in the main panel.

Store and shortcut tests covered moves between all three panels, browser visibility, and restoring saved selections. I did not test dragging across displays on macOS.

Agent: GPT-6.3 Astra in Codex.
