"""Render self-contained review pages with inert inputs and local capture assets."""
import base64
from html import escape
import json
from pathlib import PureWindowsPath
import struct


CSS = """
:root{color-scheme:light dark;--paper:light-dark(#f4f6f5,#14201d);--card:light-dark(#fff,#1d2c28);
--ink:light-dark(#14221e,#e5efeb);--muted:light-dark(#4b6058,#b0c5bb);--line:light-dark(#cad8d2,#49625a);
--link:light-dark(#005a48,#93e2ca);--focus:#d26213}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);
font:1rem/1.55 system-ui,sans-serif}h1,h2,h3,h4,p{margin-block-start:0}h1{font-size:clamp(2rem,5vw,3.6rem);
line-height:1.08;letter-spacing:-.04em;margin-block-end:.55em}h2{font-size:1.85rem}
h3{font-size:1.28rem}a{color:var(--link);text-underline-offset:.18em}
a:focus-visible{outline:3px solid var(--focus);outline-offset:3px}a:hover{text-decoration-thickness:2px}
code{overflow-wrap:anywhere}header,main{width:min(100% - 2rem,76rem);margin-inline:auto}
header{padding-block:2.5rem 1.25rem}main{padding-bottom:3rem}nav{display:flex;gap:.8rem 1.5rem;
flex-wrap:wrap;margin-block-end:1rem}section,article{scroll-margin-top:1rem}
section{margin-block:1.5rem 2rem}article,.surface,figure{background:var(--card);border:1px solid var(--line);
border-radius:.75rem;padding:1rem;margin:0 0 .75rem;min-width:0;overflow-wrap:anywhere}
article:target,section:target{outline:3px solid var(--focus);outline-offset:2px}
.muted,small,figcaption{color:var(--muted)}p:last-child,ul:last-child{margin-bottom:0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr));gap:.75rem}
.views{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:.75rem;
align-items:start;margin-block:1rem}.frame{position:relative;margin-block:.75rem;line-height:0}
.frame img{width:100%;height:auto}.region{position:absolute;border:2px solid #e2781f;
background:#e2781f27}.region:hover,.region:focus-visible,.region:target{background:#e2781f66;
border-color:#151515;outline:2px solid #ffb85a;z-index:99}.metrics{display:flex;flex-wrap:wrap;gap:1.2rem}
.metrics div{min-width:8rem}.metrics dt{color:var(--muted)}.metrics dd{font-size:1.7rem;margin:0;font-weight:700}
details{margin-top:.7rem}summary{cursor:pointer}ul,ol{padding-inline-start:1.3rem}
"""


def h(value):
    return escape(str(value), quote=True)


def link(fragment, label):
    return f'<a href="#{h(fragment)}">{h(label)}</a>'


def links(items):
    return ", ".join(items) or "None"


def list_items(items, tag="ul"):
    return f"<{tag}>" + "".join(f"<li>{item}</li>" for item in items) + f"</{tag}>" if items else ""


def document(title, subtitle, navigation, body):
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '
        'style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">'
        f"<title>{h(title)}</title><style>{CSS}</style></head><body><header>"
        f"<h1>{h(title)}</h1><p>{h(subtitle)}</p><nav aria-label=\"Review navigation\">{navigation}</nav>"
        f"</header><main>{body}</main></body></html>\n"
    )


def load_image(directory, asset, width, height):
    candidate = directory / asset
    if PureWindowsPath(asset).anchor or not candidate.resolve().is_relative_to(directory):
        raise ValueError(f"Capture asset must stay inside the inventory directory: {asset}")
    raw = candidate.read_bytes()
    if (len(raw) < 33 or raw[:8] != b"\x89PNG\r\n\x1a\n" or raw[12:16] != b"IHDR"
            or struct.unpack(">II", raw[16:24]) != (width, height)):
        raise ValueError(f"Capture must be a PNG matching the recorded dimensions: {asset}")
    return "data:image/png;base64," + base64.b64encode(raw).decode("ascii")


def evidence(records):
    return list_items([f"{h(e['kind'])} · {h(e['reference'])} · {h(e['note'])}" for e in records])


def target_body(target, mapped=None):
    capability_by_id = {cap["id"]: cap for cap in target["capabilities"]}
    groups = {}
    for cap in target["capabilities"]:
        groups.setdefault(cap["kind"], []).append(cap)
    body = []
    for kind, title in (("token", "Foundations"), ("template", "Templates"), ("slot", "Slots"),
                        ("primitive", "Primitives"), ("component", "Components"),
                        ("composition", "Compositions")):
        cards = []
        for cap in groups.get(kind, []):
            cid = cap["id"]
            details = []
            if "value" in cap:
                details.append(f"<p>Value <code>{h(cap['value'])}</code></p>")
            if "parent" in cap:
                details.append(f"<p>Template {link('target-' + cap['parent'], capability_by_id[cap['parent']]['name'])}</p>")
            for key, label in (("allows", "Allows"), ("dependencies", "Depends on")):
                if cap.get(key):
                    refs = links(link("target-" + ref, capability_by_id[ref]["name"]) for ref in cap[key])
                    details.append(f"<p>{label} {refs}</p>")
            if cap.get("fields"):
                fields = []
                for field in cap["fields"]:
                    default = f" · default {h(json.dumps(field['default'], ensure_ascii=False))}" if "default" in field else ""
                    required = "required" if field["required"] else "optional"
                    fields.append(f"<strong>{h(field['id'])}</strong> · {h(field['type'])} · {required}"
                                  f"{default} · {h(field['description'])}")
                details.append("<h4>Fields</h4>" + list_items(fields))
            if cap.get("variants"):
                variants = [f"{h(v['name'])} · {h(v['description'])}" for v in cap["variants"]]
                details.append("<h4>Variants</h4>" + list_items(variants))
            for key, label in (("states", "States and behavior"), ("examples", "Example references")):
                if cap.get(key):
                    details.append(f"<h4>{label}</h4>" + list_items([h(item) for item in cap[key]]))
            if mapped is not None:
                occurrences = mapped.get(cid, [])
                details.append("<h4>Mapped source</h4>" + (list_items(occurrences) or "<p>Unused in this review.</p>"))
            cards.append(
                f'<article id="target-{h(cid)}"><h3>{h(cap["name"])}</h3>'
                f'<p class="muted">{h(cap["availability"])} · <code>{h(cid)}</code></p>'
                f'<p>{h(cap["description"])}</p>{"".join(details)}'
                f"<details><summary>Evidence</summary>{evidence(cap['evidence'])}</details></article>"
            )
        if cards:
            body.append(f'<h3>{title}</h3><div class="grid">{"".join(cards)}</div>')
    return "".join(body)


def design_system(target):
    return document(f'{target["system"]} Design System', f'Revision {target["revision"]}',
                    link("capabilities", "Browse capabilities"),
                    '<section id="capabilities"><h2>Target capabilities</h2>' + target_body(target) + "</section>")


def view(page, capture, viewport, images, labels, body_ids):
    vid = viewport["id"]
    requested = f'{viewport["width"]} × {viewport["height"]}'
    heading = f'<figcaption><strong>{h(vid)}</strong> · {requested}</figcaption>'
    status = capture["status"]
    if status != "captured":
        details = f"<p>{h(status.title())} · {h(capture['reason'])}</p>"
        if "finalUrl" in capture:
            details += f"<p class=\"muted\">{h(capture['requestedUrl'])} → {h(capture['finalUrl'])}</p>"
        return f"<figure>{heading}{details}</figure>"

    width, height = capture["width"], capture["height"]
    regions = []
    local_rects = {rect["sourceId"]: rect for rect in capture["rectangles"]}
    for sid in (sid for sid in labels if sid in local_rects):
        rect = local_rects[sid]
        x, y, w, ht = (rect["x"] / width, rect["y"] / height, rect["width"] / width, rect["height"] / height)
        region_css = f"left:{x:.6%};top:{y:.6%};width:{w:.6%};height:{ht:.6%}"
        label = f"{labels[sid]} · {vid}"
        regions.append(f'<a class="region" id="region-{h(vid)}:{h(sid)}" href="#source-{h(sid)}" '
                       f'aria-label="{h(label)}" title="{h(label)}" style="{region_css}"></a>')
    placed = len(body_ids & local_rects.keys())
    provenance = (
        f"<p><strong>{placed}/{len(body_ids)}</strong> body regions measured</p>"
        f"<p class=\"muted\">{h(capture['capturedFrom'])} · {h(capture['reference'])}<br>"
        f"{h(capture['requestedUrl'])} → {h(capture['finalUrl'])}</p>"
    )
    return (
        f'<figure>{heading}<div class="frame"><img src="{images[page["id"], vid]}" '
        f'width="{width}" height="{height}" alt="{h(page["title"])} at the {h(vid)} viewport">'
        f'{"".join(regions)}</div>{provenance}</figure>'
    )


def ordered_sections(page, viewports):
    captures = {capture["viewportId"]: capture for capture in page["captures"]}
    section_ids = {section["id"] for section in page["sections"] if section["zone"] == "body"}
    visual = {}
    for viewport in viewports:
        capture = captures[viewport["id"]]
        visual = {rect["sourceId"]: (rect["y"], rect["x"])
                  for rect in capture.get("rectangles", []) if rect["sourceId"] in section_ids}
        if visual:
            break
    return sorted(page["sections"], key=lambda section: visual.get(section["id"], (float("inf"), 0)))


def review(source, target, decisions, nodes, images, plan):
    target_names = {cap["id"]: cap["name"] for cap in target["capabilities"]}
    item_by_id = {item["id"]: item for item in plan["items"]}
    source_labels = {}
    pages = []
    for page in source["pages"]:
        pid = page["id"]
        sections = ordered_sections(page, source["viewports"])
        labels = {}
        body_ids = set()
        number = 0
        for section in sections:
            if section["zone"] == "body":
                number += 1
                labels[section["id"]] = f"Section {number} · {section['title']}"
                body_ids.add(section["id"])
            else:
                labels[section["id"]] = f"Chrome · {section['title']}"
        for instance in page["instances"]:
            labels[instance["id"]] = instance["type"]
        for instance in page["instances"]:
            parent = instance["parent"]
            while nodes[parent]["kind"] == "instance":
                parent = nodes[parent]["parent"]
            if parent in body_ids:
                body_ids.add(instance["id"])
        source_labels.update({pid: page["title"], **labels})
        captures = {capture["viewportId"]: capture for capture in page["captures"]}
        views = "".join(view(page, captures[vp["id"]], vp, images, labels, body_ids)
                        for vp in source["viewports"])
        mapping_ids = [pid, *labels]
        bill = []
        source_evidence = {record["id"]: record["evidence"] for record in [page, *page["instances"]]}
        descriptions = {instance["id"]: instance["description"] for instance in page["instances"]}
        for sid in mapping_ids:
            decision = decisions[sid]
            targets = links(link("target-" + ref["id"],
                                 f"{target_names[ref['id']]} ({ref['variant']})" if "variant" in ref else target_names[ref["id"]])
                            for ref in decision["targets"])
            changes = links(link("plan-change-" + cid, item_by_id[f"change-{cid}"]["title"])
                            for cid in decision["changeIds"])
            geometry = links(link(f"region-{vid}:{sid}", vid) for vid, capture in captures.items()
                             if any(rect["sourceId"] == sid for rect in capture.get("rectangles", [])))
            parent = nodes[sid]["parent"]
            hierarchy = f"<p>Within {link('source-' + parent, source_labels[parent])}</p>" if parent else ""
            gaps = list_items([f"{h(gap['kind'])} · {h(gap['description'])}" for gap in decision["gaps"]])
            transforms = list_items([f"{h(t['source'])} → {h(t['target'])} · {h(t['rule'])}"
                                     for t in decision["transforms"]])
            reviewer = f"<p>Reviewed by {h(decision['reviewedBy'])}</p>" if "reviewedBy" in decision else ""
            provenance = evidence(source_evidence[sid]) if sid in source_evidence else ""
            description = f"<p>{h(descriptions[sid])}</p>" if sid in descriptions else ""
            bill.append(
                f'<article id="source-{h(sid)}"><h4>{h(source_labels[sid])}</h4>'
                f'<p><strong>{h(decision["disposition"].title())}</strong> · {h(decision["reason"])}</p>'
                f"{description}{hierarchy}<p>Targets {targets}<br>Evidence regions {geometry}<br>Shared work {changes}</p>"
                f"{reviewer}{gaps}{transforms}{provenance}</article>"
            )
        assembly = link(f"plan-page-{pid}", "Open page assembly") if f"page-{pid}" in item_by_id else "Page excluded from assembly"
        pages.append(
            f'<section class="surface" id="page-{h(pid)}"><h3>{h(page["title"])}</h3>'
            f'<p><code>{h(page["path"])}</code> · {h(page["locale"])} · {h(page["publication"])} · {assembly}</p>'
            f'<p>Source dependencies {h(", ".join(page["dependencies"]) or "None recorded")}</p>'
            f'<div class="views">{views}</div><h3>Page bill of materials</h3><div class="grid">{"".join(bill)}</div></section>'
        )

    mapped = {}
    for sid, decision in decisions.items():
        for cid in dict.fromkeys(ref["id"] for ref in decision["targets"]):
            mapped.setdefault(cid, []).append(link("source-" + sid, source_labels[sid]))
    plan_cards = []
    for item in plan["items"]:
        pid = item["id"]
        dependencies = links(link("plan-" + dep, item_by_id[dep]["title"]) for dep in item["dependsOn"])
        source_links = links(link("source-" + sid, source_labels[sid]) for sid in item["sourceIds"])
        blocked = list_items([h(value) for value in item["blockedBy"]])
        status = "Blocked" if blocked else "Proposed"
        plan_cards.append(
            f'<article id="plan-{h(pid)}"><h3>{h(item["title"])}</h3>'
            f'<p class="muted">Step {item["step"]} · {h(item["kind"])} · {status}</p>'
            f'<p>{h(item["description"])}</p><p>Prerequisites {dependencies}<br>Source {source_links}</p>'
            f'{blocked}<h4>Acceptance criteria</h4>{list_items([h(r) for r in item["requirements"]])}'
            f'<h4>Test scenarios</h4>{list_items([h(s) for s in item["scenarios"]])}</article>'
        )
    image_count = len(images)
    view_count = sum(len(page["captures"]) for page in source["pages"])
    metrics = {
        "Source pages": len(pages), "Captured views": f"{image_count}/{view_count}",
        "Mapped decisions": len(decisions), "Gap occurrences": sum(bool(d["gaps"]) for d in decisions.values()),
        "Shared changes": sum(i["kind"] == "change" for i in plan["items"]),
        "Blocked items": sum(bool(i["blockedBy"]) for i in plan["items"]),
    }
    summary = "".join(f"<div><dt>{h(key)}</dt><dd>{h(value)}</dd></div>" for key, value in metrics.items())
    navigation = " ".join([link("canvas", "Canvas and mappings"), link("catalog", "Target catalogue"),
                           link("plan", "Build Plan"), '<a href="build-plan.json">Build Plan JSON</a>'])
    page_links = list_items([link("page-" + p["id"], p["title"]) for p in source["pages"]])
    body = (
        f'<section class="surface" aria-label="Review summary"><dl class="metrics">{summary}</dl></section>'
        f'<section id="canvas"><h2>Canvas and mappings</h2>{page_links}{"".join(pages)}</section>'
        f'<section id="catalog"><h2>Target catalogue</h2>{target_body(target, mapped)}</section>'
        f'<section id="plan"><h2>Build Plan</h2><p>Steps represent prerequisite order.</p>'
        f'<div class="grid">{"".join(plan_cards)}</div></section>'
    )
    return document(f'{source["site"]} First Glance Canvas',
                    f'Source {source["revision"]} · Target {target["system"]} {target["revision"]}', navigation, body)
