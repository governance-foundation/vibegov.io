# Portable First Glance Canvas scaffold

Issue #241 extends FGC-001 through FGC-005 with a reusable offline reviewer under `tools/first-glance`.

- **FGC-006** Generate a dashboard, a three-pane canvas, a filterable component catalogue, and a navigable dependency plan from the same validated snapshot. Keep the target design system available independently.
- **FGC-007** Keep page, Section, component and work-item links stable within a snapshot. Show missing or disputed evidence and avoid presenting a containing crop as a focused component capture.
- **FGC-008** Attach feedback to stable review items. Save it using available browser storage and support portable JSON export and validated import, with conflicts and stale snapshots surfaced.
- **FGC-009** Keep the scaffold platform-neutral and supply only synthetic examples. The workflow runs offline after dependency setup. Publication and automatic installation require a separate change.
- **FGC-031** Number source pages in their displayed order across cohorts and use alternating fills in the Canvas navigation. Selected pages retain a distinct appearance and existing links.
- **FGC-033** Every FGC requires a linked, site-specific Design System grounded in the reviewed site's actual brand, typography, tokens, templates, Sections and components. A distinct migration target retains its own capability reference. Reviewers can inspect the evidenced catalogue in the generated Design System with JavaScript enabled. Missing brand and catalogue evidence keeps the review provisional. Tracked in #277.

Verify the existing artifact validators, the synthetic round trip from Canvas to Catalog and Build Plan, and feedback export/import into a clean session.
