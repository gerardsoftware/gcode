---
title: Use Windows Editors, File Explorer, and Browser Tabs With WSL Projects
branch: feature/windows-wsl-integration
---

Run your project, terminal, and agents in WSL. In the Windows desktop app, use **Open in** to launch VS Code or VS Code Insiders in the running distribution, or choose File Explorer to browse its files. VS Code needs the WSL extension. G Code remembers your preferred editor separately for each environment.

Drag a WSL project folder onto the sidebar, paste its path when adding a project, or drag files out to Windows. The file menu offers both **Copy Windows path** and **Copy Linux path**.

When you or an agent opens a development server, the integrated browser uses Windows directly if it can reach the WSL port. It can also use the preview tunnel when localhost forwarding is unavailable. A conflicting Windows listener sends the tab back to WSL.

![The editor menu for an Ubuntu project in light mode](./editor-light.png)

![The same Ubuntu project in dark mode](./editor-dark.png)

[Pull request draft](./PULL_REQUEST.md)
