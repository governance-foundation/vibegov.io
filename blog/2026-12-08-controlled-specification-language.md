---
slug: controlled-specification-language
title: "When Words Become Requirements: Introducing VCSL"
description: "Why clear technical English is only the beginning of independently verifiable software specifications."
authors: [VibeGov_team]
tags: [governance, specifications, software-engineering]
---

A specification can be perfectly readable and still be impossible to verify.

Take a familiar requirement: “Handle invalid inputs gracefully.” It sounds reasonable. It is also incomplete. Which inputs are invalid? What should the user observe? Does the application preserve existing data? Which test demonstrates that behaviour?

These questions are not stylistic objections. They describe missing engineering intent.

<!-- truncate -->

## A lesson from technical English

The aerospace industry's ASD-STE100 standard demonstrates the value of controlled language: a defined vocabulary, consistent grammar and concise technical writing. Its ninth issue provides a useful starting point for software specification authors.

Software requirements need something more. They must distinguish facts from obligations, define conditions and outcomes, and connect claims to evidence.

That is the idea behind **VibeGov Controlled Specification Language (VCSL)**, an optional writing profile inspired by STE.

## Four modes, four different purposes

Consider a simple user preference.

| Mode | Statement |
| --- | --- |
| Description | The settings page displays the saved theme. |
| Procedure | Select a theme. |
| Requirement | The settings service MUST store the selected theme. |
| Verification | Reopen settings and compare the displayed theme. |

These statements are related, but they are not interchangeable. A description does not impose an obligation. An instruction is not a test result. A requirement is not proof of implementation.

Making that distinction explicit helps developers, reviewers and stakeholders discuss the same intended behaviour.

## Beyond sentence length

Short sentences and consistent terms make a specification easier to read. They do not guarantee that it is complete.

VCSL brings together six layers:

- Meaning and scope.
- Controlled terminology.
- Clear sentence structure.
- Explicit behaviour and conditions.
- Normative language.
- Verification and traceability.

A useful requirement names the responsible component, defines the condition, states one observable obligation and describes how to check the result.

For example:

> When a user saves a valid theme preference, the settings service MUST store the preference.

The acceptance evidence can then check that the selection survives reopening the settings page. Invalid input deserves its own requirement and expected outcome.

## What a linter can and cannot prove

A document checker can find missing fields, malformed identifiers, duplicates and some formatting violations. It cannot establish whether a requirement reflects the owner's intent or whether all relevant failure cases are covered.

That distinction matters. A passing lint run is evidence of structural conformance, not evidence that the software works.

The VCSL pilot keeps these checks advisory and leaves existing review, authorization and safety controls intact.

## Start with one specification

There is no need to rewrite a project's history. Start with one new feature, define its terms, separate descriptions from requirements and link each obligation to acceptance evidence. Measure the results before expanding adoption.

The aim is straightforward: make specifications easier to understand, review and verify.

Read the [VCSL documentation](/docs/controlled-specification-language) for the writing modes, requirement template and validation examples.

### References

- [ASD-STE100 Issue 9](https://www.asd-ste100.org/assets/files/ASD-STE100_ISSUE9.pdf)
- [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119)
- [RFC 8174](https://www.rfc-editor.org/rfc/rfc8174)
