# Design System Discovery and Site Import Analysis

## Intent

Give teams a portable way to inventory a target design system, relate an existing site to it, and review evidence and migration work in one offline bundle. Governing issue: #239.

## Requirements

- **FGC-001** Provide two discoverable skills with distinct target discovery and source mapping workflows.
- **FGC-002** Publish versioned schemas for the target catalogue, source inventory, mapping, and Build Plan. Validate structural and cross-artifact constraints before rendering.
- **FGC-003** Generate an independent design-system catalogue, responsive First Glance Canvas, mapping and gaps, per-page bills of materials, and a dependency-ordered Build Plan. Give each change one canonical draft.
- **FGC-004** Include a synthetic example with multiple viewports, shared change work, and explicit missing or unresolved evidence. The example runs offline after dependency setup.
- **FGC-005** Preserve provenance and evidence limits. Live extraction, authentication, conversion, installation, and publication remain outside the bundled workflow.

## Verification

Validate both skill entrypoints and all schemas. Run the synthetic fixtures through the shared tool. Check incomplete dispositions, stale revisions, invalid measurements and references, and cyclic dependencies. In a browser, verify opened evidence, navigation between source and target, and the shared work plan. Document commands and limits.
