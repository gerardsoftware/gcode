---
title: Brand and Package G Code Builds
branch: feature/gcode
---

G Code uses its own branding, downloads, and support links. About credits the upstream nightly, and privacy notices identify T3 Tools as the recipient of usage data when reporting is enabled. The distribution workflow builds desktop installers, packages the CLI, and publishes releases and updater manifests. The repository identifies G Code as an unofficial fork. On `main`, the README introduces G Code with a screenshot, its features, and install steps. The contributing guide and agent instructions describe how to change patches, update the upstream nightly, and publish releases. The release layer adds the changelog and the current feature list. The notice, security contacts, and GitHub templates direct changes to `dev`.

G Code updates, installers, and support links use the `gerardsoftware/gcode` repository.

After a release is published, the build workflow sends the version and Apple Silicon disk image filename to the Homebrew tap. The tap verifies the release and checksums before updating the cask.

On macOS, G Code stores its browser profile, T3 Connect sign-in, and saved connections separately from T3 Code. If you upgrade from a shared profile, sign in to G Code again and reconnect any saved environments you use.

![G Code About in light and dark modes showing the release version and upstream nightly](./preview.png)
