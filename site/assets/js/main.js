// Entry point. Each feature is optional: the page works fully without JavaScript.
import { initPortrait } from "./portrait.js";
import { initTelemetry } from "./telemetry.js";
import { initStatusbar } from "./statusbar.js";
import { initReveal } from "./reveal.js";
import { createSwapText } from "./swap-text.js";
import { initDevCursor } from "./dev-cursor.js";
import { initScrollFade } from "./scroll-fade.js";

initStatusbar();
initScrollFade();
initTelemetry();
initReveal();
initDevCursor("Harsh B");

const portrait = document.querySelector("[data-portrait]");
if (portrait) initPortrait(portrait);

// Lab: show the hovered or focused row's preview beside the list (desktop).
const labList = document.querySelector("[data-lab-list]");
if (labList) {
  const img = document.querySelector("[data-lab-preview-img]");
  const caption = document.querySelector("[data-lab-preview-caption]");
  // The card's index number swaps letter by letter to the hovered row's.
  const numEl = document.querySelector("[data-lab-preview-num]");
  const setNum = numEl ? createSwapText(numEl) : null;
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
