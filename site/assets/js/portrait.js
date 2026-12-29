// Hero portrait (decision D5, revised).
// Load: the original prototype's animation (archive/original-prototype). The
// characters start scattered, fade in and drift together into the portrait.
// Interaction: characters are pushed away from the pointer and spring home
// behind it; a press throws a shockwave. Physics from Bencho's "Particles"
// (MIT, Copyright (c) 2026 Lorenzo Cabra; full text in the Portfolio branch's README), chosen over the original prototype's repel after
// a side-by-side comparison. Mouse and pen only, so touch scrolling on phones
// is never captured; nothing moves under reduced motion. When everything has
// settled, the loop parks.

const RAMP = " .:-=+*#%@";
const INK = "237, 235, 230"; // --text
const LINE_HEIGHT = 1.1;

// Load animation. Values tuned live by Harsh on 2026-12-28: a quick snap into place.
const FADE_SECONDS = 0.1;
const GATHER_SECONDS = 0.2;
const GATHER_PULL = 0.21; // spring strength once gathered
const SHIMMER_SECONDS = 0.3; // how long the sway and twinkle last
const SHIMMER_ALPHA = 0.05; // twinkle strength (0 = none)
const MAX_DELAY = 0.2; // each glyph starts up to this late
const SCATTER = 0.1; // of the canvas's shorter side (min 220px)
const LOAD_DAMP = 0.76;

// Repel physics (Bencho):
//  - The push falls off with the SQUARE of distance, so the edge is soft and
//    the centre hard; strength = force/100 * 11 (force 60 -> 6.6).
//  - One spring for everything: pull 0.05 toward home, damping 0.84 RAISED to
//    dt (dt in sixtieths of a second), so a dropped frame or a 120Hz screen
//    decays the same energy as the 60fps frames it replaces.
//  - A glyph snaps home once its offset is under 0.05 and its speed under
//    0.02, and the loop parks when none is left moving.
//  - Press: a shockwave out to 200px, (1 - d/200) * 20 * strength, with
//    strength = 0.4 + force/100 * 1.2.
//  - No pointer leash, no drift, no shimmer: it follows the pointer exactly.
// reach: the push radius in multiples of the glyph size (min 56px).
// waveForce: the shockwave's peak kick before strength scaling.
// Values tuned live by Harsh on 2026-12-12 (the tuning panel is gone).
export const PHYSICS = { force: 60, reach: 14, pull: 0.05, damp: 0.84, waveR: 200, waveForce: 20 };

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
  // One portrait at every screen size, scaled to fit.
  const art = parse(figure.querySelector(".portrait__text").textContent);

  try {
    await document.fonts.load('12px "JetBrains Mono"');
  } catch {
    /* fall back to whatever monospace is available */
  }

  let fs, adv, lh, width, height, dpr;
  let particles = [];
  // Glyph atlas: each ramp character pre-drawn once, then copied with drawImage.
  const atlas = document.createElement("canvas");
  let glyphW = 0;
  let glyphH = 0;

  const mouse = { x: -1e4, y: -1e4, active: false };
  let running = false;
  let booted = false;

  function layout() {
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
      return { hx, hy, x: hx, y: hy, vx: 0, vy: 0, row: c.row, level: c.level };
    });

    // Optical centring. The art's bounding box is centred, but its weight
    // isn't: the figure sits left and the decks trail off thinly to the right,
    // so it reads as off-centre. Shift the canvas so the ink's centre of mass
    // sits on the page's centre line, clamped so the canvas never leaves its
    // container. Each glyph weighs the ink it really draws: its pixel coverage
    // in the atlas (an "@" covers far more than a ".") times its alpha.
    const atlasData = a.getImageData(0, 0, atlas.width, atlas.height).data;
    const inkFor = [0];
    for (let i = 1; i < RAMP.length; i++) {
      let ink = 0;
      for (let y = 0; y < glyphH; y++)
        for (let x = i * glyphW; x < (i + 1) * glyphW; x++) ink += atlasData[(y * atlas.width + x) * 4 + 3];
      inkFor[i] = ink * alphaFor(i);
    }
    let mass = 0;
    let sum = 0;
    for (const p of particles) {
      const w = inkFor[p.level];
      mass += w;
      sum += p.hx * w;
    }
    const room = Math.max(0, (maxW - width) / 2);
    const shift = mass ? Math.max(-room, Math.min(room, width / 2 - sum / mass)) : 0;
    canvas.style.translate = `${shift.toFixed(1)}px 0`;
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

  // ── Particle repel: one frame. Re-queues itself until everything settles.
  let prevT = 0;
  function frame(now) {
    // dt in sixtieths of a second, clamped so a stalled tab doesn't fling
    // everything on its first frame back.
    const dt = prevT ? Math.min(2.5, Math.max(0, (now - prevT) / 16.67)) : 1;
    prevT = now;
    const R = Math.max(56, fs * PHYSICS.reach);
    const S = (PHYSICS.force / 100) * 11;
    const damp = Math.pow(PHYSICS.damp, dt);
    let busy = mouse.active;
    clear();
    for (const p of particles) {
      if (mouse.active) {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const dd = Math.hypot(dx, dy);
        if (dd < R && dd > 0.01) {
          const f = Math.pow(1 - dd / R, 2) * S;
          p.vx += (dx / dd) * f * dt;
          p.vy += (dy / dd) * f * dt;
        }
      }
      p.vx = (p.vx + (p.hx - p.x) * PHYSICS.pull * dt) * damp;
      p.vy = (p.vy + (p.hy - p.y) * PHYSICS.pull * dt) * damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (Math.abs(p.hx - p.x) < 0.05 && Math.abs(p.hy - p.y) < 0.05 && Math.abs(p.vx) < 0.02 && Math.abs(p.vy) < 0.02) {
        p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0;
      } else busy = true;
      drawGlyph(p.level, p.x, p.y, alphaFor(p.level));
    }
    ctx.globalAlpha = 1;
    if (busy) requestAnimationFrame(frame);
    else running = false;
  }

  function shockwave(x, y) {
    const S = 0.4 + (PHYSICS.force / 100) * 1.2;
    for (const p of particles) {
      const dx = p.x - x;
      const dy = p.y - y;
      const dd = Math.hypot(dx, dy);
      if (dd > PHYSICS.waveR || dd < 0.01) continue;
      const f = (1 - dd / PHYSICS.waveR) * PHYSICS.waveForce * S;
      p.vx += (dx / dd) * f;
      p.vy += (dy / dd) * f;
    }
  }

  // ── Load: scattered glyphs gather into the portrait ─────────────────────
  // Same motion as the original, with its per-frame steps scaled by dt so it
  // runs at the same speed on any refresh rate. Once the shimmer is over, the
  // repel loop takes over from wherever each glyph is and settles it.
  function load() {
    const spread = Math.max(220, Math.min(width, height) * SCATTER);
    for (const p of particles) {
      p.x = p.hx + (Math.random() - 0.5) * spread * 2;
      p.y = p.hy + (Math.random() - 0.5) * spread * 2;
      p.delay = Math.random() * MAX_DELAY;
      p.phase = Math.random() * Math.PI * 2;
    }
    let elapsed = 0;
    let prev = 0;
    const step = (now) => {
      if (booted) return; // a resize finished it early
      const dt = prev ? Math.min(2.5, Math.max(0, (now - prev) / 16.67)) : 1;
      prev = now;
      elapsed += dt / 60;
      const damp = Math.pow(LOAD_DAMP, dt);
      clear();
      for (const p of particles) {
        const age = elapsed - p.delay;
        if (age < 0) continue;
        const fade = 1 - (1 - Math.min(age / FADE_SECONDS, 1)) ** 2;
        const gather = 1 - (1 - Math.min(age / GATHER_SECONDS, 1)) ** 3;
        // The shimmer and sway ease out over their last half second.
        const life = Math.min(1, Math.max(0, (SHIMMER_SECONDS - age) / 0.5));
        const pull = 0.01 + gather * GATHER_PULL;
        const swayX = Math.sin(elapsed * 0.5 + p.hy * 0.1) * 0.15 * life;
        const swayY = Math.cos(elapsed * 0.5 + p.hx * 0.1) * 0.15 * life;
        p.vx = (p.vx + ((p.hx - p.x) * pull + swayX) * dt) * damp;
        p.vy = (p.vy + ((p.hy - p.y) * pull + swayY) * dt) * damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const shimmer = Math.sin(elapsed * 2 + p.phase) * SHIMMER_ALPHA * life;
        const alpha = Math.min(1, alphaFor(p.level) * fade + shimmer);
        if (alpha > 0.003) drawGlyph(p.level, p.x, p.y, alpha);
      }
      ctx.globalAlpha = 1;
      if (elapsed < SHIMMER_SECONDS + MAX_DELAY) {
        requestAnimationFrame(step);
      } else {
        booted = true;
        start();
      }
    };
    requestAnimationFrame(step);
  }

  function start() {
    if (running || !booted) return;
    running = true;
    prevT = 0;
    requestAnimationFrame(frame);
  }

  // Pointer is tracked on the document and hit-tested against the canvas
  // rect, so layers stacked above the portrait (the name) don't block the
  // repel and the stacking order stays as it is.
  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    return x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null;
  };
  const release = () => {
    mouse.active = false;
    mouse.x = mouse.y = -1e4;
  };

  // Press: the shockwave. Mouse and pen only, never under reduced motion,
  // and not when pressing a link or control that happens to sit above it.
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || !booted || reducedMotion.matches) return;
    if (e.target.closest?.("a, button, input, select, textarea, label")) return;
    const p = local(e);
    if (!p) return;
    shockwave(p.x, p.y);
    start();
  });

  document.addEventListener("pointermove", (e) => {
    // Touch never repels (phones must scroll), and neither does anything
    // under reduced motion: the portrait stays still. Read live, so changing
    // the OS setting applies without a reload.
    if (e.pointerType === "touch" || reducedMotion.matches) return;
    const p = local(e);
    if (!p) {
      if (mouse.active) release();
      return;
    }
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
    start();
  }, { passive: true });

  document.documentElement.addEventListener("pointerleave", release);

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      layout();
      booted = true; // resizing mid-load skips to the finished portrait
      drawStill();
    }, 150);
  });

  layout();
  // From here the canvas is in charge; until now CSS could show the plain text.
  document.documentElement.classList.remove("portrait-failed");
  document.documentElement.classList.add("portrait-ready");
  if (reducedMotion.matches) {
    booted = true;
    drawStill();
  } else {
    load();
  }
}
