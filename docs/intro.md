---
sidebar_position: 2
title: Overview
description: Learn what VibeGov is, why it exists, and where to start with its governance model for AI-assisted software delivery.
image: /img/heroes/docs/intro-hero.jpg
---

<img className="page-hero" src="/img/heroes/docs/intro-hero.jpg" srcSet="/img/heroes/docs/intro-hero-640.webp 640w, /img/heroes/docs/intro-hero-1280.webp 1280w" sizes="(max-width: 640px) 100vw, (max-width: 996px) 90vw, 960px" width="1280" height="720" alt={"A low oval metal governance frame holds a simple teal glass path and two distinct inset lanes, one solid and one lightly etched, joined by a small evidence prism."} decoding="async" />

VibeGov V1.1 is a repo-local governance framework for AI-assisted software delivery. Start with the [engineering bootstrap](/docs/bootstrap).

To try the same principles across software, operations or research, read the [V2 Draft 3 standard](/docs/standard) and give your assistant the [adoption instructions](/v2/adopt.txt). V2 is opt-in. Its software profile keeps the engineering controls. The validator now applies Draft 4 P0 checks to Draft 3 records.

VibeGov helps teams ship fast **without losing control** of intent, quality, evidence, and traceability.

The model is simple:
- use **Development** to change reality with proof,
- use **Exploration** to discover reality and hydrate backlog,
- keep release verification inside **Development** as part of the delivery gate,
- keep `.governance/` as the canonical source of delivery guidance.

This site is published incrementally so guidance can evolve in the open with real team feedback.

## Who VibeGov is for

VibeGov is for people using AI coding agents on real repositories where delivery intent, evidence, and traceability matter.

It is a good fit for:
- teams using AI coding agents on production-bound or maintained software
- solo developers who want agent speed without losing traceability
- technical founders and consultants managing multiple AI-assisted delivery threads
- maintainers who want issue, spec, and evidence discipline without heavyweight process tooling
- teams building agent harnesses that need repo-local operating rules

It is probably overkill for:
- throwaway scripts with no maintenance horizon
- teams unwilling to require evidence for completion claims
- projects that do not need traceability, backlog quality, or long-term change safety
- users looking for a hosted SaaS or magical autonomous runtime

If terms like evidence, traceability, bootstrap, or blocker are new to you, use the [Glossary](/docs/glossary) as a companion reference while reading the deeper docs.

## Content status

VibeGov separates canonical contracts from evolving guidance.

Use the [Content Status Model](/docs/content-status-model) when you need to know whether a surface is:
- a canonical contract,
- a published governance rule,
- an operational guide,
- a role pack,
- a runtime-specific profile, or
- blog/commentary.

Canonical bootstrap surfaces such as [`agent.txt`](/agent.txt), [`bootstrap.json`](/bootstrap.json), and [Bootstrap](/docs/bootstrap) stay authoritative when other pages summarize or explain them.

## Why VibeGov exists

AI-assisted delivery makes it easy to generate code quickly.

The failure mode is not just bad code.
It is delivery drift:
- why something is being built gets blurred
- constraints get skipped
- "done" collapses to output instead of evidence
- partial review gets reported like full review
- blockers stall work or disappear into chat
- future change gets harder because intent and proof were not preserved

VibeGov exists to make delivery judgement more explicit and portable.

It captures SDLC wisdom as reusable guidance so humans and agents inherit stronger defaults without heavy process tooling.

## Why `.governance/` exists

`.governance/` isolates delivery guidance from product code so it is easy to copy, version, and evolve.

Folder roles:
- `.governance/rules/`: cross-project governance rules (`gov-*.mdc`)
- `.governance/project/`: project-level intent and constraints
- `.governance/specs/`: feature/change specs for scoped work

Canonical-source model:
- `.governance/` is the single source of truth for governance.
- Different agents/providers can use the same rules and link them via their native mechanism (for example `AGENTS.md` or an existing provider-native rules directory detected during onboarding).

## Install

- First decision path: [Start Here](/docs/start-here)
- Short install path: [Quick Start](/docs/quickstart)
- Canonical bootstrap contract: [Bootstrap](/docs/bootstrap)

## What changes when VibeGov is present

- agents ask better scoping questions
- Development and Exploration stop being blurred together, and release verification becomes an explicit part of Development rather than an implicit afterthought
- evidence quality improves because proof is mode-aware
- exploratory review becomes structured backlog hydration
- blockers become visible routing events instead of hidden stalls
- releases leave clearer artifacts
- long-term evolution gets safer

## Best next reads

- [Start Here](/docs/start-here)
- [Quick Start](/docs/quickstart)
- [Glossary](/docs/glossary)
- [VibeGov vs Agent Rules, Prompts, and Frameworks](/docs/vibegov-vs-agent-rules)
- [The VibeGov SDLC](/docs/vibegov-sdlc)
- [VibeGov Quick Decisions](/docs/quick-decisions)
- [Mode Selection and Evidence Closing](/docs/mode-selection-and-evidence-closing)
- [Simplicity-First Guidance](/docs/simplicity-first)
- [Output Quality and Anti-Slop Guidance](/docs/output-quality-and-anti-slop)
- [Execution Modes](/docs/execution-modes)
- [Evaluation Pattern](/docs/evaluation-pattern)
- [Exploratory Review Mode](/docs/exploratory-review-mode)
- [Checkpoint Reporting](/docs/checkpoint-reporting)
- [Blocker Escalation](/docs/blocker-escalation)
- [Workflow Quality Rubric](/docs/workflow-quality-rubric)

## Give feedback

- Open suggestions: [Create an issue](https://github.com/governance-foundation/vibegov.io/issues/new/choose)
- View current discussions: [Issue log](https://github.com/governance-foundation/vibegov.io/issues)

## Published governance pages

- [GOV-01: Instructions](/docs/published/gov-01-instructions)
- [GOV-02: Workflow](/docs/published/gov-02-workflow)
- [GOV-03: Communication](/docs/published/gov-03-communication)
- [GOV-04: Quality](/docs/published/gov-04-quality)
- [GOV-05: Testing](/docs/published/gov-05-testing)
- [GOV-06: Issues](/docs/published/gov-06-issues)
- [GOV-07: Tasks](/docs/published/gov-07-tasks)
- [GOV-08: Exploratory Review](/docs/published/gov-08-exploratory-review)
- [GOV-09: Agent Continuity Bootstrap](/docs/published/gov-09-agent-continuity-bootstrap)
- [GOV-10: Agent State Closure and Git Hygiene](/docs/published/gov-10-agent-state-closure-git-hygiene)
- [GOV-11: Agent Legibility and In-Repo Truth](/docs/published/gov-11-agent-legibility-in-repo-truth)
- [GOV-12: Drift Control and Garbage Collection](/docs/published/gov-12-drift-control-garbage-collection)
- [GOV-13: Review Loops and Completion Discipline](/docs/published/gov-13-review-loops-completion-discipline)
- [GOV-14: Architect-Conductor Boundaries](/docs/published/gov-14-architect-conductor-boundaries)
