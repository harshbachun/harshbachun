// Hero portrait (decision D5, revised).
// Load: "matrix rain", once. The portrait's own characters fall down their
// columns in bright blue streaks with white heads and land in place, building
// the image from the bottom up.
// Interaction: characters are pushed away from the pointer and spring home
// behind it; a press throws a shockwave. Physics from Bencho's "Particles"
// (MIT, Copyright (c) 2026 Lorenzo Cabra; full text in the Portfolio branch's README), chosen over the original prototype's repel after
// a side-by-side comparison. A finger pushes them too, and a tap throws the
// shockwave; the touch listeners are passive, so the page always scrolls as
// usual. Nothing moves under reduced motion. When everything has
// settled, the loop parks.

const RAMP = " .:-=+*#%@";
// The finished portrait: one colour per ramp character, from faint to dense.
// Mixed by Harsh on the slider page, 2026-12-30: hue 206, blue 30, white 2,
// softness 56, brightness 110, faint parts 64.
const PALETTE = ["", "#4c708b", "#517895", "#57809f", "#5e87a7", "#688fac", "#7196b2", "#a5bcce", "#d9e3ea", "#ffffff"];
const RAIN = "#14a4fb"; // the trail
const HEAD = "#ffffff"; // the character at its front
const LINE_HEIGHT = 1.1;

// Load animation, once per visit. Duration and both curves drawn by Harsh on a
// timing graph, 2026-12-30: a fast start and a gentle landing. The times below
// are proportions of an even 0.5s run; the duration and OPENING curve pace them.
const OPENING_SECONDS = 1.5;
const OPENING = curve(0.1, 0.5, 0.3, 1); // the whole opening
const FALL = curve(0.1, 0.5, 0.3, 1); // each character's way down
const FALL_SPEED = [300, 420]; // rows a second, picked per column
const FALL_DELAY = 0.1; // each column starts up to this late, seconds
const FALL_GAP = 0.0035; // between two characters of a streak
const STREAK = [8, 22]; // characters in a streak: a white head, then a fading trail
const STREAK_PAUSE = 0.0175; // between two streaks of a column
const SETTLE_SECONDS = 0.12; // from the rain's colour to its own, once landed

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
// A tap's shockwave is full size from this portrait width up (px).
const TAP_WIDTH = 600;

// A CSS-style cubic-bezier as a lookup table (it runs for thousands of
// characters a frame).
function curve(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const steps = 256;
  const table = Array.from({ length: steps + 1 }, (_, i) => {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < i / steps) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  });
  table[0] = 0;
  table[steps] = 1;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const i = Math.floor(x * steps);
    return table[i] + (table[i + 1] - table[i]) * (x * steps - i);
  };
}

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

// How much a character counts when the figure is centred.
const weightFor = (level) => 0.28 + 0.72 * (level / 9);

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
  // Glyph atlas: each character pre-drawn once, then copied with drawImage.
  // Three rows: the portrait's colours, the rain's trail, the rain's head.
  const atlas = document.createElement("canvas");
  let glyphW = 0;
  let glyphH = 0;
  // Characters at rest are painted once onto this layer and copied to the
  // screen together. Only the awake ones are moved and drawn every frame.
  const layer = document.createElement("canvas");
  const layerPen = layer.getContext("2d");
  let awake = [];

  let laidOut = "";
  const mouse = { x: -1e4, y: -1e4, active: false, moved: 0 };
  let running = false;
  let booted = false;

  // Returns false when nothing changed (phones fire resize as the address bar
  // slides away), so the portrait isn't rebuilt in the middle of a scroll.
  function layout() {
    const display = figure.parentElement;
    const maxW = display.clientWidth;
    const maxH = window.innerHeight * (narrow.matches ? 0.5 : 0.6);
    ctx.font = '10px "JetBrains Mono", monospace';
    const advPer10 = ctx.measureText("M").width / 10;
    const size = Math.min(maxW / (art.cols * advPer10), maxH / (art.rows * LINE_HEIGHT), 12);
    const key = `${size} ${maxW} ${window.devicePixelRatio}`;
    if (key === laidOut) return false;
    laidOut = key;
    fs = size;
    adv = advPer10 * fs;
    lh = fs * LINE_HEIGHT;
    width = Math.ceil(art.cols * adv);
    height = Math.ceil(art.rows * lh);
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    layer.width = canvas.width;
    layer.height = canvas.height;
    layerPen.setTransform(dpr, 0, 0, dpr, 0, 0);
    awake = [];
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${fs}px "JetBrains Mono", monospace`;

    const scale = Math.max(dpr, 2);
    glyphW = Math.ceil((adv + 2) * scale);
    glyphH = Math.ceil((lh + 2) * scale);
    atlas.width = glyphW * RAMP.length;
    atlas.height = glyphH * 3;
    const a = atlas.getContext("2d");
    a.font = `${fs * scale}px "JetBrains Mono", monospace`;
    a.textAlign = "center";
    a.textBaseline = "middle";
    for (let i = 1; i < RAMP.length; i++) {
      [PALETTE[i], RAIN, HEAD].forEach((color, tone) => {
        a.fillStyle = color;
        a.fillText(RAMP[i], i * glyphW + glyphW / 2, tone * glyphH + glyphH / 2);
      });
    }

    particles = art.cells.map((c) => {
      const hx = c.col * adv + adv / 2;
      const hy = c.row * lh + lh / 2;
      return { hx, hy, x: hx, y: hy, vx: 0, vy: 0, resting: false, row: c.row, col: c.col, level: c.level };
    });

    // Optical centring. The art's bounding box is centred, but its weight
    // isn't: the figure sits left and the decks trail off thinly to the right,
    // so it reads as off-centre. Shift the canvas so the ink's centre of mass
    // sits on the page's centre line, clamped so the canvas never leaves its
    // container. Each glyph weighs the ink it really draws: its pixel coverage
    // in the atlas (an "@" covers far more than a ".") times its alpha.
    // Read from a copy: reading the atlas itself would make every draw slower.
    const probe = document.createElement("canvas");
    probe.width = atlas.width;
    probe.height = glyphH;
    const pr = probe.getContext("2d", { willReadFrequently: true });
    pr.drawImage(atlas, 0, 0);
    const atlasData = pr.getImageData(0, 0, probe.width, probe.height).data;
    const inkFor = [0];
    for (let i = 1; i < RAMP.length; i++) {
      let ink = 0;
      for (let y = 0; y < glyphH; y++)
        for (let x = i * glyphW; x < (i + 1) * glyphW; x++) ink += atlasData[(y * atlas.width + x) * 4 + 3];
      inkFor[i] = ink * weightFor(i);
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
    return true;
  }

  function drawGlyph(glyph, x, y, alpha, tone = 0, pen = ctx) {
    pen.globalAlpha = alpha;
    const w = adv + 2;
    const h = lh + 2;
    pen.drawImage(atlas, glyph * glyphW, tone * glyphH, glyphW, glyphH, x - w / 2, y - h / 2, w, h);
  }

  // Put a character to sleep on the layer, or lift it off again. Lifting can
  // nick a neighbour's edge by a fraction of a pixel, so the layer is painted
  // afresh once the last awake character is home.
  let nicked = false;
  function rest(p) {
    p.x = p.hx;
    p.y = p.hy;
    p.vx = p.vy = 0;
    p.resting = true;
    drawGlyph(p.level, p.hx, p.hy, 1, 0, layerPen);
  }
  function wake(p) {
    p.resting = false;
    nicked = true;
    layerPen.clearRect(p.hx - adv / 2, p.hy - lh / 2, adv, lh);
    awake.push(p);
  }

  // Start a frame: everything at rest, in one copy.
  function drawLayer() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.drawImage(layer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawStill() {
    layerPen.clearRect(0, 0, width, height);
    awake = [];
    for (const p of particles) rest(p);
    drawLayer();
  }

  // The pointer's push on one character: adds to its speed.
  function push(p, dt) {
    const R = Math.max(56, fs * PHYSICS.reach);
    const dx = p.x - mouse.x;
    const dy = p.y - mouse.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= R * R || d2 <= 1e-4) return;
    const dd = Math.sqrt(d2);
    const k = ((1 - dd / R) ** 2 * (PHYSICS.force / 100) * 11 * dt) / dd;
    p.vx += dx * k;
    p.vy += dy * k;
  }

  // Wake the characters the pointer moves, then move and draw the awake ones.
  // Returns true while anything is still moving.
  function moveAwake(dt, damp) {
    if (mouse.active) {
      for (const p of particles) {
        if (!p.resting) continue;
        push(p, dt);
        if (!p.vx && !p.vy) continue;
        // Too weak to leave home (see the snap below): let it sleep.
        const moves = Math.abs(p.vx) * damp >= 0.02 || Math.abs(p.vy) * damp >= 0.02;
        p.vx = p.vy = 0;
        if (moves) wake(p);
      }
    }
    // Under a pointer that has been still for a second, a character or two can
    // creep on for a long time, too slowly to see: that counts as calm, and
    // after two seconds everything does. Without a pointer, only home is calm.
    const still = mouse.active ? performance.now() - mouse.moved : 0;
    const creep = still > 2000 ? Infinity : still > 1000 ? 0.1 : 0.02;
    let moving = false;
    let kept = 0;
    for (const p of awake) {
      if (mouse.active) push(p, dt);
      p.vx = (p.vx + (p.hx - p.x) * PHYSICS.pull * dt) * damp;
      p.vy = (p.vy + (p.hy - p.y) * PHYSICS.pull * dt) * damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const slow = Math.abs(p.vx) < 0.02 && Math.abs(p.vy) < 0.02;
      if (slow && Math.abs(p.hx - p.x) < 0.05 && Math.abs(p.hy - p.y) < 0.05) {
        rest(p);
        continue;
      }
      if (!mouse.active || Math.abs(p.vx) >= creep || Math.abs(p.vy) >= creep) moving = true;
      awake[kept++] = p;
    }
    awake.length = kept;
    if (!kept && nicked) {
      nicked = false;
      layerPen.clearRect(0, 0, width, height);
      for (const p of particles) if (p.resting) drawGlyph(p.level, p.hx, p.hy, 1, 0, layerPen);
    }
    return moving;
  }

  function drawAwake() {
    for (const p of awake) drawGlyph(p.level, p.x, p.y, 1);
  }

  // ── Particle repel: one frame. Re-queues itself until everything is calm,
  // also under a pointer that stays put; the next pointer event restarts it.
  let prevT = 0;
  let calm = 0;
  function frame(now) {
    // dt in sixtieths of a second, clamped so a stalled tab doesn't fling
    // everything on its first frame back.
    const dt = prevT ? Math.min(2.5, Math.max(0, (now - prevT) / 16.67)) : 1;
    prevT = now;
    calm = moveAwake(dt, Math.pow(PHYSICS.damp, dt)) ? 0 : calm + 1;
    drawLayer();
    drawAwake();
    // A few calm frames in a row, so one slow turning point doesn't stop it.
    if (calm < 6) requestAnimationFrame(frame);
    else running = false;
  }

  // size: 1 for a mouse; smaller for a tap, to suit the smaller portrait.
  function shockwave(x, y, size = 1) {
    const S = (0.4 + (PHYSICS.force / 100) * 1.2) * size;
    const reach = PHYSICS.waveR * size;
    for (const p of particles) {
      const dx = p.x - x;
      const dy = p.y - y;
      const dd = Math.hypot(dx, dy);
      if (dd > reach || dd < 0.01) continue;
      if (p.resting) wake(p);
      const f = (1 - dd / reach) * PHYSICS.waveForce * S;
      p.vx += (dx / dd) * f;
      p.vy += (dy / dd) * f;
    }
  }

  // ── Load: matrix rain, once ─────────────────────────────────────────────
  // Each column releases its characters bottom one first, so they pile up into
  // the portrait. The pointer already pushes them on the way: each one falls
  // along its path plus an offset (ox, oy) that springs back, with the repel
  // loop's physics, so that loop takes over without a jump.
  function load() {
    const between = ([min, max]) => min + Math.random() * (max - min);
    const columns = new Map();
    for (const p of particles) {
      if (!columns.has(p.col)) columns.set(p.col, []);
      columns.get(p.col).push(p);
    }
    let end = 0;
    for (const column of columns.values()) {
      const speed = between(FALL_SPEED) * lh; // px a second
      let release = Math.random() * FALL_DELAY;
      let length = 0;
      let place = 0; // in the current streak: 0 is its head
      column.sort((a, b) => b.row - a.row);
      for (const p of column) {
        if (place >= length) {
          if (length) release += STREAK_PAUSE;
          length = Math.round(between(STREAK));
          place = 0;
        }
        p.speed = speed;
        p.release = release;
        p.lands = release + (p.hy + lh) / speed; // from just above the canvas
        p.tone = place === 0 ? 2 : 1;
        p.ox = p.oy = p.vx = p.vy = 0;
        p.x = p.y = -1e4; // out of the pointer's reach until it's released
        p.glow = place === 0 ? 1 : 1 - 0.7 * (place / length);
        end = Math.max(end, p.lands + SETTLE_SECONDS);
        release += FALL_GAP;
        place++;
      }
    }
    const falling = [...particles].sort((a, b) => a.release - b.release);
    let elapsed = 0;
    let prev = 0;
    const step = (now) => {
      if (booted) return; // a resize finished it early
      // Clamped, so a stalled tab carries on instead of skipping the rain.
      const seconds = prev ? Math.min(0.05, Math.max(0, (now - prev) / 1000)) : 0;
      const dt = seconds * 60;
      const damp = Math.pow(PHYSICS.damp, dt);
      elapsed += seconds;
      prev = now;
      const time = OPENING(elapsed / OPENING_SECONDS) * end;
      moveAwake(dt, damp);
      let kept = 0;
      let i = 0;
      for (; i < falling.length; i++) {
        const p = falling[i];
        if (time < p.release) break; // sorted: the rest come later
        p.pathY = p.hy - (1 - FALL((time - p.release) / (p.lands - p.release))) * (p.hy + lh);
        p.x = p.hx + p.ox;
        p.y = p.pathY + p.oy;
        if (mouse.active) push(p, dt);
        if (p.vx || p.vy || p.ox || p.oy) {
          p.vx = (p.vx - p.ox * PHYSICS.pull * dt) * damp;
          p.vy = (p.vy - p.oy * PHYSICS.pull * dt) * damp;
          p.ox += p.vx * dt;
          p.oy += p.vy * dt;
          p.x = p.hx + p.ox;
          p.y = p.pathY + p.oy;
        }
        if (time < p.lands + SETTLE_SECONDS) falling[kept++] = p;
        else if (Math.abs(p.ox) < 0.05 && Math.abs(p.oy) < 0.05 && Math.abs(p.vx) < 0.02 && Math.abs(p.vy) < 0.02) rest(p);
        else awake.push(p); // landed but still pushed aside: the repel loop's now
      }
      const inAir = kept;
      if (kept < i) {
        falling.copyWithin(kept, i);
        falling.length -= i - kept;
      }
      drawLayer();
      drawAwake();
      for (let n = 0; n < inAir; n++) {
        const p = falling[n];
        if (time < p.lands) {
          drawGlyph(p.level, p.x, p.y, p.glow, p.tone);
          continue;
        }
        const settled = (time - p.lands) / SETTLE_SECONDS;
        drawGlyph(p.level, p.x, p.y, settled);
        drawGlyph(p.level, p.x, p.y, (1 - settled) * p.glow, p.tone);
      }
      if (elapsed < OPENING_SECONDS) {
        requestAnimationFrame(step);
      } else {
        booted = true;
        start();
      }
    };
    requestAnimationFrame(step);
  }

  function start() {
    calm = 0;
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
  const follow = (p) => {
    if (!p) return release();
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
    mouse.moved = performance.now();
    start();
  };
  const release = () => {
    if (!mouse.active) return;
    mouse.active = false;
    mouse.x = mouse.y = -1e4;
    start(); // it may be asleep: send everything home
  };

  // Press: the shockwave. Mouse and pen (touch is below), never under reduced motion,
  // and not when pressing a link or control that happens to sit above it.
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || reducedMotion.matches) return;
    if (e.target.closest?.("a, button, input, select, textarea, label")) return;
    const p = local(e);
    if (!p) return;
    shockwave(p.x, p.y);
    start();
  });

  document.addEventListener("pointermove", (e) => {
    // Touch has its own listeners below. Under reduced motion the portrait
    // stays still. Read live, so changing the OS setting applies without a
    // reload.
    if (e.pointerType === "touch" || reducedMotion.matches) return;
    follow(local(e));
  }, { passive: true });

  document.documentElement.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") release();
  });

  // Touch. Pointer events stop as soon as the browser starts scrolling; touch
  // events carry on, so the portrait keeps reacting while the page scrolls.
  let tap = null; // where and when a finger went down, until it moves away
  document.addEventListener("touchstart", (e) => {
    tap = null;
    if (reducedMotion.matches) return;
    if (e.touches.length > 1) return release(); // pinch zoom
    const t = e.touches[0];
    const p = local(t);
    if (!p) return;
    if (!e.target.closest?.("a, button, input, select, textarea, label")) {
      tap = { x: t.clientX, y: t.clientY, at: performance.now() };
    }
    follow(p);
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    if (reducedMotion.matches || e.touches.length > 1) return release();
    const t = e.touches[0];
    if (tap && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > 10) tap = null;
    follow(local(t));
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    const p = tap && performance.now() - tap.at < 300 ? local(e.changedTouches[0]) : null;
    tap = null;
    if (p) shockwave(p.x, p.y, Math.min(1, width / TAP_WIDTH));
    release();
  }, { passive: true });

  document.addEventListener("touchcancel", () => {
    tap = null;
    release();
  }, { passive: true });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!layout()) return;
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
