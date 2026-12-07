"""Render self-contained review pages with inert inputs and local capture assets."""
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
    return raw


def evidence(records):
    return list_items([f"{h(e['kind'])} · {h(e['reference'])} · {h(e['note'])}" for e in records])


def target_body(target):
    capability_by_id = {cap["id"]: cap for cap in target["capabilities"]}
    groups = {}
    for cap in target["capabilities"]:
        groups.setdefault(cap["kind"], []).append(cap)
    body = []
    for kind, title in (("token", "Tokens"), ("typography", "Typography"), ("template", "Templates"), ("slot", "Slots"),
                        ("primitive", "Primitives"), ("component", "Components"),
                        ("composition", "Compositions")):
        cards = []
        for cap in groups.get(kind, []):
            cid = cap["id"]
            details = []
            if "value" in cap:
                details.append(f"<p>Value <code>{h(cap['value'])}</code></p>")
            if "typography" in cap:
                type_style = cap["typography"]
                details.append("<p>" + " · ".join(h(type_style[key]) for key in ("family", "size", "weight", "lineHeight")) + "</p>")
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
