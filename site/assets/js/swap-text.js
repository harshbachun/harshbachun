// Swapping text: a vanilla port of Animate UI's Swapping Text
// (animate-ui.com/docs/primitives/animate-ui/swapping-text), whose behaviour
// it follows:
//  - Letters are compared position by position. One that stays the same
//    doesn't move; every other one swaps in place.
//  - The old letter slides up by half a line, fading and blurring out, while
//    the new one slides up from below, unblurring in, in 0.2s on
//    cubic-bezier(0.4, 0, 0.2, 1).
//  - Changed letters start one after another, left to right, 40ms apart.
//  - Extra letters fade out to nothing; new ones fade in.
//  - Under reduced motion the text changes at once.
//  - Screen readers read the current text once (aria-label on the root, the
//    animated letters hidden).
// Interruptible: a letter caught mid-entrance leaves from where it is, so
// sweeping the pointer down a list never jumps or restarts.

const DURATION = 200;
const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
const STAGGER = 40;
const BLUR = 4; // px
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

// A slow, large swap (the footer's year) passes its own duration and blur.
export function createSwapText(root, { duration = DURATION, blur = BLUR } = {}) {
  let text = root.textContent;
  root.textContent = "";
  root.classList.add("swap");
  root.setAttribute("aria-label", text);
  const slots = [];
  const fading = new Set(); // extra letters on their way out

  const letter = (ch) => {
    const el = document.createElement("span");
    el.setAttribute("aria-hidden", "true");
    el.textContent = ch;
    return el;
  };
  const addSlot = (ch) => {
    const slot = document.createElement("span");
    slot.className = "swap__slot";
    slot.classList.toggle("slashes", ch === "/"); // faint, as in section labels
    const el = letter(ch);
    slot.append(el);
    root.append(slot);
    slots.push({ slot, el, ch });
    return slots[slots.length - 1];
  };
  [...text].forEach(addSlot);

  // Send a letter out from wherever it is now, then remove it.
  const leave = (el, delay) => {
    const running = el.getAnimations();
    // commitStyles throws when the element isn't rendered (the preview card
    // is display:none on narrow screens); there's nothing to keep then.
    running.forEach((a) => {
      try { a.commitStyles?.(); } catch {}
    });
    running.forEach((a) => a.cancel());
    const from = getComputedStyle(el);
    el.animate(
      [
        { transform: from.transform === "none" ? "translateY(0)" : from.transform, opacity: from.opacity, filter: from.filter === "none" ? "blur(0)" : from.filter },
        { transform: "translateY(-50%)", opacity: 0, filter: `blur(${blur}px)` },
      ],
      { duration, delay, easing: EASE, fill: "forwards" }
    ).finished.then(() => el.remove(), () => {});
  };
  const enter = (el, delay) => {
    el.animate(
      [
        { transform: "translateY(50%)", opacity: 0, filter: `blur(${blur}px)` },
        { transform: "translateY(0)", opacity: 1, filter: "blur(0)" },
      ],
      { duration, delay, easing: EASE, fill: "backwards" }
    );
  };

  return function set(next) {
    if (next === text) return;
    text = next;
    root.setAttribute("aria-label", next);
    const chars = [...next];
    const still = reduce.matches;
    let order = 0;
    // Letters still fading from the last change would push new ones aside.
    if (chars.length > slots.length) {
      fading.forEach((slot) => slot.remove());
      fading.clear();
    }

    chars.forEach((ch, i) => {
      if (!slots[i]) {
        // A letter the old text didn't have: a new slot, entering in turn.
        const s = addSlot(ch);
        if (!still) enter(s.el, order++ * STAGGER);
        return;
      }
      const s = slots[i];
      if (s.ch === ch) return; // same letter in the same place: it stays put
      const delay = still ? 0 : order++ * STAGGER;
      const el = letter(ch);
      if (still) {
        s.el.remove();
      } else {
        leave(s.el, delay);
      }
      s.slot.append(el);
      s.el = el;
      s.ch = ch;
      s.slot.classList.toggle("slashes", ch === "/");
      if (!still) enter(el, delay);
    });

    // Extra letters fade out to nothing, then their slot goes.
    while (slots.length > chars.length) {
      const s = slots.pop();
      if (still) {
        s.slot.remove();
      } else {
        s.el.getAnimations().forEach((a) => a.cancel());
        fading.add(s.slot);
        s.slot.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: EASE, fill: "forwards" })
          .finished.then(() => { s.slot.remove(); fading.delete(s.slot); }, () => {});
      }
    }
  };
}
