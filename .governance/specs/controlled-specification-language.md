# VCSL implementation plan — #237

## Intent
Improve the clarity and reviewability of authoritative software specifications. Preserve all existing permissions, safety controls and rule precedence.

## Scope
Document four writing modes and six language layers. Provide a scoped glossary, requirement template, deterministic document checks, fixtures and adoption guidance.

## Plan
1. Baseline: develop at 2e625a2; existing spec template, Node scripts, Docusaurus docs and validation workflow.
2. Commit this design before implementation.
3. Define the writing standard and glossary in the canonical governance tree.
4. Add a structured requirement template and ordinary software examples.
5. Implement a dependency-free, report-only checker for opted-in specification files.
6. Test valid and invalid fixtures, exclusions and diagnostic locations.
7. Add checks to existing pull request validation; preserve all existing gates.
8. Publish a guide and link the canonical source. Pilot on a new specification.
9. Record validation and limitations; create a PR to develop.

## Acceptance criteria
- VCSL-001: The standard defines four modes, terminology, normative words, writing budgets and exceptions.
- VCSL-002: A requirement template identifies actor, condition, obligation, outcome and verification.
- VCSL-003: The checker reports malformed or duplicate IDs, missing fields and ambiguous keyword formatting on opted-in records.
- VCSL-004: Fixtures demonstrate reproducible diagnostics and exclusions.
- VCSL-005: Existing validation gates remain unchanged; document checks are advisory.

## Verification
Run the fixture suite, checker, existing project bootstrap validator and site build when dependencies are available. Document any unavailable checks. Semantic review remains a human judgment, not an automated proof.
