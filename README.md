# G Code

G Code is an independent fork of [T3 Code](https://github.com/pingdotgg/t3code), an open-source workspace for coding agents.

## Features

<!-- BEGIN GENERATED FEATURES -->

### [Manage Files and Folders in the Workspace Explorer](patches/01_file-operations/README.md)

Create, rename, move, and delete files and folders from the Files panel. When you create a file at a nested path, G Code creates its missing parent folders.

![Creating a nested file in light mode, then renaming it in dark mode](patches/01_file-operations/preview.webp)

### [Give Each Workspace Pane Its Own Tabs](patches/02_tabs/README.md)

Open thread views, such as Files, Terminal, Diff, and Browser, as workspace tabs. The main view, the lower split pane, and the side panel each keep their own tabs. Choose **Split workspace below** from the main tab bar’s **+** menu to keep a terminal or file visible under the chat.

A link, file, diff, pull request, or browser page opens in the pane where you click it. If it is already open in another pane, it moves to that pane. To move a tab yourself, drag it to another pane’s tab bar, or use **Move to** in the tab’s menu or the command palette.

Side chats and subagents follow **Settings → Chat → Open subagents and side chats in**. With **Main view**, they open as a tab in the main pane.

![Dragging a file tab from the main pane to the lower pane, then a terminal tab into the side panel, in light mode](patches/02_tabs/preview.webp)

![The main pane, the lower pane, and the side panel, each with its own tabs, in the Ocean dark theme](patches/02_tabs/panes-dark.webp)

### [Show Lucide Project Icons on Mobile](patches/03_mobile-icons/README.md)

The T3 Code mobile app shows the Lucide icon configured for each project when it connects to a G Code server. G Code sends the icon to the app as a project image, so the stock app needs no changes. Projects without a configured icon keep the existing favicon or folder fallback.

<!-- END GENERATED FEATURES -->

## Install the Desktop App

[Download G Code](https://github.com/gerardsoftware/gcode/releases/latest) for Apple silicon Macs or for Windows and Linux on x64 or ARM64. Desktop builds are unsigned.

Set up and sign in to at least one [supported coding agent](https://github.com/gerardsoftware/gcode/blob/main/docs/user/install.md#providers) before starting your first thread.

## Install the CLI

In the desktop app, open **Settings → About → gcode command**. You can also install the CLI directly.

On macOS or Linux, run this command.

```sh
curl -fsSL https://github.com/gerardsoftware/gcode/releases/latest/download/install.sh | sh
```

On Windows, run this command in PowerShell.

```powershell
irm https://github.com/gerardsoftware/gcode/releases/latest/download/install.ps1 | iex
```

Run `gcode` to start G Code. Run `gcode update` to update the CLI.

## Switch from T3 Code

G Code uses `~/.t3` for your existing projects, threads, and settings. Run one app at a time when they share this directory. If T3 Code runs as a background service, run `t3 service uninstall` before you start G Code.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) to change a patch, update the upstream nightly, or publish a release.
