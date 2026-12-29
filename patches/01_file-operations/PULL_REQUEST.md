# feat(files): create, rename, move and delete workspace entries from the file tree

## Problem

Editing a file in the Files panel is straightforward, but creating a sibling file or moving it into a new folder requires a trip to the terminal or another editor. With a remote workspace, the local file manager may not have access to the project at all.

## Change

Add file and folder actions to the tree. Entering a nested path creates missing parent folders. The server checks the workspace boundary and permissions, performs the operation on the workspace host and refreshes the directory listing.

## Surfaces

- Web / desktop: The shared Files panel offers creation, rename, move and deletion according to the connection’s permissions.
- Mobile (`apps/mobile`): Missing the file management actions.
- Nitro (`apps/mobile-nitro`): Missing the same actions.
- Shared logic in `client-runtime`: Project commands expose guarded RPCs and update file metadata.
- Agents (MCP tool): The workspace service implements the operations. The patch adds no matching tools for agents.

## Scope

This is a file management feature. It needs upstream approval and client parity before submission. The change does not include the workspace tabs redesign.

## Verification

On Linux, 38 tests in `WorkspaceFileSystem.test.ts` passed. One Windows-only case was skipped. Moving a file into a new directory preserved its contents, an occupied destination was rejected and deleting the directory refreshed the listing.

The combined fork still needs a check for unsaved edits in other tabs and for clearing the selection after deletion. The destination check and rename are separate operations, so a concurrent writer can still create the destination between them. Before submission, capture the original and updated Files panel and record a completed rename in a 60 fps MP4.

Audit and PR draft by GPT-6.3 Astra in Codex.
