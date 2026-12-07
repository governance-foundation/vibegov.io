# First Glance Canvas workflow

Use this bundle with [Design System Discovery](../design-system-discovery/SKILL.md) and [Site Import Analysis](../site-import-analysis/SKILL.md). Keep the skill folders, this guide and the [shared tool](../../tools/first-glance/README.md) in the same relative layout when distributing them. The local tool accepts normalized JSON and approved raster captures. Collect those inputs with the available project tools or adapters.

## Artifact contract

All artifacts use schema version `1`. IDs are stable lowercase strings. Capability IDs are unique in a catalogue. Page, Section and instance IDs are unique across one source inventory. Page routes are unique in the inventory. A mapping pins the target and source revisions and assigns a disposition to every source ID.

| Artifact | Producer and contract |
| --- | --- |
| `target-catalog.json` | Design System Discovery. Independent capability registry for tokens, templates, slots, primitives, components and compositions, with evidence and availability. [Schema](../../tools/first-glance/schemas/target-catalog.schema.json) |
| `source-inventory.json` | Site Import Analysis. Page and component inventory, capture provenance, dimensions and verified per-view geometry. [Schema](../../tools/first-glance/schemas/source-inventory.schema.json) |
| `mapping.json` | Site Import Analysis. Source-to-target decisions, reviewed exclusions, field/token transforms, known gaps and shared change definitions. [Schema](../../tools/first-glance/schemas/mapping.schema.json) |
| `build-plan.json` | Generator. Canonical shared change drafts and page assembly items. A step is a dependency position. [Schema](../../tools/first-glance/schemas/build-plan.schema.json) |

Keep known gaps on the mapping decision. Mark unavailable target capabilities as candidates or unknown in the catalogue. Use `investigate` for unresolved identity, authoring or dependency gaps. A reviewed exclusion includes a reason and reviewer. An excluded ancestor requires excluded descendants. An unresolved descendant blocks its page assembly while other pages can still be planned. Record any external prerequisite that blocks a shared change in its `blockers` list. The Build Plan propagates those blockers through dependent work.

For captures, provide an ordered list of viewport IDs and one result per viewport per page. Use `captured` for a verified page identity with an approved PNG, `missing` when unavailable and `mismatch` when the observed identity differs. Record the reason for missing or mismatched views and keep disputed measurements out of captured rectangles. Capture assets are relative to the inventory file. Bounds are document pixels, using the full screenshot dimensions. A capture attests to one view and one recorded origin. Approved visual baselines and delivery acceptance require separate evidence.

Optional source cohorts group pages in the Canvas. Optional rollout waves annotate plan positions. Required prerequisites determine steps and propagate blockers. Recommended coordination appears separately.

The viewer numbers body Sections from the first usable viewport measurement in the configured viewport priority and falls back to source order. Shared header and footer stay outside the numbering under Global. They have their own components and Section feedback. Use the optional `reuseKey` on corresponding Sections to link their uses across pages. Each occurrence retains a distinct ID and evidence.

The Canvas links to the same source IDs that the mapping and Build Plan use. Catalog cards show a representative measured crop of the component and link to the exact occurrence. The renderer reads local inputs and copies approved capture images into the generated directory. Review evidence before sharing a bundle that may contain unpublished or restricted material.

## Synthetic walkthrough

The fictional **Trail Guide** maps a trail directory and a safety page to an independent target catalogue. The directory extends an existing tile list and proposes a filter bar. Both pages require the tile-list change, so it has one draft. A missing tablet capture and an unresolved trail feed demonstrate separate evidence and planning gaps. The example includes desktop, tablet, and mobile geometry and a target capability that neither source page uses.

From the repository root, use Python 3.10 or newer with the [declared dependency](../../tools/first-glance/requirements.txt), preferably in a virtual environment.

```text
python -m pip install -r tools/first-glance/requirements.txt
python tools/first-glance/first_glance.py catalog --catalog tools/first-glance/example/target-catalog.json --out dist/trail-design-system
python tools/first-glance/first_glance.py review --catalog tools/first-glance/example/target-catalog.json --inventory tools/first-glance/example/source-inventory.json --mapping tools/first-glance/example/mapping.json --out dist/trail-review
```

Open `dist/trail-design-system/design-system.html` to browse the target independently. Open `dist/trail-review/dashboard.html` locally. Follow its link to the Canvas, select a Section in the directory capture, and follow a component through the Catalog to its work item. Use Give Feedback to record a comment and the Feedback page to export or import JSON. Compare the tablet evidence across both routes. Inspect the safety page bill of materials and see where the shared tile-list change appears in the Build Plan. The directory assembly remains blocked by the unresolved feed. The JSON Build Plan accompanies the review.

Use a fresh output directory for a subsequent run. The command works offline after dependency setup and does not fetch, convert, install or publish content.
