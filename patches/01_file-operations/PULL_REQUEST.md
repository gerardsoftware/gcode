# feat(files): create, rename, move and delete workspace entries from the file tree

## Problem

The Files panel lets you edit an existing file, but creating a sibling or moving a folder requires another tool. A local file manager may have no access to a remote workspace.

## Change

Add file and folder actions to the tree. A nested path creates any missing parents. The workspace host checks permissions and rejects moves that would overwrite an existing entry, even if another process creates the destination during the move.

On web and desktop, block changes to a file or folder while it contains unsaved edits. Renaming the selected file updates its tab. Deleting it returns the tab to the file tree.

## Surfaces

- Web / desktop — The Files panel exposes actions according to the connection’s permissions.
- Mobile (`apps/mobile`) — Use the Files toolbar to create entries and the menu beside a row to rename, move or delete it. Deletion requires confirmation.
- Nitro (`apps/mobile-nitro`) — The browser and inspector offer the same operations, including for search results.
- Shared logic in `client-runtime` — Both mobile clients share menu eligibility, confirmation prompts and guarded project commands. The host enforces workspace boundaries.
- Agents (MCP tool) — The workspace service implements the operations. There are no corresponding MCP tools yet.

## Scope

This adds file management within the current workspace. It does not grant access outside the workspace or change the connection’s permissions.

## Verification

In Chromium, I created `src/ui/card.ts` and renamed it to `src/ui/tile.ts`. Only the renamed tab remained. Deleting a folder containing the selected file returned the panel to the tree.

On Linux, a regression test created the destination just before the move. Both files retained their original contents. Tests also covered unsaved edits in descendants. I did not run the native macOS or Windows rename paths.

Mobile tests covered command permissions, cancellation and the destination returned by the workspace host. On an Android emulator, I used **Rename or move** on `colors.ts` and entered `src/palette.ts`. I verified the new path in the tree and on the workspace host. I did not test the menus on iOS or in Nitro.

Agent: GPT-6.3 Astra in Codex.
