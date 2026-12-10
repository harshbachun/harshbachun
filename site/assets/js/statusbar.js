// Status bar (decision D7): the hero's telemetry docks to the top once the hero
// leaves the screen. Shows the current section and scroll progress. Updates are
// instant — no transitions (decision D11).

export function initStatusbar() {
  const bar = document.querySelector(".statusbar");
  if (!bar) return;
  const label = bar.querySelector("[data-statusbar-section]");
  const navLinks = [...bar.querySelectorAll("[data-nav]")];
  const sections = [...document.querySelectorAll("[data-section]")];
  const hero = document.querySelector(".hero");
  const root = document.documentElement;

  if (hero) {
    bar.dataset.docked = "false";
    new IntersectionObserver(
      ([entry]) => {
        bar.dataset.docked = entry.isIntersecting ? "false" : "true";
      },
      { rootMargin: "-48px 0px 0px 0px", threshold: 0 },
    ).observe(hero.querySelector(".telemetry") || hero);
  }

  let frame = 0;
  const update = () => {
    frame = 0;
    const max = root.scrollHeight - window.innerHeight;
    bar.style.setProperty("--progress", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : "0");
    if (!hero || sections.length < 2) return;

    const probe = window.innerHeight * 0.35;
    let current = sections[0];
    for (const s of sections) {
      if (s.getBoundingClientRect().top <= probe) current = s;
    }
    const text = current.dataset.section;
    if (label.textContent !== text) label.textContent = text;
    const id = current.id;
    navLinks.forEach((a) => {
      if (a.dataset.nav === id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();

  // Mobile section index
  const menu = document.getElementById("menu");
  const open = bar.querySelector("[data-menu-open]");
  if (menu && open && typeof menu.showModal === "function") {
    open.addEventListener("click", () => menu.showModal());
    menu.querySelector("[data-menu-close]")?.addEventListener("click", () => menu.close());
    menu.querySelectorAll("[data-menu-link]").forEach((a) => a.addEventListener("click", () => menu.close()));
  } else if (open) {
    open.hidden = true;
  }
}
