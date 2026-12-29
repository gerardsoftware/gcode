# feat(workspace): move workspace tabs between the main, bottom and side panels

## Problem

Switching from a file to a terminal or browser in the same panel hides the file. Comparing two views requires repeatedly switching back and forth.

## Change

Give each panel its own tabs and selection. Use **Split down** or **Split right** to open a panel, then drag a tab into it or choose **Move to**. Closing and reopening a tab restores it in the same panel. Browser commands find the panel that owns the browser.

## Surfaces

- Web / desktop — Tab bars, menus, the command palette and keyboard shortcuts use the same panel selection.
- Mobile (`apps/mobile`) — Open a file or tool in a thread. Use the tab menu to move, close or reopen it. The side panel opens as a sheet on compact screens.
- Nitro (`apps/mobile-nitro`) — Use the panel tabs or the command palette to switch views. Both mobile clients support hardware keyboard shortcuts.
- Shared logic in `client-runtime` — Both mobile clients share panel selection, tab history and keyboard commands. Moving or deleting a file updates open and recently closed tabs. Web and desktop keep their existing layout store.
- Agents (MCP tool) — Browser previews opened by an agent reuse their panel. Moving a tab changes the local layout only.

## Scope

This changes how the workspace arranges existing views. It leaves the global font and provider sessions unchanged.

## Verification

In Chromium, I split the workspace below the editor and dragged `colors.ts` into the bottom panel. I closed the tab and pressed Ctrl+Shift+T. It reopened below `README.md`, which stayed visible in the main panel.

Store and shortcut tests covered moves between all three panels, browser visibility, and restoring saved selections. I did not test dragging across displays on macOS.

Mobile tests covered moving and reopening tabs, cycling through chat and open tabs, and updating file paths after a folder move or deletion.

On an Android emulator, I moved `colors.ts` below the chat, closed it and chose **Reopen closed tab**. The file reopened in the bottom panel. I repeated the close and reopen steps with Ctrl+W and Ctrl+Alt+T. I did not test the layout or shortcuts on iOS or in Nitro.

Agent: GPT-6.3 Astra in Codex.
