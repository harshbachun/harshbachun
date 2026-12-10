// Hero portrait (decision D5, revised).
// Boot: a scan line sweeps down; rows flicker through random glyphs, then lock.
// Interaction: Harsh's original particle repel — characters scatter away from
// the pointer and drift back home. Mouse and pen only, so touch scrolling on
// phones is never captured. When nothing moves, the loop stops.

const RAMP = " .:-=+*#%@";
const INK = "237, 235, 230"; // --text
const SIGNAL_SOFT = "rgb(153, 194, 255)"; // --signal-soft
const SCAN = "#0066ff"; // --signal
const LINE_HEIGHT = 1.1;
const BOOT_MS = 1500;
const FLICKER_ROWS = 4;

// Repel physics, carried over from the original prototype.
const PUSH = 4;
const LEASH = 0.15;
const PULL = 0.09;
const DAMP_ACTIVE = 0.92;
const DAMP_IDLE = 0.85;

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

const alphaFor = (level) => 0.28 + 0.72 * (level / 9);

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

  let art, fs, adv, lh, width, height, dpr;
  let particles = [];
  // Glyph atlas: each ramp character pre-drawn once, then copied with drawImage.
  const atlas = document.createElement("canvas");
  let glyphW = 0;
  let glyphH = 0;

  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, active: false };
  let running = false;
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

    const scale = Math.max(dpr, 3);
    glyphW = Math.ceil((adv + 2) * scale);
    glyphH = Math.ceil((lh + 2) * scale);
    atlas.width = glyphW * RAMP.length;
    atlas.height = glyphH;
    const a = atlas.getContext("2d");
    a.font = `${fs * scale}px "JetBrains Mono", monospace`;
    a.textAlign = "center";
    a.textBaseline = "middle";
    a.fillStyle = `rgb(${INK})`;
    for (let i = 1; i < RAMP.length; i++) a.fillText(RAMP[i], i * glyphW + glyphW / 2, glyphH / 2);

    particles = art.cells.map((c) => {
      const hx = c.col * adv + adv / 2;
      const hy = c.row * lh + lh / 2;
      return { hx, hy, x: hx, y: hy, vx: 0, vy: 0, row: c.row, level: c.level, shimmer: Math.random() * Math.PI * 2 };
    });
  }

  function drawGlyph(level, x, y, alpha) {
    ctx.globalAlpha = alpha;
    const w = adv + 2;
    const h = lh + 2;
    ctx.drawImage(atlas, level * glyphW, 0, glyphW, glyphH, x - w / 2, y - h / 2, w, h);
  }

  function clear() {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  function drawStill() {
    clear();
    for (const p of particles) {
      p.x = p.hx;
      p.y = p.hy;
      p.vx = p.vy = 0;
      drawGlyph(p.level, p.hx, p.hy, alphaFor(p.level));
    }
    ctx.globalAlpha = 1;
  }

  // ── Boot: signal acquisition ────────────────────────────────────────────
  function boot() {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / BOOT_MS, 1);
      const eased = 1 - (1 - t) ** 2;
      const scanRow = eased * (art.rows + FLICKER_ROWS);
      clear();
      for (const p of particles) {
        if (p.row > scanRow) continue;
        if (p.row > scanRow - FLICKER_ROWS) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = SIGNAL_SOFT;
          ctx.fillText(RAMP[1 + Math.floor(Math.random() * 9)], p.hx, p.hy);
        } else {
          drawGlyph(p.level, p.hx, p.hy, alphaFor(p.level));
        }
      }
      ctx.globalAlpha = 1;
      if (t < 1) {
        ctx.fillStyle = SCAN;
        ctx.fillRect(0, Math.round(Math.min(scanRow, art.rows) * lh), width, 1);
        requestAnimationFrame(step);
      } else {
        booted = true;
        drawStill();
        if (mouse.active) start();
      }
    };
    requestAnimationFrame(step);
  }

  // ── Particle repel ──────────────────────────────────────────────────────
  function frame(now) {
    const elapsed = now / 1000;
    mouse.x += (mouse.tx - mouse.x) * LEASH;
    mouse.y += (mouse.ty - mouse.y) * LEASH;
    const radius = Math.max(56, fs * 14);
    const radiusSq = radius * radius;
    let moving = false;

    clear();
    for (const p of particles) {
      if (mouse.active) {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < radiusSq) {
          const dist = Math.sqrt(distSq) || 0.0001;
          const force = (1 - dist / radius) * PUSH;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }
      p.vx += (p.hx - p.x) * PULL;
      p.vy += (p.hy - p.y) * PULL;
      if (mouse.active) {
        p.vx += Math.sin(elapsed * 0.5 + p.hy * 0.1) * 0.15;
        p.vy += Math.cos(elapsed * 0.5 + p.hx * 0.1) * 0.15;
        p.vx *= DAMP_ACTIVE;
        p.vy *= DAMP_ACTIVE;
      } else {
        p.vx *= DAMP_IDLE;
        p.vy *= DAMP_IDLE;
      }
      p.x += p.vx;
      p.y += p.vy;
      if (Math.abs(p.vx) > 0.02 || Math.abs(p.vy) > 0.02 || Math.abs(p.hx - p.x) > 0.5 || Math.abs(p.hy - p.y) > 0.5) {
        moving = true;
      }
      const shimmer = mouse.active ? Math.sin(elapsed * 2 + p.shimmer) * 0.1 : 0;
      drawGlyph(p.level, p.x, p.y, Math.max(0, Math.min(1, alphaFor(p.level) + shimmer)));
    }
    ctx.globalAlpha = 1;

    if (!mouse.active && !moving) {
      running = false;
      drawStill();
      return;
    }
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || !booted) return;
    running = true;
    requestAnimationFrame(frame);
  }

  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const rect = canvas.getBoundingClientRect();
    mouse.tx = e.clientX - rect.left;
    mouse.ty = e.clientY - rect.top;
    if (!mouse.active) {
      mouse.x = mouse.tx;
      mouse.y = mouse.ty;
      mouse.active = true;
    }
    start();
  });

  canvas.addEventListener("pointerleave", () => {
    mouse.active = false;
    mouse.tx = mouse.ty = -1e4;
  });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      layout();
      if (booted) drawStill();
    }, 150);
  });

  layout();
  if (reducedMotion.matches) {
    booted = true;
    drawStill();
  } else {
    boot();
  }
}
