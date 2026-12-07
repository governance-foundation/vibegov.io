/* Easel color engine — OKLCH scales and WCAG-safe roles from 1–2 seeds. */
(function (root) {
  "use strict";

  var STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  var STEP_L = {
    50: 0.97, 100: 0.93, 200: 0.86, 300: 0.78, 400: 0.68,
    500: 0.58, 600: 0.48, 700: 0.39, 800: 0.30, 900: 0.22, 950: 0.16
  };
  var MAX_CHROMA = 0.13;

  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }

  function srgbToLinear(c) {
    var x = c / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(x) {
    var y = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(0, x), 1 / 2.4) - 0.055;
    return clamp(y, 0, 1) * 255;
  }

  function rgbToOklab(r, g, b) {
    var lr = srgbToLinear(r), lg = srgbToLinear(g), lb = srgbToLinear(b);
    var l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    var m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    var s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
    l = Math.cbrt(l); m = Math.cbrt(m); s = Math.cbrt(s);
    return {
      L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    };
  }

  function oklabToRgb(L, a, b) {
    var l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    var m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    var s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    l_ = l_ * l_ * l_;
    m_ = m_ * m_ * m_;
    s_ = s_ * s_ * s_;
    var r = +4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_;
    var g = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_;
    var bl = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_;
    return { r: linearToSrgb(r), g: linearToSrgb(g), b: linearToSrgb(bl), inGamut: r >= 0 && r <= 1 && g >= 0 && g <= 1 && bl >= 0 && bl <= 1 };
  }

  function oklchToOklab(L, C, H) {
    var h = (H * Math.PI) / 180;
    return { L: L, a: C * Math.cos(h), b: C * Math.sin(h) };
  }

  function oklabToOklch(L, a, b) {
    var C = Math.sqrt(a * a + b * b);
    var H = Math.atan2(b, a) * (180 / Math.PI);
    if (H < 0) H += 360;
    return { l: L, c: C, h: C < 1e-8 ? 0 : H };
  }

  function hexToRgb(hex) {
    var h = String(hex).trim().replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return { r: 0, g: 0, b: 0 };
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }

  function rgbToHex(r, g, b) {
    function p(n) { var v = clamp(Math.round(n), 0, 255).toString(16); return v.length === 1 ? "0" + v : v; }
    return "#" + p(r) + p(g) + p(b);
  }

  function hexToOklch(hex) {
    var rgb = hexToRgb(hex);
    var lab = rgbToOklab(rgb.r, rgb.g, rgb.b);
    var lch = oklabToOklch(lab.L, lab.a, lab.b);
    lch.hex = normalizeHex(hex);
    return lch;
  }

  function normalizeHex(hex) {
    var rgb = hexToRgb(hex);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function inGamut(L, C, H) {
    var lab = oklchToOklab(L, C, H);
    var rgb = oklabToRgb(lab.L, lab.a, lab.b);
    return rgb.inGamut;
  }

  function maxChroma(L, H) {
    var lo = 0, hi = 0.4;
    for (var i = 0; i < 18; i++) {
      var mid = (lo + hi) / 2;
      if (inGamut(L, mid, H)) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  function oklchToHex(L, C, H) {
    L = clamp(L, 0, 1);
    C = Math.max(0, C);
    var cap = maxChroma(L, H);
    if (C > cap) C = cap;
    var lab = oklchToOklab(L, C, H);
    var rgb = oklabToRgb(lab.L, lab.a, lab.b);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function chromaForLightness(seedC, L, peakL) {
    var t = 1 - Math.pow((L - peakL) / (L > peakL ? 1 - peakL : peakL || 0.01), 2);
    t = clamp(t, 0.12, 1);
    var fade = L > 0.92 ? 0.45 : L < 0.18 ? 0.55 : 1;
    return seedC * t * fade;
  }

  function channelLuminance(c) {
    var x = c / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  }

  function relLum(hex) {
    var rgb = hexToRgb(hex);
    return 0.2126 * channelLuminance(rgb.r) + 0.7152 * channelLuminance(rgb.g) + 0.0722 * channelLuminance(rgb.b);
  }

  function contrast(a, b) {
    var l1 = relLum(a), l2 = relLum(b);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function wcag(ratio) {
    return {
      ratio: Math.round(ratio * 100) / 100,
      aa: ratio >= 4.5,
      aaLarge: ratio >= 3,
      aaa: ratio >= 7,
      ui: ratio >= 3
    };
  }

  function colorAt(L, C, H) {
    var hex = oklchToHex(L, C, H);
    var lch = hexToOklch(hex);
    return { hex: hex, l: lch.l, c: lch.c, h: lch.h };
  }

  function shiftUntil(bgHex, startL, C, H, minRatio, direction) {
    var L = startL;
    var hex = oklchToHex(L, C, H);
    var guard = 0;
    while (contrast(hex, bgHex) < minRatio && guard < 48) {
      L += direction * 0.018;
      if (L < 0.04 || L > 0.98) break;
      hex = oklchToHex(L, C, H);
      guard++;
    }
    return colorAt(clamp(L, 0.04, 0.98), C, H);
  }

  function pickOnColor(fillHex, lightHex, darkHex, minRatio) {
    var cLight = contrast(lightHex, fillHex);
    var cDark = contrast(darkHex, fillHex);
    if (cLight >= minRatio && cLight >= cDark) return { hex: lightHex, contrast: cLight };
    if (cDark >= minRatio && cDark >= cLight) return { hex: darkHex, contrast: cDark };
    return cLight >= cDark ? { hex: lightHex, contrast: cLight } : { hex: darkHex, contrast: cDark };
  }

  function makeScale(H, seedC, peakL) {
    var c = clamp(seedC, 0, MAX_CHROMA);
    var scale = {};
    STEPS.forEach(function (step) {
      var L = STEP_L[step];
      var C = chromaForLightness(c, L, peakL);
      var cap = Math.min(maxChroma(L, H), MAX_CHROMA);
      if (C > cap) C = cap;
      var hex = oklchToHex(L, C, H);
      scale[step] = { $type: "color", $value: hex, $extensions: { "easel.oklch": { l: +L.toFixed(3), c: +C.toFixed(3), h: +H.toFixed(1) } } };
    });
    return scale;
  }

  function deriveSystem(primaryHex, secondaryHex) {
    var primary = hexToOklch(primaryHex);
    var secondary = secondaryHex ? hexToOklch(secondaryHex) : null;
    if (!secondary || secondary.c < 0.02) {
      var h2 = (primary.h + 268) % 360;
      secondary = { l: 0.62, c: 0.08, h: h2, hex: oklchToHex(0.62, 0.08, h2) };
    }

    var pC = clamp(primary.c, 0.04, MAX_CHROMA);
    var sC = clamp(secondary.c, 0.035, 0.11);
    var peakL = clamp(primary.l, 0.42, 0.62);

    var palettes = {
      accent: makeScale(primary.h, pC, peakL),
      secondary: makeScale(secondary.h, sC, clamp(secondary.l, 0.45, 0.7)),
      neutral: makeScale(primary.h, clamp(pC * 0.18, 0.008, 0.022), 0.5)
    };

    function pal(name, step) { return palettes[name][step].$value; }

    var lightSurface = oklchToHex(0.995, 0.006, primary.h);
    var lightPaper = oklchToHex(0.975, 0.012, primary.h);
    var lightInk = shiftUntil(lightPaper, 0.24, palettes.neutral[900].$extensions["easel.oklch"].c, primary.h, 7, -1);
    if (contrast(lightInk.hex, lightPaper) < 7) {
      lightInk = shiftUntil(lightPaper, 0.18, 0.02, primary.h, 7, -1);
    }
    var lightMuted = shiftUntil(lightPaper, 0.46, 0.025, primary.h, 4.6, -1);
    if (contrast(lightMuted.hex, lightPaper) > 8.2) {
      lightMuted = colorAt(lightMuted.l + 0.04, 0.025, primary.h);
    }
    var lightLine = colorAt(0.86, 0.02, primary.h);
    var lightLineStrong = shiftUntil(lightSurface, 0.62, 0.03, primary.h, 3, -1);

    var accentLight = colorAt(clamp(primary.l, 0.38, 0.5), pC, primary.h);
    if (contrast(accentLight.hex, lightSurface) < 4.6) {
      accentLight = shiftUntil(lightSurface, accentLight.l, pC, primary.h, 4.6, -1);
    }
    var softLight = pal("accent", 100);
    var bloomLight = pal("secondary", 100);
    var focusHue = (primary.h + 48) % 360;
    var focusLight = colorAt(0.52, 0.12, focusHue);
    if (contrast(focusLight.hex, lightSurface) < 3) {
      focusLight = shiftUntil(lightSurface, 0.5, 0.12, focusHue, 3, -1);
    }
    var dangerLight = colorAt(0.48, 0.13, 29);
    if (contrast(dangerLight.hex, lightSurface) < 4.6) {
      dangerLight = shiftUntil(lightSurface, 0.46, 0.13, 29, 4.6, -1);
    }
    var fillLight = colorAt(clamp(accentLight.l, 0.36, 0.52), pC, primary.h);
    var onFillLight = pickOnColor(fillLight.hex, lightSurface, lightInk.hex, 4.6);
    if (onFillLight.contrast < 4.6) {
      fillLight = shiftUntil(onFillLight.hex === lightSurface ? lightSurface : lightInk.hex, 0.4, pC, primary.h, 4.6, onFillLight.hex === lightSurface ? -1 : 1);
      onFillLight = pickOnColor(fillLight.hex, lightSurface, lightInk.hex, 4.6);
    }
    if (onFillLight.contrast < 4.6) {
      fillLight = shiftUntil(lightSurface, 0.36, pC, primary.h, 4.6, -1);
      onFillLight = pickOnColor(fillLight.hex, "#ffffff", lightInk.hex, 4.6);
    }

    var darkPaper = oklchToHex(0.165, 0.018, primary.h);
    var darkSurface = oklchToHex(0.225, 0.02, primary.h);
    var darkInk = shiftUntil(darkPaper, 0.93, 0.012, primary.h, 7, 1);
    var darkMuted = shiftUntil(darkPaper, 0.74, 0.03, primary.h, 4.6, 1);
    var darkLine = colorAt(0.36, 0.025, primary.h);
    var darkLineStrong = shiftUntil(darkSurface, 0.55, 0.03, primary.h, 3, 1);
    var accentDark = colorAt(0.78, clamp(pC * 0.85, 0.04, 0.1), primary.h);
    if (contrast(accentDark.hex, darkPaper) < 4.6) {
      accentDark = shiftUntil(darkPaper, 0.8, clamp(pC * 0.85, 0.04, 0.1), primary.h, 4.6, 1);
    }
    var softDark = pal("accent", 800);
    var bloomDark = pal("secondary", 800);
    var focusDark = colorAt(0.82, 0.1, focusHue);
    if (contrast(focusDark.hex, darkPaper) < 3) {
      focusDark = shiftUntil(darkPaper, 0.82, 0.1, focusHue, 3, 1);
    }
    var dangerDark = colorAt(0.8, 0.1, 29);
    if (contrast(dangerDark.hex, darkPaper) < 4.6) {
      dangerDark = shiftUntil(darkPaper, 0.82, 0.1, 29, 4.6, 1);
    }
    var fillDark = colorAt(0.72, clamp(pC * 0.8, 0.04, 0.1), primary.h);
    var onFillDark = pickOnColor(fillDark.hex, darkPaper, darkInk.hex, 4.6);
    if (onFillDark.contrast < 4.6) {
      fillDark = shiftUntil(darkInk.hex, 0.7, clamp(pC * 0.8, 0.04, 0.1), primary.h, 4.6, -1);
      onFillDark = pickOnColor(fillDark.hex, darkPaper, darkInk.hex, 4.6);
    }

    function role(hex, description) {
      return { $type: "color", $value: hex, $description: description };
    }

    var roles = {
      light: {
        paper: role(lightPaper, "Page ground"),
        surface: role(lightSurface, "Raised surface / card"),
        ink: role(lightInk.hex, "Primary text"),
        muted: role(lightMuted.hex, "Secondary text"),
        line: role(lightLine.hex, "Hairline rule"),
        "line-strong": role(lightLineStrong.hex, "Input and component border"),
        accent: role(accentLight.hex, "Interactive accent (text and links)"),
        "accent-fill": role(fillLight.hex, "Filled control background"),
        "on-accent": role(onFillLight.hex, "Text on filled accent"),
        soft: role(softLight, "Tinted wash"),
        bloom: role(bloomLight, "Secondary atmospheric wash"),
        focus: role(focusLight.hex, "Focus ring"),
        danger: role(dangerLight.hex, "Danger and error")
      },
      dark: {
        paper: role(darkPaper, "Page ground"),
        surface: role(darkSurface, "Raised surface / card"),
        ink: role(darkInk.hex, "Primary text"),
        muted: role(darkMuted.hex, "Secondary text"),
        line: role(darkLine.hex, "Hairline rule"),
        "line-strong": role(darkLineStrong.hex, "Input and component border"),
        accent: role(accentDark.hex, "Interactive accent (text and links)"),
        "accent-fill": role(fillDark.hex, "Filled control background"),
        "on-accent": role(onFillDark.hex, "Text on filled accent"),
        soft: role(softDark, "Tinted wash"),
        bloom: role(bloomDark, "Secondary atmospheric wash"),
        focus: role(focusDark.hex, "Focus ring"),
        danger: role(dangerDark.hex, "Danger and error")
      }
    };

    function pairList(mode) {
      var r = roles[mode];
      var pairs = [
        ["ink", "paper", "Ink on paper", 4.5],
        ["ink", "surface", "Ink on surface", 4.5],
        ["muted", "paper", "Muted on paper", 4.5],
        ["muted", "surface", "Muted on surface", 4.5],
        ["accent", "paper", "Accent on paper", 4.5],
        ["accent", "surface", "Accent on surface", 4.5],
        ["on-accent", "accent-fill", "Text on accent fill", 4.5],
        ["danger", "surface", "Danger on surface", 4.5],
        ["line-strong", "surface", "Strong line on surface", 3]
      ];
      return pairs.map(function (p) {
        var fg = r[p[0]].$value, bg = r[p[1]].$value;
        var w = wcag(contrast(fg, bg));
        return { fg: p[0], bg: p[1], label: p[2], fgHex: fg, bgHex: bg, min: p[3], pass: w.ratio >= p[3], wcag: w };
      });
    }

    return {
      seeds: {
        primary: normalizeHex(primaryHex),
        secondary: secondary.hex || normalizeHex(secondaryHex)
      },
      palettes: palettes,
      roles: roles,
      contrast: { light: pairList("light"), dark: pairList("dark") }
    };
  }

  function audit(system) {
    var issues = [];
    ["light", "dark"].forEach(function (mode) {
      system.contrast[mode].forEach(function (p) {
        if (!p.pass) issues.push(mode + ": " + p.label + " " + p.wcag.ratio + " < " + p.min);
      });
    });
    return issues;
  }

  root.EaselColor = {
    STEPS: STEPS,
    hexToOklch: hexToOklch,
    oklchToHex: oklchToHex,
    contrast: contrast,
    wcag: wcag,
    normalizeHex: normalizeHex,
    deriveSystem: deriveSystem,
    audit: audit,
    maxChroma: maxChroma
  };
})(typeof window !== "undefined" ? window : globalThis);
