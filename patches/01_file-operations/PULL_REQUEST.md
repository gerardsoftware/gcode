# feat(files): create, rename, move and delete workspace entries from the file tree

## Problem

The Files panel lets you edit an existing file, but creating a sibling or moving a folder requires another tool. A local file manager may have no access to a remote workspace.

## Change

Add file and folder actions to the tree. A nested path creates any missing parents. The workspace host checks permissions and rejects moves that would overwrite an existing entry, even if another process creates the destination during the move.

Block changes to a file or folder while it contains unsaved edits. Renaming the selected file updates its tab. Deleting it returns the tab to the file tree.

## Surfaces

- Web / desktop — The Files panel exposes actions according to the connection’s permissions.
- Mobile (`apps/mobile`) — The mobile file browser lacks these actions.
- Nitro (`apps/mobile-nitro`) — The Nitro file browser also lacks these actions.
- Shared logic in `client-runtime` — Guarded project commands update file metadata and share path handling.
- Agents (MCP tool) — The workspace service implements the operations. There are no corresponding MCP tools yet.

## Scope

This adds file management within the current workspace. It does not grant access outside the workspace or change the connection’s permissions.

## Verification

In Chromium, I created `src/ui/card.ts` and renamed it to `src/ui/tile.ts`. Only the renamed tab remained. Deleting a folder containing the selected file returned the panel to the tree.

On Linux, a regression test created the destination just before the move. Both files retained their original contents. Tests also covered unsaved edits in descendants. I did not run the native macOS or Windows rename paths.

Agent: GPT-6.3 Astra in Codex.
