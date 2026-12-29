// Status bar (decision D7): the hero's telemetry docks to the top once the hero
// leaves the screen. Shows the current section and scroll progress. The section
// label swaps letter by letter as you scroll (swap-text.js). The progress line glides on a spring with no
// overshoot (Animate UI Scroll Progress: stiffness 250, damping 40), so it
// doesn't jump on wheel steps; under reduced motion it tracks the scroll exactly.

// The swap animation is optional: until it loads, or if it can't, labels just change.
let createSwapText = null;
import("./swap-text.js" + new URL(import.meta.url).search).then((m) => { createSwapText = m.createSwapText; }, () => {});

// "01 /// Work" with its slashes in their own span, so CSS can fade them
// (tools/build_site.py writes the same markup).
function setLabel(label, text) {
  label.replaceChildren(
    ...text.split(/(\/+)/).map((part) => {
      if (!part.startsWith("/")) return part;
      const slashes = document.createElement("span");
      slashes.className = "slashes";
      slashes.setAttribute("aria-hidden", "true");
      slashes.textContent = part;
      return slashes;
    }),
  );
}

export function initStatusbar() {
  const bar = document.querySelector(".statusbar");
  if (!bar) return;
  const label = bar.querySelector("[data-statusbar-section]");
  const navLinks = [...bar.querySelectorAll("[data-nav]")];
  const sections = [...document.querySelectorAll("[data-section]")];
  const hero = document.querySelector(".hero");
  const root = document.documentElement;
  let shown = label.textContent;
  let swap = null;
  // The first update (or a reload mid-page) shows the right section at once;
  // after that, each change swaps.
  const showSection = (text, instant) => {
    if (text === shown) return;
    shown = text;
    if (instant || !createSwapText) return setLabel(label, text);
    if (!swap) {
      swap = createSwapText(label);
      label.setAttribute("role", "img"); // lets the span carry a spoken label
    }
    swap(text);
    label.setAttribute("aria-label", text.replace(/ \/+ /g, " "));
  };

  if (hero) {
    bar.dataset.docked = "false";
    new IntersectionObserver(
      ([entry]) => {
        bar.dataset.docked = entry.isIntersecting ? "false" : "true";
      },
      { rootMargin: "-48px 0px 0px 0px", threshold: 0 },
    ).observe(hero.querySelector(".telemetry") || hero);
  }

  const progress = bar.querySelector(".statusbar__progress");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Spring for the progress line (unit mass, semi-implicit Euler, sub-stepped).
  const spring = { x: 0, v: 0, target: 0, raf: 0, prev: 0 };
  const draw = () => {
    // Width, not scaleX, so the rounded ends keep their shape (Animate UI's
    // default mode). The line is absolutely positioned, so nothing reflows.
    progress.style.width = `${(Math.max(0, spring.x) * 100).toFixed(2)}%`;
  };
  const glide = (t) => {
    const dt = Math.min(spring.prev ? (t - spring.prev) / 1000 : 1 / 60, 1 / 30);
    spring.prev = t;
    const n = Math.ceil(dt / 0.008);
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      spring.v += (250 * (spring.target - spring.x) - 40 * spring.v) * h;
      spring.x += spring.v * h;
    }
    if (Math.abs(spring.target - spring.x) < 0.0005 && Math.abs(spring.v) < 0.001) {
      spring.x = spring.target;
      spring.v = 0;
      spring.raf = 0;
      spring.prev = 0;
      draw();
      return;
    }
    draw();
    spring.raf = requestAnimationFrame(glide);
  };
  const setProgress = (ratio, instant) => {
    spring.target = ratio;
    if (instant || reducedMotion.matches) {
      if (spring.raf) cancelAnimationFrame(spring.raf);
      spring.raf = 0;
      spring.prev = 0;
      spring.x = ratio;
      spring.v = 0;
      draw();
    } else if (!spring.raf) {
      spring.raf = requestAnimationFrame(glide);
    }
  };
  let first = true;

  let frame = 0;
  const update = () => {
    frame = 0;
    // All reads first, then all writes, so the browser never has to lay the
    // page out again mid-frame because a write came before a read.
    const max = root.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    let current = null;
    if (hero && sections.length >= 2) {
      const probe = window.innerHeight * 0.35;
      current = sections[0];
      for (const s of sections) {
        if (s.getBoundingClientRect().top <= probe) current = s;
      }
    }

    // The transform goes on the progress line itself: a variable set on the
    // bar would restyle every element inside it on each scroll frame.
    // The first paint (and a reload mid-page) starts where the page is.
    if (progress) setProgress(ratio, first);
    if (current) showSection(current.dataset.section, first);
    first = false;
    if (!current) return;
    const id = current.id;
    navLinks.forEach((a) => {
      if (a.dataset.nav === id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();

  // Mobile section index. In the HTML it's a plain link to #menu, which CSS
  // opens on its own; here it becomes a proper button for a modal dialog.
  const menu = document.getElementById("menu");
  const open = bar.querySelector("[data-menu-open]");
  if (menu && open && typeof menu.showModal === "function") {
    const asButton = (link, act) => {
      link.setAttribute("role", "button");
      link.addEventListener("click", (e) => { e.preventDefault(); act(); });
      link.addEventListener("keydown", (e) => {
        if (e.key === " ") { e.preventDefault(); act(); }
      });
    };
    const close = menu.querySelector("[data-menu-close]");
    asButton(open, () => { if (!menu.open) menu.showModal(); });
    open.setAttribute("aria-haspopup", "dialog");
    open.setAttribute("aria-controls", "menu");
    if (close) asButton(close, () => menu.close());
    root.classList.add("menu-ready"); // turns the CSS-only version off
    menu.querySelectorAll("[data-menu-link]").forEach((a) => a.addEventListener("click", () => menu.close()));
  }
}
