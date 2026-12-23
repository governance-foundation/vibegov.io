"""Regression checks for the shared offline First Glance contract."""
from copy import deepcopy
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from bundle import DS_FONT_ASSETS, GANTT_ASSETS, PAGES, bundle
from first_glance import HERE, build_plan, catalogue, inventory, mapping, validators
from render import design_system


class ReviewLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.fragments = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        href = attrs.get("href", "")
        if href.startswith("#"):
            self.fragments.append(href[1:])


class FirstGlanceTest(unittest.TestCase):
    def setUp(self):
        self.sample = HERE / "example"
        self.target, self.source, self.maps = [
            json.loads((self.sample / f"{name}.json").read_text(encoding="utf-8"))
            for name in ("target-catalog", "source-inventory", "mapping")
        ]
        self.caps = catalogue(self.target)
        self.nodes, _ = inventory(self.source, self.sample)
        self.validators = validators()

    def map(self, data):
        return mapping(data, self.target["revision"], self.source["revision"], self.caps, self.nodes)

    def test_synthetic_workflow(self):
        with TemporaryDirectory() as scratch:
            directory = Path(scratch)
            for mode in ("catalog", "review"):
                args = [sys.executable, "-B", str(HERE / "first_glance.py"), mode,
                        "--catalog", str(self.sample / "target-catalog.json"),
                        "--out", str(directory / mode)]
                if mode == "review":
                    args += ["--inventory", str(self.sample / "source-inventory.json"),
                             "--mapping", str(self.sample / "mapping.json")]
                subprocess.run(args, check=True, capture_output=True, text=True)
                for filename in DS_FONT_ASSETS:
                    self.assertEqual((directory / mode / "fonts" / filename).read_bytes(),
                                     (HERE / "viewer/design-system/fonts" / filename).read_bytes())
                retry = subprocess.run(args, capture_output=True, text=True)
                self.assertNotEqual(retry.returncode, 0)
                self.assertIn("Output already exists", retry.stderr)

            design = (directory / "catalog/design-system.html").read_text(encoding="utf-8")
            review = directory / "review"
            links = ReviewLinks()
            links.feed(design)
            self.assertEqual(len(links.ids), len(set(links.ids)))
            self.assertEqual(set(links.fragments) - set(links.ids), set())
            self.assertIn("target-notice", links.ids)
            for name in PAGES:
                page = (review / name).read_text(encoding="utf-8")
                self.assertIn(f'data-view="{name}"', page)
                self.assertEqual("frappe-gantt.umd.js" in page, name == "build-plan.html")
            for name in GANTT_ASSETS:
                self.assertEqual((review / name).read_bytes(), (self.sample.parent / "viewer/vendor" / name).read_bytes())
            source = json.loads((review / "data.js").read_text(encoding="utf-8").partition("=")[2].strip().rstrip(";"))
            self.assertEqual(len(list(review.glob("capture-*.png"))), 5)
            self.assertNotIn("tablet", source["captures"]["safety"])
            for captures in source["captures"].values():
                for file in captures.values():
                    self.assertTrue((review / file).is_file())
            plan = json.loads((directory / "review/build-plan.json").read_text(encoding="utf-8"))
            self.assertTrue(self.validators["build-plan"].is_valid(plan))
            work = {i["id"]: i for i in plan["items"]}
            self.assertEqual(work["change-tile-label"]["sourceIds"], ["directory-tiles", "safety-tiles"])
            self.assertEqual(work["change-difficulty-filter"]["step"], 2)
            self.assertTrue(work["page-directory"]["blockedBy"])
            self.assertFalse(work["page-safety"]["blockedBy"])
            self.assertEqual(work["page-safety"]["wave"], 2)

    def test_distinct_reviewed_site_design_system(self):
        site = deepcopy(self.target)
        site["system"] = "Reviewed Site"
        site["revision"] = "reviewed-site-v1"
        site["designSystem"]["meta"] = {"name": "Reviewed Site"}
        site["designSystem"]["seeds"] = {"primary": "#224466", "secondary": "#994422"}
        site["capabilities"][0]["name"] = "Reviewed site colour"
        with TemporaryDirectory() as scratch:
            directory = Path(scratch)
            catalogue_path = directory / "site.json"
            catalogue_path.write_text(json.dumps(site), encoding="utf-8")
            output = directory / "review"
            subprocess.run([sys.executable, "-B", str(HERE / "first_glance.py"), "review",
                            "--catalog", str(self.sample / "target-catalog.json"),
                            "--site-design-system", str(catalogue_path),
                            "--inventory", str(self.sample / "source-inventory.json"),
                            "--mapping", str(self.sample / "mapping.json"), "--out", str(output)],
                           check=True, capture_output=True, text=True)
            design = (output / "design-system.html").read_text(encoding="utf-8")
            links = ReviewLinks()
            links.feed(design)
            self.assertEqual(len(links.ids), len(set(links.ids)))
            self.assertEqual(set(links.fragments) - set(links.ids), set())
            self.assertIn("site-target-forest", links.ids)
            self.assertIn("target-forest", links.ids)
            self.assertIn("Reviewed site colour", design)
            self.assertIn("Migration target · Trail Guide", design)
            self.assertIn("<title>Reviewed Site · Design System</title>", design)
            self.assertNotIn("Provisional Design System", design)
            self.assertFalse((output / "vibegov-swiss-poster.jpg").exists())
        site.pop("designSystem")
        self.assertIn("Provisional Design System", design_system(self.target, site))

    def test_rejects_stale_mapping_and_incomplete_dispositions(self):
        stale = {**self.maps, "targetRevision": "wrong"}
        with self.assertRaisesRegex(ValueError, "revisions"):
            self.map(stale)
        incomplete = {**self.maps, "decisions": self.maps["decisions"][1:]}
        with self.assertRaisesRegex(ValueError, "Mapping coverage differs"):
            self.map(incomplete)

    def test_rejects_unavailable_reuse_and_unknown_targets(self):
        invalid = deepcopy(self.maps)
        invalid["decisions"][0]["targets"][0]["id"] = "missing"
        with self.assertRaisesRegex(ValueError, "Unknown target"):
            self.map(invalid)
        self.caps["landing"]["availability"] = "candidate"
        with self.assertRaisesRegex(ValueError, "unavailable"):
            self.map(self.maps)

    def test_rejects_bounds_beyond_image_and_outside_assets(self):
        invalid = deepcopy(self.source)
        invalid["pages"][0]["captures"][0]["rectangles"][0]["width"] = 3000
        with self.assertRaisesRegex(ValueError, "exceeds capture bounds"):
            inventory(invalid, self.sample)
        invalid = deepcopy(self.source)
        invalid["pages"][0]["captures"][0]["asset"] = "../first_glance.py"
        with self.assertRaisesRegex(ValueError, "stay inside"):
            inventory(invalid, self.sample)

    def test_mismatch_cannot_supply_geometry(self):
        capture = self.source["pages"][0]["captures"][0]
        capture["status"] = "mismatch"
        capture["reason"] = "Observed a different route."
        self.assertFalse(self.validators["source-inventory"].is_valid(self.source))
        for key in ("rectangles", "asset", "width", "height"):
            capture.pop(key)
        self.assertTrue(self.validators["source-inventory"].is_valid(self.source))
        _, assets = inventory(self.source, self.sample)
        self.assertNotIn(("directory", "desktop"), assets)

    def test_rejects_dependency_cycle(self):
        self.maps["changes"][0]["dependsOn"] = ["difficulty-filter"]
        decisions, changes = self.map(self.maps)
        with self.assertRaisesRegex(ValueError, "Cyclic Build Plan dependencies"):
            build_plan(self.maps, decisions, changes, self.nodes, self.source)

    def test_shared_blocker_propagates_to_both_assemblies(self):
        self.maps["changes"][0]["blockers"] = ["Approved labels unavailable."]
        self.assertTrue(self.validators["mapping"].is_valid(self.maps))
        decisions, changes = self.map(self.maps)
        plan = build_plan(self.maps, decisions, changes, self.nodes, self.source)
        work = {i["id"]: i for i in plan["items"]}
        self.assertEqual(work["change-tile-label"]["blockedBy"], ["Approved labels unavailable."])
        self.assertIn("change-tile-label", work["page-safety"]["blockedBy"])
        self.assertIn("change-tile-label", work["page-directory"]["blockedBy"])

    def test_rejects_rollout_before_a_required_wave(self):
        self.maps["changes"][0]["wave"] = 3
        decisions, changes = self.map(self.maps)
        with self.assertRaisesRegex(ValueError, "scheduled before a required wave"):
            build_plan(self.maps, decisions, changes, self.nodes, self.source)

    def test_an_unrelated_uncaptured_site_can_still_be_reviewed(self):
        evidence = [{"kind": "declared", "reference": "Synthetic export", "note": "Source-only example."}]
        target = {"schemaVersion": 1, "system": "Library", "revision": "library-target", "capabilities": [
            {"id": "reading-room", "kind": "template", "name": "Reading room", "description": "Room guide.",
             "availability": "available", "evidence": evidence},
        ]}
        source = {"schemaVersion": 1, "site": "Reading Rooms", "revision": "library-source",
                  "viewports": [{"id": "kiosk", "width": 900, "height": 900}], "pages": [
                      {"id": "library", "path": "/library", "title": "Library", "locale": "en",
                       "publication": "draft", "dependencies": [], "evidence": evidence, "sections": [], "instances": [],
                       "captures": [{"viewportId": "kiosk", "status": "missing", "reason": "No kiosk capture."}]},
        ]}
        mapping_data = {"schemaVersion": 1, "targetRevision": "library-target", "sourceRevision": "library-source",
                        "decisions": [{"sourceId": "library", "disposition": "reuse", "targets": [{"id": "reading-room"}],
                                       "reason": "Uses the room guide.", "transforms": [], "gaps": [], "changeIds": []}],
                        "changes": []}
        for schema, artifact in (("target-catalog", target), ("source-inventory", source), ("mapping", mapping_data)):
            self.validators[schema].validate(artifact)
        nodes, images = inventory(source, self.sample)
        decisions, changes = mapping(mapping_data, target["revision"], source["revision"], catalogue(target), nodes)
        plan = build_plan(mapping_data, decisions, changes, nodes, source)
        output = bundle(source, target, decisions, images, plan)
        self.assertFalse(any(name.startswith("capture-") for name in output))
        self.assertIn("No kiosk capture.", output["data.js"])
        self.assertEqual([item["id"] for item in plan["items"]], ["page-library"])


if __name__ == "__main__":
    unittest.main()
