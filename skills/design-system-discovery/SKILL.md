---
name: design-system-discovery
description: Inspect a target CMS, application, or component library and produce a design-system catalogue for reviewers and First Glance Canvas. Use for template, component, token, authoring, and composition discovery.
---

# Design System Discovery

Design System Discovery is mandatory for every FGC. Establish the actual brand, typography, tokens and components of the site being reviewed. When a migration target differs, produce a separate site catalogue and retain the independent target capability catalogue.

1. Establish the target scope and pin its revision or observation date. Inspect available definitions, implementation, authored configuration, examples, and runtime. Use evidence from current target artifacts when assessing availability.
2. Catalogue templates and their slots, shared navigation and layout constraints. Catalogue primitives, components and compositions with fields, variants, themes, nesting, states, responsive and accessible behavior, dependencies and examples. Include tokens when their names and values are evidenced. Preserve authoring, storage and rendering observations as distinct evidence.
3. Give each capability a stable ID and a status of available, candidate or unknown. Record what was declared, observed or unverified, along with its source and limits. A screenshot can establish a visible state. An external example can inform a candidate.
4. Write `target-catalog.json` using the [shared contract](../first-glance/WORKFLOW.md#artifact-contract) and the [project branding and reviewer-facing rules](../first-glance/WORKFLOW.md#reviewer-facing-output-and-project-branding). Run the catalogue command and open the standalone Design System to verify the brand, colour, typography and examples. Link isolated component examples for variant behavior and full-page examples for template and shared-content behavior.
5. Return the catalogue revision, both artifacts, verified scope and evidence gaps. The target catalogue can be handed to Site Import Analysis as an independent snapshot.

See the [synthetic walkthrough](../first-glance/WORKFLOW.md#synthetic-walkthrough) for a complete offline handoff.
