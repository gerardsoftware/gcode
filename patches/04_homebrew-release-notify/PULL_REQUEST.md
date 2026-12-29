# ci(release): notify the Homebrew tap after G Code publishes

## Problem

Homebrew users can see an older G Code version until the tap’s scheduled check runs, even when the new release and all its downloads are available.

## Change

After publication succeeds, request a GitHub App token scoped to the tap repository and dispatch `homebrew-release-ready` for `gcode`. If the token request or dispatch fails, the release stays published and the scheduled check can still pick it up.

## Scope

This belongs to G Code. The workflow, package name and `gerardsoftware/homebrew-tap` destination are specific to the fork. T3 Code has no matching publication step.

## Verification

Inspected the assembled workflow. Token creation follows the publish script, dispatch requires a successful token step and both notification steps tolerate failure. No release was published and no live event was sent. Check the receiving workflow on the next successful release.

Audit and PR draft by GPT-6.3 Astra in Codex.
