---
title: VibeGov Controlled Specification Language (VCSL)
description: Write clear, traceable and independently verifiable software requirements using the VCSL writing profile.
---

# VibeGov Controlled Specification Language

**Guide — optional pilot.** VCSL is a controlled writing profile for software specifications. It helps authors and reviewers distinguish facts, instructions, obligations and evidence.

Use this guide when writing or reviewing a new specification. The [canonical writing profile](https://github.com/governance-foundation/vibegov.io/blob/develop/.governance/rules/gov-15-controlled-specification-language.mdc) defines the standard. It does not change existing permissions, approvals or governance precedence.

## Why controlled language?

Natural language is flexible, but software requirements need consistent interpretation. A short sentence can still omit a condition, actor or expected result. VCSL combines clear language with explicit requirement structure.

VCSL draws inspiration from [ASD-STE100 Issue 9](https://www.asd-ste100.org/assets/files/ASD-STE100_ISSUE9.pdf). It is not an implementation of the entire STE standard or a certification claim.

## Four writing modes

| Mode | Purpose | Example |
| --- | --- | --- |
| Descriptive | Explain system facts. | The settings page displays the saved theme. |
| Procedural | Describe a bounded procedure. | Select a theme from the list. |
| Normative | Define an obligation or permission. | The settings service MUST store the selected theme. |
| Verification | Specify observable evidence. | Reopen the page and compare the selected theme. |

Documents may contain all four modes. Separate them by purpose so an example cannot accidentally become a requirement.

## Six architectural layers

1. **Meaning:** Preserve intent and state the scope.
2. **Vocabulary:** Use a defined term consistently.
3. **Syntax:** Prefer active voice, condition-first wording and short statements.
4. **Behaviour:** Identify actors, conditions, outcomes and applicable failure states.
5. **Normative semantics:** Distinguish obligations, recommendations and permissions.
6. **Verification:** Link stable requirement identifiers to observable evidence.

## Normative words

| Keyword | Meaning |
| --- | --- |
| MUST | Mandatory obligation |
| MUST NOT | Mandatory prohibition |
| SHOULD | Recommendation; justify deviations |
| SHOULD NOT | Discouraged behaviour; justify deviations |
| MAY | Permission within existing authority |

These conventions draw on [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) and [RFC 8174](https://www.rfc-editor.org/rfc/rfc8174).

## Write an atomic requirement

Instead of writing “Save preferences properly,” identify the actor, condition, required behaviour, outcome and evidence.

```markdown
<!-- vcsl:begin -->
## REQ-SETTINGS-001
Actor: Settings service
Condition: When a user saves a valid theme preference
Requirement: The settings service MUST store the preference.
Outcome: The selected theme remains after reopening settings.
Verification: Save a theme, reopen settings and compare the selection.
<!-- vcsl:end -->
```

This example describes expected behaviour, not evidence that an implementation already exists. Specify invalid inputs or unrelated outcomes in separate requirements.

## Writing and glossary conventions

Target 20 words for procedural and normative sentences, and 25 for descriptions. Prefer one topic per paragraph, no more than six sentences, and short noun groups. Keep exact technical identifiers intact. Document exceptions when necessary to preserve meaning.

Extend the project glossary with a term, definition, scope and source. Do not silently redefine a shared concept. Avoid vague phrases such as “regularly,” “appropriately” and “handle gracefully” unless the specification defines the applicable criteria.

## Validate your document

The repository includes a dependency-free Node.js checker for explicitly marked requirement records:

```sh
node scripts/lint-vcsl.js .governance/specs/VCSL_REQUIREMENT_TEMPLATE.md
node scripts/lint-vcsl.test.js
```

Pass the paths of additional opted-in documents to the checker. It reports malformed or duplicate identifiers, missing fields, unexpected content, keyword counts and the advisory normative word limit. Code fences and block quotations are excluded. Existing unmarked documents are not linted as VCSL records.

A zero-finding report is not a proof of semantic correctness. Review the meaning, testability, contradictions and actual evidence separately. Advisory findings do not introduce new approval gates.

## Adoption

Start with one new specification. Review its terminology and acceptance evidence. Record observed defects and false positives before expanding the profile to existing documents. Keep historical records intact.

## Related reading

- [Content Style Guide](/docs/content-style-guide)
- [Glossary](/docs/glossary)
- [Evidence examples](/docs/evidence-examples)
- [Requirement template](https://github.com/governance-foundation/vibegov.io/blob/develop/.governance/specs/VCSL_REQUIREMENT_TEMPLATE.md)
