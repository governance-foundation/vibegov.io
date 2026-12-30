# V2 Draft 4 plan · #287

**Decision requested before GA — another development draft.** The independent audit of Draft 3 at `93c8f80e2b5ded1686e83d750df1c3d4fef21a9c` scored maturity **2.56/5.00**. Draft 3 remains the opt-in implementation. This plan records the audit's reproductions. Passing the existing 50 paired cases leaves these findings open.

Issue #287 covers F-20 and EXT-01 documentation, a [pre-PR work record](../records/287.json) and the release gate. Verify the links, record, site build and both suites before PR review. The release job must stop on test failure before packaging, tagging or publishing. Revert the affected documentation or workflow change through review if needed. Preserve the record and draft history. No validator changes, promotion or GA decision here. The record captures a produced change awaiting review. Its timestamps reflect local observations and its time and resource caps are local estimates for this task. After expiry, inspect the snapshot at its recorded time and consult #287 for the final disposition.

## D4-P0 · Stop false passes

Implementation #289 retains the Draft 3 schema. All twelve failures reproduced before correction in 28 isolated variants. Run `npm run test:v2` to exercise all 64 scenarios. VC-64 uses detached Ed25519 verification with an externally supplied key until P1 defines interoperable envelopes. The [implementation record](../records/289.json) covers this change. For rollback, restore the previous checker and its matching synthetic examples together through review. Keep affected claims pending independent review.

Paths below are relative to scripts/ at the audited revision. For each new case retain a valid control, mutate one condition, refresh dependent snapshots with prepare() where appropriate and assert the specific failure and nonzero CLI status. Preserve the independent trust input. A stale checksum alone cannot prove a policy check.

| Case | Audit | Failure to reproduce | Required outcome and target |
| --- | --- | --- | --- |
| VC-51 | F-01 / CE-01 | Closed work cites only a design | Require observed effect for closure, return effect_unproven. Keep design-stage claims valid. proof-fit.js:31 |
| VC-52 | F-02 / CE-02 | Principal, owner and actor coincide or the actor as owner reverses an independent reject | Require external authority and honour executorCanOverride=false. Test both variants separately. assess-work.js:9–15,75 and review-controls.js:27–33 |
| VC-53 | F-03 / CE-05 | Local exception waives VG-02, approves itself or names an absent source | Reject each variant separately. Permit only sourced, independently authorised exceptions to waivable provisions. validate-work.js:16–18 and receipt.js:28–45 |
| VC-54 | F-04 / CE-10 | Retiring a lesson invalidates the sole passing evidence yet reassess exits zero | Propagate invalidation through dependencies and fail recordChecksPassed until fresh proof exists. operating-controls.js:16–25,84 |
| VC-55 | F-05 / CE-03 | High-risk producer or reviewer uses Operator, OPERATOR or fullwidth forms of operator | Compare identities after NFKC and lowercase normalisation across roles. Preserve originals. assess-work.js:75 and proof-fit.js:42 |
| VC-56 | F-06 / CE-08 | Verified work has a reject, unavailable self-reviewer or open findings | Apply reviewControls() at verification and test each disqualifier. assess-work.js:33–34,63,73–77 |
| VC-57 | F-07 / CE-07 | Passing evidence predates the matching execution | Bind observedAt to subject and operation. Reject earlier observations as effect proof. proof-fit.js:35 and operating-controls.js:57–62 |
| VC-58 | F-08 / CE-12 | Advisory controls alone authorise or execute high-risk work | Require demonstrated prevention at both phases. control-checks.js:40–56 |
| VC-59 | F-09 / CE-09 | Review alternates A → B → A → B | Detect recurring states without new evidence across the history and emit review_stalled. review-controls.js:45–51 |
| VC-60 | F-10 / CE-13 | A decision, incident, exception or knowledge item references a missing source | Resolve each collection's source against work.sources and verify binding. receipt.js:36–45 |
| VC-61 | F-11 / CE-14 | Accepted high-risk experiment has zero attempts and empty results | Require positive attempts and reconciled outcomes before acceptance. resource-checks.js:34–48 |
| VC-62 | F-12 / CE-15 | Produced work relies on a disproved high-impact assumption | Block active reliance until resolved or re-scoped. assess-work.js:55,64–70 |
| VC-63 | Authority boundary | A session instruction contradicts an explicit restriction | Retain the restriction pending a separately authorised mandate change. Test an in-scope request too. |
| VC-64 | Authenticity boundary | An unsigned receipt is supplied under a signed-only policy | Reject missing or invalid signatures. Use a trusted signed control and a separate unsigned-permitted policy. |

**F-13 / CE-04** — Isolate VC-01–VC-15 with prepare() per fixture. Run alone and in shuffled order. Snapshot CLI output on success, failure and blocked work. Report status, basis and gaps separately for E0 declared, E1 structurally valid, E2 consistent, E3 sources resolved, E4 compared to a trusted independent checkpoint, E5 independently evaluated and E6 independently reproduced. Leave unavailable levels unknown. Local success alone establishes at most E3. Test exit status independently of the recorded work disposition.

## D4-P1 · Separate obligations from implementation

1. Keep VG-01 through VG-12 stable in static/v2/core.json. Move tactical Draft 2 and 3 clauses into numbered MUSTs such as VG-01.1 and VG-02.3. Publish an old-to-new crosswalk. Add principles and requirement IDs to each static/v2/conformance.json case. Check for orphan clauses and broken references in CI.
2. Split the software profile from the optional V1.1 GitHub Engineering Binding in static/v2/adopt.txt. Demonstrate adoption without GitHub and preservation of existing protections with GitHub. Measure initial required reads including transitive inputs against the audit estimate of 21k–41k tokens. Target fewer than 8,000 on each tested runtime with a concise AGENTS.md or Agent Skills entrypoint and on-demand profile detail.
3. Extend static/v2/work.schema.json beyond three profiles and nine claim kinds using versioned, namespaced extensions. Unknown proof rules cannot pass. Test a fourth profile, a new claim and migration of existing examples. Define a compact limited-risk record retaining authority, subject, evidence and handover. Escalate to full records on higher risk. Identify human and automated actors, record each delegation with narrowing scope and expiry and require acknowledged ownership transfer.
4. Specify unsigned, independently checkpointed and signed receipt policies before completing VC-64. Update scripts/receipt.js and static/v2/example-receipt.json in future work. Replace repeated sources[].content with SHA-256 references to retrievable content. Define canonical JSON bytes using RFC 8785 JCS, signer trust, revocation and verification for JWS or in-toto/SLSA attestations. Test missing content, altered bytes and untrusted issuers. Retain historical readers. Obtain blueprint review before changing trust or storage contracts.

## D4-P2 · Interoperability and live trials

Expand the [alignment appendix](../../docs/standard.md#relationship-to-existing-standards) into a versioned mapping from MUST to external concept, evidence, limits and gaps. Review changes under a Standards Governance & Amendment Charter defining decision rights, public consultation, conflicts and recusals, quorum, appeals, decision log, versioning and retirement.

Extend static/v2/pilot.json under [#282](https://github.com/governance-foundation/vibegov.io/issues/282). Compare at least two independently written validators on the same corpus. Replay matched tasks across at least three independent AI runtimes with equal permissions, randomised order and repeated baseline, instructed and enforced runs. Blind assessors to runtime and condition. Publish redacted inputs, versions, denominators, false accepts and rejects, quality, time, tokens and cost including failed, unavailable and negative results. Separate classification from observed actions.

## Proposed GA acceptance criteria

All seven gates require public evidence against the same candidate. Unknown results keep the gate open.

1. **Correctness** — All twelve bypasses fail for the intended reason, all 64 paired scenarios pass and E0–E6 output passes isolation and ordering checks.
2. **Traceability** — Every normative MUST maps to principles and tests in both directions, with versioned migration guidance and historical records preserved.
3. **Portability** — Demonstrate software with and without GitHub, operations, research, an extension and the limited-risk escalation path. Recover authority after delegation and transfer.
4. **Integrity** — Independently reproduce receipt checks for all three trust levels, including invalid signatures, withdrawn trust and missing content.
5. **Adoption** — Each trial runtime completes one-prompt onboarding below the token budget, preserves local decisions on repeat and reports blocked access honestly.
6. **Independent evidence** — Two validators agree on expected outcomes and three runtimes have published blinded results against predeclared quality and overhead thresholds. Resolve material regressions before acceptance.
7. **Governance** — Publish the reviewed standards mapping, ratify the charter, record an independent readiness decision and close release blockers with linked self-governance evidence.
