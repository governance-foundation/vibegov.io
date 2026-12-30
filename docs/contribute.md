---
sidebar_position: 4
image: /img/heroes/docs/contribute-hero.jpg
---

# Contribute

<img className="page-hero" src="/img/heroes/docs/contribute-hero.jpg" srcSet="/img/heroes/docs/contribute-hero-640.webp 640w, /img/heroes/docs/contribute-hero-1280.webp 1280w" sizes="(max-width: 640px) 100vw, (max-width: 996px) 90vw, 960px" width="1280" height="720" alt={"one small frosted glass puzzle piece poised above its matching gap in a larger flat assembly, careful traceable contribution"} decoding="async" />

Feedback is managed in GitHub Issues so decisions stay public, reviewable, and traceable. Code and content changes should move through the strict branch and pull-request workflow.

## Propose a change to the standard

Would this change whether the same work passes? Open a standards issue first. Name the draft, profile, affected VG and VC identifiers and the current and proposed outcomes. Include a passing example, a counterexample, the evidence each needs and the impact on existing records. Flag any change to authority or trust for design review.

Link the issue and spec in a pull request to develop. Include the wording, migration path and paired tests together. Run `npm run test:v2` and explain any changed verdicts. Maintainers record the compatibility assessment, decision and version before publication. The [standard](/docs/standard#changing-the-standard) describes the current process while the formal charter is being planned.

## Suggest an improvement

For site copy, blog posts or examples that leave requirements and verdicts unchanged, use the editorial process below.

1. Open an issue: [New issue](https://github.com/governance-foundation/vibegov.io/issues/new/choose)
2. Use a clear title with the affected rule, doc page, blog post, or workflow concept.
3. Link the specific page and section.
4. Describe the current problem, the expected improvement, and why it matters.
5. If relevant, include a concrete wording proposal.

For public docs, homepage copy, FAQs, examples, or blog posts, use the [Content Style Guide](/docs/content-style-guide) as the review standard for voice, terminology, authority level, and evidence language.

## Branching and pull requests

1. Start from a GitHub issue or clearly linked governed task.
2. Create an issue-scoped `feature/`, `fix/`, `docs/`, or `chore/` branch from `develop`.
3. Do not create a new normal work branch from another working branch; non-`main` / non-`develop` branches are work units, not parent branches.
4. Do not let agents commit directly to `main` or `develop`.
5. Move the governing issue to the correct project-board state as work advances (`Ready` before start, `In progress` during active work, `In review` once the PR is open, `Done` after merge/verification, or `Blocked` with evidence when stalled).
6. Open a pull request into `develop` and complete the repo pull-request template with issue/spec/evidence links.
7. Keep validation evidence in the pull request so promotion reviewers can reuse it.

Use the [Branch Protection Checklist](/docs/branch-protection-checklist) when setting up or reviewing repo protections.

## Promotion and hotfix path

- Promote reviewed work from `develop` to `main` with an explicit pull request.
- Start urgent fixes from `main` with `hotfix/<issue>-<slug>` branches.
- After a hotfix lands in `main`, back-merge or otherwise reconcile it into `develop` immediately.
- Record promotion scope, hotfix reason, and any back-merge reference in the related pull request.

## Bootstrap adoption feedback

If you have just run a fresh bootstrap or an update/remediation pass, use the [Bootstrap Feedback Prompt](/docs/bootstrap-feedback-prompt).

Expected feedback flow:
1. write scrubbed feedback to `.governance/project/bootstrap/history/<timestamp>/feedback.md`
2. refresh `.governance/project/bootstrap/FEEDBACK.md` as the current reporting surface
3. then raise a GitHub issue with the scrubbed result (or auto-file when requested)

Before posting, remove or obfuscate PII, secrets, tokens, emails, usernames, IDs, URLs, and environment-specific sensitive details.

That feedback is especially useful when it captures:
- what was underspecified or ambiguous
- what files should have been created earlier
- what GitHub scopes or permissions were missing
- what branch / board / PR behavior was unclear
- what exact wording would have made bootstrap smoother

## Strong contribution targets

Especially useful contributions include:
- unclear execution-mode boundaries
- weak completion criteria
- missing or weak evidence expectations
- weak branch-protection or pull-request workflow guidance
- blocker-handling ambiguity
- exploratory-review loopholes
- persistence-proof gaps
- weak checkpoint/report examples
- workflow wording that is easy to game or misread

## Preferred issue types

- [Governance Suggestion](https://github.com/governance-foundation/vibegov.io/issues/new?template=governance-suggestion.yml)
- [Clarity Gap / Ambiguity](https://github.com/governance-foundation/vibegov.io/issues/new?template=clarity-gap.yml)
- [Adoption Report](https://github.com/governance-foundation/vibegov.io/issues/new?template=adoption-report.yml)
- [Website Bug](https://github.com/governance-foundation/vibegov.io/issues/new?template=site-bug.yml)

## Contribution principles

- Preserve intent over surface wording.
- Keep governance reusable across projects and providers.
- Avoid project-specific tool lock-in in core rules.
- Keep public wording distinct from local implementation notes.
- Define VibeGov-specific terminology before leaning on it.
- Label authority level clearly: contract, guide, example, or commentary.
- Use issue-scoped branches and pull requests rather than bypassing protected branches.
- Prefer guidance that is hard to misread and hard to execute badly.
- If a rule sounds good but is easy to game, keep improving it.
