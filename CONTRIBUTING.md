# Contributing to G Code

G Code is an unofficial fork of T3 Code. It has two long-lived branches:

- `dev` holds [the upstream source pin](https://github.com/gerardsoftware/gcode/blob/dev/release/source.json), [the patch stack](https://github.com/gerardsoftware/gcode/tree/dev/patches), and the release tooling. Open pull requests against `dev`.
- `main` holds the assembled application. Release automation generates it from a pinned T3 Code nightly and the patch stack, and builds releases from it. The next release replaces any change made directly to `main`.

To report a G Code problem, [open an issue](https://github.com/gerardsoftware/gcode/issues). If the problem also occurs in official T3 Code, report it to [T3 Code](https://github.com/pingdotgg/t3code/issues) instead. T3 Code's [contribution policy](https://github.com/pingdotgg/t3code/blob/main/CONTRIBUTING.md) applies to the upstream repository, not to G Code.

## Change a Patch

1. Clone `https://github.com/gerardsoftware/gcode.git` and keep the root checkout on `main`. Develop and test application changes in a checkout under `.worktrees/`, such as `git worktree add .worktrees/tabs feature/tabs`. Use the [development runbook](docs/operations/00_development.md#first-checkout) for tool setup, not for cloning.
2. Put each patch in `patches/NN_name/` on `dev` with a `changes.patch` file and a `README.md` file. Set `title` and `branch` in the README’s YAML front matter. The number belongs to the folder. Use `feature/<name>` for the branch, so `patches/02_tabs/` maps to `feature/tabs`. The title is the patch's entry in the feature list. If the patch changes how users install, configure, or use G Code, update the matching guide under [`docs/`](docs/README.md) in the same patch.
3. Give each patch a unique two-digit prefix. The assembler applies patches in ascending order:
   - `00_gcode` comes first. It holds the G Code changes that stay the same between releases: branding, packaging, the build workflow, and the repository identity files (README, NOTICE, AGENTS, CONTRIBUTING, SECURITY, and GitHub templates).
   - `01` to `98` are feature and fix patches. Develop them above `feature/gcode` in patch order. Keep a `PULL_REQUEST.md` beside each feature README.
   - `99_release` is not stored in `patches/`. The release workflow generates it from the release record and the release notes. It writes [CHANGELOG.md](CHANGELOG.md) and the feature list in [README.md](README.md).
4. Export the diff with `git diff --binary --full-index --no-renames <base> <tip>`. Use the commits immediately before and after the patch so its diff excludes earlier patches. Refresh any later patches affected by the change.
5. Add a [Changeset](https://github.com/gerardsoftware/gcode/tree/dev/.changeset) for the `gcode` package. Start each user-facing section with a `####` heading. If the change does not need a release, such as a README or contributor guide update, add an empty Changeset with `npx changeset add --empty` instead. The change then ships with the next release. To show it on `main` sooner, push the same change to `main`. A push to `main` starts a build only when `.gcode-release/release.json` changes.
6. Run `npm run readme` on `dev` to compile the feature list from the patch READMEs.
7. Open a PR to `dev` with the patch files, Changeset, and any README update.

### Patch Pull Requests

- Write a subject-style title in title case and record the feature branch in the patch README front matter. Explain what changes for the user in the body.
- Include an after-only screenshot or demo. For UI changes, show the interaction in light and dark modes. For interactions, record an MP4 at 60 fps. Show the result of the action and check that the recording matches the current app.
- Store media beside the patch README and link it with inline Markdown links that use `./` paths.
- In the PR, summarize the change, show the after-only evidence, and state what you verified on the assembled app.

### Preparing a T3 Code Pull Request

Use the H1 in `PULL_REQUEST.md` as the conventional commit title and the rest as the body. Follow [T3 Code’s template](https://github.com/pingdotgg/t3code/blob/main/.github/pull_request_template.md). Record the problem, change, affected surfaces, scope, and observed verification results. Credit the model and harness used.

Check [upstream’s contribution rules](https://github.com/pingdotgg/t3code/blob/main/CONTRIBUTING.md) before submitting. The feature branches form a stack. Apply only the intended change to a clean upstream base and review the complete diff. Leave G Code branding, release tooling, and fork-only changes here. Upload before and after screenshots and any motion recording to the upstream PR.

## Update the Upstream Nightly

[Check for an upstream nightly](.github/workflows/upstream-nightly.yml) reports when the latest nightly differs from the approved pin.

1. Verify the published nightly tag and the commit it points to. Pin both in `release/source.json`.
2. Replay the patch stack on that commit. If assembly reports upstream icon changes, review them, update the distribution patch as needed, and set `iconBase` to the reviewed commit.
3. Add highlights to `release/upstream/<tag>.md`. For an upstream-only update, add a `patch` Changeset with an empty body.
4. Open a PR to `dev` and wait for **Check release inputs**.

## Validate Locally

Use Node.js 24 and jq. Run these commands from a `dev` checkout that contains your proposed release inputs. Run version validation when the PR adds or updates a Changeset.

```sh
npm ci --ignore-scripts
npm test
node release/scripts/version.mjs validate

mkdir -p .worktrees
candidate="$(mktemp -d .worktrees/gcode.XXXXXX)"
node release/scripts/assemble.mjs "$candidate" https://github.com/gerardsoftware/gcode.git
node release/scripts/check-catalogs.mjs "$candidate" "$(jq -r .upstream.commit release/source.json)"
```

Run tests for the affected application code in the assembled checkout.

## Publish a Release

1. Merge the input PRs you want to ship. [Prepare G Code release](.github/workflows/release-prepare.yml) uses the pending Changesets to generate the version and the release notes under `release/versions/`. It opens or updates the release PR from `release`.
2. Review the release notes, source record, and PR checks. The record pins the upstream commit and the exact `dev` commit containing the numbered patches.
3. Merge the release PR after **Check release inputs** passes. [Assemble G Code release](.github/workflows/release-assemble.yml) replays the record and pushes the assembled app to `main`.
4. Follow **Build and publish G Code** through artifact verification and check that the release appears on [GitHub Releases](https://github.com/gerardsoftware/gcode/releases). Finish publication before advancing to the next release.

If assembly fails, rerun **Assemble G Code release** or dispatch it on `dev` for the recorded version. If the build or upload fails, rerun the original `main` build so it uses the same assembled commit.

### Publishing Credentials

Grant this repository access to the organization Actions secrets `RELEASE_APP_CLIENT_ID` and `RELEASE_APP_PRIVATE_KEY`. Install the matching GitHub App on this repository with Contents, Workflows, and Pull Requests write access. The app must be able to update `main` and create release tags.
