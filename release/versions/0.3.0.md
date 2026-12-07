#### Unify G Code State and Settings Under `~/.t3/gcode/`

G Code now mirrors `~/.t3/` under `~/.t3/gcode/` for its runtimes, macOS desktop credentials, and settings overrides (`desktop-settings.json`, `client-settings.json`, and `settings.json`). Settings readers deep-merge G Code overrides on top of stock T3 Code settings, and writers keep fork-owned and overridden keys in `~/.t3/gcode/` so stock T3 Code settings stay clean.

#### Introduce G Code on `main`

The README on `main` now opens with a screenshot of G Code, lists its features, and explains how to install it. The contributing guide, agent instructions, and changelog live on `main`.

#### G Code Downloads and Updates

G Code now downloads installers and updates from the `gerardsoftware/gcode` repository.

#### Show Lucide Project Icons in the T3 Code Mobile App

The T3 Code mobile app now shows the Lucide icon you chose for a project when it connects to a G Code server. Before, it showed the project's initials.

#### Regenerate App Icons from Layer Sources

Regenerated the development, nightly, and production raster icons directly from each `app-icon.icon` project's SVG layers, removing residual `T3` ghosting from the blueprint icons and syncing the web public icon copies.

#### Keep the `gcode` Command Current on Windows

On Windows, updating G Code from the app now moves the `gcode` command to the new version. Before, the command kept running the old version.

#### Give Each Workspace Panel Its Own Tabs

The main panel, the bottom panel, and the side panel each keep their own tabs. Open another panel with **Split down** or **Split right** in the **+** menu. A link, file, diff, pull request, or browser page opens in the panel where you click it. If it is already open in another panel, it moves to that panel. Drag a tab to another panel's tab bar, or use **Move to** in the tab's menu or the command palette. The **Open new tabs in** setting is removed. Side chats and subagents still follow their own setting, where the main view now means a tab in the main panel.

#### Based on T3 Code v0.1.15-nightly.20261207.5851

- Reduce UI re-renders while streaming responses, switching threads, and typing, and bound server history/workflow reads so busy agents and terminals stay responsive.
- Open Linux AppImage deep links reliably from `no_new_privs` processes and remove closed terminals from the right panel even when hidden behind another tab.
- Improve preview reliability across Markdown, spreadsheets, notebooks, Word, PowerPoint, EPUB, and disk images.
- Fix Antigravity mid-reply steering order, shell exit-status reporting, and quoted slash command handling in handoff history.
- Keep composer review comments, `@` project matching, popovers, and mobile thread list scrolling working cleanly across edge cases.

- Hide unused navigation entries on each device and revisit recent thread searches.
- Add images to a chat draft directly from their previews.
- Stop an agent without waiting for queued messages to reach the provider, then review the changes from the stopped turn.
- Keep unsent pull request comments and prevent review drafts in one tab from overwriting saves in another.
- Undo editor changes without overwriting an agent's edits on disk.

- Send with Cmd+Enter and move to the next thread, or send now with Ctrl+Enter.
- See a thread's total storage and its per-disk breakdown in thread details.
- Find MCP servers faster in a compact table under Settings → Tools.
- Keep unsent replies and edits to pull request review comments after a refresh.
- Insert a file's local path when an attachment is over the size limit in full access.

- Browse files in one reusable preview tab, then choose **Keep open** on a tab you want to keep.
- See suggested prompts on touch-only iPads and mobile web, and accept one with the right arrow key.
- Clean up a thread's worktrees when you delete a thread that has subagents.
- Desktop notifications close when you read the thread on another device.

- Select several threads in the mobile app to settle, snooze, or triage them together. Streaming haptics on mobile are now off by default.
- Drag threads in the sidebar to where you drop them, and search for the destination when you move a thread.
- Scroll large file and table previews with Space and Shift+Space.
- Claude threads recover when their conversation is missing after the session idles out.
- An idle server no longer loads the math renderer.

[Full T3 Code release notes](https://github.com/pingdotgg/t3code/releases/tag/v0.1.15-nightly.20261207.5851)
