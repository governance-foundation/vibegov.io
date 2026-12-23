---
sidebar_position: 10
image: /img/heroes/docs/release-artifact-and-test-prep-hero.jpg
---

# Release Artifact and Test Prep

<img className="page-hero" src="/img/heroes/docs/release-artifact-and-test-prep-hero.jpg" srcSet="/img/heroes/docs/release-artifact-and-test-prep-hero-640.webp 640w, /img/heroes/docs/release-artifact-and-test-prep-hero-1280.webp 1280w" sizes="(max-width: 640px) 100vw, (max-width: 996px) 90vw, 960px" width="1280" height="720" alt={"An open release case holds fitted glass modules beside an inspection gauge."} decoding="async" />

When this page pushes you into deeper test-review or completeness-review questions, continue with:
- [Test Execution Expectations](/docs/test-execution-expectations)
- [Quality Scaffolding and Completeness Rubric](/docs/quality-scaffolding-and-completeness-rubric)

VibeGov now separates two concerns clearly:

1. **GitHub Pages deployment** builds the docs site
2. **GitHub release packaging** prepares the main VibeGov files agents actually use

The release bundle is not the built static site.
It is the agent-consumable VibeGov surface.

## Release packaging

### Build release bundle

```bash
npm run release:build
```

This script creates a versioned release package using the canonical format:

```text
yyyy.m.d-<shortsha>
```

Example:

```text
2026.4.19-55b47ec
```

Why this format:
- keeps the label human-readable by date,
- keeps it traceable to an exact commit,
- avoids ambiguous split schemes by default,
- and gives one canonical build/release label shape unless a project explicitly chooses otherwise.

Default rule:
- do **not** invent separate date-only "stable" labels and date+SHA prerelease labels unless the project has explicitly chosen that distinction.
- use the same canonical format for build/release labels by default.

### What the release package contains

The package is intentionally narrow.
It includes the main files agents/runtime actually use:

- `agent.txt`
- `bootstrap.json`
- canonical `.governance/rules/`
- canonical bootstrap/use docs:
  - `docs/bootstrap.md`
  - `docs/quickstart.md`
  - `docs/bootstrap-update.md`
  - `docs/bootstrap-review.md`
  - `docs/bootstrap-feedback-prompt.md`
  - `docs/github-project-bootstrap.md`
  - `docs/init-todo.md`
- `VERSION.txt`

### Release output

```text
artifacts/
  release/
    <version>/
      vibegov-<version>/
        agent.txt
        bootstrap.json
        .governance/
          rules/
        docs/
          bootstrap.md
          quickstart.md
          bootstrap-update.md
          bootstrap-review.md
          bootstrap-feedback-prompt.md
          github-project-bootstrap.md
          init-todo.md
        VERSION.txt
      flat/
        agent.txt
        bootstrap.json
        gov-01-instructions.mdc
        ...
        gov-13-review-loops-completion-discipline.mdc
        bootstrap.md
        quickstart.md
        bootstrap-update.md
        bootstrap-review.md
        bootstrap-feedback-prompt.md
        github-project-bootstrap.md
        init-todo.md
        VERSION.txt
      vibegov-<version>.zip
      release-info.json
```

Notes:
- `vibegov-<version>.zip` remains available as a convenience bundle.
- `flat/` contains the upload-ready individual GitHub release assets.
- `release-info.json` is local build metadata used by automation.
- the Docusaurus `build/` output is for Pages deployment, not the GitHub release assets.

## First Glance skills bundle

[Download the First Glance bundle](https://github.com/governance-foundation/vibegov.io/releases/latest/download/vibegov-first-glance.zip). It contains Design System Discovery, Site Import Analysis, the offline reviewer, and the synthetic Trail Guide example. Adoption is opt-in. Agents can discover it through the [machine-readable skills index](/skills/index.json).

### Try Trail Guide in your browser

Open the [hosted Trail Guide dashboard](https://vibegov.io/examples/trail-guide/dashboard.html).

1. In the **First Glance Canvas**, open **Find a trail** and select **Trail results**. Compare the available desktop, tablet and mobile captures.
2. Open **Linked tiles** in the **Component Catalog**. Compare the directory and safety occurrences, then follow the mapping to the target tile list. Open the **Design System** to see the colour and typography specimens.
3. In the **Build Plan**, open **Support secondary labels in tile lists**. Follow its dependency arrows and review the linked evidence and acceptance criteria. The directory assembly also has a separate trail feed blocker.
4. Use **Give Feedback** on a page, section, component or work item. Open the **Feedback Console** to jump back to the linked item or export the saved feedback as JSON. The hosted example stores feedback in your browser.

The Pages workflow generates this example from the same synthetic catalog, inventory and mapping included in the download. To reproduce the hosted output, run `npm run build`, install the First Glance Python requirements, then run `npm run build:trail-guide`. The dashboard and its assets are generated under `build/examples/trail-guide/`.

### Copy a prompt for your agent

Replace the bracketed inputs, then give this prompt to your coding agent.

```text
Create a First Glance Canvas (FGC) for my project using the VibeGov First Glance blueprint.

Source site, export or repository: [URL or path]
Pages and viewports to review: [routes and viewport sizes]
Target design system or implementation: [URL or path and revision, if known]
Project brand and approved brand references: [brand name and guidelines, asset paths or URL]
Local output folder: [path to a fresh folder]

Find the First Glance bundle at https://vibegov.io/skills/index.json. Download a versioned release, record the version from VERSION.txt, and follow both SKILL.md files and skills/first-glance/WORKFLOW.md. Use the included Trail Guide example to check that the generator runs.

Use Design System Discovery to build the target catalog, including its templates, slots, components, variants and tokens. Use Site Import Analysis to inventory the approved source pages and responsive evidence, then map their sections and component occurrences to the target. Use stable IDs and source evidence. Flag missing captures and uncertain mappings. Consolidate shared changes and record what blocks each page assembly.

The Design System is mandatory for every FGC. Discover the actual reviewed site's brand, colours, imagery, typography, tokens, components, Sections and templates from approved guidelines and representative rendered pages or implementation. Include real specimens, variants and source references. If the migration target differs from the reviewed site, create a separate site Design System catalogue and pass it using --site-design-system. Verify the rendered Design System in the browser, including loaded fonts and actual catalogue entries. Replace sample branding and record any missing or unverified information as gaps in a provisional review. Omit the Capture Evidence section and keep responsive screenshots and crop previews. Keep agent and agent provider names, logos and credits out of the generated review and its shareable files.

Generate and verify the local review using the bundle's Python scaffold. Return links to the Dashboard, Design System, Canvas, Component Catalog, Build Plan and Feedback Console, plus the site Design System catalogue, target catalogue, source inventory, mapping and Build Plan JSON. Summarize the review scope, evidence gaps and blockers. Keep the review files local and use read-only access to the source and target.
```

To pin a version, download the same named asset from a specific [VibeGov release](https://github.com/governance-foundation/vibegov.io/releases). The ZIP contains `VERSION.txt` with the release version and exact source commit.

Extract the entire ZIP. From the extracted folder, use Python 3.10 or newer:

```text
python -m pip install -r tools/first-glance/requirements.txt
python -B tools/first-glance/first_glance.py review --catalog tools/first-glance/example/target-catalog.json --inventory tools/first-glance/example/source-inventory.json --mapping tools/first-glance/example/mapping.json --out dist/trail-guide-scaffold
```

Open `dist/trail-guide-scaffold/dashboard.html`. The enclosed `tools/first-glance/README.md` walks through the Canvas, Component Catalog, Build Plan, and page or Section feedback.

## GitHub release behavior

The GitHub release workflow should run on **every `main` push** and may also be run manually when needed.

The release workflow uploads **both**:
- the zip bundle
- the flat individual files as separate release assets

That means agents can either:
- fetch the exact files directly from the release, or
- download the zip bundle if that is easier for transport.

## Test prep

For an example of a release-readiness checkpoint that names the candidate, covered scope, checks, decision, and known risk, see [Evidence Examples](/docs/evidence-examples).

### Prepare a release test run

```bash
npm run test:prepare
```

This script:
- locates the latest packaged release bundle
- creates a timestamp + SHA folder under `artifacts/test-runs/`
- copies the release folder and zip asset into the test run
- creates execution/evidence scaffolding for validating the release contents

### Test-run output

```text
artifacts/
  test-runs/
    <timestamp>_<short-sha>/
      release/
        vibegov-<version>/
        vibegov-<version>.zip
        release-info.json
      change-summary.md
      evidence/
        prior-validation/
          validation-summary.md
      execution/
        test-execution-checklist.md
        results/
        logs/
        screenshots/
      run-manifest.json
```

## CI alignment

- **Pages deploy** should run `npm run build` and publish the built docs site.
- **GitHub release** should run `npm run release:build` and upload both the versioned zip and flat VibeGov files.

Do not treat those as the same artifact boundary.

## Related docs

- [Bootstrap](/docs/bootstrap)
- [GitHub Project Bootstrap](/docs/github-project-bootstrap)
- [INIT-TODO.md](/docs/init-todo)
- [Workflow Quality Rubric](/docs/workflow-quality-rubric)
- [Test Execution Expectations](/docs/test-execution-expectations)
- [Quality Scaffolding and Completeness Rubric](/docs/quality-scaffolding-and-completeness-rubric)
