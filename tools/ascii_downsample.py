#!/usr/bin/env python3
"""Make a smaller copy of an ASCII-art portrait for narrow screens.

Each character is read as an ink density (space = empty, "@" = full). The art
is divided into blocks, each block's average density is mapped back to a
character, and blocks that are mostly empty stay empty so the silhouette
keeps its shape.

Usage:
    python3 tools/ascii_downsample.py SOURCE.txt DEST.txt --cols 70
"""

import argparse

RAMP = " .:-=+*#%@"


def density(ch):
    i = RAMP.find(ch)
    return 0.5 if i < 0 else i / (len(RAMP) - 1)


def downsample(lines, cols):
    width = max(len(line) for line in lines)
    grid = [line.ljust(width) for line in lines]
    step_x = width / cols
    # Monospace cells are roughly twice as tall as wide; keep the same
    # aspect ratio as the source by scaling rows by the same factor.
    rows = max(1, round(len(grid) / step_x))
    step_y = len(grid) / rows
    out = []
    for r in range(rows):
        y0, y1 = int(r * step_y), max(int(r * step_y) + 1, int((r + 1) * step_y))
        row = []
        for c in range(cols):
            x0, x1 = int(c * step_x), max(int(c * step_x) + 1, int((c + 1) * step_x))
            cells = [grid[y][x] for y in range(y0, min(y1, len(grid))) for x in range(x0, min(x1, width))]
            inked = [density(ch) for ch in cells if ch != " "]
            if not cells or len(inked) / len(cells) < 0.35:
                row.append(" ")
                continue
            avg = sum(inked) / len(inked)
            row.append(RAMP[max(1, round(avg * (len(RAMP) - 1)))])
        out.append("".join(row).rstrip())
    while out and not out[0].strip():
        out.pop(0)
    while out and not out[-1].strip():
        out.pop()
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("source")
    parser.add_argument("dest")
    parser.add_argument("--cols", type=int, default=70)
    args = parser.parse_args()
    with open(args.source, encoding="utf-8") as f:
        lines = f.read().rstrip("\n").split("\n")
    result = downsample(lines, args.cols)
    with open(args.dest, "w", encoding="utf-8") as f:
        f.write("\n".join(result) + "\n")
    print(f"{args.dest}: {len(result)} rows x {max(map(len, result))} cols")


if __name__ == "__main__":
    main()
