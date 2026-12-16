<p align="center">
  <img src="./assets/prod/t3-black-web-icon-192x192.png" width="80" height="80" alt="G Code logo" />
</p>

<h1 align="center">G Code</h1>

<p align="center">An unofficial fork of T3 Code with extra workspace features.</p>

<p align="center">
  <a href="https://github.com/gerardsoftware/gcode/releases/latest"><strong>Download</strong></a> ·
  <a href="./CHANGELOG.md">Changelog</a> ·
  <a href="./docs/README.md">Docs</a> ·
  <a href="https://github.com/gerardsoftware/gcode/issues">Report an issue</a>
</p>

<p align="center">
  <img src="./.github/readme/gcode-hero.webp" width="100%" alt="G Code with a finished Claude thread in the main panel, a source file and the file tree in the bottom panel, and its diff in the side panel" />
</p>

G Code is built on [T3 Code](https://github.com/pingdotgg/t3code), the open-source workspace for coding agents. It runs the agents you already use, such as Claude Code and Codex, and adds features that T3 Code does not have. Each G Code release follows a recent T3 Code nightly.

G Code is not affiliated with, endorsed by, or maintained by T3 Tools, Inc.

## Features

<!-- BEGIN GENERATED FEATURES -->

- **[Manage Files and Folders in the Workspace Explorer](https://github.com/gerardsoftware/gcode/blob/dev/patches/01_file-operations/README.md)**
- **[Give Each Workspace Panel Its Own Tabs](https://github.com/gerardsoftware/gcode/blob/dev/patches/02_tabs/README.md)**
- **[Show Lucide Project Icons on Mobile](https://github.com/gerardsoftware/gcode/blob/dev/patches/03_mobile-icons/README.md)**
- **[Notify the Homebrew Tap After Publishing](https://github.com/gerardsoftware/gcode/blob/dev/patches/04_homebrew-release-notify/README.md)**
- **[Use Windows Editors, File Explorer, and Browser Tabs With WSL Projects](https://github.com/gerardsoftware/gcode/blob/dev/patches/05_windows-wsl-integration/README.md)**

<!-- END GENERATED FEATURES -->

See the [G Code documentation](./docs/README.md) for everything else.

## Install

### Desktop app

[Download G Code](https://github.com/gerardsoftware/gcode/releases/latest) for Apple silicon Macs, or for Windows and Linux on x64 or ARM64. Desktop builds are unsigned.

If you haven't added the Extras bucket, run `scoop bucket add extras` before installing with Scoop.

### Command line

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

### Sign in to an agent

G Code needs at least one [supported coding agent](./docs/user/install.md#providers) that is installed and signed in. Set one up before you start your first thread.

## Switch from T3 Code

G Code uses `~/.t3` for your existing projects, threads, and settings. Run one app at a time when they share this directory. If T3 Code runs as a background service, run `t3 service uninstall` before you start G Code.

## Contributing

G Code is assembled from a pinned T3 Code nightly and a stack of patches on the `dev` branch. See [CONTRIBUTING.md](./CONTRIBUTING.md) to change a patch, update the nightly, or publish a release.

Report G Code problems in [G Code issues](https://github.com/gerardsoftware/gcode/issues). If the problem also occurs in official T3 Code, report it to [T3 Code](https://github.com/pingdotgg/t3code/issues) instead.

## Privacy

G Code has no separate privacy policy. When usage reporting is enabled, G Code sends pseudonymous usage data to T3 Tools. The [T3 Code Privacy Policy](https://t3.codes/privacy-policy) describes how T3 Tools handles data it receives, including data from T3 Connect, and how to opt out of usage reporting.

## License and trademarks

G Code is distributed under the [MIT License](./LICENSE). See [third-party licenses](./third-party-licenses/) for additional notices.

"T3 Code" and the T3 logos are trademarks of T3 Tools, Inc. G Code uses the name only to identify the source of its code. See the [notice](./NOTICE.md) and the T3 Tools [trademark policy](./TRADEMARK.md).
