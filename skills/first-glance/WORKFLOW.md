# First Glance Canvas workflow

Use this bundle with [Design System Discovery](../design-system-discovery/SKILL.md) and [Site Import Analysis](../site-import-analysis/SKILL.md). Keep the two skill folders and this shared folder together when distributing them. The local tool accepts normalized JSON and approved raster captures. Collect those inputs with the available project tools or adapters.

## Artifact contract

All artifacts use schema version `1`. IDs are stable lowercase strings. Capability IDs are unique in a catalogue. Page, Section and instance IDs are unique across one source inventory. Page routes are unique in the inventory. A mapping pins the target and source revisions and assigns a disposition to every source ID.

| Artifact | Producer and contract |
| --- | --- |
| `target-catalog.json` | Design System Discovery. Independent capability registry for tokens, templates, slots, primitives, components and compositions, with evidence and availability. [Schema](schemas/target-catalog.schema.json) |
| `source-inventory.json` | Site Import Analysis. Page and component inventory, capture provenance, dimensions and verified per-view geometry. [Schema](schemas/source-inventory.schema.json) |
| `mapping.json` | Site Import Analysis. Source-to-target decisions, reviewed exclusions, field/token transforms, known gaps and shared change definitions. [Schema](schemas/mapping.schema.json) |
| `build-plan.json` | Generator. Canonical shared change drafts and page assembly items. A step is a dependency position. [Schema](schemas/build-plan.schema.json) |

Keep known gaps on the mapping decision. Mark unavailable target capabilities as candidates or unknown in the catalogue. Use `investigate` for unresolved identity, authoring or dependency gaps. A reviewed exclusion includes a reason and reviewer. An excluded ancestor requires excluded descendants. An unresolved descendant blocks its page assembly while other pages can still be planned. Record any external prerequisite that blocks a shared change in its `blockers` list. The Build Plan propagates those blockers through dependent work.

For captures, provide an ordered list of viewport IDs and one result per viewport per page. Use `captured` for a verified page identity with an approved PNG, `missing` when unavailable and `mismatch` when the observed identity differs. Record the reason for missing or mismatched views and keep disputed measurements out of captured rectangles. Capture assets are relative to the inventory file. Bounds are document pixels, using the full screenshot dimensions. A capture attests to one view and one recorded origin. Approved visual baselines and delivery acceptance require separate evidence.

The viewer numbers body Sections from the first usable viewport measurement in the configured viewport priority and falls back to source order. Shared chrome stays outside the numbering. The canvas links to the same source IDs the mapping, page bills of materials and Build Plan use. The renderer reads local inputs, embeds approved images, and creates the output in a new directory. Review evidence before sharing a bundle that may contain unpublished or restricted material.

## Synthetic walkthrough

The fictional **Trail Guide** maps a trail directory and a safety page to an independent target catalogue. The directory extends an existing tile list and proposes a filter bar. Both pages require the tile-list change, so it has one draft. A missing tablet capture and an unresolved trail feed demonstrate separate evidence and planning gaps. The example includes desktop, tablet, and mobile geometry and a target capability that neither source page uses.

From the repository root, use Python 3.10 or newer with the [declared dependency](requirements.txt), preferably in a virtual environment.

```text
python -m pip install -r skills/first-glance/requirements.txt
python skills/first-glance/first_glance.py catalog --catalog skills/first-glance/example/target-catalog.json --out dist/trail-design-system
python skills/first-glance/first_glance.py review --catalog skills/first-glance/example/target-catalog.json --inventory skills/first-glance/example/source-inventory.json --mapping skills/first-glance/example/mapping.json --out dist/trail-review
```

Open `dist/trail-design-system/design-system.html` to browse the target independently. Open `dist/trail-review/index.html` locally, select a region in the directory capture, and follow the mapping to a target capability and its work item. Compare the tablet evidence across both routes. Inspect the safety page bill of materials and see where the shared tile-list change appears in the Build Plan. The directory assembly remains blocked by the unresolved feed. The JSON Build Plan accompanies the review.

Use a fresh output directory for a subsequent run. The command works offline after dependency setup and does not fetch, convert, install or publish content.
