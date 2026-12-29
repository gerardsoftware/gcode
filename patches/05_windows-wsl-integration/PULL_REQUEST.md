# feat(desktop): open WSL projects in Windows editors, Explorer and browser tabs

## Problem

A project can run in WSL while the editor and browser run on Windows. A Linux path alone does not tell a Windows application which distribution owns the file. A Windows service can also occupy the same port as the project’s development server.

## Change

Resolve paths against the running WSL distribution before launching an editor or Explorer. Keep the preferred editor per environment. Use the Windows browser host when it can reach the project safely, with a tunnel or the WSL browser available when direct access fails.

## Surfaces

- Web / desktop: Windows Electron handles native file dragging, path conversion, editor launches and local browser hosting. Browser-only clients retain their existing route.
- Mobile (`apps/mobile`): Windows shell integration requires the Windows Electron host.
- Nitro (`apps/mobile-nitro`): The same Windows host requirement applies.
- Shared logic in `client-runtime`: The guarded editor command tries the desktop adapter before the server fallback. Path selection still lives in web.
- Agents (MCP tool): Existing browser controls use the desktop browser channel. The patch adds no separate editor or clipboard tool.

## Scope

This patch groups several Windows workflows. Separate editor launching, file transfer and browser routing into focused proposals before asking upstream to review them.

## Verification

On Linux, 23 tests passed across `wslPaths.test.ts`, `editorPreferences.test.ts`, `DesktopWslEnvironment.test.ts` and `DesktopBrowserChannel.test.ts`. The UNC path selected the matching running distribution, and a denied editor launch left the saved preference intact.

Native Windows and WSL behavior remains unverified. Check exact Linux filenames ending in `:12`, cancellation of a file drag in a pop-out, and a Windows service listening on the project port. Capture matching before and after screenshots and record the drag and browser routing at 60 fps in MP4.

Audit and PR draft by GPT-6.3 Astra in Codex.
