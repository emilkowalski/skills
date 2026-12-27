/**
 * A strip of slides you swipe, drag, click or arrow through. Fingers get the
 * browser's own scrolling with scroll-snap, which already has momentum, can be
 * caught, and lets the page scroll the other way. This adds the rest: arrows,
 * dots, the keyboard, and dragging with a mouse. Needs drag.js.
 *
 *   carousel(strip, { previous, next, dots, changed: (i) => … });
 *
 *   <div class="strip" aria-label="Photos of the cabin"> <img> <img> … </div>
 *   .strip { display: flex; overflow-x: auto; scroll-snap-type: x mandatory;
 *            overscroll-behavior-x: contain; scrollbar-width: none; }
 *   .strip > * { flex: 0 0 100%; scroll-snap-align: start; scroll-snap-stop: always; }
 *
 * `dots` is an empty element, filled with a button per slide. The current one
 * has aria-current="true".
 */
function carousel(strip, { previous, next, dots, changed = () => {} } = {}) {
  const slides = [...strip.children];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let at = 0; // the slide you're on, or on your way to
  let heading = false; // on the way because of a click, so scrolling doesn't decide

  strip.tabIndex = 0;
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-roledescription", "carousel");
  // Not offsetLeft: a slide can be a bare <svg>, and those don't have it.
  const left = (i) =>
    slides[i].getBoundingClientRect().left -
    slides[0].getBoundingClientRect().left;
  const buttons = slides.map((slide, i) => {
    if (!dots) return null;
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Go to ${i + 1} of ${slides.length}`);
    dot.onclick = () => go(i);
    dots.append(dot);
    return dot;
  });

  function show(i) {
    at = i;
    buttons.forEach((b, k) => b?.setAttribute("aria-current", k === i));
    // aria-disabled and not disabled: a button that turns itself off while
    // it's pressed drops the focus.
    previous?.setAttribute("aria-disabled", i === 0);
    next?.setAttribute("aria-disabled", i === slides.length - 1);
    changed(i);
  }

  function go(i, behavior = calm.matches ? "instant" : "smooth") {
    const to = Math.max(0, Math.min(slides.length - 1, i));
    heading =
      behavior === "smooth" && Math.abs(strip.scrollLeft - left(to)) > 1;
    strip.scrollTo({ left: left(to), behavior });
    if (to !== at) show(to);
  }

  let quiet;
  strip.addEventListener("scroll", () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => (heading = false), 120);
    if (heading) return;
    const x = strip.scrollLeft;
    const i = slides.reduce(
      (best, _, k) =>
        Math.abs(left(k) - x) < Math.abs(left(best) - x) ? k : best,
      0,
    );
    if (i !== at) show(i);
  });
  // A finger on it takes over from whatever a click started.
  strip.addEventListener("pointerdown", () => (heading = false));

  previous?.addEventListener("click", () => go(at - 1));
  next?.addEventListener("click", () => go(at + 1));
  strip.addEventListener("keydown", (e) => {
    const to = {
      ArrowLeft: at - 1,
      ArrowRight: at + 1,
      Home: 0,
      End: slides.length - 1,
    }[e.key];
    if (to === undefined || e.target !== strip) return;
    e.preventDefault();
    go(to);
  });

  // The mouse. Snapping would fight it, so that's off until it lets go.
  let from = 0;
  drag(strip, {
    axis: "x",
    when: ({ type }) => type === "mouse",
    start() {
      strip.style.scrollSnapType = "none";
      strip.style.cursor = "grabbing";
      from = strip.scrollLeft;
      strip.scrollTo({ left: from, behavior: "instant" });
      return { x: -from };
    },
    move: ({ x }) => (strip.scrollLeft = -x),
    end({ x, vx, cancelled }) {
      strip.style.cursor = "";
      const to = cancelled
        ? left(at)
        : -aim(
            x,
            vx,
            slides.map((_, i) => -left(i)),
          );
      const i = slides.findIndex((_, k) => Math.abs(left(k) - to) < 1);
      // One slide at a time, however hard it's thrown.
      const near = slides.findIndex(
        (_, k) => Math.abs(left(k) - from) < strip.clientWidth / 2,
      );
      go(Math.max(near - 1, Math.min(near + 1, i)));
      const back = () => (strip.style.scrollSnapType = "");
      strip.addEventListener("scrollend", back, { once: true });
      setTimeout(back, 700);
    },
  });
  // Fingers scroll it natively, so the browser keeps both directions.
  strip.style.touchAction = "";

  new ResizeObserver(() => go(at, "instant")).observe(strip);
  show(0);
  return { go, index: () => at };
}
