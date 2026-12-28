// Telemetry readout: Mauritius local time and age of the last public commit.
// Everything degrades quietly: without network the build-time commit is used.

import { createSwapText } from "./swap-text.js";

const CACHE_KEY = "hb:last-push";
const CACHE_MS = 10 * 60 * 1000;

function meta(name) {
  return document.querySelector(`meta[name="${name}"]`)?.content;
}

function relative(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return null;
  const min = Math.round(ms / 60000);
  if (min < 2) return "Just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

async function latestPush(user) {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.iso;
  } catch {
    /* storage unavailable */
  }
  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/events/public?per_page=30`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const push = (await res.json()).find((e) => e.type === "PushEvent");
  if (!push) throw new Error("no recent push");
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), iso: push.created_at }));
  } catch {
    /* storage unavailable */
  }
  return push.created_at;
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

  const commitEl = document.querySelector('[data-telemetry="commit"]');
  const user = meta("hb:github-user");
  if (!commitEl) return;
  const fallback = relative(commitEl.dataset.fallback);
  if (fallback) commitEl.textContent = fallback;
  if (!user) return;
  latestPush(user)
    .then((iso) => {
      const r = relative(iso);
      if (r) commitEl.textContent = r;
    })
    .catch(() => {
      /* keep the build-time value */
    });
}
