# First Glance Canvas scaffold

Generate an offline review from a target catalogue, a source inventory, and reviewed mapping decisions. The scaffold contains a portable Python generator, a browser viewer, schemas, and a synthetic Trail Guide fixture.

## Run the example

From the repository root, with Python 3.10 or later:

```text
python -m pip install -r tools/first-glance/requirements.txt
python tools/first-glance/first_glance.py review --catalog tools/first-glance/example/target-catalog.json --inventory tools/first-glance/example/source-inventory.json --mapping tools/first-glance/example/mapping.json --out dist/trail-guide-scaffold
```

Open `dist/trail-guide-scaffold/dashboard.html` in a browser. Keep the generated files together. For review across multiple tabs, a local server can provide a common storage origin. From inside the generated directory, run `python -m http.server 8765 --bind 127.0.0.1` and open `http://127.0.0.1:8765/dashboard.html`.

1. Open the Canvas and choose **Find a trail**. Select **Section 2**, then **Linked tiles**. The selected Section spans the capture width and stays highlighted across all three views. Under **Global**, select Header or Footer to inspect its components, see its other uses, or give feedback on that page's Section.
2. Open the Component Catalog from the inspector. In **Components**, use **Show components** to choose **All components**, **Source site only**, or **Design system only**. Cards show a representative measured crop and link to its exact Canvas occurrence. Open the detail dialog and switch the evidence viewport to **tablet** to see the missing crop for the safety page. Browse the **Sections**, **Typography**, and **Tokens** views for Section composition, text specimens, and token values and usage.
3. Open **Support secondary labels in tile lists** from the Build Plan chart. It is one shared change with evidence from both routes. The chart places work by wave and prerequisite step, and arrows open required work. Filter by **Blocked** to find the directory assembly and its feed blocker.
4. Return to the Canvas. Select **Give Feedback** on a page, a numbered or Global Section, or a component. Open **Feedback** to see saved reviews and jump directly to their locations. Export JSON and import it in a clean session to transfer the feedback.

The dashboard links to the visual **Design System** reference, including token and typography specimens and capability diagrams. Use the `catalog` command for a standalone reference generated without a source inventory.

## Use with another project

Supply files matching the [shared contracts](../../skills/first-glance/WORKFLOW.md#artifact-contract), using `example/` as a worked fixture. Keep stable page, Section, instance and capability IDs. Approved PNG evidence resolves relative to the inventory. The tool checks geometry and mappings and emits separate capture assets so each view loads only the evidence it needs.

`wave` is an optional rollout grouping for source pages and shared changes. Required dependencies determine steps and propagate blockers. Recommended coordination has no effect on step ordering. Missing evidence, incomplete authoring, and delivery acceptance can be reviewed independently.

Feedback imports and exports use the [feedback schema](schemas/feedback.schema.json). Unresolved or older-snapshot references stay visible. Feedback stays local until someone shares the exported JSON. Browser storage availability depends on the browser and origin.

## Verify changes

```text
python -B tools/first-glance/test_first_glance.py
```

For the browser acceptance check, install Playwright in your test environment and run `python -m playwright install chromium`. Then pass the generated directory to `python -B tools/first-glance/test_browser.py dist/trail-guide-scaffold`. Add `--channel msedge` to use an existing compatible browser.
