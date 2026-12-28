// Telemetry readout: Mauritius local time, in the hero and the status bar.

import { createSwapText } from "./swap-text.js";

function meta(name) {
  return document.querySelector(`meta[name="${name}"]`)?.content;
}

export function initTelemetry() {
  const timeZone = meta("hb:timezone") || "Indian/Mauritius";
  const format = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false });
  const timeEls = document.querySelectorAll('[data-telemetry="time"]');
  const shortEls = document.querySelectorAll('[data-telemetry="time-short"]');
  const label = shortEls[0]?.textContent.trim() || "MRU";

  // The first time shows at once; after that, the digits that change swap.
  const now = () => format.format(new Date());
  const clock = (el, text) => {
    const span = document.createElement("span");
    span.setAttribute("role", "img"); // lets the span carry a spoken label
    span.textContent = text(now());
    el.replaceChildren(span);
    const swap = createSwapText(span);
    return () => swap(text(now()));
  };
  const clocks = [
    ...[...timeEls].map((el) => clock(el, (t) => t)),
    ...[...shortEls].map((el) => clock(el, (t) => `${label} ${t}`)),
  ];
  const tick = () => clocks.forEach((update) => update());
  // Tick just after each minute starts, and when a sleeping tab comes back.
  const next = () => setTimeout(() => { tick(); next(); }, 60050 - (Date.now() % 60000));
  next();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}
