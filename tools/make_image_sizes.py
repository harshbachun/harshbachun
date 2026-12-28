"""Make the smaller copies of the project pictures that phones and small screens load.

Usage: python tools/make_image_sizes.py   (needs ffmpeg)
Run it after adding or replacing a picture in site/assets/img/work/, then rebuild
the site. build_site.py offers the copies to browsers when they exist.
"""
import pathlib
import re
import subprocess

FOLDER = pathlib.Path(__file__).resolve().parent.parent / "site" / "assets" / "img" / "work"
WIDTHS = (800, 1200)

for src in sorted(FOLDER.glob("*.webp")):
    if re.search(r"-\d+$", src.stem) and src.stem.rsplit("-", 1)[1] in map(str, WIDTHS):
        continue
    for width in WIDTHS:
        out = src.with_name(f"{src.stem}-{width}.webp")
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf", f"scale={width}:-1:flags=lanczos",
             "-c:v", "libwebp", "-quality", "86", "-compression_level", "6", str(out)], check=True)
        print(f"{out.name}: {out.stat().st_size // 1024} KB (full size {src.stat().st_size // 1024} KB)")
