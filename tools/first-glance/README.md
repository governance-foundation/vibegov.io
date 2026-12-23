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
3. Open **Support secondary labels in tile lists** from the Build Plan chart. Its connectors show the work that depends on it. The item dialog links to evidence from both routes and has a copyable issue draft. Filter by **Blocked** to find the directory assembly and its feed blocker.
4. Select **Give Feedback** on a page, Section, component, or Build Plan work item. The dialog shows the available capture alongside the form, or above it on narrow screens. Open **Feedback Console** to search the saved table, filter by decision, and jump to the review location. Use the pencil button to edit feedback and **Import / export** to transfer it.

The dashboard links to the visual **Design System** reference, including token and typography specimens and capability diagrams. Use the `catalog` command for a standalone reference generated without a source inventory.

## Use with another project

Supply files matching the [shared contracts](../../skills/first-glance/WORKFLOW.md#artifact-contract), using `example/` as a worked fixture. Keep stable page, Section, instance and capability IDs. Approved PNG evidence resolves relative to the inventory. The tool checks geometry and mappings and emits separate capture assets so each view loads only the evidence it needs.

Every FGC requires a Design System for the actual reviewed site. Provide the site's observed brand, typography, token values and component catalogue. If the target catalogue describes a different system, use `review --site-design-system site-design-system.json` with a separate site catalogue using the same schema. Open the generated Design System and verify the rendered identity and capability reference against the site. See the [completion requirements](../../skills/first-glance/WORKFLOW.md#reviewer-facing-output-and-project-branding).

`wave` is an optional rollout grouping for source pages and shared changes. Required dependencies determine steps and propagate blockers. Recommended coordination has no effect on step ordering. Missing evidence, incomplete authoring, and delivery acceptance can be reviewed independently.

The Build Plan uses [Frappe Gantt 1.2.2](https://www.npmjs.com/package/frappe-gantt/v/1.2.2). The generator copies the pinned JavaScript, stylesheet, and MIT notice from `viewer/vendor/` into each review. The chart runs from those local files and uses wave and step positions.

Feedback imports and exports use the [feedback schema](schemas/feedback.schema.json). Unresolved or older-snapshot references stay visible. Feedback stays local until someone shares the exported JSON. Browser storage availability depends on the browser and origin.

## Verify changes

```text
python -B tools/first-glance/test_first_glance.py
```

For the browser acceptance check, install Playwright in your test environment and run `python -m playwright install chromium`. Then pass the generated directory to `python -B tools/first-glance/test_browser.py dist/trail-guide-scaffold`. Add `--channel msedge` to use an existing compatible browser.
