"""Render self-contained review pages with inert inputs and local capture assets."""
from html import escape
import json
from pathlib import PureWindowsPath
import re
import struct


DESIGN_SYSTEM_SECTIONS = [
    ("ds-intro", "01", "Introduction"),
    ("ds-colour", "02", "Colour"),
    ("ds-typography", "03", "Typography"),
    ("ds-shape", "04", "Space & shape"),
    ("ds-motion", "05", "Motion"),
    ("ds-icons", "06", "Iconography"),
    ("ds-components", "07", "Components"),
    ("ds-export", "08", "Export"),
    ("ds-capabilities", "09", "Capability reference"),
]


CSS = """
:root{
  color-scheme:light dark;
  --paper:light-dark(#f4f6f5,#14201d);--card:light-dark(#fff,#1d2c28);
  --ink:light-dark(#14221e,#e5efeb);--muted:light-dark(#4b6058,#b0c5bb);
  --line:light-dark(#cad8d2,#49625a);--canvas:light-dark(#e8f0eb,#243933);
  --link:light-dark(#005a48,#93e2ca);--focus:light-dark(#9a4b09,#ffaf72);
}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:1rem/1.55 system-ui,sans-serif}
h1,h2,h3,h4,p,figure{margin-block-start:0}
h1{font-size:clamp(2.25rem,6vw,4.25rem);line-height:1.04;letter-spacing:-.05em;margin-block-end:.45em}
h2{font-size:clamp(1.5rem,4vw,2rem);letter-spacing:-.035em;margin-block-end:.4em}
h3{font-size:1.24rem;margin-block-end:.4em}
h4{margin-block-end:.25rem}
a{color:var(--link);text-underline-offset:.18em}
:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
a:hover{text-decoration-thickness:2px}
header,main{width:min(100% - 2rem,76rem);margin-inline:auto}
header{padding-block:clamp(2.5rem,8vw,5rem) 1.25rem}
main{padding-bottom:3rem}
.skip{position:absolute;inset:.5rem auto auto .5rem;z-index:1;padding:.6rem;background:var(--card)}
.skip:not(:focus){clip-path:inset(50%)}
nav{display:flex;gap:.55rem;flex-wrap:wrap;margin-block:1.5rem 0}
nav a{display:inline-block;padding:.4rem .8rem;border:1px solid var(--line);border-radius:.55rem;background:var(--card)}
section,article{scroll-margin-top:1rem}
section{padding-block:1.6rem 2.1rem;border-block-start:1px solid var(--line)}
section>p{max-width:64ch;color:var(--muted);margin-block-end:1.1rem}
article{background:var(--card);border:1px solid var(--line);border-radius:.8rem;
  padding:clamp(.9rem,3vw,1.35rem);min-width:0;overflow-wrap:anywhere}
article:target,section:target{outline:3px solid var(--focus);outline-offset:2px}
.muted,figcaption{color:var(--muted)}
p:last-child,ul:last-child{margin-bottom:0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr));gap:1rem;align-items:start}
.specimen{margin:1rem 0;border:1px solid var(--line);border-radius:.55rem;padding:1rem;background:var(--canvas)}
.type-sample{overflow-wrap:anywhere}
.swatch{height:5.25rem;border:1px solid var(--line);border-radius:.35rem}
.measure{display:flex;align-items:center;min-height:2.5rem;overflow-x:auto}
.measure span{flex:none;height:1.2rem;border-inline:1px solid var(--link);background:var(--link)}
.specimen figcaption{margin-block-start:.65rem;font-size:.9rem}
.schematic ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.45rem;margin:.55rem 0 0}
.schematic>ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr))}
.schematic li{min-width:0;padding:.35rem .65rem;border:1px dashed var(--line);border-radius:.45rem;background:var(--card)}
.schematic a{display:inline-block}
.capability-dependencies{display:flex;flex-wrap:wrap;gap:.4rem;padding:0;list-style:none}
.capability-dependencies li{display:flex;align-items:center;gap:.45rem;padding:.25rem .55rem;
  border:1px solid var(--line);border-radius:.45rem;background:var(--card)}
.dependency-color{width:.9rem;height:.9rem;border:1px solid var(--line);border-radius:.2rem;flex:none}
.field-list{display:grid;gap:.45rem;margin:.55rem 0 1rem;padding:0;list-style:none}
.field-list li{padding:.55rem .65rem;border:1px solid var(--line);border-radius:.45rem;background:var(--canvas)}
details{margin-top:.8rem}
summary{cursor:pointer}
ul,ol{padding-inline-start:1.3rem}
"""

GROUPS = (
    ("token", "tokens", "Tokens", "Values for color, spacing, and other visual decisions."),
    ("typography", "typography", "Typography", "Type specimens use supported settings and available local fonts. Each specimen lists the declared values."),
    ("template", "templates", "Templates", "See the slots and building blocks a template can contain."),
    ("slot", "slots", "Slots", "See which building blocks are allowed within each slot."),
    ("composition", "compositions", "Sections and compositions", "Explore reusable groups of building blocks."),
    ("component", "components", "Components", ""),
    ("primitive", "primitives", "Primitives", ""),
)

LENGTH = re.compile(r"(?:0|[0-9]{1,3}(?:\.[0-9]{1,3})?(?:px|rem|em|ch|pt))", re.I)
COLOR = re.compile(r"#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})", re.I)
FAMILY = re.compile(r"""(?:[\w -]+|'[\w -]+'|"[\w -]+")(?: *, *(?:[\w -]+|'[\w -]+'|"[\w -]+"))*""")


def h(value):
    return escape(str(value), quote=True)


def link(fragment, label):
    return f'<a href="#{h(fragment)}">{h(label)}</a>'


def list_items(items):
    return "<ul>" + "".join(f"<li>{item}</li>" for item in items) + "</ul>" if items else ""


def document(title, subtitle, navigation, body):
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '
        'style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">'
        f'<title>{h(title)}</title><style>{CSS}</style></head><body>'
        '<a class="skip" href="#capabilities">Skip to design system</a><header>'
        f'<h1>{h(title)}</h1><p class="muted">{h(subtitle)}</p><nav aria-label="Design system sections">{navigation}</nav>'
        f'</header><main id="capabilities" tabindex="-1">{body}</main></body></html>\n'
    )


def load_image(directory, asset, width, height):
    candidate = directory / asset
    if PureWindowsPath(asset).anchor or not candidate.resolve().is_relative_to(directory):
        raise ValueError(f"Capture asset must stay inside the inventory directory: {asset}")
    raw = candidate.read_bytes()
    if (len(raw) < 33 or raw[:8] != b"\x89PNG\r\n\x1a\n" or raw[12:16] != b"IHDR"
            or struct.unpack(">II", raw[16:24]) != (width, height)):
        raise ValueError(f"Capture must be a PNG matching the recorded dimensions: {asset}")
    return raw


def evidence(records):
    return list_items([f"{h(e['kind'])} · {h(e['reference'])} · {h(e['note'])}" for e in records])


def capability_link(cap, prefix=""):
    return link(prefix + "target-" + cap["id"], cap["name"])


def token_specimen(value):
    if COLOR.fullmatch(value):
        visual = f'<div class="swatch" aria-hidden="true" style="background-color:{h(value)}"></div>'
        label = "Color swatch"
    elif LENGTH.fullmatch(value):
        visual = f'<div class="measure" aria-hidden="true"><span style="width:{h(value)}"></span></div>'
        label = "Length sample"
    else:
        return ""
    return f'<figure class="specimen">{visual}<figcaption>{label} · <code>{h(value)}</code></figcaption></figure>'


def type_specimen(cap):
    style = cap["typography"]
    family = style["family"]
    size = style["size"]
    line_height = style["lineHeight"]
    weight = style["weight"]
    properties = [f"font-weight:{weight}"]
    if len(family) <= 180 and FAMILY.fullmatch(family):
        properties.append(f"font-family:{family}")
    if LENGTH.fullmatch(size) and size != "0":
        properties.append(f"font-size:{size}")
    if LENGTH.fullmatch(line_height) or re.fullmatch(r"[1-9](?:\.[0-9]+)?|0\.[0-9]+", line_height):
        properties.append(f"line-height:{line_height}")
    sample = h(style.get("sample", cap["name"]))
    specimen = f'<div class="type-sample" style="{h(";".join(properties))}">{sample}</div>'
    label = f"{h(family)} · {h(size)} · Weight {weight} · Line height {h(line_height)}"
    return f'<figure class="specimen">{specimen}<figcaption>{label}</figcaption></figure>'


def structure_specimen(cap, capabilities, prefix=""):
    allowed = cap.get("allows", [])
    if cap["kind"] == "template":
        declared_slots = [item["id"] for item in capabilities.values() if item.get("parent") == cap["id"]]
        allowed = list(dict.fromkeys([*allowed, *declared_slots]))
    if not allowed:
        return ""
    groups = []
    for cid in allowed:
        child = capabilities[cid]
        nested = []
        if cap["kind"] == "template" and child["kind"] == "slot":
            nested = [capability_link(capabilities[item], prefix) for item in child.get("allows", [])]
        groups.append(capability_link(child, prefix) + list_items(nested))
    return (
        '<figure class="specimen schematic"><figcaption>Allowed composition · schematic</figcaption>'
        f'{list_items(groups)}</figure>'
    )


def dependency_specimen(dependencies, capabilities, prefix=""):
    items = []
    for cid in dependencies:
        capability = capabilities[cid]
        value = capability.get("value", "")
        preview = (
            f'<span class="dependency-color" aria-hidden="true" style="background-color:{h(value)}"></span>'
            if capability["kind"] == "token" and COLOR.fullmatch(value) else ""
        )
        items.append(f'<li>{preview}{capability_link(capability, prefix)}</li>')
    return '<div class="specimen"><h4>Depends on</h4><ul class="capability-dependencies">' + "".join(items) + "</ul></div>"


def target_body(target, prefix=""):
    capability_by_id = {cap["id"]: cap for cap in target["capabilities"]}
    groups = {}
    for cap in target["capabilities"]:
        groups.setdefault(cap["kind"], []).append(cap)
    body = []
    for kind, anchor, title, description in GROUPS:
        cards = []
        for cap in groups.get(kind, []):
            cid = cap["id"]
            details = []
            if "value" in cap:
                value = cap["value"]
                details.append(token_specimen(value) or f"<p>Value <code>{h(value)}</code></p>")
            if "typography" in cap:
                details.append(type_specimen(cap))
            if "parent" in cap:
                details.append(f"<p>Template {capability_link(capability_by_id[cap['parent']], prefix)}</p>")
            details.append(structure_specimen(cap, capability_by_id, prefix))
            if cap.get("dependencies"):
                details.append(dependency_specimen(cap["dependencies"], capability_by_id, prefix))
            if cap.get("fields"):
                fields = []
                for field in cap["fields"]:
                    default = f" · default {h(json.dumps(field['default'], ensure_ascii=False))}" if "default" in field else ""
                    required = "required" if field["required"] else "optional"
                    fields.append(f"<li><strong>{h(field['id'])}</strong> · {h(field['type'])} · {required}"
                                  f"{default}<br>{h(field['description'])}</li>")
                details.append('<h4>Fields</h4><ul class="field-list">' + "".join(fields) + "</ul>")
            if cap.get("variants"):
                variants = [f"{h(v['name'])} · <code>{h(v['id'])}</code> · {h(v['description'])}" for v in cap["variants"]]
                details.append("<h4>Variants</h4>" + list_items(variants))
            for key, label in (("states", "States and behavior"), ("examples", "Example references")):
                if cap.get(key):
                    details.append(f"<h4>{label}</h4>" + list_items([h(item) for item in cap[key]]))
            cards.append(
                f'<article class="card" id="{prefix}target-{h(cid)}"><h3>{h(cap["name"])}</h3>'
                f'<p class="muted">{h(cap["availability"])} · <code>{h(cid)}</code></p>'
                f'<p>{h(cap["description"])}</p>{"".join(details)}'
                f"<details><summary>Evidence</summary>{evidence(cap['evidence'])}</details></article>"
            )
        if cards:
            introduction = f"<p>{description}</p>" if description else ""
            body.append(f'<section id="{prefix}{anchor}"><h2>{title}</h2>{introduction}<div class="grid">{"".join(cards)}</div></section>')
    return "".join(body)


def design_system(target, site=None):
    """Generate a rich design system page with OKLCH color derivation and theme support."""
    reviewed = site if site is not None else target
    ds_config = reviewed.get("designSystem", {})
    seeds = ds_config.get("seeds", {"primary": "#006753", "secondary": "#6E68A8"})
    meta = ds_config.get("meta", {})
    typography = ds_config.get("typography", {})

    config_data = {
        "system": reviewed["system"],
        "revision": reviewed["revision"],
        "seeds": seeds,
        "meta": meta,
        "typography": typography,
    }

    toc_items = "".join(
        f'<li><a href="#{anchor}"><span class="ds-idx">{idx}</span>{title}</a></li>'
        for anchor, idx, title in DESIGN_SYSTEM_SECTIONS
    )

    system_name = meta.get("name", reviewed["system"])
    reference_body = target_body(reviewed, "site-" if site is not None else "")
    target_reference = (
        f'<section aria-label="Migration target capability reference"><h2>Migration target · {h(target["system"])}</h2>'
        f'{target_body(target)}</section>' if site is not None else ""
    )
    missing_brand = ""
    capabilities = [cap for cap in reviewed["capabilities"] if cap["availability"] == "available"]
    requirements = {
        "brand identity": bool(meta.get("name")),
        "brand colours": bool(ds_config.get("seeds")),
        "font families": bool(typography.get("families", {}).get("display") and typography.get("families", {}).get("sans")),
        "token values": any(cap["kind"] == "token" and "value" in cap for cap in capabilities),
        "typography specimens": any(cap["kind"] == "typography" and "typography" in cap for cap in capabilities),
        "components": any(cap["kind"] == "component" for cap in capabilities),
    }
    missing = [name for name, present in requirements.items() if not present]
    if missing:
        missing_brand = f'<p class="surface" role="status">Provisional Design System. Missing catalogue inputs: {h(", ".join(missing))}.</p>'

    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file: 'unsafe-inline'; style-src 'self' file: 'unsafe-inline'; img-src 'self' file: data:; font-src 'self' file:; base-uri 'none'; form-action 'none'">
<meta name="color-scheme" content="light dark">
<title>{h(system_name)} · Design System</title>
<link rel="stylesheet" href="viewer.css">
<link rel="stylesheet" href="design-system.css">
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
</head>
<body class="ds-page" data-view="design-system.html">
<a class="skip" href="#main">Skip to content</a>
<div class="ds-grain" aria-hidden="true"></div>

<header class="site-header">
<div>
<a class="site-name" href="dashboard.html">First Glance</a>
<span id="site-title">{h(system_name)}</span>
</div>
<nav aria-label="Review tools">
<a href="dashboard.html">Dashboard</a>
<a href="index.html">First Glance Canvas</a>
<a href="catalog.html">Component Catalog</a>
<a href="build-plan.html">Build Plan</a>
<a href="feedback.html">Feedback Console</a>
<a href="design-system.html" aria-current="page">Design System</a>
</nav>
<div class="actions theme-toggle" role="group" aria-label="Theme">
<button class="button" type="button" data-theme-toggle="light" aria-pressed="true">Light</button>
<button class="button" type="button" data-theme-toggle="dark" aria-pressed="false">Dark</button>
</div>
</header>

<div class="ds-shell">
<aside class="ds-sidebar" aria-label="Design System sidebar">
<div class="ds-paint-controls" role="group" aria-labelledby="ds-colour-controls-title">
<h2 id="ds-colour-controls-title">Colour seeds</h2>
<div class="ds-seed">
<span>Primary</span>
<div class="ds-seed-inputs">
<input id="ds-seed-primary" type="color" value="{h(seeds.get('primary', '#006753'))}" aria-label="Primary seed">
<input id="ds-seed-primary-hex" class="ds-hex" value="{h(seeds.get('primary', '#006753'))}" spellcheck="false" aria-label="Primary seed hex">
</div>
</div>
<div class="ds-seed">
<span>Secondary</span>
<div class="ds-seed-inputs">
<input id="ds-seed-secondary" type="color" value="{h(seeds.get('secondary', '#6E68A8'))}" aria-label="Secondary seed">
<input id="ds-seed-secondary-hex" class="ds-hex" value="{h(seeds.get('secondary', '#6E68A8'))}" spellcheck="false" aria-label="Secondary seed hex">
</div>
</div>
<button class="button" type="button" id="ds-reset-paint">Reset</button>
</div>
<nav class="ds-toc" aria-label="Design system sections">
<ol>{toc_items}</ol>
</nav>
</aside>
<main id="main" class="ds-content" tabindex="-1">
{missing_brand}
<div id="ds-mount">
<p role="status">Loading design system&hellip;</p>
</div>
<section class="ds-section" id="ds-capabilities">
<h2>{h(system_name)} · Capability reference</h2>
<p>Catalogue revision {h(reviewed["revision"])}. Review the declared and observed values, specimens and component evidence below.</p>
{reference_body}
{target_reference}
</section>
</main>
</div>

<div class="ds-toast" role="status" aria-live="polite"></div>
<div class="ds-poster-exit"><button type="button" id="ds-poster-exit">Close poster preview</button></div>
<div class="ds-poster" id="ds-poster" hidden></div>

<!-- Fallback anchor targets for static link validation (removed by JS) -->
<div id="ds-fallback-anchors" hidden aria-hidden="true">
<span id="ds-intro"></span><span id="ds-colour"></span><span id="ds-typography"></span>
<span id="ds-shape"></span><span id="ds-motion"></span><span id="ds-icons"></span>
<span id="ds-components"></span><span id="ds-export"></span>
</div>
<noscript>
<section class="ds-section" style="padding:2rem">
<h2>Design System</h2>
<p>The interactive design system requires JavaScript to paint roles and ramps from seed colours.</p>
<p>Seeds: primary {h(seeds.get('primary', '#006753'))}, secondary {h(seeds.get('secondary', '#6E68A8'))}</p>
</section>
</noscript>

<script>
window.FIRST_GLANCE_DS = {json.dumps(config_data)};
</script>
<script src="color.js"></script>
<script src="design-system.js"></script>
</body>
</html>
'''


def design_system_basic(target):
    """Generate a basic design system page (legacy fallback without designSystem config)."""
    kinds = {cap["kind"] for cap in target["capabilities"]}
    navigation = "".join(link(anchor, title) for kind, anchor, title, _ in GROUPS if kind in kinds)
    return document(f'{target["system"]} Design System', f'Revision {target["revision"]}',
                    navigation, target_body(target))
