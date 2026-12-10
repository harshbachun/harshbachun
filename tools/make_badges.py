#!/usr/bin/env python3
"""Rebuild the README's 3D push-button badges in docs/images/.

Style: a shields.io-like two-half badge (grey label | coloured value) on a
darker base, so the face looks like a raised key. Based on the Uiverse button
by Voxybuns (uiverse.io/Voxybuns/lucky-fireant-71). Each SVG loops a
rest -> lift -> press animation by itself, because GitHub renders README SVGs
as plain <img> that cannot react to the mouse.

Needs:
  - Python 3 with fontTools  (pip install fonttools)
  - Google Chrome / Chromium  (to measure the Verdana labels; set CHROME=...)
  - JetBrains Mono installed   (Bold static TTF, or the variable TTF; set JBM_TTF=...)
  - Verdana installed, so the label widths match what most viewers see

Run:  python tools/make_badges.py
Then bump the ?v=N on the image links in README.md, so the GitHub app
(which caches images) fetches the new buttons.
Regenerating changes only the embedded font bytes (a font timestamp) when
nothing else changed: don't commit badges whose only diff is that.
"""

import base64
import glob
import html
import io
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "images"

# ---------------------------------------------------------------- buttons ---
# Order = README order; the loop animation takes turns left to right.
BUTTONS = [
    # file,              label,      value,              left,      colour,    base,      size,    icon
    ("badge-python",     "Python",   ".py",              "#555",    "#3776ab", "#1e3a5f", "small", "python"),
    ("badge-html",       "HTML",     ".html",            "#555",    "#e34f26", "#7c2d12", "small", "html5"),
    ("badge-css",        "CSS",      ".css",             "#555",    "#1572b6", "#0c3d66", "small", "css3"),
    ("badge-sql",        "SQL",      ".sql",             "#555",    "#00758f", "#083d4a", "small", "database"),
    ("badge-djing",      "",         "DJing",            "#000",    "#262626", "#52525b", "small", "pioneerdj"),
    ("badge-gaming",     "",         "Gaming",           "#0c1824", "#ff4655", "#8b1e2b", "small", "valorant"),
    ("button-linkedin",  "",         "LinkedIn",         "#555",    "#0a66c2", "#0b3a6e", "large", "linkedin"),
]
STAGGER = 0.3  # seconds between buttons

# font px, face height, inner padding, outer padding
SIZES = {"small": (13, 30, 9, 13), "large": (15, 44, 14, 18)}
RADIUS = 10.5
LABEL_FONT = 'Verdana, Geneva, "DejaVu Sans", sans-serif'

# 24x24 filled icons in their brand colours, as (fill, path) layers drawn in order.
# A white layer under a logo fills its cut-outs (the 5, the 3, the "in").
#  python, html5, css3, linkedin: Simple Icons v9 (CC0 1.0)
#  database: Material Design Icons "database" (Apache 2.0); SQL has no logo, so a light teal
#  pioneerdj: Simple Icons (CC0 1.0)
#  valorant: from svgrepo.com, drawn on a 32x32 box (see ICON_BOX)
# Brand logos are trademarks of their owners.
ICONS = {
    "pioneerdj": [("#fff", "M15.46 5.569c1.474 1.144 1.715 2.695 1.107 4.319-.565 1.503-1.833 2.96-3.827 4.087-2.21 1.227-4.498 1.554-6.993 1.554H0L4.212 4.308h5.051c2.548 0 4.7.1 6.197 1.26zm-3.112 4.235c.33-.884.246-2.202-.34-2.906-.658-.782-1.673-.873-3.138-.873l-.716.016s-.616-.07-.866.49c-.153.35.064-.263-2.412 6.341-.326.876.452.919.452.919s2.794.17 5.132-1.448c.991-.685 1.577-1.705 1.888-2.539zm5.938-1.467L24 8.366l-2.892 7.731c-.944 2.518-2.896 3.595-6.812 3.595l-3.058-.04.731-1.746c4.427.21 5.225-1.76 5.365-2.139l1.846-4.966s.317-.884-.402-.884h-1.132Z")],
    "valorant": [("#ff4655", "M19.8,26.1h-0.2c-2.4,0-4.8,0-7.2,0c-0.3,0-0.5-0.1-0.6-0.3c-2.5-3.2-5.1-6.3-7.6-9.5C4.1,16.1,4,16,4,15.8c0-3.1,0-6.1,0-9.2c0-0.1,0-0.2,0.1-0.2h0.1c5.2,6.5,10.4,13,15.5,19.5c0,0,0,0.1,0.1,0.1L19.8,26.1L19.8,26.1zM27.8,16.3c-0.7,0.9-1.5,1.8-2.2,2.8c-0.2,0.2-0.4,0.3-0.6,0.3c-2.4,0-4.8,0-7.1,0c0,0-0.1,0-0.1,0c-0.1,0-0.2-0.1-0.1-0.2c0,0,0-0.1,0.1-0.1c2.4-3,4.7-5.9,7.1-8.9c1-1.2,2-2.5,2.9-3.7c0-0.1,0.1-0.1,0.2-0.1c0,0,0.1,0,0.1,0c0,0.1,0,0.1,0,0.2c0,3,0,6.1,0,9.1C28,16,27.9,16.2,27.8,16.3L27.8,16.3z")],
    "python": [("#3776ab", "M14.25.18l.9.2.73.26.59.3.45.32.34.34.25.34.16.33.1.3.04.26.02.2-.01.13V8.5l-.05.63-.13.55-.21.46-.26.38-.3.31-.33.25-.35.19-.35.14-.33.1-.3.07-.26.04-.21.02H8.77l-.69.05-.59.14-.5.22-.41.27-.33.32-.27.35-.2.36-.15.37-.1.35-.07.32-.04.27-.02.21v3.06H3.17l-.21-.03-.28-.07-.32-.12-.35-.18-.36-.26-.36-.36-.35-.46-.32-.59-.28-.73-.21-.88-.14-1.05-.05-1.23.06-1.22.16-1.04.24-.87.32-.71.36-.57.4-.44.42-.33.42-.24.4-.16.36-.1.32-.05.24-.01h.16l.06.01h8.16v-.83H6.18l-.01-2.75-.02-.37.05-.34.11-.31.17-.28.25-.26.31-.23.38-.2.44-.18.51-.15.58-.12.64-.1.71-.06.77-.04.84-.02 1.27.05zm-6.3 1.98l-.23.33-.08.41.08.41.23.34.33.22.41.09.41-.09.33-.22.23-.34.08-.41-.08-.41-.23-.33-.33-.22-.41-.09-.41.09z"),
               ("#ffd43b", "M21.04 6.11l.28.06.32.12.35.18.36.27.36.35.35.47.32.59.28.73.21.88.14 1.04.05 1.23-.06 1.23-.16 1.04-.24.86-.32.71-.36.57-.4.45-.42.33-.42.24-.4.16-.36.09-.32.05-.24.02-.16-.01h-8.22v.82h5.84l.01 2.76.02.36-.05.34-.11.31-.17.29-.25.25-.31.24-.38.2-.44.17-.51.15-.58.13-.64.09-.71.07-.77.04-.84.01-1.27-.04-1.07-.14-.9-.2-.73-.25-.59-.3-.45-.33-.34-.34-.25-.34-.16-.33-.1-.3-.04-.25-.02-.2.01-.13v-5.34l.05-.64.13-.54.21-.46.26-.38.3-.32.33-.24.35-.2.35-.14.33-.1.3-.06.26-.04.21-.02.13-.01h5.84l.69-.05.59-.14.5-.21.41-.28.33-.32.27-.35.2-.36.15-.36.1-.35.07-.32.04-.28.02-.21V6.07h2.09l.14.01zm-6.47 14.25l-.23.33-.08.41.08.41.23.33.33.23.41.08.41-.08.33-.23.23-.33.08-.41-.08-.41-.23-.33-.33-.23-.41-.08-.41.08z")],
    "html5": [("#fff", "M4 2h16l-1.6 18L12 22l-6.4-1.9z"), ("#e34f26", "M1.5 0h21l-1.91 21.563L11.977 24l-8.564-2.438L1.5 0zm7.031 9.75l-.232-2.718 10.059.003.23-2.622L5.412 4.41l.698 8.01h9.126l-.326 3.426-2.91.804-2.955-.81-.188-2.11H6.248l.33 4.171L12 19.351l5.379-1.443.744-8.157H8.531z")],
    "css3": [("#fff", "M4 2h16l-1.6 18L12 22l-6.4-1.9z"), ("#1572b6", "M1.5 0h21l-1.91 21.563L11.977 24l-8.565-2.438L1.5 0zm17.09 4.413L5.41 4.41l.213 2.622 10.125.002-.255 2.716h-6.64l.24 2.573h6.182l-.366 3.523-2.91.804-2.956-.81-.188-2.11h-2.61l.29 3.855L12 19.288l5.373-1.53L18.59 4.414z")],
    "database": [("#4fc3dc", "M12,3C7.58,3 4,4.79 4,7C4,9.21 7.58,11 12,11C16.42,11 20,9.21 20,7C20,4.79 16.42,3 12,3M4,9V12C4,14.21 7.58,16 12,16C16.42,16 20,14.21 20,12V9C20,11.21 16.42,13 12,13C7.58,13 4,11.21 4,9M4,14V17C4,19.21 7.58,21 12,21C16.42,21 20,19.21 20,17V14C20,16.21 16.42,18 12,18C7.58,18 4,16.21 4,14Z")],
    "linkedin": [("#fff", "M2 2h20v20H2z"), ("#0a66c2", "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z")],
}

ICON_BOX = {"valorant": 32}  # default 24


def find_chrome():
    for c in [os.environ.get("CHROME"), "google-chrome", "chromium", "chromium-browser", "chrome",
              "/opt/pw-browsers/chromium/chrome-linux64/chrome",
              r"C:\Program Files\Google\Chrome\Application\chrome.exe"]:
        if c and (shutil.which(c) or Path(c).is_file()):
            return shutil.which(c) or c
    for c in glob.glob("/opt/pw-browsers/chromium-*/chrome-linux64/chrome"):
        return c
    raise SystemExit("Chrome not found: set CHROME=/path/to/chrome")


def find_jbm():
    if os.environ.get("JBM_TTF"):
        return os.environ["JBM_TTF"]
    pats = ["/usr/share/fonts/**/JetBrainsMono-Bold.ttf", "/usr/share/fonts/**/JetBrainsMono*wght*.ttf",
            os.path.expanduser("~/.fonts/**/JetBrainsMono*.ttf"),
            os.path.expanduser("~/.local/share/fonts/**/JetBrainsMono*.ttf"),
            os.path.expanduser(r"~\AppData\Local\Microsoft\Windows\Fonts\JetBrainsMono*.ttf"),
            r"C:\Windows\Fonts\JetBrainsMono*.ttf"]
    for p in pats:
        hits = sorted(h for h in glob.glob(p, recursive=True) if "Italic" not in h)
        bold = [h for h in hits if h.endswith("-Bold.ttf")] or [h for h in hits if "wght" in h]
        if bold:
            return bold[0]
    raise SystemExit("JetBrains Mono not found: set JBM_TTF=/path/to/JetBrainsMono-Bold.ttf")


def measure_labels(labels, px_by_label):
    """Widths of Verdana bold labels, measured in headless Chrome."""
    texts = "".join(
        f'<text id="t{i}" style="font-family: {html.escape(LABEL_FONT)}; font-weight: bold; '
        f'font-size: {px_by_label[i]}px">{html.escape(t)}</text>'
        for i, t in enumerate(labels))
    page = f"""<!doctype html><html><body><svg xmlns="http://www.w3.org/2000/svg">{texts}</svg>
<pre id="out"></pre><script>
document.fonts.ready.then(() => {{
  const r = [...document.querySelectorAll('text')].map(t => t.getComputedTextLength());
  document.getElementById('out').textContent = 'W=' + JSON.stringify(r) + '=W';
}});</script></body></html>"""
    with tempfile.TemporaryDirectory() as d:
        f = Path(d, "m.html")
        f.write_text(page, encoding="utf-8")
        out = subprocess.run([find_chrome(), "--headless", "--no-sandbox", "--disable-gpu",
                              "--virtual-time-budget=2000", "--dump-dom", f.as_uri()],
                             capture_output=True, text=True, check=True).stdout
    return json.loads(out.split("W=", 1)[1].split("=W", 1)[0])


def font_data_uri(ttf_path, text):
    font = TTFont(ttf_path)
    if "fvar" in font:
        from fontTools.varLib import instancer
        font = instancer.instantiateVariableFont(font, {"wght": 700})
    opts = subset.Options(flavor="woff", name_IDs=["*"])
    sub = subset.Subsetter(opts)
    sub.populate(text=text)
    sub.subset(font)
    buf = io.BytesIO()
    font.flavor = "woff"
    font.save(buf)
    return "data:font/woff;base64," + base64.b64encode(buf.getvalue()).decode()


def n(x):
    return f"{x:.2f}".rstrip("0").rstrip(".")


def build(btn, label_w, delay, jbm):
    file, label, value, left, colour, base, size, icon = btn
    font, face_h, inner, outer = SIZES[size]
    rest, hover = 0.2 * font, 0.33 * font
    # icon is font+5 wide, then a 5px gap before the label (none when there is no label)
    icon_w = (font + 10 if label else font + 5) if icon else 0
    label_w = label_w if label else 0
    value_w = len(value) * 0.6 * font
    a = round(outer + icon_w + label_w + inner)
    b = round(inner + value_w + outer)
    y = round(hover) + 2
    h = y + face_h + 1
    w = a + b + 2
    base_y = y + face_h / 2 + font * 0.36
    label_cx = 1 + outer + icon_w + label_w / 2
    value_cx = 1 + a + b / 2
    title = f"{label} {value}" if label else value
    label_svg = (f'\n    <text class="l" x="{n(label_cx)}" y="{n(base_y)}" text-anchor="middle">{html.escape(label)}</text>'
                 if label else "")

    icon_svg = ""
    if icon:
        s = (font + 5) / ICON_BOX.get(icon, 24)
        ix = 1 + outer
        iy = y + (face_h - (font + 5)) / 2
        icon_svg = "".join(
            f'\n    <path transform="translate({n(ix)} {n(iy)}) scale({n(s)})" fill="{fill}" d="{d}"/>'
            for fill, d in ICONS[icon])

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{html.escape(title)}">
  <title>{html.escape(title)}</title>
  <style>
    /* JetBrains Mono Bold, subset. SIL Open Font License 1.1, (c) The JetBrains Mono Project Authors. */
    @font-face {{ font-family: "JBM"; font-weight: 700; src: url({font_data_uri(jbm, value)}) format("woff"); }}
    .top {{ transform: translateY(-{n(rest)}px); transition: transform .1s ease;
           animation: press 5s ease-in-out {n(delay)}s infinite; }}
    @keyframes press {{ 0%, 72% {{ transform: translateY(-{n(rest)}px); }} 80%, 86% {{ transform: translateY(-{n(hover)}px); }}
                       89% {{ transform: translateY(0); }} 94%, 100% {{ transform: translateY(-{n(rest)}px); }} }}
    @media (prefers-reduced-motion: reduce) {{ .top {{ animation: none; }} }}
    /* hover on the button shape, not svg:hover: opened on its own, the root svg
       matches :hover anywhere in the window */
    .btn:hover .top {{ animation: none; transform: translateY(-{n(hover)}px); }}
    .btn:active .top {{ animation: none; transform: translateY(0); }}
    .btn {{ cursor: pointer; }}
    text {{ font-size: {font}px; font-weight: bold; fill: #fff; }}
    .l {{ font-family: {LABEL_FONT}; }}
    .v {{ font-family: "JBM", "JetBrains Mono", Consolas, monospace; }}
  </style>
  <defs><clipPath id="face"><rect x="1" y="{y}" width="{w - 2}" height="{face_h}" rx="{RADIUS}"/></clipPath></defs>
  <g class="btn">
  <rect x="1" y="{y}" width="{w - 2}" height="{face_h}" rx="{RADIUS}" fill="{base}"/>
  <g class="top">
    <g clip-path="url(#face)">
      <rect x="1" y="{y}" width="{a}" height="{face_h}" fill="{left}"/>
      <rect x="{1 + a}" y="{y}" width="{b}" height="{face_h}" fill="{colour}"/>
    </g>
    <rect x="2" y="{y + 1}" width="{w - 4}" height="{face_h - 2}" rx="{RADIUS - 1}" fill="none" stroke="{base}" stroke-width="2"/>{icon_svg}{label_svg}
    <text class="v" x="{n(value_cx)}" y="{n(base_y)}" text-anchor="middle" textLength="{n(value_w)}">{html.escape(value)}</text>
  </g>
  </g>
</svg>
"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    jbm = find_jbm()
    widths = measure_labels([b[1] or "x" for b in BUTTONS], [SIZES[b[6]][0] for b in BUTTONS])
    for i, (btn, lw) in enumerate(zip(BUTTONS, widths)):
        svg = build(btn, lw, i * STAGGER, jbm)
        (OUT / f"{btn[0]}.svg").write_text(svg, encoding="utf-8", newline="\n")
        print(f"{btn[0]}.svg  label {lw:.1f}px")


if __name__ == "__main__":
    main()
