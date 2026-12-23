---
image: /img/heroes/docs/intro-hero.jpg
---

# VibeGov Core Standard

<img className="page-hero" src="/img/heroes/docs/intro-hero.jpg" srcSet="/img/heroes/docs/intro-hero-640.webp 640w, /img/heroes/docs/intro-hero-1280.webp 1280w" sizes="(max-width: 640px) 100vw, (max-width: 996px) 90vw, 960px" width="1280" height="720" alt={"A low oval metal governance frame holds a simple teal glass path and two distinct inset lanes, one solid and one lightly etched, joined by a small evidence prism."} decoding="async" />

**Working draft 2.0-draft.1** · [Machine-readable core](/v2/core.json) · [Work record schema](/v2/work.schema.json) · [Year in review](/blog/what-we-learned-building-vibegov-in-2026)

A colleague takes over a job halfway through. Can they tell what you asked for, who authorised it, what changed and what still needs proof? VibeGov gives people and automated systems a shared way to answer those questions. The method can evolve as tools improve.

## One-prompt adoption

Paste this into an assistant that can inspect your project.

```text
Adopt VibeGov V2 from https://vibegov.io/agent.txt for this project. Inspect existing work and authority, preserve local decisions, apply the appropriate profile within my permissions, verify adoption and report gaps. Ask only about material decisions you cannot resolve from records.
```

The [adoption instructions](/v2/adopt.txt) start with discovery. On a new project the assistant records what it can establish. On an existing one it reconciles local policy before adding anything. Ask for **review** to inspect without changing anything. For offline use supply the versioned core, adoption instructions and relevant profile yourself. Missing access leaves an explicit gap. A model that cannot retain state needs an authorised human or runtime to keep the record.

Expect a report naming the owner, profile, changes, checks and outstanding permissions. Ask a fresh session to recover the next action. An assistant that can only repeat the instructions has yet to demonstrate continuity.

## Core requirements

A **principal** grants a **mandate**, the bounded permission to pursue an objective. An **actor** performs work. An **owner** remains answerable for it. An **assessor** evaluates a claim about a specific **subject**, such as a dataset revision, against a **criterion**. One person can hold several roles where the required independence allows it.

MUST marks an obligation. SHOULD marks a recommendation whose omission deserves a reason. MAY marks a choice. Each row below applies to humans and systems alike. Implementations MAY choose their method and SHOULD reuse existing records.

| ID | Principle | The responsible parties MUST meet this obligation |
|---|---|---|
| VG-01 | Intent | Identify the outcome, its purpose and an observable acceptance criterion before acting. Resolve material ambiguity before changing affected work. |
| VG-02 | Authority | Identify who grants the mandate, its scope, limits and expiry. Check authority again before consequential action. Stop affected work on conflict, expiry or revocation. Access alone grants no mandate. |
| VG-03 | Accountability | Name the accountable owner. Record who acted and any transfer of ownership. The receiving owner must acknowledge a transfer before the former owner is released. |
| VG-04 | Bounded autonomy | Choose methods within the mandate. Limit delegated work to a subset of current authority, propagate revocations and reconcile outstanding actions before retrying. Escalate changes of objective or scope. |
| VG-05 | Proportionality | Assess impact, reversibility, sensitivity and uncertainty. Increase oversight when consequences grow. Reassess after a material change. |
| VG-06 | Traceability | Link material actions and decisions to their intent, authority, subject and resulting state. Preserve the reason and responsible party for each material change. |
| VG-07 | Evidence | Bind claims to observations of the relevant state, criterion, source, time and method. Reassess affected proof after a change. Preserve failures and qualify uncertainty. |
| VG-08 | Assurance | Apply the required independence before acceptance. Check who controls the criteria, observations and verdict. Withhold acceptance when proof is insufficient or contradictory. |
| VG-09 | Transparency | Distinguish produced, verified, accepted and effective outcomes. Disclose unresolved risks, failures and gaps to the accountable party. Never infer success from silence. |
| VG-10 | Continuity | Keep sufficient authorised records for a replacement to reconcile current state, decisions, outstanding actions and next steps before continuing. |
| VG-11 | Stewardship | Protect entrusted resources and information. Minimise collection, restrict access and follow retention limits. Establish recovery or obtain explicit acceptance of irreversible consequences before acting. |
| VG-12 | Learning | Record reusable findings with a source, validity conditions and owner. Review conflicting knowledge, retain supersession history and obtain authorisation before changing policy. |

## Authority and exceptions

Resolve conflicting instructions by the issuer's actual authority, then by scope. A person allowed to request a change may lack permission to release it. Preserve the stricter boundary while the owner resolves uncertainty. If permission ends mid-task, stop affected actions, identify in-flight effects and reconcile before resuming. Continue authorised independent work.

Only a party empowered to vary a local control may approve an exception. Record the affected requirement, reason, safeguards, owner, approval and expiry. Reinstate the control at expiry. A local waiver cannot turn an unmet core obligation into a pass. When identical attempts stop yielding new evidence, pause them, record impact and recovery options and require a changed condition before retrying.

## Applying the standard

The following are reference choices. An adopter can demonstrate equivalent controls through a different process.

| Profile | Example | What would justify the claim? |
|---|---|---|
| [Software](/v2/software.json) | Save notification settings | A fresh session reads the expected value from the same build and store. A success banner proves only presentation. |
| [Research](/v2/research.json) | Replicate a reported count | A second analyst recomputes it from the permitted dataset snapshot and records exclusions. |
| [Operations](/v2/operations.json) | Reconcile a stock transfer | Match both locations to the authorised movement and investigate any difference before closure. |

The [engineering profile](/docs/bootstrap) retains 1.1 bootstrap and protected delivery controls. Its branch names, board and tool choices are local implementations. The [rule map](/v2/core.json) assigns the requirements of each engineering rule to its governing principles.

The former delegation file `gov-11-ephemeral-subagent-execution.mdc` moves to [GOV-15](/docs/published/gov-15-ephemeral-subagent-execution). Preserve local edits and reconcile mirrors on update. [GOV-11](/docs/published/gov-11-agent-legibility-in-repo-truth) continues to govern knowledge.

## Assess a record

Use one record per claim. Link related records by work ID in the surrounding system. The [schema](/v2/work.schema.json) defines a portable JSON representation. Identity strings refer to trusted local identities. Keep observation times and original evidence with the referenced source. Share only authorised material.

In the reference implementation, limited work allows self-checks. Material work requires a different reviewer for acceptance. High-impact work also requires a separate producer of passing evidence and explicit authority for irreversible effects. Check actual independence outside the file. Two names can still refer to one decision maker.

A proposed record carries a candidate mandate. Authorised work can produce an output. Verification requires current proof. Acceptance requires a decision. Effective means the outcome took effect in its target environment. Closure additionally reconciles open obligations. Blocked and withdrawn records preserve the reason and next safe step. Never infer a later state from an earlier one.

From the source checkout with dependencies installed, run:

```sh
npm run assess -- static/v2/software.json
npm run test:v2
```

Change the subject without changing the observation. The first check should reject the stale citation. The checker evaluates current reliance, so an expired mandate also prevents reuse of an old closed snapshot. Preserve historical decisions separately. A passing record check cannot authenticate an actor, inspect a live system or certify a provider.

## Handover and conformance

Keep decisions, exceptions, incidents and knowledge with source and owner. Label a lesson proposed until verified. Approval to change policy is a separate decision. When a newer observation contradicts it, preserve the old source as superseded and recheck dependent claims. A successor must reconcile the subject, live authority and open obligations before continuing.

Report the draft version, profile, system boundary, actor and date. For each VG identifier report **pass**, **fail** or **unknown** with evidence and limitations. Explain inapplicable conditions. Claim full conformance only when every applicable obligation passes. Report a fixture rehearsal separately from live behaviour. Reassess after material changes. Compare providers using the same starting state, permissions and criteria, keeping failed runs in the results.

## Changing the standard

Propose amendments through [the contribution process](/docs/contribute) with affected IDs, rationale, migration, examples and regression tests. Maintainers review compatibility and record the decision before publication. Never reuse a retired ID. Correct clarifications in a patch, add compatible capabilities in a minor version and change existing obligations only in a major version with a migration path. Drafts may change before ratification. Pin the exact draft when reporting results.
