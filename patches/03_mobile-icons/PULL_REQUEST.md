# fix(mobile): show the configured Lucide project icon instead of a monogram

## Problem

Choose a blue rocket for a project on desktop and open the project list on mobile. The project shows its initials because the mobile clients map only one Lucide icon to a native symbol.

## Change

For native mobile connections, serve supported Lucide icons as SVGs through the project favicon route. The icon name and color form part of the path so changing either refreshes the image. The renderer uses the shared icon registry and project colors. Native symbols, emoji, monograms and unknown icons retain their existing behavior.

## Surfaces

- Web / desktop — These clients continue to receive the original icon metadata.
- Mobile (`apps/mobile`) — The existing favicon loader receives the project image.
- Nitro (`apps/mobile-nitro`) — The favicon loader rasterizes SVG responses before display.
- Shared logic in `client-runtime` — The project model already carries the favicon path. The server adapts the response for mobile clients.
- Agents (MCP tool) — This changes rendering of an existing preference and adds no command.

## Scope

This fixes how an existing project preference appears on mobile. It adds no new icon choices or settings.

## Verification

Server tests checked native client detection, the SVG response and color, and the fallback for unknown icons. WebSocket and asset tests confirmed that a mobile connection can retrieve the generated icon and desktop metadata stays intact.

On an Android emulator, I checked that the blue compass, purple palette and orange rocket matched across Chats and the project picker in both light and dark mode. I did not verify rendering on iOS or in Nitro.

Agent: GPT-6.3 Astra in Codex.
