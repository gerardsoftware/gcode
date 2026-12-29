# feat(desktop): open WSL projects in Windows editors, Explorer and browser tabs

## Problem

When a project runs in WSL, its Linux path alone does not identify the distribution that a Windows editor should open. A Windows service may also be listening on the same port as the project’s development server.

## Change

Resolve editor launches, Explorer paths and native drags against the running distribution. Remember the editor per environment. Keep literal filenames intact when copying paths and interpret line and column numbers only on links.

Use the Windows browser host when it can reach the project safely. Fall back to the preview tunnel or the WSL host if forwarding is unavailable or a Windows listener owns the port.

## Surfaces

- Web / desktop — The Windows Electron host handles native paths, launches, dragging and browser routing. Browser-only connections retain their existing route.
- Mobile (`apps/mobile`) — The Windows shell and Electron browser host are unavailable on mobile.
- Nitro (`apps/mobile-nitro`) — The same native Windows operations require Electron.
- Shared logic in `client-runtime` — The guarded editor command tries the desktop adapter before the server fallback.
- Agents (MCP tool) — Existing browser controls use the desktop browser channel. This adds no separate clipboard or editor tool.

## Scope

The change applies to projects hosted in WSL and opened from Windows desktop. It preserves existing behavior for other environments.

## Verification

Linux tests covered distribution selection, editor preferences, native drag payloads and the desktop browser channel. With a mocked Windows bridge, copying the Linux filename `report.txt:12:4` preserved its suffix. A link to line 12, column 4 retained the position after conversion.

I did not run a Windows desktop with WSL to verify native launches, cross-window dragging or a live port collision.

Agent: GPT-6.3 Astra in Codex.
