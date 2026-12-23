# VibeGov Agent Bootstrap

Use this file when your coding agent reads `AGENTS.md` as the top-level instruction source.

## Active Rule Sources

Load and apply all rule files from:

- `.governance/rules/*.mdc` (when using VibeGov directly in-repo)
- any existing provider-native rules files the agent detects in the target project and keeps aligned with `.governance/rules/*.mdc`

## Governance Folder Standard

If `.governance/` does not exist, create and maintain:

- `.governance/rules/`
- `.governance/project/`
- `.governance/specs/`

Treat `.governance/rules/*.mdc` as canonical governance files.

If a provider-native rules directory already exists in the target project, detect it and keep its `.mdc` files aligned with `.governance/rules/*.mdc`.

Do not use placeholder paths. If no provider-native rules directory exists, continue with `.governance/rules/*.mdc` only.

Do not place governance files outside `.governance/` unless explicitly requested by a human.

## Precedence

1. Human intent in the current session within granted authority and binding constraints
2. Project and spec intent (`.governance/project`, `.governance/specs`)
3. Governance rules (`.governance/rules` and any detected provider-native mirror)

Resolve authority first. A request cannot waive a protected control without the required authority. For equally authorised instructions, prefer the more specific, project-scoped guidance and document the conflict explicitly.

## Default Delivery Loop

Observe -> Plan -> Implement -> Verify -> Document

Keep spec/intent as source of truth and keep issue/task/release artifacts traceable to that intent.

A governed work turn is not successfully closed if the repo is left parked on a stray issue/work branch after the bounded slice is finished. Return the local repo to `develop` for normal work, or to `main` for `main`-sourced hotfix/release work; otherwise treat the turn as failed closure, not minor untidiness.
