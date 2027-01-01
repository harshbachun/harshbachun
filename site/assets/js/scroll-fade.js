// Page edge fade, both ways: a vanilla port of Animate UI's Scroll Fade,
// adjusted to the viewport (the site has no inner scroll container).
//  - An edge fades only when there's more page past it: none at the top of
//    the page, none at the bottom, none if the page doesn't scroll.
//  - It follows the scroll directly: over the first half of SIZE scrolled
//    away from an edge, that edge goes from sharp to fully faded.
//  - It's in place on load; nothing animates in.
//  - When the page changes height without a scroll, the edges ease to their
//    new amount (200ms, cubic-bezier(0.23, 1, 0.32, 1)); under reduced
//    motion they jump.
//  - Items shrink and blur into the fade: from 1.75 x SIZE away from a faded
//    edge, each one eases toward 97% (SHRINK) and a 4px blur (BLUR) as its
//    centre nears the edge, scaled by how faded that edge is. Places are
//    measured when the layout changes and once as a scroll starts, never
//    every frame; styles are written once per frame. Groups (lists, rows of
//    cards, a section's head and body) are opened up so things shrink line
//    by line, never as a whole. `scale` is used, so an item's own transform
//    (the scroll reveal's rise) stays; an item with its own filter keeps it.
//    Under reduced motion the blur stays and nothing shrinks.
// The page background is one solid colour, so the fade itself is two fixed
// gradients of it (under the status bar, above everything else): the same
// look as a mask, without repainting the page each frame. Amounts go to
// --scroll-fade-top / --scroll-fade-bottom (0 to 1) on <html>.

const SIZE = 48; // depth of a full fade, px
const SHRINK = 0.03;
const BLUR = 4; // px
const REACH = SIZE * 1.75;

// Never items: no box of their own to move, or left alone on purpose.
const SKIP = "[data-portrait], [data-year-from], script, template, dialog, br, wbr, .visually-hidden";

// Elements that are one item, never opened up.
const LEAF = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "A", "BUTTON", "IMG", "SVG", "CANVAS", "PRE", "FIGCAPTION", "LABEL", "INPUT", "TEXTAREA", "SELECT", "BLOCKQUOTE", "VIDEO", "PICTURE"]);

function isBlock(el) {
  const d = getComputedStyle(el).display;
  return d !== "none" && d !== "contents" && !d.startsWith("inline");
}

// Open groups up into the items that move: an element with block children
// is a group; anything else is an item. Very tall items (taller than
// the fade can sensibly reach) are left alone, and so is the hero portrait.
function collect(el, out) {
  for (const child of el.children) {
    if (child.matches(SKIP)) continue;
    if (!isBlock(child)) {
      // A link or button beside blocks is an item too. "contents" has no box
      // of its own (a contact row's value and button), so it's opened up.
      const d = getComputedStyle(child).display;
      if (d === "contents") collect(child, out);
      else if (d !== "none") out.push(child);
      continue;
    }
    const blocks = [...child.children].filter(isBlock);
    // A wrapper with even one block inside (a section's .wrap) is opened too.
    // An element with its own text (a row of words and a flag) is one item.
    const ownText = [...child.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const group = !LEAF.has(child.tagName.toUpperCase()) && !ownText && blocks.length >= 1;
    if (group) collect(child, out);
    else out.push(child);
  }
}

export function initScrollFade() {
  const root = document.documentElement;
  const bar = document.querySelector(".statusbar");
  const areas = document.querySelectorAll("main, .site-footer");
  const top = document.createElement("div");
  const bottom = document.createElement("div");
  top.className = "scroll-fade scroll-fade--top";
  bottom.className = "scroll-fade scroll-fade--bottom";
  top.setAttribute("aria-hidden", "true");
  bottom.setAttribute("aria-hidden", "true");
  // A blur strip under each fade. Items blur by their centre, so a picture or
  // a long paragraph would cross the edge sharp; the strip blurs whatever is there.
  const strips = [top, bottom].map((edge) => {
    const strip = edge.cloneNode();
    strip.classList.add("scroll-fade--blur");
    return strip;
  });
  root.style.setProperty("--scroll-fade-blur", `${BLUR}px`);
  // After the status bar, so its docked state can place the top fade below it.
  (bar || document.body.firstElementChild).after(...strips, top, bottom);
  root.style.setProperty("--scroll-fade-size", `${SIZE}px`);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const half = SIZE / 2;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const easeOut = (t) => 1 - (1 - t) * (1 - t);

  // Items: element, its centre in page coordinates, whether it may blur, and
  // the last values written (so unchanged items cost nothing).
  let items = [];
  const measure = () => {
    const els = [];
    for (const area of areas) collect(area, els);
    const y = window.scrollY;
    const maxH = window.innerHeight * 0.6;
    const next = [];
    for (const el of els) {
      const prev = items.find((it) => it.el === el);
      const r = el.getBoundingClientRect();
      if (r.height === 0 || r.height > maxH) {
        if (prev) reset(prev);
        continue;
      }
      // The item's own filter is read once, before we ever write one.
      const ownFilter = prev ? prev.ownFilter : getComputedStyle(el).filter !== "none";
      next.push({ el, center: r.top + y + r.height / 2, half: r.height / 2, ownFilter, s: prev?.s ?? 1, b: prev?.b ?? 0 });
    }
    for (const it of items) if (!next.some((n) => n.el === it.el)) reset(it);
    items = next;
  };
  const reset = (it) => {
    it.el.style.scale = "";
    if (!it.ownFilter) it.el.style.filter = "";
  };

  let frame = 0;
  let easeTimer = 0;
  let scrolling = 0;

  const update = (ease) => {
    frame = 0;
    const vh = window.innerHeight;
    const max = root.scrollHeight - vh;
    const y = window.scrollY;
    const t = max > 0 ? clamp(y / half) : 0;
    // 1px tolerance: the last scroll position can be a fraction short.
    const b = max > 0 ? clamp((max - y - 1) / half) : 0;
    if (ease && !reducedMotion.matches) {
      root.classList.add("scroll-fade-easing");
      clearTimeout(easeTimer);
      easeTimer = setTimeout(() => root.classList.remove("scroll-fade-easing"), 220);
    }
    root.style.setProperty("--scroll-fade-top", t.toFixed(3));
    root.style.setProperty("--scroll-fade-bottom", b.toFixed(3));

    // Items. The top edge is under the docked status bar.
    const topEdge = bar && bar.dataset.docked === "true" ? bar.offsetHeight : 0;
    const still = reducedMotion.matches;
    for (const it of items) {
      const c = it.center - y;
      const pTop = t * easeOut(clamp(1 - (c - topEdge) / REACH));
      const pBot = b * easeOut(clamp(1 - (vh - c) / REACH));
      // Wholly off screen: nothing to see, so drop the styles (keeps the
      // number of blurred elements to the few at the edges).
      const off = c + it.half < topEdge || c - it.half > vh;
      const p = off ? 0 : Math.max(pTop, pBot);
      const s = still ? 1 : +(1 - SHRINK * p).toFixed(4);
      // Taller than both reaches: only the strip blurs it, at the edge, so a
      // picture isn't blurred whole while half of it is still in view.
      const bl = it.ownFilter || it.half > REACH ? 0 : +(BLUR * p).toFixed(2);
      if (s !== it.s) {
        it.el.style.scale = s === 1 ? "" : String(s);
        it.s = s;
      }
      if (bl !== it.b) {
        it.el.style.filter = bl === 0 ? "" : `blur(${bl}px)`;
        it.b = bl;
      }
    }
  };

  window.addEventListener(
    "scroll",
    () => {
      // Measure once as a scroll starts (things may have moved since).
      if (!scrolling) measure();
      clearTimeout(scrolling);
      scrolling = setTimeout(() => (scrolling = 0), 150);
      if (!frame) frame = requestAnimationFrame(() => update(false));
    },
    { passive: true }
  );
  // Content or window size changed without a scroll: re-measure, and ease the
  // edges to their new amount.
  let lastH = root.scrollHeight;
  new ResizeObserver(() => {
    measure();
    if (root.scrollHeight === lastH) return update(false);
    lastH = root.scrollHeight;
    update(true);
  }).observe(document.body);
  window.addEventListener("resize", () => {
    measure();
    update(true);
  });
  // Fonts change line heights after first paint.
  document.fonts?.ready.then(() => {
    measure();
    update(false);
  });
  measure();
  update(false);
}
