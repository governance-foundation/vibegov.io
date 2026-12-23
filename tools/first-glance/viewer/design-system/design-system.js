"use strict";

/**
 * Design System Easel - integrated with First Glance viewer shell.
 * Paints color ramps and roles from seed colors using OKLCH.
 */
(function () {
  var config = window.FIRST_GLANCE_DS;
  var colorEngine = window.EaselColor;
  if (!config || !colorEngine) {
    console.error("Design system configuration or color engine not loaded.");
    return;
  }

  var state = {
    seeds: { primary: config.seeds.primary, secondary: config.seeds.secondary },
    system: null,
    theme: "light",
    toastTimer: null
  };

  var SECTIONS = [
    ["ds-intro", "01", "Introduction"],
    ["ds-colour", "02", "Colour"],
    ["ds-typography", "03", "Typography"],
    ["ds-shape", "04", "Space & shape"],
    ["ds-motion", "05", "Motion"],
    ["ds-icons", "06", "Iconography"],
    ["ds-components", "07", "Components"],
    ["ds-export", "08", "Export"],
    ["ds-capabilities", "09", "Capability reference"]
  ];

  var ROLE_KEYS = ["paper", "surface", "ink", "muted", "line", "line-strong", "accent", "accent-fill", "on-accent", "soft", "bloom", "focus", "danger"];

  function $(sel, node) { return (node || document).querySelector(sel); }
  function $all(sel, node) { return Array.prototype.slice.call((node || document).querySelectorAll(sel)); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var i, key, val, child;
    attrs = attrs || {};
    for (key in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
      val = attrs[key];
      if (val == null || val === false) continue;
      if (key === "class") node.className = val;
      else if (key === "text") node.textContent = val;
      else if (key === "html") node.innerHTML = val;
      else if (key === "style" && typeof val === "object") {
        for (i in val) if (Object.prototype.hasOwnProperty.call(val, i)) node.style.setProperty(i, val[i]);
      } else if (key.slice(0, 2) === "on" && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (val === true) node.setAttribute(key, "");
      else node.setAttribute(key, String(val));
    }
    for (i = 2; i < arguments.length; i++) {
      child = arguments[i];
      if (child == null || child === false) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
      else node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function applyVars(system, theme) {
    var r = system.roles[theme];
    var rootEl = document.documentElement;
    rootEl.setAttribute("data-theme", theme);
    rootEl.style.colorScheme = theme === "dark" ? "dark" : "light";
    ROLE_KEYS.forEach(function (k) {
      rootEl.style.setProperty("--ds-color-" + k, r[k].$value);
    });
    var typo = config.typography || {};
    var fam = typo.families || {};
    var pageStyle = document.body.style;
    if (fam.display) pageStyle.setProperty("--ds-font-display", familyStack(fam.display));
    if (fam.sans) pageStyle.setProperty("--ds-font-sans", familyStack(fam.sans));
    if (fam.mono) pageStyle.setProperty("--ds-font-mono", familyStack(fam.mono));
  }

  function familyStack(list) {
    if (!list) return "sans-serif";
    return list.map(function (n) { return /\s/.test(n) && n[0] !== "\"" ? "\"" + n + "\"" : n; }).join(", ");
  }

  function copyText(text, label) {
    var done = function () { toast("Copied " + (label || "token")); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    var ta = el("textarea", { style: { position: "fixed", left: "-9999px" } });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }

  function toast(msg) {
    var n = $(".ds-toast");
    if (!n) return;
    n.textContent = msg;
    n.classList.add("ds-on");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { n.classList.remove("ds-on"); }, 1600);
  }

  function deriveAndApply() {
    state.system = colorEngine.deriveSystem(state.seeds.primary, state.seeds.secondary);
    applyVars(state.system, state.theme);
  }

  function paint(primary, secondary, opts) {
    opts = opts || {};
    state.seeds.primary = colorEngine.normalizeHex(primary);
    if (secondary) state.seeds.secondary = colorEngine.normalizeHex(secondary);
    deriveAndApply();
    if (!opts.silent) renderAll();
    return state.system;
  }

  function setTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
    try { localStorage.setItem("first-glance-theme", state.theme); } catch (e) { /* ignore */ }
    applyVars(state.system, state.theme);
    updateThemeControls();
    var exp = $("#ds-export");
    if (exp) {
      var next = renderExport();
      exp.parentNode.replaceChild(next, exp);
    }
  }

  function updateThemeControls() {
    $all("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.dataset.themeToggle === state.theme ? "true" : "false");
    });
  }

  /* ---------- Rendering ---------- */

  function swatchButton(hex, step, palette) {
    return el("button", {
      class: "ds-chip",
      type: "button",
      style: { "--swatch": hex },
      title: "Copy " + hex,
      "aria-label": (palette || "colour") + " " + (step || "") + " " + hex,
      onClick: function () { copyText(hex, hex); }
    },
      el("span", { class: "ds-chip-well" }),
      el("span", { class: "ds-chip-meta" },
        step != null ? el("span", { class: "ds-step", text: String(step) }) : null,
        el("span", { text: hex })
      )
    );
  }

  function renderRamp(name, scale) {
    var wrap = el("div", { class: "ds-ramp-block" }, el("h3", { text: name }));
    var ramp = el("div", { class: "ds-ramp" });
    colorEngine.STEPS.forEach(function (step) {
      ramp.appendChild(swatchButton(scale[step].$value, step, name));
    });
    wrap.appendChild(ramp);
    return wrap;
  }

  function renderRoleBoard(mode) {
    var roles = state.system.roles[mode];
    var board = el("div", { class: "ds-role-board" });
    board.style.setProperty("--board-paper", roles.paper.$value);
    board.style.setProperty("--board-ink", roles.ink.$value);
    board.style.setProperty("--board-muted", roles.muted.$value);
    board.style.setProperty("--board-line", roles.line.$value);
    board.style.setProperty("--board-accent", roles.accent.$value);
    board.appendChild(el("h3", { text: mode === "dark" ? "Dark roles" : "Light roles" }));
    var grid = el("div", { class: "ds-role-grid" });
    ROLE_KEYS.forEach(function (k) {
      var hex = roles[k].$value;
      var btn = el("button", {
        class: "ds-role-swatch",
        type: "button",
        title: "Copy " + k + " " + hex,
        onClick: function () { copyText(hex, "--color-" + k + " " + hex); }
      },
        el("div", { class: "ds-role-chip", style: { background: hex } }),
        el("div", { class: "ds-cap" },
          el("span", { class: "ds-name", text: k }),
          el("span", { class: "ds-hex", text: hex })
        )
      );
      grid.appendChild(btn);
    });
    board.appendChild(grid);

    var table = el("table", { class: "ds-contrast-table" });
    table.appendChild(el("thead", null, el("tr", null,
      el("th", { text: "Pair" }), el("th", { text: "Ratio" }), el("th", { text: "WCAG" })
    )));
    var tb = el("tbody");
    state.system.contrast[mode].forEach(function (p) {
      var grade = p.min >= 4.5 ? (p.wcag.aaa ? "AAA" : p.wcag.aa ? "AA" : "Fail") : (p.wcag.ui ? "UI pass" : "Fail");
      tb.appendChild(el("tr", null,
        el("td", { text: p.label }),
        el("td", { class: "mono", text: p.wcag.ratio.toFixed(2) }),
        el("td", null, el("span", { class: "ds-badge " + (p.pass ? "ds-pass" : "ds-fail"), text: p.pass ? grade : "Fail" }))
      ));
    });
    table.appendChild(tb);
    board.appendChild(table);
    return board;
  }

  function renderHero() {
    var meta = config.meta || {};
    var plate = null;
    if (meta.hero && meta.hero.image) {
      plate = el("figure", { class: "ds-hero-plate" },
        el("img", { class: "ds-hero-image", src: meta.hero.image, alt: meta.hero.alt || "", width: "548", height: "356", loading: "lazy" }),
        meta.hero.caption ? el("figcaption", { text: meta.hero.caption }) : null
      );
    }
    return el("section", { id: "ds-intro", class: "ds-section ds-hero" },
      el("div", null,
        el("p", { class: "ds-kicker", text: meta.product ? (meta.name || config.system) + "  ·  " + meta.product : (meta.name || config.system) + "  ·  Design system" }),
        el("h1", { html: "Design <em>System</em>" }),
        el("p", { class: "ds-lede", text: meta.tagline || "" }),
        el("p", { class: "ds-system-note", text: "The derived colour ramps and illustrative specimens show possible uses of the brand inputs." }),
        el("a", { href: "#ds-capabilities", class: "button" }, "View evidenced tokens, typography and components")
      ),
      plate
    );
  }

  function renderColour() {
    var pal = state.system.palettes;
    return el("section", { id: "ds-colour", class: "ds-section" },
      el("div", { class: "ds-section-head" },
        el("div", null,
          el("p", { class: "ds-section-idx", text: "02  ·  Colour" }),
          el("h2", { text: "Painted from a seed" })
        ),
        el("p", { text: "One or two seeds are opened in OKLCH. Chroma is clamped so a neon or a muddy brown still yields a usable ramp. Light and dark roles are then chosen so text, fill and UI line pairs meet WCAG AA. Click any chip to copy its hex." })
      ),
      el("div", { class: "ds-ramps" },
        renderRamp("Accent", pal.accent),
        renderRamp("Secondary", pal.secondary),
        renderRamp("Neutral", pal.neutral)
      ),
      el("div", { class: "ds-roles" }, renderRoleBoard("light"), renderRoleBoard("dark"))
    );
  }

  function renderTypography() {
    var samples = {
      display: config.meta.name || "Design",
      h1: "Section heading",
      h2: "A quieter title",
      lead: config.meta.tagline || "",
      body: "Use body text for descriptions, instructions, and longer passages that readers need to scan comfortably.",
      small: "Secondary annotations, helper text, and footnotes.",
      caption: config.meta.product || "Caption",
      mono: "0123456789  ·  --color-accent  ·  " + state.seeds.primary
    };
    var scale = {
      display: { size: "clamp(2.8rem, 6vw, 5.5rem)", lineHeight: "0.92", weight: 520, letterSpacing: "-0.045em", family: "display" },
      h1: { size: "clamp(1.8rem, 3.2vw, 2.5rem)", lineHeight: "1.1", weight: 560, letterSpacing: "-0.03em", family: "display" },
      h2: { size: "clamp(1.3rem, 2vw, 1.65rem)", lineHeight: "1.2", weight: 550, letterSpacing: "-0.025em", family: "display" },
      lead: { size: "1.2rem", lineHeight: "1.5", weight: 400, letterSpacing: "-0.01em", family: "display" },
      body: { size: "1.0625rem", lineHeight: "1.55", weight: 400, letterSpacing: "0", family: "sans" },
      small: { size: "0.8125rem", lineHeight: "1.45", weight: 400, letterSpacing: "0.01em", family: "sans" },
      caption: { size: "0.75rem", lineHeight: "1.4", weight: 500, letterSpacing: "0.06em", family: "sans" },
      mono: { size: "0.8125rem", lineHeight: "1.45", weight: 400, letterSpacing: "0", family: "mono" }
    };

    var section = el("section", { id: "ds-typography", class: "ds-section" },
      el("div", { class: "ds-section-head" },
        el("div", null,
          el("p", { class: "ds-section-idx", text: "03  ·  Typography" }),
          el("h2", { text: "A voice, then a scale" })
        ),
        el("p", { text: "Display for the large words, sans for the working text, mono for the tokens. Optical sizes follow the point size where the font allows it." })
      )
    );
    var list = el("div", { class: "ds-type-specimen" });
    Object.keys(scale).forEach(function (key) {
      var t = scale[key];
      var sample = el("div", { class: "ds-type-sample", "data-style": key, text: samples[key] || key });
      sample.style.fontSize = t.size;
      sample.style.lineHeight = String(t.lineHeight);
      sample.style.fontWeight = String(t.weight);
      sample.style.letterSpacing = t.letterSpacing;
      if (t.family === "display") sample.style.fontFamily = "var(--ds-font-display)";
      if (t.family === "mono") sample.style.fontFamily = "var(--ds-font-mono)";
      if (t.family === "sans") sample.style.fontFamily = "var(--ds-font-sans)";
      list.appendChild(el("div", { class: "ds-type-row" },
        el("div", { class: "ds-type-meta", html: key + "<br>" + t.size + "<br>" + t.weight + "  ·  " + t.lineHeight }),
        sample
      ));
    });
    section.appendChild(list);
    return section;
  }

  function renderShape() {
    var spacing = {
      2: "2px", 4: "4px", 8: "8px", 12: "12px",
      16: "16px", 24: "24px", 32: "32px", 48: "48px", 64: "64px", 96: "96px"
    };
    var radius = { none: "0", sm: "3px", md: "6px", lg: "12px", xl: "20px", pill: "999px" };
    var elevation = { 0: "none", 1: "0 1px 2px rgba(0,0,0,0.07)", 2: "0 6px 18px rgba(0,0,0,0.09)", 3: "0 18px 40px rgba(0,0,0,0.14)" };

    var measures = el("div", { class: "ds-measure-list" });
    Object.keys(spacing).forEach(function (k) {
      var v = spacing[k];
      measures.appendChild(el("div", { class: "ds-measure-row" },
        el("span", { text: k }),
        el("span", { class: "ds-measure-bar", style: { "--w": v, width: v } }),
        el("span", { text: v })
      ));
    });
    var rads = el("div", { class: "ds-radius-row" });
    Object.keys(radius).forEach(function (k) {
      var v = radius[k];
      rads.appendChild(el("div", { class: "ds-radius-card", style: { "--r": v, "border-radius": v }, text: k + "  " + v }));
    });
    var elevs = el("div", { class: "ds-elev-row" });
    Object.keys(elevation).forEach(function (k) {
      elevs.appendChild(el("div", { class: "ds-elev-card", style: { "box-shadow": elevation[k], "border-radius": "var(--ds-radius-lg)" }, text: "Level " + k }));
    });

    return el("section", { id: "ds-shape", class: "ds-section" },
      el("div", { class: "ds-section-head" },
        el("div", null,
          el("p", { class: "ds-section-idx", text: "04  ·  Space & shape" }),
          el("h2", { text: "Measure, corner, lift" })
        ),
        el("p", { text: "Spacing is a scale, not a guess. Radius and elevation belong to the pack, so a sharp press and a softer product can share the easel without sharing a corner." })
      ),
      el("div", { class: "ds-comp-block" }, el("h3", { text: "Spacing" }), measures),
      el("div", { class: "ds-comp-block" }, el("h3", { text: "Radius" }), rads),
      el("div", { class: "ds-comp-block" }, el("h3", { text: "Elevation" }), elevs)
    );
  }

  function renderMotion() {
    return el("section", { id: "ds-motion", class: "ds-section" },
      el("div", { class: "ds-section-head" },
        el("div", null,
          el("p", { class: "ds-section-idx", text: "05  ·  Motion" }),
          el("h2", { text: "Time, then easing" })
        ),
        el("p", { text: "Motion is a token. Loops pause when the system asks for reduced movement. Nothing here exists only to decorate." })
      ),
      el("div", { class: "ds-motion-grid" },
        el("div", { class: "ds-motion-card" },
          el("h3", { text: "Travel" }),
          el("div", { class: "ds-track" }, el("div", { class: "ds-orb ds-slide" })),
          el("p", { class: "ds-motion-meta", text: "slow  ·  560ms" })
        ),
        el("div", { class: "ds-motion-card" },
          el("h3", { text: "Fade" }),
          el("div", { class: "ds-track" }, el("div", { class: "ds-orb ds-fade" })),
          el("p", { class: "ds-motion-meta", text: "slow  ·  ease-in-out" })
        ),
        el("div", { class: "ds-motion-card" },
          el("h3", { text: "Rise" }),
          el("div", { class: "ds-track" }, el("div", { class: "ds-orb ds-rise" })),
          el("p", { class: "ds-motion-meta", text: "medium  ·  ease-out" })
        )
      )
    );
  }

  function iconSvg(name, size) {
    var s = size || 24;
    var common = { width: String(s), height: String(s), viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" };
    var paths = {
      mark: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 1.5"/>',
      hand: '<path d="M8 13V8.5a1 1 0 0 1 2 0V12"/><path d="M10 12V7.5a1 1 0 0 1 2 0V12"/><path d="M12 12V8.5a1 1 0 0 1 2 0V14"/><path d="M14 13.5V11a1 1 0 1 1 2 0v5a4 4 0 0 1-8 0v-2"/>',
      node: '<circle cx="6" cy="12" r="2.2"/><circle cx="18" cy="7" r="2.2"/><circle cx="18" cy="17" r="2.2"/><path d="M8 12h8M16.2 8.6 8 11.2M16.2 15.4 8 12.8"/>',
      trail: '<path d="M5 19c2-4 3-6 3-9a4 4 0 1 1 8 0c0 3 1 5 3 9"/><path d="M12 6v1"/>',
      book: '<path d="M5 5.5C7 4.5 9 4.5 12 6c3-1.5 5-1.5 7-.5V19c-2-1-4-1-7 .5-3-1.5-5-1.5-7-.5Z"/><path d="M12 6v13.5"/>',
      scale: '<path d="M12 4v16"/><path d="M7 8h10"/><path d="M5 8l-2 6h6Z"/><path d="M19 8l2 6h-6Z"/>',
      check: '<path d="M5 13l4 4 10-10"/>',
      rule: '<path d="M4 7h16v10H4Z"/><path d="M8 7v3M12 7v5M16 7v3"/>'
    };
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (var key in common) svg.setAttribute(key, common[key]);
    svg.innerHTML = paths[name] || paths.mark;
    return svg;
  }

  function renderIcons() {
    var names = ["mark", "hand", "node", "trail", "book", "scale", "check", "rule"];
    var grid = el("div", { class: "ds-icon-grid" });
    names.forEach(function (n) {
      grid.appendChild(el("div", { class: "ds-icon-cell" }, iconSvg(n, 26), el("span", { text: n })));
    });
    return el("section", { id: "ds-icons", class: "ds-section" },
      el("div", { class: "ds-section-head" },
        el("div", null,
          el("p", { class: "ds-section-idx", text: "06  ·  Iconography" }),
          el("h2", { text: "A short, even line" })
        ),
        el("p", { text: "Stroke icons at one weight, in currentColour, so they take the ink of whatever pack is loaded. They are signals, not illustrations." })
      ),
      grid
    );
  }

  function renderComponents() {
    var btns = el("div", { class: "ds-comp-block" },
      el("h3", { text: "Buttons" }),
      el("div", { class: "ds-btn-row" },
        el("button", { class: "ds-btn ds-btn-primary", type: "button", text: "Primary" }),
        el("button", { class: "ds-btn", type: "button", text: "Secondary" }),
        el("button", { class: "ds-btn ds-btn-ghost", type: "button", text: "Ghost" }),
        el("button", { class: "ds-btn ds-btn-danger", type: "button", text: "Danger" }),
        el("button", { class: "ds-btn", type: "button", disabled: true, text: "Disabled" }),
        el("button", { class: "ds-btn ds-btn-sm", type: "button", text: "Small" }),
        el("button", { class: "ds-btn ds-btn-lg ds-btn-primary", type: "button", text: "Large" })
      )
    );

    var fields = el("div", { class: "ds-comp-block" },
      el("h3", { text: "Inputs" }),
      el("div", { class: "ds-field-row" },
        el("label", { class: "ds-label" }, el("span", { text: "Default" }), el("input", { class: "ds-field", value: config.meta.product || config.meta.name || config.system, "aria-label": "Default input" })),
        el("label", { class: "ds-label" }, el("span", { text: "Disabled" }), el("input", { class: "ds-field", value: "Read only", disabled: true, "aria-label": "Disabled input" })),
        el("label", { class: "ds-label" }, el("span", { text: "Error" }), el("input", { class: "ds-field", value: "", "aria-invalid": "true", "aria-label": "Invalid input" }), el("span", { class: "ds-field-error", text: "A name is required." }))
      )
    );

    var filters = ["All", "Available", "Candidate", "Unknown"];
    var chipRow = el("div", { class: "ds-chips", role: "group", "aria-label": "Filters" });
    filters.forEach(function (f, i) {
      chipRow.appendChild(el("button", { class: "ds-chip-filter", type: "button", "aria-pressed": i === 0, text: f, onClick: function (ev) {
        $all(".ds-chip-filter", chipRow).forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
        ev.currentTarget.setAttribute("aria-pressed", "true");
      } }));
    });

    var cardGrid = el("div", { class: "ds-card-grid" });
    [
      { title: "Component", meta: "Available", note: "An item ready to use in a page." },
      { title: "Section", meta: "Candidate", note: "A reusable grouping of components." },
      { title: "Template", meta: "Unknown", note: "A layout for a family of pages." }
    ].forEach(function (c) {
      cardGrid.appendChild(el("a", { class: "ds-product-card", href: "#components" },
        el("h4", { text: c.title }),
        el("p", { class: "ds-meta", text: c.meta }),
        el("p", { class: "ds-note", text: c.note })
      ));
    });

    var product = el("div", { class: "ds-comp-block" },
      el("h3", { text: "Signature cards" }),
      chipRow, cardGrid
    );

    var thead = el("tr");
    ["Item", "Type", "Status"].forEach(function (c) { thead.appendChild(el("th", { text: c, scope: "col" })); });
    var tbody = el("tbody");
    [
      ["Example input", "Component", "Available"],
      ["Example content area", "Section", "Candidate"],
      ["Example detail page", "Template", "Unknown"]
    ].forEach(function (row) {
      var tr = el("tr");
      row.forEach(function (cell, i) {
        tr.appendChild(i === 0 ? el("th", { text: cell, scope: "row" }) : el("td", { text: cell }));
      });
      tbody.appendChild(tr);
    });
    var tableBlock = el("div", { class: "ds-comp-block" },
      el("h3", { text: "Table" }),
      el("table", { class: "ds-data-table" }, el("thead", null, thead), tbody)
    );

    var noticeBlock = el("div", { class: "ds-comp-block" },
      el("h3", { text: "Notice" }),
      el("aside", { class: "ds-notice", role: "note" }, el("h4", { text: "Review required" }), el("p", { text: "Check the details before publishing." }))
    );

    return el("section", { id: "ds-components", class: "ds-section" },
      el("div", { class: "ds-section-head" },
        el("div", null,
          el("p", { class: "ds-section-idx", text: "07  ·  Components" }),
          el("h2", { text: "Component specimens" })
        ),
        el("p", { text: "Every control is built from the roles: fill, ink, line, soft, danger, focus. Change the seed and the gallery repaints. Hover, disabled and invalid states are first-class." })
      ),
      btns, fields, product, tableBlock, noticeBlock
    );
  }

  function cssExport() {
    var theme = state.theme;
    var r = state.system.roles[theme];
    var lines = [":root {", "  color-scheme: " + (theme === "dark" ? "dark" : "light") + ";"];
    ROLE_KEYS.forEach(function (k) { lines.push("  --color-" + k + ": " + r[k].$value + ";"); });
    if (config.typography && config.typography.families) {
      if (config.typography.families.display) lines.push("  --font-display: " + familyStack(config.typography.families.display) + ";");
      if (config.typography.families.sans) lines.push("  --font-sans: " + familyStack(config.typography.families.sans) + ";");
      if (config.typography.families.mono) lines.push("  --font-mono: " + familyStack(config.typography.families.mono) + ";");
    }
    lines.push("}");
    lines.push("");
    lines.push("/* Seeds: primary " + state.seeds.primary + "  secondary " + state.seeds.secondary + " */");
    lines.push("/* Generated in OKLCH. Light and dark roles both live in the JSON export. */");
    return lines.join("\n");
  }

  function jsonExport() {
    var out = {
      $schema: "https://design-tokens.github.io/community-group/format/",
      meta: {
        name: config.meta.name || config.system,
        product: config.meta.product,
        revision: config.revision,
        seeds: state.system.seeds,
        generated: new Date().toISOString()
      },
      color: {
        palettes: state.system.palettes,
        roles: state.system.roles
      },
      typography: config.typography
    };
    return JSON.stringify(out, null, 2);
  }

  function renderExport() {
    var css = cssExport();
    var json = jsonExport();
    return el("section", { id: "ds-export", class: "ds-section" },
      el("div", { class: "ds-section-head" },
        el("div", null,
          el("p", { class: "ds-section-idx", text: "08  ·  Export" }),
          el("h2", { text: "Take the tokens with you" })
        ),
        el("p", { text: "CSS variables for the active theme, and a W3C-style JSON document of palettes, roles, type, space, radius, elevation and motion. Both reflect the seeds you have painted right now." })
      ),
      el("div", { class: "ds-export-grid" },
        el("div", { class: "ds-export-panel" },
          el("header", null, el("h3", { text: "CSS variables" }), el("button", { class: "button", type: "button", text: "Copy", onClick: function () { copyText(css, "CSS"); } })),
          el("pre", { text: css })
        ),
        el("div", { class: "ds-export-panel" },
          el("header", null, el("h3", { text: "JSON" }), el("button", { class: "button", type: "button", text: "Copy", onClick: function () { copyText(json, "JSON"); } })),
          el("pre", { text: json })
        ),
        el("div", { class: "ds-export-panel ds-poster-actions" },
          el("header", null, el("h3", { text: "Wall poster" })),
          el("p", { text: "A3 landscape print-ready poster with ramps, roles, type specimen, shapes, calibration strips and colophon." }),
          el("div", { class: "ds-btn-group" },
            el("button", { class: "ds-btn ds-btn-primary", type: "button", id: "ds-print-poster", text: "Print poster" }),
            el("button", { class: "ds-btn", type: "button", id: "ds-preview-poster", text: "Preview" })
          )
        )
      )
    );
  }

  /* ---------- Poster ---------- */

  function currentDate() {
    var d = new Date();
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function renderPoster() {
    var poster = $("#ds-poster");
    if (!poster) return;
    poster.innerHTML = "";
    var meta = config.meta || {};
    var pal = state.system.palettes;
    var roles = state.system.roles.light;

    function ramp(scale) {
      var row = el("div", { class: "ds-poster-ramp" });
      colorEngine.STEPS.forEach(function (step) {
        var hex = scale[step].$value;
        row.appendChild(el("div", { class: "ds-poster-swatch" },
          el("i", { style: { background: hex } }),
          el("span", { text: String(step) + "  " + hex })
        ));
      });
      return row;
    }

    var cmyk = [["C", "#00A3E0"], ["M", "#EC008C"], ["Y", "#FFF200"], ["K", "#111111"]];
    var cmykRow = el("div", { class: "ds-cal-cmyk" });
    cmyk.forEach(function (c) { cmykRow.appendChild(el("i", { style: { background: c[1] }, title: c[0] })); });

    var grey = el("div", { class: "ds-cal-grey" });
    for (var i = 0; i <= 10; i++) {
      var v = Math.round(255 * (i / 10));
      var h = "#" + [v, v, v].map(function (n) { var s = n.toString(16); return s.length === 1 ? "0" + s : s; }).join("");
      grey.appendChild(el("i", { style: { background: h } }));
    }

    var rolesRow = el("div", { class: "ds-poster-ramp", style: { "grid-template-columns": "repeat(" + ROLE_KEYS.length + ", 1fr)" } });
    ROLE_KEYS.forEach(function (k) {
      rolesRow.appendChild(el("div", { class: "ds-poster-swatch" },
        el("i", { style: { background: roles[k].$value, height: "16mm" } }),
        el("span", { text: k })
      ));
    });

    var sheet = el("div", { class: "ds-poster-sheet" },
      el("div", { class: "ds-crop-marks", "aria-hidden": "true" },
        el("i", { class: "tl" }), el("i", { class: "tr" }), el("i", { class: "bl" }), el("i", { class: "br" }),
        el("div", { class: "ds-reg-mark" }, el("b"))
      ),
      el("div", { class: "ds-poster-head" },
        el("div", { class: "ds-who", text: meta.name || config.system }),
        el("div", { class: "ds-meta", text: (meta.product || "") + "  ·  " + (config.revision || "") + "  ·  " + currentDate() })
      ),
      el("div", { class: "ds-poster-title", html: "Design <em>System</em>" }),
      el("div", { class: "ds-poster-alphabet" },
        el("div", { text: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" }),
        el("div", { text: "abcdefghijklmnopqrstuvwxyz  1234567890" })
      ),
      el("div", { class: "ds-poster-grid" },
        el("div", { class: "ds-poster-ramps" },
          el("div", null, el("div", { class: "ds-poster-ramp-label", text: "Accent  ·  " + state.seeds.primary }), ramp(pal.accent)),
          el("div", null, el("div", { class: "ds-poster-ramp-label", text: "Secondary  ·  " + state.seeds.secondary }), ramp(pal.secondary)),
          el("div", null, el("div", { class: "ds-poster-ramp-label", text: "Neutral" }), ramp(pal.neutral)),
          el("div", null, el("div", { class: "ds-poster-ramp-label", text: "Roles  ·  light" }), rolesRow)
        ),
        el("div", { class: "ds-poster-side" },
          el("div", { class: "ds-poster-type" },
            meta.tagline || meta.name || config.system,
            el("small", { text: "Seeds are painted in OKLCH. Colour roles derive automatically for AA contrast." })
          ),
          el("div", { class: "ds-poster-shapes" },
            el("div", { class: "ds-poster-sq", style: { "border-radius": "var(--radius-sm)" } }),
            el("div", { class: "ds-poster-sq", style: { "border-radius": "var(--radius-md)", background: "var(--accent)" } }),
            el("div", { class: "ds-poster-sq", style: { "border-radius": "var(--radius-lg)", "box-shadow": "var(--shadow-2)" } })
          ),
          el("div", { class: "ds-poster-btns" },
            el("button", { class: "ds-btn ds-btn-primary ds-btn-sm", type: "button", text: "Primary" }),
            el("button", { class: "ds-btn ds-btn-sm", type: "button", text: "Secondary" })
          ),
          el("div", { class: "ds-poster-measure", "aria-hidden": "true" },
            el("span", { text: "Space" }),
            el("b", { style: { width: "4mm" } }),
            el("b", { style: { width: "8mm" } }),
            el("b", { style: { width: "16mm" } }),
            el("b", { style: { width: "24mm" } }),
            el("b", { style: { width: "32mm" } })
          )
        )
      ),
      el("div", { class: "ds-poster-quote", text: meta.tagline || meta.name || config.system }),
      el("div", { class: "ds-poster-foot" },
        cmykRow,
        el("div", null, grey, el("div", { class: "ds-cal-lines", "aria-hidden": "true" },
          el("b", { class: "fine" }), el("b", { class: "fine" }), el("b"), el("b", { class: "mid" }), el("b", { class: "heavy" })
        )),
        el("div", { class: "ds-colophon" },
          el("strong", { text: (meta.name || config.system) + "  ·  Design system poster" }),
          el("div", { text: "Painted from " + state.seeds.primary + " and " + state.seeds.secondary + ". A3 landscape. Print colour exactly. " + currentDate() + "." })
        )
      )
    );
    poster.appendChild(sheet);
  }

  function openPoster() {
    applyVars(state.system, "light");
    renderPoster();
    document.body.classList.add("ds-poster-mode");
    var poster = $("#ds-poster");
    if (poster) poster.removeAttribute("hidden");
  }

  function closePoster() {
    document.body.classList.remove("ds-poster-mode");
    applyVars(state.system, state.theme);
  }

  function printPoster() {
    openPoster();
    setTimeout(function () {
      window.print();
    }, 80);
  }

  function renderAll() {
    var mount = $("#ds-mount");
    if (!mount) return;
    var y = window.scrollY;
    mount.innerHTML = "";
    [
      renderHero(),
      renderColour(),
      renderTypography(),
      renderShape(),
      renderMotion(),
      renderIcons(),
      renderComponents(),
      renderExport()
    ].forEach(function (s) { mount.appendChild(s); });
    window.scrollTo(0, y);
    observeSections();
  }

  /* ---------- Section observation ---------- */

  var observer = null;
  function observeSections() {
    if (observer) observer.disconnect();
    var links = $all(".ds-toc a");
    observer = new IntersectionObserver(function (entries) {
      var visible = entries.filter(function (e) { return e.isIntersecting; });
      if (!visible.length) return;
      var id = visible.sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; })[0].target.id;
      links.forEach(function (a) {
        a.setAttribute("aria-current", a.getAttribute("href") === "#" + id ? "true" : "false");
      });
    }, { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] });
    SECTIONS.forEach(function (s) {
      var node = document.getElementById(s[0]);
      if (node) observer.observe(node);
    });
  }

  /* ---------- Initialization ---------- */

  function bindControls() {
    $all("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setTheme(btn.dataset.themeToggle);
      });
    });

    var primaryPicker = $("#ds-seed-primary");
    var primaryHex = $("#ds-seed-primary-hex");
    var secondaryPicker = $("#ds-seed-secondary");
    var secondaryHex = $("#ds-seed-secondary-hex");
    var resetBtn = $("#ds-reset-paint");

    if (primaryPicker && primaryHex) {
      primaryPicker.value = state.seeds.primary;
      primaryHex.value = state.seeds.primary;
      primaryPicker.addEventListener("input", function () {
        primaryHex.value = primaryPicker.value;
        paint(primaryPicker.value, state.seeds.secondary);
      });
      primaryHex.addEventListener("change", function () {
        var v = primaryHex.value.trim();
        if (!/^#?[0-9a-fA-F]{6}$/.test(v)) return;
        if (v[0] !== "#") v = "#" + v;
        var n = colorEngine.normalizeHex(v);
        primaryPicker.value = n;
        primaryHex.value = n;
        paint(n, state.seeds.secondary);
      });
    }

    if (secondaryPicker && secondaryHex) {
      secondaryPicker.value = state.seeds.secondary;
      secondaryHex.value = state.seeds.secondary;
      secondaryPicker.addEventListener("input", function () {
        secondaryHex.value = secondaryPicker.value;
        paint(state.seeds.primary, secondaryPicker.value);
      });
      secondaryHex.addEventListener("change", function () {
        var v = secondaryHex.value.trim();
        if (!/^#?[0-9a-fA-F]{6}$/.test(v)) return;
        if (v[0] !== "#") v = "#" + v;
        var n = colorEngine.normalizeHex(v);
        secondaryPicker.value = n;
        secondaryHex.value = n;
        paint(state.seeds.primary, n);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        paint(config.seeds.primary, config.seeds.secondary);
        if (primaryPicker) primaryPicker.value = config.seeds.primary;
        if (primaryHex) primaryHex.value = config.seeds.primary;
        if (secondaryPicker) secondaryPicker.value = config.seeds.secondary;
        if (secondaryHex) secondaryHex.value = config.seeds.secondary;
      });
    }

    var exitPosterBtn = $("#ds-poster-exit");
    if (exitPosterBtn) {
      exitPosterBtn.addEventListener("click", closePoster);
    }
    window.addEventListener("afterprint", function () {
      /* Keep poster open so user can see result */
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && document.body.classList.contains("ds-poster-mode")) closePoster();
    });
  }

  function bindPosterControls() {
    var printPosterBtn = $("#ds-print-poster");
    var previewPosterBtn = $("#ds-preview-poster");

    if (printPosterBtn) {
      printPosterBtn.addEventListener("click", printPoster);
    }
    if (previewPosterBtn) {
      previewPosterBtn.addEventListener("click", openPoster);
    }
  }

  function boot() {
    var saved = null;
    try { saved = localStorage.getItem("first-glance-theme"); } catch (e) { /* ignore */ }
    if (saved === "dark" || saved === "light") state.theme = saved;
    else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) state.theme = "dark";

    var fallback = $("#ds-fallback-anchors");
    if (fallback) fallback.remove();

    deriveAndApply();
    bindControls();
    updateThemeControls();
    renderAll();
    bindPosterControls();
  }

  window.DesignSystemEasel = {
    boot: boot,
    paint: paint,
    setTheme: setTheme,
    getState: function () { return state; },
    cssExport: cssExport,
    jsonExport: jsonExport,
    openPoster: openPoster,
    closePoster: closePoster,
    printPoster: printPoster
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
