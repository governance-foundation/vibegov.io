"""Build the offline review surfaces from one validated snapshot."""
import hashlib
from html import escape
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
GANTT_ASSETS = ("frappe-gantt.umd.js", "frappe-gantt.css", "frappe-gantt-license.txt")
PAGES = {
    "dashboard.html": "Dashboard",
    "index.html": "First Glance Canvas",
    "catalog.html": "Component Catalog",
    "build-plan.html": "Build Plan",
    "feedback.html": "Feedback Console",
}


def shell(path, title):
    selected = ' aria-current="page"'
    navigation = "".join(
        f'<a href="{name}"{selected if name == path else ""}>{label}</a>'
        for name, label in PAGES.items()
    )
    gantt = (
        '<link rel="stylesheet" href="frappe-gantt.css">\n<script defer src="frappe-gantt.umd.js"></script>\n'
        if path == "build-plan.html" else ""
    )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file:; style-src 'self' file: 'unsafe-inline'; img-src 'self' file:; base-uri 'none'; form-action 'none'">
<title>{escape(title)} · First Glance</title>
{gantt}<link rel="stylesheet" href="viewer.css">
<script defer src="data.js"></script>
<script defer src="feedback.js"></script>
<script defer src="viewer.js"></script>
</head>
<body data-view="{path}">
<a class="skip" href="#content">Skip to content</a>
<header class="site-header"><div><a class="site-name" href="dashboard.html">First Glance</a><span id="site-title"></span></div>
<nav aria-label="Review tools">{navigation}<a href="design-system.html">Design System</a></nav></header>
<main id="content" tabindex="-1"><p role="status">Loading review…</p></main>
<noscript><p>The interactive review requires JavaScript. The Design System and Build Plan JSON are available separately.</p></noscript>
</body>
</html>
"""


def bundle(source, target, decisions, assets, plan):
    captures = {}
    outputs = {}
    for number, ((page, viewport), image) in enumerate(assets.items(), 1):
        filename = f"capture-{number}.png"
        outputs[filename] = image
        captures.setdefault(page, {})[viewport] = filename
    data = {
        "site": source["site"], "sourceRevision": source["revision"],
        "targetRevision": target["revision"], "targetSystem": target["system"],
        "viewports": source["viewports"], "pages": source["pages"],
        "target": target["capabilities"], "decisions": decisions,
        "captures": captures, "plan": plan["items"],
    }
    fingerprint = hashlib.sha256(json.dumps(data, sort_keys=True).encode("utf-8"))
    for content in assets.values():
        fingerprint.update(hashlib.sha256(content).digest())
    data["snapshot"] = fingerprint.hexdigest()[:20]
    outputs.update({path: shell(path, label) for path, label in PAGES.items()})
    outputs["data.js"] = f"window.FIRST_GLANCE = {json.dumps(data)};\n"
    for name in ("viewer.css", "viewer.js", "feedback.js"):
        outputs[name] = (HERE / "viewer" / name).read_bytes()
    for name in GANTT_ASSETS:
        outputs[name] = (HERE / "viewer/vendor" / name).read_bytes()
    return outputs
