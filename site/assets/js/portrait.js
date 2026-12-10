// Hero portrait — "signal acquisition" (decision D5).
// Boot: a scan line sweeps down; rows flicker through random glyphs, then lock.
// Focus lens (mouse only): cells near the pointer sharpen to denser glyphs and
// shift to signal blue. No physics, no idle animation: after the boot, the
// canvas only redraws while the pointer moves over it.

const RAMP = " .:-=+*#%@";
const INK = [237, 235, 230]; // --text
const SIGNAL = [51, 133, 255]; // --signal-text
const SIGNAL_SOFT = "rgb(153, 194, 255)"; // --signal-soft
const SCAN = "#0066ff"; // --signal
const LINE_HEIGHT = 1.1;
const BOOT_MS = 1500;
const FLICKER_ROWS = 4;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrow = window.matchMedia("(max-width: 40rem)");

function parse(text) {
  const lines = text.replace(/\r/g, "").split("\n");
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const cells = [];
  lines.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === " ") continue;
      const level = Math.max(1, RAMP.indexOf(ch));
      cells.push({ col, row, ch, level });
    }
  });
  return { cells, rows: lines.length, cols: Math.max(...lines.map((l) => l.length)) };
}

function inkFor(level) {
  return `rgba(${INK[0]}, ${INK[1]}, ${INK[2]}, ${(0.28 + 0.72 * (level / 9)).toFixed(3)})`;
}

function mix(t) {
  const c = INK.map((v, i) => Math.round(v + (SIGNAL[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export async function initPortrait(figure) {
  const canvas = figure.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const sources = {
    desktop: parse(figure.querySelector(".portrait__text--desktop").textContent),
    mobile: parse(figure.querySelector(".portrait__text--mobile").textContent),
  };

  try {
    await document.fonts.load('12px "JetBrains Mono"');
  } catch {
    /* fall back to whatever monospace is available */
  }

  let art, fs, adv, lh, width, height, dpr, staticLayer;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, inside: false };
  let lensFrame = 0;
  let booted = false;

  function layout() {
    art = narrow.matches ? sources.mobile : sources.desktop;
    const display = figure.parentElement;
    const maxW = display.clientWidth;
    const maxH = window.innerHeight * (narrow.matches ? 0.5 : 0.6);
    ctx.font = '10px "JetBrains Mono", monospace';
    const advPer10 = ctx.measureText("M").width / 10;
    fs = Math.min(maxW / (art.cols * advPer10), maxH / (art.rows * LINE_HEIGHT), 12);
    adv = advPer10 * fs;
    lh = fs * LINE_HEIGHT;
    width = Math.ceil(art.cols * adv);
    height = Math.ceil(art.rows * lh);
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${fs}px "JetBrains Mono", monospace`;
    staticLayer = renderStatic();
  }

  function renderStatic() {
    const layer = document.createElement("canvas");
    layer.width = canvas.width;
    layer.height = canvas.height;
    const l = layer.getContext("2d");
    l.setTransform(dpr, 0, 0, dpr, 0, 0);
    l.textAlign = "center";
    l.textBaseline = "middle";
    l.font = ctx.font;
    for (const c of art.cells) {
      l.fillStyle = inkFor(c.level);
      l.fillText(c.ch, c.col * adv + adv / 2, c.row * lh + lh / 2);
    }
    return layer;
  }

  function drawStatic() {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(staticLayer, 0, 0);
    ctx.restore();
  }

  // ── Boot: signal acquisition ────────────────────────────────────────────
  function boot() {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / BOOT_MS, 1);
      const eased = 1 - (1 - t) ** 2;
      const scanRow = eased * (art.rows + FLICKER_ROWS);
      ctx.clearRect(0, 0, width, height);
      for (const c of art.cells) {
        if (c.row > scanRow) continue;
        const x = c.col * adv + adv / 2;
        const y = c.row * lh + lh / 2;
        if (c.row > scanRow - FLICKER_ROWS) {
          ctx.fillStyle = SIGNAL_SOFT;
          ctx.fillText(RAMP[1 + Math.floor(Math.random() * 9)], x, y);
        } else {
          ctx.fillStyle = inkFor(c.level);
          ctx.fillText(c.ch, x, y);
        }
      }
      if (t < 1) {
        const y = Math.min(scanRow, art.rows) * lh;
        ctx.fillStyle = SCAN;
        ctx.fillRect(0, Math.round(y), width, 1);
        requestAnimationFrame(step);
      } else {
        booted = true;
        drawStatic();
      }
    };
    requestAnimationFrame(step);
  }

  // ── Focus lens ──────────────────────────────────────────────────────────
  function lensRadius() {
    return Math.max(60, adv * 11);
  }

  function drawLens() {
    lensFrame = 0;
    pointer.x += (pointer.tx - pointer.x) * 0.35;
    pointer.y += (pointer.ty - pointer.y) * 0.35;
    drawStatic();
    if (!pointer.inside) return;
    const r = lensRadius();
    const x0 = pointer.x - r - adv;
    const y0 = pointer.y - r - lh;
    ctx.clearRect(x0, y0, 2 * r + 2 * adv, 2 * r + 2 * lh);
    for (const c of art.cells) {
      const x = c.col * adv + adv / 2;
      const y = c.row * lh + lh / 2;
      if (x < x0 || x > x0 + 2 * r + 2 * adv || y < y0 || y > y0 + 2 * r + 2 * lh) continue;
      const d = Math.hypot(x - pointer.x, y - pointer.y);
      if (d >= r) {
        ctx.fillStyle = inkFor(c.level);
        ctx.fillText(c.ch, x, y);
        continue;
      }
      const t = 1 - d / r;
      const level = Math.min(9, c.level + Math.round(t * 4));
      ctx.fillStyle = mix(Math.min(1, t * 1.6));
      ctx.fillText(RAMP[level], x, y);
    }
    const settling = Math.abs(pointer.tx - pointer.x) > 0.5 || Math.abs(pointer.ty - pointer.y) > 0.5;
    if (settling) lensFrame = requestAnimationFrame(drawLens);
  }

  function requestLens() {
    if (!lensFrame && booted) lensFrame = requestAnimationFrame(drawLens);
  }

  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const rect = canvas.getBoundingClientRect();
    pointer.tx = e.clientX - rect.left;
    pointer.ty = e.clientY - rect.top;
    if (!pointer.inside) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
      pointer.inside = true;
    }
    requestLens();
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.inside = false;
    requestLens();
  });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      layout();
      if (booted) drawStatic();
    }, 150);
  });

  layout();
  if (reducedMotion.matches) {
    booted = true;
    drawStatic();
  } else {
    boot();
  }
}
