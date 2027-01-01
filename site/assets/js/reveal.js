// Scroll reveal: below-the-hero blocks fade in and rise slightly as they
// enter. Once per element, never again;
// re-animating on every scroll-by is an interface fighting its reader.
//
// Safe by default: an inline script in <head> adds `reveal-pending` so blocks
// are hidden from the first paint (no flash), and removes it after 3s if this
// module never takes over. No JS at all means everything shows.
// TARGETS is mirrored in components.css (.reveal-pending); keep them in step.

const TARGETS = [
  ".section__head",
  ".readout",
  ".lab__row",
  ".org",
  ".record__row",
  ".record__heading",
  ".about__story",
  ".spec__row",
  ".channel__invite",
  ".channel__row",
].join(",");

// Blocks entering together sweep in one after another, 60ms apart, capped so a
// long list never makes the reader wait for its last row.
const STAGGER_MS = 60;
const STAGGER_MAX = 6;

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

export function initReveal() {
  const root = document.documentElement;
  // The <head> safety net already gave up and showed everything (a slow
  // load): don't hide it again and replay it. Leave the page as it is.
  if (!root.classList.contains("reveal-pending")) return;

  const els = [...document.querySelectorAll(TARGETS)];
  if (!("IntersectionObserver" in window) || !els.length) {
    root.classList.remove("reveal-pending");
    return;
  }

  // Every block starts hidden, including ones already on screen at load:
  // what's in the viewport animates in, everything else waits its turn.
  els.forEach((el) => el.setAttribute("data-reveal", ""));
  root.classList.add("reveal-ready");
  root.classList.remove("reveal-pending");

  const settleOn = (el) => {
    // Once settled, mark it done and clear the stagger delay.
    // Children's own transitions bubble here, so check the target.
    const settle = (e) => {
      if (e.target !== el) return;
      el.removeEventListener("transitionend", settle);
      el.setAttribute("data-reveal", "done");
      el.style.transitionDelay = "";
    };
    el.addEventListener("transitionend", settle);
  };

  const io = new IntersectionObserver(
    (entries) => {
      const shown = entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      shown.forEach((el, i) => {
        io.unobserve(el);
        if (el.getAttribute("data-reveal") === "done") return; // shown by focus
        // No stagger under reduced motion: everything arrives together.
        const delay = reduce.matches ? 0 : Math.min(i, STAGGER_MAX) * STAGGER_MS;
        el.style.transitionDelay = `${delay}ms`;
        el.setAttribute("data-reveal", "in");
        settleOn(el);
      });
    },
    // Trigger the moment any part of a block enters the viewport: whatever is
    // on screen is visible, nothing on screen is left waiting.
    { threshold: 0 }
  );
  els.forEach((el) => io.observe(el));

  // Keyboard focus landing inside a block that hasn't revealed (or is still
  // mid-delay) shows it at once, with no transition: a focused link must
  // never sit invisible while its entrance plays.
  document.addEventListener("focusin", (e) => {
    const el = e.target.closest?.("[data-reveal]");
    if (!el || el.getAttribute("data-reveal") === "done") return;
    io.unobserve(el);
    el.style.transition = "none";
    el.style.transitionDelay = "";
    el.setAttribute("data-reveal", "done");
    // Restore the stylesheet transition after this frame has painted.
    requestAnimationFrame(() => requestAnimationFrame(() => (el.style.transition = "")));
  });
}
