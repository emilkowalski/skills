/**
 * A strip of slides you swipe, drag, click or arrow through. It's a real
 * scroller with scroll-snap, so a trackpad works too. Fingers and the mouse are
 * followed here, so a second quick swipe counts while the first is still moving,
 * which the browser's own snapping loses. Needs drag.js and spring.js.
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
    slide.grab();
    for (const s of slides) s.style.translate = "";
    strip.style.scrollSnapType = "";
    heading =
      behavior === "smooth" && Math.abs(strip.scrollLeft - left(to)) > 1;
    strip.scrollTo({ left: left(to), behavior });
    if (to !== at) show(to);
  }

  let quiet;
  strip.addEventListener("scroll", () => {
    clearTimeout(quiet);
    if (heading) {
      if (strip.style.scrollSnapType !== "none")
        quiet = setTimeout(() => (heading = false), 120);
      return;
    }
    const x = strip.scrollLeft;
    const i = slides.reduce(
      (best, _, k) =>
        Math.abs(left(k) - x) < Math.abs(left(best) - x) ? k : best,
      0,
    );
    if (i !== at) show(i);
  });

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

  // Fingers and the mouse. Snapping would fight it, so that's off meanwhile.
  const slide = spring(0, (x) => {
    const end = left(slides.length - 1);
    const held = Math.max(0, Math.min(end, x));
    strip.scrollLeft = held;
    // Past the first and the last one, the slides themselves give a little.
    const over = Math.abs(held - x) < 0.1 ? 0 : held - x;
    for (const s of slides) s.style.translate = over ? `${over}px 0` : "";
  });
  let from = 0;
  drag(strip, {
    axis: "x",
    start() {
      strip.style.scrollSnapType = "none";
      strip.style.cursor = "grabbing";
      heading = true; // the drag decides, not where it happens to be
      strip.scrollTo({ left: strip.scrollLeft, behavior: "instant" });
      from = at;
      slide.set(strip.scrollLeft);
      return { x: -slide.get() };
    },
    move: ({ x }) => slide.set(rubber(-x, 0, left(slides.length - 1), 200)),
    async end({ vx, back, cancelled }) {
      strip.style.cursor = "";
      const flick = Math.abs(vx) > 300 ? -Math.sign(vx) : 0;
      const closest = Math.round(slide.get() / (left(1) || 1));
      // One at a time, however hard it's thrown, and counted from the one it was
      // on its way to. So two quick swipes are two slides.
      // Out and back again means they changed their mind.
      const to =
        cancelled || back
          ? from
          : Math.max(
              0,
              Math.min(
                slides.length - 1,
                flick
                  ? from + flick
                  : Math.max(from - 1, Math.min(from + 1, closest)),
              ),
            );
      if (to !== at) show(to);
      if (!(await slide.to(left(to), -vx))) return;
      strip.style.scrollSnapType = "";
      heading = false;
    },
  });

  new ResizeObserver(() => go(at, "instant")).observe(strip);
  show(0);
  return { go, index: () => at };
}
