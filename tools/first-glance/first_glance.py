"""Validate and generate portable First Glance review artifacts."""
import argparse
import json
from pathlib import Path
import sys

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

import render
from bundle import bundle, design_system_assets

HERE = Path(__file__).resolve().parent
ACTIONS = {"extend", "new"}
TARGET_KINDS = {
    "page": {"template"},
    "section": {"slot", "composition"},
    "instance": {"primitive", "component", "composition"},
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def index(items, key, label):
    result = {}
    for item in items:
        value = item[key]
        require(value not in result, f"Duplicate {label}: {value}")
        result[value] = item
    return result


def validators():
    schemas = [json.loads(path.read_text(encoding="utf-8"))
               for path in sorted((HERE / "schemas").glob("*.schema.json"))]
    registry = Registry().with_resources(
        (schema["$id"], Resource.from_contents(schema)) for schema in schemas
    )
    result = {}
    for schema in schemas:
        Draft202012Validator.check_schema(schema)
        name = schema["$id"].rsplit("/", 1)[-1].split(".")[0]
        result[name] = Draft202012Validator(schema, registry=registry)
    return result


def validate(validator, data, name):
    error = next(validator.iter_errors(data), None)
    if error:
        raise ValueError(f"{name} {error.json_path}: {error.message}")


def read(path, validator, name):
    data = json.loads(path.read_text(encoding="utf-8"))
    validate(validator, data, name)
    return data


def catalogue(data):
    capabilities = index(data["capabilities"], "id", "capability")
    for cid, capability in capabilities.items():
        available = capability["availability"] == "available"
        require(not available or any(e["kind"] != "unverified" for e in capability["evidence"]),
                f"Available capability requires evidence: {cid}")
        parent = capability.get("parent")
        if capability["kind"] == "slot":
            require(parent in capabilities and capabilities[parent]["kind"] == "template",
                    f"Slot requires a template parent: {cid}")
        else:
            require(parent is None, f"Only slots have a template parent: {cid}")
        for reference in capability.get("allows", []) + capability.get("dependencies", []):
            require(reference in capabilities, f"Unknown capability reference {reference} on {cid}")
        index(capability.get("variants", []), "id", f"variant on {cid}")
        index(capability.get("fields", []), "id", f"field on {cid}")
    return capabilities


def inventory(data, directory):
    viewports = index(data["viewports"], "id", "viewport")
    index(data["pages"], "path", "page path")
    all_nodes = {}
    images = {}
    for page in data["pages"]:
        pid = page["id"]
        sections = index(page["sections"], "id", f"Section on {pid}")
        instances = index(page["instances"], "id", f"instance on {pid}")
        nodes = [(page, "page", None)]
        nodes.extend((section, "section", pid) for section in sections.values())
        nodes.extend((instance, "instance", instance["parent"]) for instance in instances.values())
        for record, kind, parent in nodes:
            sid = record["id"]
            require(sid not in all_nodes, f"Duplicate source ID: {sid}")
            all_nodes[sid] = {"id": sid, "kind": kind, "page": pid, "parent": parent}
        for sid, instance in instances.items():
            seen = {sid}
            parent = instance["parent"]
            while parent in instances:
                require(parent not in seen, f"Cyclic source hierarchy at {sid}")
                seen.add(parent)
                parent = instances[parent]["parent"]
            require(parent in sections, f"Instance {sid} must resolve to a Section on {pid}")
        captures = index(page["captures"], "viewportId", f"capture on {pid}")
        require(captures.keys() == viewports.keys(), f"Page {pid} needs one result per viewport")
        for vid, capture in captures.items():
            if capture["status"] != "captured":
                continue
            rectangles = index(capture["rectangles"], "sourceId", f"rectangle on {pid}/{vid}")
            for sid, rect in rectangles.items():
                require(sid in sections or sid in instances, f"Rectangle {sid} is outside page {pid}")
                require(rect["x"] + rect["width"] <= capture["width"]
                        and rect["y"] + rect["height"] <= capture["height"],
                        f"Rectangle {sid} exceeds capture bounds on {pid}/{vid}")
            images[pid, vid] = render.load_image(directory, capture["asset"],
                                                capture["width"], capture["height"])
    return all_nodes, images


def mapping(data, target_revision, source_revision, capabilities, nodes):
    require(data["targetRevision"] == target_revision and data["sourceRevision"] == source_revision,
            "Mapping revisions must match the supplied catalog and inventory")
    decisions = index(data["decisions"], "sourceId", "mapping")
    require(decisions.keys() == nodes.keys(),
            f"Mapping coverage differs: missing {sorted(nodes.keys() - decisions.keys())}, "
            f"unknown {sorted(decisions.keys() - nodes.keys())}")
    changes = index(data["changes"], "id", "change draft")
    index(data["changes"], "targetId", "change draft target")
    used_changes = set()
    for sid, decision in decisions.items():
        node = nodes[sid]
        disposition = decision["disposition"]
        targets = decision["targets"]
        change_ids = decision["changeIds"]
        parent = node["parent"]
        if parent and decisions[parent]["disposition"] == "excluded":
            require(disposition == "excluded", f"Excluded parent has a retained child: {sid}")
        if disposition == "excluded":
            require(decision.get("reviewedBy") and not targets and not change_ids,
                    f"Exclusion requires a reviewer and no targets or changes: {sid}")
        elif disposition != "investigate":
            require(targets, f"Mapping requires a target: {sid}")
        if disposition in ACTIONS:
            require(change_ids and decision["gaps"], f"Target change requires a draft and a gap: {sid}")
        if disposition == "investigate":
            require(decision["gaps"], f"Investigation requires a recorded gap: {sid}")

        target_ids = {target["id"] for target in targets}
        for target in targets:
            cid = target["id"]
            require(cid in capabilities, f"Unknown target {cid} on {sid}")
            capability = capabilities[cid]
            require(capability["kind"] in TARGET_KINDS[node["kind"]],
                    f"Target kind {capability['kind']} cannot map {node['kind']} {sid}")
            if disposition in {"reuse", "compose"}:
                require(capability["availability"] == "available",
                        f"Target {cid} is unavailable for {disposition} on {sid}")
            if "variant" in target:
                require(target["variant"] in {v["id"] for v in capability.get("variants", [])},
                        f"Unknown target variant on {cid} for {sid}")
        for change_id in change_ids:
            require(change_id in changes, f"Unknown change {change_id} on {sid}")
            require(changes[change_id]["targetId"] in target_ids,
                    f"Change {change_id} does not belong to a target on {sid}")
        used_changes.update(change_ids)
    for cid, change in changes.items():
        for dependency in change["dependsOn"]:
            require(dependency in changes, f"Unknown change dependency {dependency} on {cid}")
            used_changes.add(dependency)
        for dependency in change.get("recommended", []):
            require(dependency in changes and dependency != cid,
                    f"Invalid recommended change reference {dependency} on {cid}")
    require(used_changes == changes.keys(),
            f"Changes without a source mapping or dependent change: {sorted(changes.keys() - used_changes)}")
    return decisions, changes


def build_plan(mapping_data, decisions, changes, nodes, source):
    items = {}
    source_by_change = {cid: [] for cid in changes}
    source_by_page = {page["id"]: [] for page in source["pages"]}
    for sid, node in nodes.items():
        source_by_page[node["page"]].append(sid)
        for cid in decisions[sid]["changeIds"]:
            source_by_change[cid].append(sid)
    for cid, change in changes.items():
        item_id = f"change-{cid}"
        items[item_id] = {
            **{key: change[key] for key in ("targetId", "title", "description", "requirements", "scenarios")},
            "id": item_id,
            "kind": "change",
            "sourceIds": source_by_change[cid],
            "dependsOn": [f"change-{dependency}" for dependency in change["dependsOn"]],
            "recommended": [f"change-{dependency}" for dependency in change.get("recommended", [])],
            "blockedBy": list(change.get("blockers", [])),
            **({"wave": change["wave"]} if "wave" in change else {}),
        }

    for page in source["pages"]:
        pid = page["id"]
        if decisions[pid]["disposition"] == "excluded":
            continue
        source_ids = [sid for sid in source_by_page[pid]
                      if decisions[sid]["disposition"] != "excluded"]
        dependencies = sorted({f"change-{cid}" for sid in source_ids
                               for cid in decisions[sid]["changeIds"]})
        blocked_by = [f"{sid}: {decisions[sid]['reason']}" for sid in source_ids
                      if decisions[sid]["disposition"] == "investigate"
                      or (decisions[sid]["gaps"] and not decisions[sid]["changeIds"])]
        item_id = f"page-{pid}"
        items[item_id] = {
            "id": item_id, "kind": "assembly", "title": f"Assemble {page['title']}",
            "description": f"Apply the reviewed mapping for {page['path']}.",
            "requirements": ["Preserve approved content, order, metadata and dependencies from the page mapping."],
            "scenarios": ["Compare authored content and rendered output against the route mapping."],
            "sourceIds": source_ids, "dependsOn": dependencies, "blockedBy": blocked_by,
            **({"wave": page["wave"]} if "wave" in page else {}),
        }

    ordered = {}
    pending = dict(items)
    while pending:
        ready = sorted(item_id for item_id, item in pending.items()
                       if set(item["dependsOn"]) <= ordered.keys())
        require(ready, f"Cyclic Build Plan dependencies: {', '.join(sorted(pending))}")
        for item_id in ready:
            item = pending.pop(item_id)
            prerequisites = [ordered[dependency] for dependency in item["dependsOn"]]
            first_wave = max((prerequisite["wave"] for prerequisite in prerequisites), default=1)
            item.setdefault("wave", first_wave)
            require(item["wave"] >= first_wave, f"{item_id} is scheduled before a required wave")
            item["step"] = 1 + max((prerequisite["step"] for prerequisite in prerequisites), default=0)
            item["blockedBy"] = list(dict.fromkeys([
                *item["blockedBy"], *(p["id"] for p in prerequisites if p["blockedBy"])
            ]))
            ordered[item_id] = item
    return {
        "schemaVersion": 1,
        "sourceRevision": mapping_data["sourceRevision"],
        "targetRevision": mapping_data["targetRevision"],
        "items": list(ordered.values()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("catalog", "review"):
        command = commands.add_parser(name)
        command.add_argument("--catalog", type=Path, required=True)
        command.add_argument("--out", type=Path, required=True)
        if name == "review":
            command.add_argument("--inventory", type=Path, required=True)
            command.add_argument("--mapping", type=Path, required=True)
            command.add_argument("--site-design-system", type=Path,
                                 help="Reviewed site catalogue when it differs from the migration target")
    args = parser.parse_args()

    try:
        require(not args.out.exists(), f"Output already exists: {args.out}")
        checks = validators()
        target = read(args.catalog, checks["target-catalog"], "target catalog")
        capabilities = catalogue(target)
        site = None
        if args.command == "review" and args.site_design_system:
            site = read(args.site_design_system, checks["target-catalog"], "site design system")
            catalogue(site)
        outputs = {"design-system.html": render.design_system(target, site)}
        outputs.update(design_system_assets(site if site is not None else target))
        if args.command == "review":
            source = read(args.inventory, checks["source-inventory"], "source inventory")
            nodes, images = inventory(source, args.inventory.resolve().parent)
            mappings = read(args.mapping, checks["mapping"], "mapping")
            decisions, changes = mapping(mappings, target["revision"], source["revision"],
                                         capabilities, nodes)
            plan = build_plan(mappings, decisions, changes, nodes, source)
            validate(checks["build-plan"], plan, "build plan")
            outputs.update(bundle(source, target, decisions, images, plan, site))
            outputs["build-plan.json"] = json.dumps(plan, indent=2, ensure_ascii=False) + "\n"
        args.out.mkdir(parents=True)
        created = []
        created_dirs = []
        try:
            for name, value in outputs.items():
                path = args.out / name
                if path.parent != args.out and not path.parent.exists():
                    path.parent.mkdir(parents=True, exist_ok=True)
                    created_dirs.append(path.parent)
                with path.open("xb") as stream:
                    created.append(path)
                    stream.write(value.encode("utf-8") if isinstance(value, str) else value)
        except OSError:
            for path in created:
                path.unlink()
            for dir_path in reversed(created_dirs):
                try:
                    dir_path.rmdir()
                except OSError:
                    pass
            args.out.rmdir()
            raise
        print(f"Generated {', '.join(outputs)} in {args.out}")
        return 0
    except (ValueError, OSError) as error:
        print(f"First Glance: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
