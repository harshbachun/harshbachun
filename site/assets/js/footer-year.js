// Footer year: last year slowly swaps to this year, once, when the footer is
// first in view. Uses the site's swapping text, slowed down for its size.
// The page holds this year's number, so without JavaScript, or under reduced
// motion, it simply shows that.

const HOLD = 700; // last year stays this long once in view, ms
const DURATION = 1500;
const BLUR = 16; // px

export async function initFooterYear(el) {
  const show = () => el.classList.add("is-ready");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return show();
  const { createSwapText } = await import("./swap-text.js" + new URL(import.meta.url).search);
  const year = el.textContent;
  el.textContent = el.dataset.yearFrom;
  const swap = createSwapText(el, { duration: DURATION, blur: BLUR });
  el.removeAttribute("aria-label"); // the footer has its own text for screen readers
  show();
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    setTimeout(() => {
      swap(year);
      el.removeAttribute("aria-label");
    }, HOLD);
  }, { threshold: 0.6 });
  seen.observe(el);
}
