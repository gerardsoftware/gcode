# fix(mobile): show the configured Lucide project icon instead of a monogram

## Problem

Choose a blue rocket for a project on desktop and open the same project list on mobile. The mobile clients only map one Lucide name to a native symbol, so the rocket falls back to the project’s initials.

## Change

For recognized mobile connections, the server sends a rendered PNG through the existing favicon path. The path includes the icon name and color so changing either selects a new image. Native symbols, emoji, monograms and existing favicon fallbacks keep their current behavior.

## Surfaces

- Web / desktop: Browser and Electron connections keep the original icon metadata.
- Mobile (`apps/mobile`): The existing favicon loader can display the generated image.
- Nitro (`apps/mobile-nitro`): The same favicon route serves PNGs. Device verification of connection detection is still needed.
- Shared logic in `client-runtime`: The project model already carries a favicon path. The server adapts the response and shares the icon lookup with web through `packages/shared`.
- Agents (MCP tool): Rendering an existing project preference adds no user command.

## Scope

This fixes a visible mismatch for an existing preference. The server renderer and asset changes make this larger than a trivial display fix. Link a reproduction issue and evaluate using the existing mobile image support before submission.

## Verification

All four tests in `MobileProjectIcon.test.ts` passed. A blue rocket produced a transparent 96 × 96 PNG. The native scratch symbol, unknown names and existing fallback images retained their original metadata. The isolated patch also merges cleanly with upstream commit `9a3ba77954` in a three-way merge.

Before submission, capture the same project before and after on both mobile clients. Check that changing the icon color refreshes the image and that removing the override restores the fallback.

Audit and PR draft by GPT-6.3 Astra in Codex.
