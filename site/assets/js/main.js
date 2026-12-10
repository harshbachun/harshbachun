// Entry point. Each feature is optional: the page works fully without JavaScript.
import { initPortrait } from "./portrait.js";
import { initTelemetry } from "./telemetry.js";
import { initStatusbar } from "./statusbar.js";

initStatusbar();
initTelemetry();

const portrait = document.querySelector("[data-portrait]");
if (portrait) initPortrait(portrait);

// Lab: show the hovered or focused row's preview beside the list (desktop).
const labList = document.querySelector("[data-lab-list]");
if (labList) {
  const img = document.querySelector("[data-lab-preview-img]");
  const caption = document.querySelector("[data-lab-preview-caption]");
  const show = (row) => {
    if (!row || !img) return;
    if (img.getAttribute("src") !== row.dataset.previewImg) img.src = row.dataset.previewImg;
    caption.textContent = row.dataset.previewCaption;
  };
  labList.addEventListener("pointerover", (e) => show(e.target.closest(".lab__row")));
  labList.addEventListener("focusin", (e) => show(e.target.closest(".lab__row")));
}

// Contact: copy email to clipboard, falling back to the mail link.
const status = document.querySelector("[data-copy-status]");
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = "Copied";
      button.dataset.state = "done";
      if (status) status.textContent = "Email address copied to clipboard.";
      setTimeout(() => {
        button.textContent = "Copy";
        delete button.dataset.state;
        if (status) status.textContent = "";
      }, 2000);
    } catch {
      window.location.href = `mailto:${button.dataset.copy}`;
    }
  });
});
