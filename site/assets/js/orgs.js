// Experience: organisations on the left, what I did there on the right.
// The highlight is a plain-JS port of Animate UI's Menubar highlight: it glides
// from item to item on a spring (stiffness 500, damping 40) while you hover,
// and fades in and out in place over 200ms. The selected name is blue. Only a
// click, a tap, Enter or Space
// switches the content; the slide and blur between two contents are in
// components.css.

const STIFFNESS = 500;
const DAMPING = 40;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

export function initOrgs(root) {
  const menu = root.querySelector("[role=tablist]");
  const light = menu.querySelector(".org__highlight");
  const tabs = [...menu.querySelectorAll("[role=tab]")];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
  // Two springs, the highlight's top and height. A new target keeps the speed
  // it already has, so changing direction midway never jumps.
  const top = { at: 0, to: 0, speed: 0 };
  const height = { at: 0, to: 0, speed: 0 };
  let frame = 0;
  let last = 0;

  const draw = () => {
    light.style.transform = `translateY(${top.at}px)`;
    light.style.height = `${height.at}px`;
  };
  const step = (now) => {
    // Small fixed steps, so the spring feels the same on any screen.
    let left = Math.min(now - last, 64) / 1000;
    last = now;
    while (left > 0) {
      const dt = Math.min(left, 0.004);
      for (const s of [top, height]) {
        s.speed += (STIFFNESS * (s.to - s.at) - DAMPING * s.speed) * dt;
        s.at += s.speed * dt;
      }
      left -= dt;
    }
    const moving = [top, height].some((s) => Math.abs(s.to - s.at) > 0.1 || Math.abs(s.speed) > 5);
    if (!moving) for (const s of [top, height]) { s.at = s.to; s.speed = 0; }
    draw();
    frame = moving ? requestAnimationFrame(step) : 0;
  };
  const moveTo = (tab) => {
    // Coming from nothing it appears in place; mid-fade it glides from where it is.
    const hidden = getComputedStyle(light).opacity === "0";
    for (const t of tabs) t.classList.toggle("is-lit", t === tab);
    top.to = tab.offsetTop;
    height.to = tab.offsetHeight;
    light.classList.add("is-on");
    if (hidden || reduce.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const s of [top, height]) { s.at = s.to; s.speed = 0; }
      draw();
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };
  const leave = () => {
    light.classList.remove("is-on");
    for (const t of tabs) t.classList.remove("is-lit");
  };

  const select = (tab) => {
    const at = tabs.indexOf(tab);
    tabs.forEach((t, i) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      panels[i].classList.toggle("is-active", on);
      panels[i].classList.toggle("is-above", i < at); // waits above, so it slides the way the menu moved
    });
  };

  for (const tab of tabs) {
    tab.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") moveTo(tab); });
    tab.addEventListener("click", () => select(tab));
  }
  menu.addEventListener("pointerleave", leave);
  // Arrow keys move along the menu; Enter or Space opens (a button's own click).
  menu.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (i < 0 || to === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    tabs[(to + tabs.length) % tabs.length].focus();
  });

  document.documentElement.classList.remove("orgs-failed");
  document.documentElement.classList.add("orgs-ready");
}
