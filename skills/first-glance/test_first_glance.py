"""Regression checks for the shared offline First Glance contract."""
from copy import deepcopy
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from first_glance import HERE, build_plan, catalogue, inventory, mapping, validators


class ReviewLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.fragments = []
        self.images = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        href = attrs.get("href", "")
        if href.startswith("#"):
            self.fragments.append(href[1:])
        if tag == "img":
            self.images.append(attrs["src"])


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
                retry = subprocess.run(args, capture_output=True, text=True)
                self.assertNotEqual(retry.returncode, 0)
                self.assertIn("Output already exists", retry.stderr)

            design = (directory / "catalog/design-system.html").read_text(encoding="utf-8")
            review = (directory / "review/index.html").read_text(encoding="utf-8")
            for html in (design, review):
                links = ReviewLinks()
                links.feed(html)
                self.assertEqual(len(links.ids), len(set(links.ids)))
                self.assertEqual(set(links.fragments) - set(links.ids), set())
                self.assertIn("target-notice", links.ids)
            self.assertEqual(len(links.images), 5)
            self.assertTrue(all(img.startswith("data:image/png;base64,") for img in links.images))
            self.assertIn("Unused in this review.", review)
            self.assertIn("no tablet capture", review)
            plan = json.loads((directory / "review/build-plan.json").read_text(encoding="utf-8"))
            self.assertTrue(self.validators["build-plan"].is_valid(plan))
            work = {i["id"]: i for i in plan["items"]}
            self.assertEqual(work["change-tile-label"]["sourceIds"], ["directory-tiles", "safety-tiles"])
            self.assertEqual(work["change-difficulty-filter"]["step"], 2)
            self.assertTrue(work["page-directory"]["blockedBy"])
            self.assertFalse(work["page-safety"]["blockedBy"])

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


if __name__ == "__main__":
    unittest.main()
