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
The GitHub app caches README images by URL. If it keeps showing an old
button, bump the ?v=N on its link in README.md; if that is not enough,
give the file a new name.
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
    ("badge-djing",      "",         "DJing",            "#000",    "#262626", "#52525b", "large", "pioneerdj"),
    ("badge-gaming",     "",         "Gaming",           "#0c1824", "#ff4655", "#8b1e2b", "large", "valorant"),
    ("linkedin-button",  "",         "LinkedIn",         "#555",    "#0a66c2", "#0b3a6e", "large", "linkedin"),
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
#  pioneerdj: the DJ + Pioneer logo, traced from the official artwork (27.4 x 24 box)
#  valorant: from svgrepo.com, drawn on a 32x32 box (see ICON_BOX)
# Brand logos are trademarks of their owners.
ICONS = {
    "pioneerdj": [("#fff", "M8.6 23.9C8.4 23.9 8.2 23.8 7.9 23.7C7.6 23.6 7.4 23.4 7.4 23.2C7.3 23.1 7.3 23.0 7.3 22.8C7.3 22.7 7.3 22.6 7.4 22.5C7.5 22.4 7.9 22.0 8.1 22.0C8.1 22.0 8.2 21.9 8.2 21.9C8.2 21.9 8.3 21.9 8.3 21.9C8.4 21.8 8.5 21.8 8.5 21.8C8.6 21.8 8.8 21.8 9.0 21.7C9.3 21.7 9.4 21.7 9.7 21.7C10.2 21.8 10.3 21.8 10.7 22.0C11.0 22.2 11.2 22.3 11.3 22.6C11.3 22.7 11.3 22.7 11.3 22.9C11.2 23.1 11.2 23.2 11.0 23.3C10.9 23.5 10.8 23.6 10.6 23.7C10.1 23.9 9.9 23.9 9.3 23.9C9.1 23.9 8.8 23.9 8.6 23.9ZM16.5 23.9C16.3 23.9 16.0 23.8 15.9 23.8C15.8 23.7 15.8 23.7 15.7 23.7C15.6 23.6 15.5 23.6 15.4 23.4C15.2 23.2 15.1 23.0 15.1 22.8C15.1 22.6 15.3 22.3 15.5 22.2C15.7 22.0 16.1 21.8 16.5 21.8C16.9 21.7 17.9 21.7 18.0 21.8C18.1 21.8 18.1 21.9 18.2 21.9C18.3 21.9 18.4 21.9 18.7 22.1C18.9 22.3 18.9 22.3 19.0 22.5C19.0 22.6 19.0 22.7 18.9 22.7C18.9 22.8 18.6 23.0 18.5 23.0C18.5 23.0 18.4 23.0 18.3 23.0C18.3 23.0 18.1 23.1 18.0 23.1C17.2 23.2 16.5 23.1 16.2 22.9C16.0 22.8 16.0 22.8 16.0 22.9C16.0 23.0 16.2 23.2 16.5 23.3C16.6 23.3 16.7 23.3 16.7 23.3C16.8 23.4 17.5 23.4 17.7 23.3C18.1 23.3 18.3 23.2 18.4 23.2C18.5 23.2 18.6 23.2 18.6 23.2C18.7 23.2 18.7 23.2 18.7 23.2C18.7 23.3 18.7 23.3 18.7 23.3C18.7 23.3 18.7 23.4 18.6 23.5C18.6 23.6 18.5 23.8 18.5 23.8C18.5 23.8 18.4 23.8 18.3 23.8C18.2 23.8 18.1 23.9 18.1 23.9C18.0 23.9 16.8 24.0 16.5 23.9ZM20.6 23.9C20.5 23.9 20.2 23.9 19.9 23.8C19.6 23.7 19.3 23.4 19.2 23.1C19.1 22.9 19.2 22.6 19.4 22.4C19.4 22.3 19.8 22.0 19.9 22.0C19.9 22.0 20.0 21.9 20.0 21.9C20.1 21.9 20.2 21.9 20.2 21.9C20.2 21.9 20.3 21.8 20.3 21.8C20.4 21.8 20.9 21.7 21.2 21.7C21.5 21.7 22.0 21.8 22.1 21.8C22.1 21.8 22.2 21.9 22.2 21.9C22.3 21.9 22.7 22.1 22.8 22.2C22.9 22.2 23.0 22.3 23.0 22.4C23.0 22.5 23.0 22.5 23.0 22.6C22.9 22.9 22.3 23.1 21.3 23.1C20.8 23.1 20.5 23.1 20.1 22.9C20.0 22.8 20.0 22.9 20.1 23.1C20.3 23.3 20.7 23.3 21.3 23.3C21.7 23.4 22.1 23.3 22.3 23.2C22.6 23.2 22.7 23.1 22.8 23.2C22.8 23.2 22.6 23.7 22.6 23.8C22.5 23.8 22.4 23.8 22.2 23.9C22.0 23.9 21.9 23.9 21.4 23.9C21.0 23.9 20.7 23.9 20.6 23.9ZM0.7 23.9C0.6 23.9 0.6 23.7 0.7 23.7C0.7 23.6 0.7 23.6 0.7 23.5C0.7 23.5 0.7 23.4 0.8 23.4C0.8 23.3 0.8 23.2 0.9 23.1C0.9 23.1 0.9 23.0 1.0 22.9C1.0 22.8 1.1 22.6 1.1 22.4C1.3 21.8 1.4 21.6 1.6 21.3C2.1 20.6 2.8 20.3 3.9 20.3C4.4 20.3 4.9 20.4 5.2 20.5C5.2 20.5 5.3 20.6 5.3 20.6C5.3 20.6 5.7 20.8 5.8 20.9C6.0 21.1 6.1 21.5 6.0 21.7C6.0 21.8 5.9 21.8 5.9 21.9C5.9 21.9 5.7 22.3 5.5 22.4C5.4 22.5 5.3 22.5 5.2 22.6C5.1 22.6 5.0 22.7 5.0 22.7C5.0 22.7 4.5 22.8 4.2 22.8C4.1 22.8 3.8 22.8 3.6 22.8C3.3 22.8 3.1 22.7 3.1 22.7C3.0 22.7 3.0 22.7 3.0 22.7C2.9 22.7 2.8 22.3 2.8 22.2C2.8 22.1 2.8 22.1 2.7 22.0C2.7 22.0 2.7 21.9 2.7 21.9C2.7 21.8 2.9 21.9 3.2 21.9C3.4 22.0 4.0 22.0 4.2 22.0C4.4 21.9 4.6 21.9 4.7 21.8C4.8 21.7 4.8 21.7 4.8 21.6C4.8 21.3 4.5 21.2 4.0 21.1C3.5 21.1 3.0 21.3 2.8 21.5C2.6 21.7 2.5 21.9 2.4 22.2C2.4 22.3 2.3 22.5 2.3 22.5C2.3 22.6 2.2 22.8 2.1 23.0C2.1 23.1 2.1 23.1 2.1 23.2C2.0 23.2 2.0 23.3 1.9 23.5C1.9 23.6 1.8 23.8 1.8 23.8L1.8 23.9L1.2 23.9C0.9 23.9 0.7 23.9 0.7 23.9ZM5.5 23.8C5.5 23.8 5.5 23.8 5.6 23.7C5.6 23.7 5.6 23.6 5.6 23.5C5.7 23.4 5.7 23.1 5.8 23.1C5.8 23.1 5.8 23.0 5.8 23.0C5.8 22.9 5.9 22.8 5.9 22.7C6.1 22.3 6.1 22.1 6.1 22.0C6.2 22.0 6.2 21.9 6.2 21.9L6.3 21.8L6.8 21.8L7.3 21.8L7.3 21.9C7.3 22.0 7.3 22.1 7.3 22.1C7.3 22.2 7.2 22.3 7.2 22.4C7.1 22.7 7.0 22.8 7.0 22.9C6.9 23.0 6.9 23.1 6.9 23.1C6.9 23.1 6.9 23.2 6.9 23.3C6.8 23.3 6.8 23.4 6.8 23.4C6.8 23.4 6.8 23.5 6.7 23.6C6.7 23.7 6.7 23.7 6.7 23.8C6.7 23.8 6.6 23.9 6.1 23.9C5.7 23.9 5.6 23.9 5.5 23.8ZM11.3 23.9C11.2 23.8 11.2 23.7 11.3 23.6C11.3 23.6 11.4 23.3 11.6 22.8C11.6 22.8 11.6 22.7 11.6 22.6C11.7 22.6 11.7 22.5 11.7 22.5C11.7 22.5 11.8 22.4 11.9 22.3C12.1 22.0 12.2 22.0 12.6 21.8C12.7 21.8 12.9 21.8 13.2 21.7C13.8 21.7 13.9 21.7 14.4 21.8C14.6 21.9 14.8 22.0 14.9 22.2C14.9 22.4 15.0 22.6 14.9 22.7C14.9 22.8 14.8 22.8 14.8 22.9C14.8 23.0 14.8 23.0 14.8 23.1C14.8 23.1 14.7 23.1 14.7 23.2C14.7 23.4 14.6 23.5 14.5 23.7L14.5 23.9L14.0 23.9C13.7 23.9 13.5 23.9 13.5 23.9C13.4 23.9 13.4 23.7 13.5 23.6C13.5 23.6 13.5 23.5 13.5 23.5C13.5 23.5 13.5 23.4 13.6 23.3C13.6 23.3 13.6 23.2 13.6 23.2C13.6 23.1 13.7 23.1 13.7 23.0C13.7 22.9 13.8 22.8 13.8 22.7C13.8 22.6 13.7 22.4 13.6 22.4C13.4 22.3 13.0 22.4 12.9 22.5C12.9 22.5 12.9 22.5 12.8 22.5C12.8 22.5 12.7 22.8 12.6 22.9C12.6 23.0 12.6 23.0 12.6 23.0C12.6 23.0 12.5 23.2 12.5 23.3C12.5 23.4 12.4 23.6 12.4 23.6C12.3 23.7 12.3 23.8 12.3 23.8C12.3 23.9 12.2 23.9 11.9 23.9C11.7 23.9 11.5 23.9 11.4 23.9C11.3 23.9 11.3 23.9 11.3 23.9ZM23.0 23.8C23.0 23.7 23.0 23.6 23.0 23.6C23.0 23.5 23.1 23.4 23.1 23.3C23.1 23.3 23.1 23.2 23.1 23.2C23.2 23.1 23.2 23.1 23.2 23.0C23.2 23.0 23.2 22.9 23.2 22.9C23.2 22.9 23.3 22.9 23.3 22.8C23.3 22.8 23.3 22.7 23.3 22.6C23.4 22.6 23.4 22.5 23.4 22.4C23.5 22.2 23.6 22.1 23.8 22.0C24.0 21.8 24.2 21.8 25.1 21.8C25.9 21.8 25.8 21.8 25.7 22.0C25.7 22.1 25.7 22.2 25.7 22.2C25.7 22.2 25.6 22.3 25.6 22.3C25.6 22.4 25.5 22.4 25.1 22.4C24.8 22.4 24.7 22.4 24.6 22.5C24.5 22.5 24.4 22.8 24.4 22.9C24.4 22.9 24.4 22.9 24.3 23.0C24.3 23.0 24.3 23.1 24.2 23.3C24.2 23.4 24.1 23.6 24.1 23.6C24.1 23.6 24.1 23.7 24.1 23.7C24.0 23.9 24.0 23.9 23.5 23.9L23.0 23.9L23.0 23.8ZM9.8 23.2C10.0 23.1 10.0 23.0 10.1 22.9C10.1 22.7 10.0 22.6 9.8 22.5C9.6 22.4 9.6 22.4 9.3 22.4C8.9 22.4 8.8 22.5 8.6 22.6C8.4 22.9 8.6 23.2 9.0 23.3C9.2 23.3 9.6 23.3 9.8 23.2ZM17.8 22.5C18.0 22.4 17.8 22.3 17.5 22.3C17.1 22.3 16.6 22.3 16.5 22.4C16.5 22.4 16.5 22.4 16.5 22.5C16.6 22.5 17.6 22.6 17.8 22.5ZM21.9 22.5C22.0 22.5 21.9 22.4 21.8 22.3C21.7 22.3 21.6 22.3 21.2 22.3C21.0 22.3 20.7 22.3 20.7 22.3C20.6 22.4 20.5 22.4 20.5 22.5C20.6 22.5 21.6 22.6 21.9 22.5ZM13.0 17.6C13.0 17.6 13.0 17.4 13.0 17.3C13.1 17.3 13.1 17.1 13.1 17.0C13.2 16.9 13.2 16.7 13.3 16.7C13.3 16.7 13.3 16.6 13.3 16.5C13.4 16.4 13.5 15.9 13.6 15.8C13.6 15.8 13.6 15.7 13.6 15.7C13.7 15.6 13.7 15.6 14.5 15.6C16.0 15.6 17.1 15.4 18.0 14.9C18.6 14.6 19.0 14.3 19.4 13.8C19.6 13.6 19.6 13.5 19.8 13.1C19.8 13.0 19.8 12.9 19.9 12.9C19.9 12.8 19.9 12.7 19.9 12.7C19.9 12.6 20.0 12.5 20.0 12.5C20.0 12.5 20.0 12.4 20.0 12.4C20.1 12.2 20.3 11.7 20.4 11.3C20.5 11.2 20.5 11.0 20.6 10.9C20.6 10.9 20.6 10.7 20.7 10.6C20.7 10.5 20.8 10.4 20.8 10.3C20.8 10.3 20.8 10.2 20.8 10.1C20.9 10.1 20.9 10.0 20.9 10.0C20.9 9.9 20.9 9.9 21.0 9.6C21.1 9.6 21.1 9.5 21.1 9.4C21.1 9.4 21.2 9.2 21.2 9.1C21.3 8.9 21.4 8.7 21.4 8.6C21.4 8.5 21.5 8.4 21.5 8.3C21.5 8.3 21.6 8.2 21.6 8.2C21.6 8.2 21.6 8.1 21.6 8.1C21.6 8.0 21.7 7.9 21.7 7.9C21.7 7.8 21.7 7.7 21.7 7.7C21.8 7.6 21.9 7.2 21.9 7.1C21.9 6.9 21.8 6.7 21.7 6.6C21.6 6.6 21.5 6.6 20.9 6.6C20.5 6.6 20.1 6.5 20.1 6.5C20.1 6.5 20.2 6.3 20.3 6.0C20.3 5.9 20.3 5.8 20.4 5.8C20.4 5.7 20.4 5.6 20.5 5.5C20.5 5.4 20.6 5.2 20.6 5.1C20.6 5.1 20.6 5.0 20.7 5.0C20.7 4.9 20.7 4.9 20.7 4.8L20.7 4.7L24.0 4.7C27.6 4.7 27.4 4.7 27.3 4.9C27.2 5.0 27.2 5.1 27.2 5.1C27.2 5.1 27.2 5.2 27.1 5.4C27.0 5.5 27.0 5.6 27.0 5.7C27.0 5.7 26.9 5.8 26.9 5.8C26.9 5.9 26.8 6.0 26.7 6.5C26.7 6.5 26.6 6.6 26.6 6.7C26.6 6.7 26.5 6.9 26.5 7.0C26.4 7.2 26.3 7.5 26.3 7.6C26.3 7.6 26.2 7.7 26.2 7.7C26.2 7.8 26.2 7.9 26.1 8.0C26.1 8.2 26.0 8.4 25.9 8.5C25.9 8.7 25.8 8.9 25.8 9.0C25.7 9.1 25.7 9.2 25.7 9.3C25.6 9.5 25.4 10.0 25.4 10.0C25.4 10.1 25.4 10.1 25.4 10.2C25.3 10.2 25.3 10.3 25.3 10.3C25.3 10.4 25.2 10.5 25.2 10.5C25.0 11.2 24.9 11.5 24.9 11.5C24.8 11.6 24.8 11.7 24.8 11.8C24.7 11.9 24.6 12.1 24.6 12.3C24.5 12.4 24.5 12.6 24.5 12.6C24.5 12.7 24.4 12.7 24.4 12.7C24.4 12.8 24.4 12.9 24.3 13.1C24.2 13.3 24.1 13.5 24.1 13.6C24.1 13.7 24.0 13.7 24.0 13.8C24.0 13.8 24.0 13.9 24.0 13.9C24.0 14.0 23.9 14.1 23.9 14.2C23.8 14.4 23.4 15.0 23.2 15.2C23.0 15.5 22.6 15.9 22.4 16.1C22.1 16.3 21.4 16.8 21.3 16.8C21.3 16.8 21.2 16.8 21.2 16.8C21.0 16.9 20.8 17.0 20.7 17.0C20.7 17.0 20.6 17.0 20.6 17.0C20.5 17.1 19.9 17.2 19.7 17.3C19.6 17.3 19.4 17.3 19.3 17.4C19.3 17.4 19.1 17.4 19.1 17.4C19.0 17.4 18.8 17.4 18.7 17.5C18.2 17.6 17.3 17.6 15.2 17.6C14.0 17.6 13.0 17.6 13.0 17.6ZM0.0 12.8C0.0 12.8 0.0 12.8 0.0 12.7C0.0 12.7 0.1 12.5 0.1 12.4C0.2 12.3 0.2 12.1 0.2 12.1C0.3 12.0 0.4 11.7 0.4 11.6C0.4 11.6 0.4 11.5 0.5 11.4C0.5 11.4 0.5 11.3 0.5 11.3C0.5 11.3 0.5 11.2 0.6 11.2C0.6 11.1 0.6 11.0 0.7 10.8C0.7 10.7 0.8 10.7 0.8 10.6C0.8 10.5 0.8 10.5 0.8 10.4C0.8 10.4 0.9 10.3 0.9 10.3C0.9 10.2 1.0 9.9 1.0 9.8C1.0 9.8 1.1 9.8 1.1 9.7C1.1 9.6 1.2 9.6 1.2 9.5C1.2 9.5 1.2 9.4 1.2 9.4C1.2 9.4 1.2 9.4 1.3 9.3C1.3 9.2 1.3 9.1 1.3 9.1C1.3 9.1 1.3 9.0 1.4 9.0C1.4 8.9 1.5 8.7 1.5 8.5C1.6 8.3 1.7 8.1 1.7 8.0C1.7 8.0 1.7 7.9 1.8 7.9C1.8 7.9 1.8 7.8 1.8 7.8C1.8 7.7 1.9 7.6 1.9 7.5C2.0 7.3 2.0 7.2 2.0 7.1C2.1 7.0 2.1 7.0 2.1 7.0C2.1 6.9 2.1 6.9 2.1 6.8C2.1 6.8 2.2 6.7 2.2 6.7C2.2 6.6 2.3 6.6 2.3 6.6C2.3 6.5 2.3 6.4 2.3 6.3C2.4 6.1 2.4 6.0 2.5 6.0C2.5 5.9 2.5 5.8 2.6 5.7C2.6 5.5 2.7 5.4 2.7 5.4C2.7 5.3 2.7 5.2 2.7 5.2C2.8 5.1 2.8 5.1 2.8 5.0C2.8 5.0 2.8 5.0 2.8 4.9C2.8 4.9 2.9 4.8 2.9 4.8C2.9 4.7 3.0 4.6 3.0 4.5C3.0 4.3 3.1 4.2 3.1 4.1C3.1 4.1 3.2 4.0 3.2 4.0C3.2 4.0 3.2 3.9 3.2 3.8C3.2 3.8 3.3 3.7 3.3 3.7C3.3 3.7 3.3 3.6 3.3 3.6C3.3 3.5 3.4 3.4 3.4 3.4C3.4 3.3 3.4 3.3 3.5 3.2C3.5 3.1 3.5 3.0 3.6 2.9C3.6 2.9 3.6 2.7 3.7 2.7C3.7 2.6 3.7 2.5 3.7 2.5C3.7 2.5 3.8 2.3 3.8 2.2C3.9 2.1 3.9 1.9 3.9 1.9C3.9 1.9 4.0 1.8 4.0 1.8C4.0 1.7 4.0 1.7 4.0 1.6C4.1 1.6 4.1 1.5 4.1 1.5C4.1 1.5 4.1 1.4 4.1 1.3C4.2 1.3 4.2 1.2 4.2 1.2C4.2 1.1 4.2 1.1 4.2 1.1C4.3 1.0 4.3 1.0 4.3 0.9C4.3 0.8 4.3 0.8 4.4 0.7C4.4 0.7 4.4 0.6 4.4 0.6C4.4 0.6 4.5 0.3 4.6 0.1L4.7 0.0L8.1 0.0C11.8 0.0 11.8 0.0 12.8 0.0C13.5 0.1 14.1 0.1 14.8 0.3C15.4 0.4 16.0 0.6 16.5 0.8C16.7 0.9 16.8 0.9 16.8 0.9C16.8 0.9 17.0 1.0 17.1 1.1C17.8 1.6 18.3 2.1 18.7 2.7C18.8 3.0 19.0 3.4 19.1 3.6C19.1 3.6 19.1 3.7 19.1 3.8C19.2 4.0 19.2 5.3 19.1 5.5C19.1 5.6 19.1 5.8 19.0 5.8C19.0 6.1 18.9 6.2 18.9 6.3C18.8 6.4 18.8 6.5 18.8 6.5C18.8 6.5 18.8 6.6 18.8 6.6C18.8 6.6 18.7 6.7 18.7 6.7C18.7 6.8 18.2 7.9 18.0 8.1C17.9 8.1 17.9 8.2 17.8 8.3C17.6 8.5 17.4 8.8 17.3 8.9C16.9 9.3 16.3 9.9 16.1 10.0C16.0 10.1 15.9 10.2 15.8 10.3C15.7 10.4 15.1 10.8 14.8 10.9C14.6 11.1 13.5 11.6 13.3 11.7C13.2 11.7 13.2 11.7 13.2 11.8C13.2 11.8 13.1 11.8 13.1 11.8C13.1 11.8 13.0 11.8 13.0 11.8C12.9 11.9 11.8 12.2 11.5 12.3C11.4 12.3 11.3 12.4 11.2 12.4C11.1 12.4 10.9 12.5 10.6 12.5C10.5 12.5 10.3 12.6 10.2 12.6C10.0 12.6 9.7 12.7 9.3 12.7C9.1 12.7 8.8 12.8 8.6 12.8C8.2 12.8 7.7 12.9 4.1 12.9C0.4 12.9 0.0 12.9 0.0 12.8ZM7.0 10.8C7.4 10.8 7.7 10.8 7.8 10.7C7.8 10.7 7.9 10.7 8.0 10.7C8.2 10.7 8.5 10.6 8.8 10.5C8.9 10.5 9.0 10.5 9.1 10.5C9.2 10.4 9.3 10.4 9.3 10.4C9.4 10.4 9.4 10.4 9.5 10.4C9.5 10.4 9.9 10.2 10.0 10.2C10.0 10.2 10.0 10.2 10.0 10.2C10.1 10.2 10.1 10.1 10.2 10.1C10.3 10.1 10.3 10.0 10.3 10.0C10.4 10.0 11.1 9.7 11.2 9.6C11.3 9.6 11.4 9.5 11.4 9.5C11.5 9.5 11.6 9.4 11.9 9.2C12.2 9.0 13.1 8.1 13.1 8.0C13.1 8.0 13.2 7.9 13.2 7.8C13.3 7.7 13.3 7.7 13.4 7.5C13.4 7.5 13.5 7.4 13.5 7.4C13.5 7.3 13.8 6.9 13.8 6.7C13.9 6.6 13.9 6.6 13.9 6.5C13.9 6.5 14.0 6.3 14.0 6.1C14.2 5.8 14.2 5.8 14.2 5.2C14.2 4.7 14.2 4.4 14.1 4.0C14.0 3.8 14.0 3.7 13.8 3.4C13.7 3.2 13.7 3.1 13.4 2.8C13.1 2.5 13.0 2.5 12.6 2.3C12.4 2.2 12.1 2.1 11.7 2.1C11.4 2.0 11.2 2.0 10.1 2.0L8.8 2.0L8.7 2.1C8.4 2.2 8.3 2.3 8.2 2.6C8.1 2.8 8.0 2.9 8.0 2.9C8.0 3.0 8.0 3.0 8.0 3.1C8.0 3.1 8.0 3.2 7.9 3.3C7.9 3.3 7.9 3.4 7.9 3.4C7.9 3.4 7.9 3.4 7.8 3.5C7.8 3.5 7.8 3.6 7.8 3.6C7.8 3.7 7.6 4.0 7.6 4.1C7.6 4.1 7.6 4.2 7.6 4.2C7.5 4.3 7.5 4.4 7.4 4.6C7.4 4.7 7.3 4.8 7.3 4.9C7.3 4.9 7.3 5.0 7.2 5.2C7.1 5.4 7.0 5.8 6.9 6.2C6.8 6.3 6.7 6.5 6.7 6.6C6.5 7.0 6.4 7.4 6.3 7.7C6.3 7.8 6.2 7.9 6.2 8.0C6.2 8.0 6.2 8.1 6.1 8.1C6.1 8.2 6.1 8.3 6.0 8.4C5.9 8.7 5.9 8.9 5.8 9.1C5.7 9.3 5.7 9.5 5.6 9.6C5.5 10.0 5.4 10.3 5.5 10.4C5.5 10.6 5.7 10.8 6.0 10.8C6.2 10.9 6.3 10.9 7.0 10.8Z")],
    "valorant": [("#ff4655", "M19.8,26.1h-0.2c-2.4,0-4.8,0-7.2,0c-0.3,0-0.5-0.1-0.6-0.3c-2.5-3.2-5.1-6.3-7.6-9.5C4.1,16.1,4,16,4,15.8c0-3.1,0-6.1,0-9.2c0-0.1,0-0.2,0.1-0.2h0.1c5.2,6.5,10.4,13,15.5,19.5c0,0,0,0.1,0.1,0.1L19.8,26.1L19.8,26.1zM27.8,16.3c-0.7,0.9-1.5,1.8-2.2,2.8c-0.2,0.2-0.4,0.3-0.6,0.3c-2.4,0-4.8,0-7.1,0c0,0-0.1,0-0.1,0c-0.1,0-0.2-0.1-0.1-0.2c0,0,0-0.1,0.1-0.1c2.4-3,4.7-5.9,7.1-8.9c1-1.2,2-2.5,2.9-3.7c0-0.1,0.1-0.1,0.2-0.1c0,0,0.1,0,0.1,0c0,0.1,0,0.1,0,0.2c0,3,0,6.1,0,9.1C28,16,27.9,16.2,27.8,16.3L27.8,16.3z")],
    "python": [("#3776ab", "M14.25.18l.9.2.73.26.59.3.45.32.34.34.25.34.16.33.1.3.04.26.02.2-.01.13V8.5l-.05.63-.13.55-.21.46-.26.38-.3.31-.33.25-.35.19-.35.14-.33.1-.3.07-.26.04-.21.02H8.77l-.69.05-.59.14-.5.22-.41.27-.33.32-.27.35-.2.36-.15.37-.1.35-.07.32-.04.27-.02.21v3.06H3.17l-.21-.03-.28-.07-.32-.12-.35-.18-.36-.26-.36-.36-.35-.46-.32-.59-.28-.73-.21-.88-.14-1.05-.05-1.23.06-1.22.16-1.04.24-.87.32-.71.36-.57.4-.44.42-.33.42-.24.4-.16.36-.1.32-.05.24-.01h.16l.06.01h8.16v-.83H6.18l-.01-2.75-.02-.37.05-.34.11-.31.17-.28.25-.26.31-.23.38-.2.44-.18.51-.15.58-.12.64-.1.71-.06.77-.04.84-.02 1.27.05zm-6.3 1.98l-.23.33-.08.41.08.41.23.34.33.22.41.09.41-.09.33-.22.23-.34.08-.41-.08-.41-.23-.33-.33-.22-.41-.09-.41.09z"),
               ("#ffd43b", "M21.04 6.11l.28.06.32.12.35.18.36.27.36.35.35.47.32.59.28.73.21.88.14 1.04.05 1.23-.06 1.23-.16 1.04-.24.86-.32.71-.36.57-.4.45-.42.33-.42.24-.4.16-.36.09-.32.05-.24.02-.16-.01h-8.22v.82h5.84l.01 2.76.02.36-.05.34-.11.31-.17.29-.25.25-.31.24-.38.2-.44.17-.51.15-.58.13-.64.09-.71.07-.77.04-.84.01-1.27-.04-1.07-.14-.9-.2-.73-.25-.59-.3-.45-.33-.34-.34-.25-.34-.16-.33-.1-.3-.04-.25-.02-.2.01-.13v-5.34l.05-.64.13-.54.21-.46.26-.38.3-.32.33-.24.35-.2.35-.14.33-.1.3-.06.26-.04.21-.02.13-.01h5.84l.69-.05.59-.14.5-.21.41-.28.33-.32.27-.35.2-.36.15-.36.1-.35.07-.32.04-.28.02-.21V6.07h2.09l.14.01zm-6.47 14.25l-.23.33-.08.41.08.41.23.33.33.23.41.08.41-.08.33-.23.23-.33.08-.41-.08-.41-.23-.33-.33-.23-.41-.08-.41.08z")],
    "html5": [("#fff", "M4 2h16l-1.6 18L12 22l-6.4-1.9z"), ("#e34f26", "M1.5 0h21l-1.91 21.563L11.977 24l-8.564-2.438L1.5 0zm7.031 9.75l-.232-2.718 10.059.003.23-2.622L5.412 4.41l.698 8.01h9.126l-.326 3.426-2.91.804-2.955-.81-.188-2.11H6.248l.33 4.171L12 19.351l5.379-1.443.744-8.157H8.531z")],
    "css3": [("#fff", "M4 2h16l-1.6 18L12 22l-6.4-1.9z"), ("#1572b6", "M1.5 0h21l-1.91 21.563L11.977 24l-8.565-2.438L1.5 0zm17.09 4.413L5.41 4.41l.213 2.622 10.125.002-.255 2.716h-6.64l.24 2.573h6.182l-.366 3.523-2.91.804-2.956-.81-.188-2.11h-2.61l.29 3.855L12 19.288l5.373-1.53L18.59 4.414z")],
    "database": [("#4fc3dc", "M12,3C7.58,3 4,4.79 4,7C4,9.21 7.58,11 12,11C16.42,11 20,9.21 20,7C20,4.79 16.42,3 12,3M4,9V12C4,14.21 7.58,16 12,16C16.42,16 20,14.21 20,12V9C20,11.21 16.42,13 12,13C7.58,13 4,11.21 4,9M4,14V17C4,19.21 7.58,21 12,21C16.42,21 20,19.21 20,17V14C20,16.21 16.42,18 12,18C7.58,18 4,16.21 4,14Z")],
    "linkedin": [("#fff", "M2 2h20v20H2z"), ("#0a66c2", "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z")],
}

ICON_BOX = {"valorant": 32}  # default 24
ICON_W = {"pioneerdj": 27.4 / 24}  # width / height, for icons that are not square
ICON_H = {"linkedin": 28}  # px height overrides (the square "in" logo reads small at font + 5)
ICON_TALL = {"pioneerdj", "valorant"}  # drawn face - 14 tall (logos with fine detail), not font + 5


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
    # icon is font+5 high, then a 5px gap before the label (none when there is no label)
    icon_h = (ICON_H.get(icon) or (face_h - 14 if icon in ICON_TALL else font + 5)) if icon else 0
    icon_dw = icon_h * ICON_W.get(icon, 1)
    icon_w = (icon_dw + 5 if label else icon_dw) if icon else 0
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
        s = icon_h / ICON_BOX.get(icon, 24)
        ix = 1 + outer
        iy = y + (face_h - icon_h) / 2
        icon_svg = "".join(
            f'\n    <path transform="translate({n(ix)} {n(iy)}) scale({n(s)})" fill="{fill}" d="{d}"/>'
            for fill, d in ICONS[icon])

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{html.escape(title)}">
  <title>{html.escape(title)}</title>
  <style>
    /* JetBrains Mono Bold, subset. SIL Open Font License 1.1, (c) The JetBrains Mono Project Authors. */
    @font-face {{ font-family: "JBM"; font-weight: 700; src: url({font_data_uri(jbm, value)}) format("woff"); }}
    .top {{ transform: translateY(-{n(rest)}px); transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
           animation: press 5s ease-in-out {n(delay)}s infinite; }}
    @keyframes press {{ 0%, 72% {{ transform: translateY(-{n(rest)}px); }} 80%, 86% {{ transform: translateY(-{n(hover)}px); }}
                       89% {{ transform: translateY(0); }} 94%, 100% {{ transform: translateY(-{n(rest)}px); }} }}
    @media (prefers-reduced-motion: reduce) {{ .top {{ animation: none; }} }}
    /* hover on the button shape, not svg:hover: opened on its own, the root svg
       matches :hover anywhere in the window.
       Press: 160ms strong ease-out (Emil Kowalski's design-eng rules: press feedback
       100-160ms, never ease-in on UI). */
    /* hover only on real pointers: touch screens fire a sticky hover on tap */
    @media (hover: hover) and (pointer: fine) {{
      .btn:hover .top {{ animation: none; transform: translateY(-{n(hover)}px); }} }}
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
