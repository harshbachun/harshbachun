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
    if (img.getAttribute("src") !== row.dataset.previewImg) img.src = row.dataset.previewImg;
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

// Contact: copy email to clipboard, falling back to the mail link.
const status = document.querySelector("[data-copy-status]");
document.querySelectorAll("[data-copy]").forEach((button) => {
  const label = button.querySelector(".key__top") || button;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = "Copied";
      button.dataset.state = "done";
      if (status) status.textContent = "Email address copied to clipboard.";
      setTimeout(() => {
        label.textContent = "Copy";
        delete button.dataset.state;
        if (status) status.textContent = "";
      }, 2000);
    } catch {
      window.location.href = `mailto:${button.dataset.copy}`;
    }
  });
});
