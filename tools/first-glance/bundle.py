"""Build the offline review surfaces from one validated snapshot."""
import hashlib
from html import escape
import json
from pathlib import Path, PureWindowsPath

HERE = Path(__file__).resolve().parent
GANTT_ASSETS = ("frappe-gantt.umd.js", "frappe-gantt.css", "frappe-gantt-license.txt")
DS_DIR = HERE / "viewer" / "design-system"
DS_FONT_ASSETS = (
    "Fraunces-400-normal.woff2",
    "Fraunces-400-italic.woff2",
    "Newsreader-400-normal.woff2",
    "Newsreader-400-italic.woff2",
    "IBMPlexSans-400-normal.woff2",
    "IBMPlexSans-400-italic.woff2",
    "IBMPlexMono-400-normal.woff2",
    "IBMPlexMono-500-normal.woff2",
    "SourceSans3-400-normal.woff2",
    "SourceSans3-400-italic.woff2",
    "Fraunces-OFL.txt",
    "Newsreader-OFL.txt",
    "IBMPlex-OFL.txt",
    "SourceSans3-OFL.txt",
)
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
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file: 'unsafe-inline'; style-src 'self' file: 'unsafe-inline'; img-src 'self' file:; base-uri 'none'; form-action 'none'">
<meta name="color-scheme" content="light dark">
<title>{escape(title)} · First Glance</title>
{gantt}<link rel="stylesheet" href="viewer.css">
<script>
(function(){{
  var saved;
  try {{ saved = localStorage.getItem("first-glance-theme"); }} catch(e) {{}}
  var theme = saved === "dark" || saved === "light" ? saved
    : window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme;
}})();
</script>
<script defer src="data.js"></script>
<script defer src="feedback.js"></script>
<script defer src="viewer.js"></script>
</head>
<body data-view="{path}">
<a class="skip" href="#content">Skip to content</a>
<header class="site-header"><div><a class="site-name" href="dashboard.html">First Glance</a><span id="site-title"></span></div>
<nav aria-label="Review tools">{navigation}<a href="design-system.html">Design System</a></nav>
<div class="actions theme-toggle" role="group" aria-label="Theme">
<button type="button" class="button" data-theme-toggle="light" aria-pressed="true">Light</button>
<button type="button" class="button" data-theme-toggle="dark" aria-pressed="false">Dark</button>
</div>
</header>
<main id="content" tabindex="-1"><p role="status">Loading review…</p></main>
<noscript><p>The interactive review requires JavaScript. The Design System and Build Plan JSON are available separately.</p></noscript>
</body>
</html>
"""


def design_system_assets(target):
    """Bundle design system assets (fonts, CSS, JS, color engine, hero image)."""
    outputs = {}

    outputs["viewer.css"] = (HERE / "viewer" / "viewer.css").read_bytes()

    for name in ("design-system.css", "design-system.js", "color.js"):
        path = DS_DIR / name
        if path.is_file():
            outputs[name] = path.read_bytes()

    for name in DS_FONT_ASSETS:
        outputs[f"fonts/{name}"] = (DS_DIR / "fonts" / name).read_bytes()

    ds_config = target.get("designSystem", {})
    meta = ds_config.get("meta", {})
    hero = meta.get("hero", {})
    hero_image = hero.get("image")
    if hero_image:
        if Path(hero_image).name != hero_image or PureWindowsPath(hero_image).name != hero_image:
            raise ValueError("Design System hero image must be an asset filename")
        hero_path = DS_DIR / "assets" / hero_image
        if not hero_path.is_file():
            raise ValueError(f"Design System hero image is missing: {hero_image}")
        outputs[hero_image] = hero_path.read_bytes()

    return outputs


def bundle(source, target, decisions, assets, plan, site=None):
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
    if site is not None:
        data["siteDesignSystemRevision"] = site["revision"]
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
    outputs.update(design_system_assets(site if site is not None else target))
    return outputs
