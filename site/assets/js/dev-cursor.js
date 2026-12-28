// "Developer's cursor": over marked areas ([data-dev-cursor]) the native
// pointer is replaced by a Windows 11-style arrow and a "Harsh B" tag, as if you were
// looking over Harsh's shoulder. A vanilla port of Animate UI's Cursor
// primitive (Cursor + CursorFollow), scoped to areas, never the whole page.
//
// Motion (Animate UI's values):
//  - Enter: arrow and tag pop in, scale 0 -> 1 on a spring with a little
//    overshoot (stiffness 550, damping 30), fading in over 300ms.
//  - Leave: scale back to 0 with no overshoot (critically damped), fading
//    out, then the native pointer returns.
//  - The arrow sticks to the pointer (tip on it). The tag trails on a spring
//    without bounce (stiffness 500, damping 50); the first time it flies in
//    from the area's top-left corner.
//  - Mouse and pen only. Reduced motion: fade only, and the tag sticks too.
//  - Position and scale are transforms only, written once per frame.

const POP = { k: 550, c: 30 };
const POP_OUT = { k: 550, c: 2 * Math.sqrt(550) }; // critical: no overshoot
const FOLLOW = { k: 500, c: 50 };
const FADE_IN = 300;
const FADE_OUT = 200;
const TAG_OFFSET = { x: 16, y: 26 }; // below and right of the arrow tip

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// One spring step (semi-implicit Euler, unit mass), sub-stepped for stability.
function step(s, target, cfg, dt) {
  const n = Math.ceil(dt / 0.008);
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += (cfg.k * (target - s.x) - cfg.c * s.v) * h;
    s.x += s.v * h;
  }
}
const settled = (s, target) => Math.abs(target - s.x) < 0.001 && Math.abs(s.v) < 0.01;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export function initDevCursor(label = "Harsh B") {
  const areas = document.querySelectorAll("[data-dev-cursor]");
  if (!areas.length) return;

  const arrow = document.createElement("div");
  arrow.className = "dev-cursor";
  arrow.setAttribute("aria-hidden", "true");
  // Arrow: "Windows 11 Cursors Concept" (light) by Jepri Creations,
  // https://www.deviantart.com/jepricreations, used under the pack's terms
  // (free use with clear credit and a link; credited in the Portfolio branch's README).
  // Traced as vector from the pack's tailless arrow (32-unit grid): its edges
  // and corner radii were measured from the pixels. It's not symmetric: the
  // top edge falls at ~44deg, the bottom rises at ~26deg and curves in slightly (a swept-back
  // arrowhead), so the tip sits
  // low, and each corner has its own radius (2.65, 3.1, 2.8). Recoloured to
  // match the tag: an off-white outline round a Digital Blue fill.
  arrow.innerHTML =
    `<svg viewBox="0 0 32 32" width="48" height="48" focusable="false">` +
    `<path class="dev-cursor__line" d="M4.48 0.98L11.53 7.71A3.1 3.1 0 0 1 10.75 12.73Q6.86 13.29 4.03 16.02A2.8 2.8 0 0 1 0.00 13.51L0.00 2.89A2.65 2.65 0 0 1 4.48 0.98Z" />` +
    `<path class="dev-cursor__fill" d="M3.70 1.79L10.74 8.53A1.97 1.97 0 0 1 10.25 11.72Q6.36 12.28 3.53 15.01A1.67 1.67 0 0 1 1.13 13.51L1.13 2.89A1.52 1.52 0 0 1 3.70 1.79Z" />` +
    `</svg>`;
  const tag = document.createElement("div");
  tag.className = "dev-cursor-tag";
  tag.setAttribute("aria-hidden", "true");
  tag.textContent = label;
  document.body.append(arrow, tag);

  const pointer = { x: 0, y: 0 };
  const tagX = { x: 0, v: 0 };
  const tagY = { x: 0, v: 0 };
  const scale = { x: 0, v: 0 };
  let opacity = 0;
  let fadeFrom = 0;
  let fadeStart = 0;
  let active = null; // the area the pointer is in
  let placed = false; // tag has a position yet
  let running = false;
  let prevT = 0;

  // Colour: each area can carry a project colour (data-cursor-color) and the
  // ink that reads on it (data-cursor-ink="dark" for light colours). Arrow and
  // tag blend between colours (CSS, 150ms); popping in takes the colour at once.
  let painted = "";
  const paint = (area, instant) => {
    const color = area.dataset.cursorColor || "";
    const ink = area.dataset.cursorInk || "";
    const key = color + ink;
    if (key === painted) return;
    painted = key;
    for (const el of [arrow, tag]) {
      if (instant) el.classList.add("is-instant");
      if (color) el.style.setProperty("--cursor-bg", color);
      else el.style.removeProperty("--cursor-bg");
      if (ink === "dark") el.style.setProperty("--cursor-fg", "var(--bg)");
      else el.style.removeProperty("--cursor-fg");
    }
    if (instant) {
      void arrow.offsetWidth; // commit the colour before transitions return
      arrow.classList.remove("is-instant");
      tag.classList.remove("is-instant");
    }
  };

  const setActive = (area) => {
    if (active === area) return;
    if (active) active.classList.remove("has-dev-cursor");
    if (area) paint(area, !active && opacity < 0.05);
    active = area;
    if (area) area.classList.add("has-dev-cursor");
    fadeFrom = opacity;
    fadeStart = performance.now();
    run();
  };

  function frame(t) {
    const dt = Math.min(prevT ? (t - prevT) / 1000 : 1 / 60, 1 / 30);
    prevT = t;
    const still = reducedMotion.matches;
    const on = !!active;

    // Fade
    const dur = on ? FADE_IN : FADE_OUT;
    const p = Math.min((t - fadeStart) / dur, 1);
    opacity = fadeFrom + ((on ? 1 : 0) - fadeFrom) * easeOut(p);

    // Pop
    if (still) {
      scale.x = 1;
      scale.v = 0;
    } else {
      step(scale, on ? 1 : 0, on ? POP : POP_OUT, dt);
    }

    // Follow
    const tx = pointer.x + TAG_OFFSET.x;
    const ty = pointer.y + TAG_OFFSET.y;
    if (still) {
      tagX.x = tx; tagY.x = ty; tagX.v = tagY.v = 0;
    } else {
      step(tagX, tx, FOLLOW, dt);
      step(tagY, ty, FOLLOW, dt);
    }

    const s = Math.max(scale.x, 0);
    arrow.style.opacity = tag.style.opacity = opacity.toFixed(3);
    arrow.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) scale(${s})`;
    tag.style.transform = `translate3d(${tagX.x}px, ${tagY.x}px, 0) scale(${s})`;

    const done =
      p >= 1 &&
      settled(scale, still ? 1 : on ? 1 : 0) &&
      settled(tagX, tx) &&
      settled(tagY, ty);
    if (done && !on) {
      scale.x = scale.v = 0;
      arrow.style.opacity = tag.style.opacity = "0";
    }
    if (done) {
      running = false;
      prevT = 0;
      return;
    }
    requestAnimationFrame(frame);
  }
  function run() {
    if (running) return;
    running = true;
    prevT = 0;
    requestAnimationFrame(frame);
  }

  const leave = () => setActive(null);

  areas.forEach((area) => {
    area.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!placed) {
        // First time: the tag flies in from near the area's top-left corner.
        const r = area.getBoundingClientRect();
        tagX.x = r.left; tagY.x = r.top;
        placed = true;
      }
      setActive(area);
    });
    area.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (active !== area) setActive(area);
      else paint(area, false);
      run();
    });
    area.addEventListener("pointerleave", (e) => {
      if (active === area) leave();
    });
  });

  // Scrolling moves the area out from under a still pointer without any
  // pointer event; check on scroll, and drop it when the window loses focus.
  window.addEventListener(
    "scroll",
    () => {
      if (active && !active.matches(":hover")) leave();
    },
    { passive: true }
  );
  window.addEventListener("blur", leave);
}
