# G Code

G Code is an unofficial fork of [T3 Code](https://github.com/pingdotgg/t3code). This `dev` branch holds the pinned T3 Code nightly, the patch stack, and the release tooling. Release automation assembles them into [`main`](https://github.com/gerardsoftware/gcode/tree/main).

To install G Code, see the [README on `main`](https://github.com/gerardsoftware/gcode/blob/main/README.md). To change a patch or publish a release, see [CONTRIBUTING.md on `main`](https://github.com/gerardsoftware/gcode/blob/main/CONTRIBUTING.md).

The numbers in `patches/` set the application order. For example, `patches/02_tabs/` corresponds to `feature/tabs`. The first layer, `feature/gcode`, contains the fork’s identity and packaging.

## Features

<!-- BEGIN GENERATED FEATURES -->

- **[Manage Files and Folders in the Workspace Explorer](patches/01_file-operations/README.md)**
- **[Give Each Workspace Panel Its Own Tabs](patches/02_tabs/README.md)**
- **[Show Lucide Project Icons on Mobile](patches/03_mobile-icons/README.md)**
- **[Use Windows Editors, File Explorer, and Browser Tabs With WSL Projects](patches/05_windows-wsl-integration/README.md)**

<!-- END GENERATED FEATURES -->
