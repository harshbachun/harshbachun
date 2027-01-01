// Entry point. Each feature is optional: the page works fully without JavaScript.
// Every feature loads and starts on its own, so if one file fails to load or
// throws, the others still run and its part of the page falls back to plain HTML.
const version = new URL(import.meta.url).search; // the build's ?v= code, passed on so files never mix
const start = (file, run, fallback) =>
  import(file + version).then(run).catch((error) => {
    console.error(`${file} didn't start:`, error);
    fallback?.();
  });
const root = document.documentElement;

start("./statusbar.js", (m) => m.initStatusbar());
start("./scroll-fade.js", (m) => m.initScrollFade());
start("./telemetry.js", (m) => m.initTelemetry());
start("./reveal.js", (m) => m.initReveal(), () => root.classList.remove("reveal-pending", "reveal-ready"));
start("./dev-cursor.js", (m) => m.initDevCursor("Harsh B"));

const footerYear = document.querySelector("[data-year-from]");
if (footerYear) start("./footer-year.js", (m) => m.initFooterYear(footerYear), () => footerYear.classList.add("is-ready"));

const orgs = document.querySelector("[data-orgs]");
if (orgs) start("./orgs.js", (m) => m.initOrgs(orgs), () => root.classList.add("orgs-failed"));

const portrait = document.querySelector("[data-portrait]");
if (portrait) {
  start("./portrait.js", (m) => m.initPortrait(portrait), () => {
    root.classList.remove("portrait-ready");
    root.classList.add("portrait-failed");
  });
}

// Lab: show the hovered or focused row's preview beside the list (desktop).
const labList = document.querySelector("[data-lab-list]");
if (labList) {
  const img = document.querySelector("[data-lab-preview-img]");
  const caption = document.querySelector("[data-lab-preview-caption]");
  // The card's index number swaps letter by letter to the hovered row's.
  const numEl = document.querySelector("[data-lab-preview-num]");
  let setNum = null;
  if (numEl) start("./swap-text.js", (m) => { setNum = m.createSwapText(numEl); });
  const show = (row) => {
    if (!row || !img) return;
    if (img.getAttribute("src") !== row.dataset.previewImg) {
      // Smaller copies first, so the browser never starts on the full-size one.
      if (row.dataset.previewSet) img.srcset = row.dataset.previewSet;
      else img.removeAttribute("srcset");
      img.src = row.dataset.previewImg;
    }
    caption.textContent = row.dataset.previewCaption;
    const num = row.querySelector(".lab__num")?.textContent.trim();
    if (setNum && num) setNum(num);
    else if (numEl && num) numEl.textContent = num;
    const visual = img.closest("[data-dev-cursor]");
    // The big number only belongs on placeholders, not over a real picture.
    visual?.toggleAttribute("data-picture", row.hasAttribute("data-preview-picture"));
    // The developer's cursor over the card takes the row's project colour.
    if (visual && row.dataset.cursorColor) {
      visual.dataset.cursorColor = row.dataset.cursorColor;
      visual.dataset.cursorInk = row.dataset.cursorInk;
    }
  };
  labList.addEventListener("pointerover", (e) => show(e.target.closest(".lab__row")));
  labList.addEventListener("focusin", (e) => show(e.target.closest(".lab__row")));
}
