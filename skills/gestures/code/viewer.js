/**
 * Photos that open full screen: swipe or arrow to the next one, pinch or double
 * tap to zoom in, swipe down or Escape to close. Needs drag.js, spring.js,
 * zoom.js and viewer.css.
 *
 *   viewer(grid);
 *
 *   <ul id="grid"> <li><button type="button"><img src="…" alt="Beach at dawn"></button></li> … </ul>
 *
 * Every button in `grid` with an <img> or <svg> in it opens that one. The name
 * under it comes from the button's data-caption, the picture's alt or its
 * aria-label. It makes the whole viewer itself: buttons, counter and caption.
 */
function viewer(grid, { changed = () => {} } = {}) {
  const triggers = [...grid.querySelectorAll("button")].filter((b) =>
    b.querySelector("img, svg"),
  );
  const picture = (b) => b.querySelector("img, svg");
  const name = (b) =>
    b.dataset.caption ??
    picture(b).getAttribute("alt") ??
    picture(b).getAttribute("aria-label") ??
    b.getAttribute("aria-label") ??
    "";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const icon = (d) =>
    `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const dialog = document.createElement("dialog");
  dialog.className = "viewer";
  dialog.setAttribute("aria-label", "Photos");
  dialog.innerHTML = `
    <div class="viewer-row"></div>
    <div class="viewer-top"><span class="viewer-count"></span>
      <button type="button" data-do="close" aria-label="Close">${icon("M6 6l12 12M18 6L6 18")}</button></div>
    <button type="button" data-do="previous" aria-label="Previous photo">${icon("M15 5l-7 7 7 7")}</button>
    <button type="button" data-do="next" aria-label="Next photo">${icon("M9 5l7 7-7 7")}</button>
    <p class="viewer-caption" role="status"></p>`;
  document.body.append(dialog);
  const part = (s) => dialog.querySelector(s);
  const row = part(".viewer-row");
  const zooms = [];
  let at = 0;

  const slides = triggers.map((b, i) => {
    const slide = document.createElement("div");
    slide.className = "viewer-slide";
    slide.style.left = `${i * 100}%`;
    const copy = picture(b).cloneNode(true);
    copy.removeAttribute("loading");
    copy.removeAttribute("class");
    copy.removeAttribute("style");
    if (copy.localName === "svg") {
      const v = copy.viewBox.baseVal;
      if (v?.width) copy.style.aspectRatio = `${v.width} / ${v.height}`;
    } else copy.draggable = false;
    slide.append(copy);
    row.append(slide);
    return slide;
  });

  const width = () => dialog.clientWidth || innerWidth;
  const x = spring(0, (n) => (row.style.translate = `${n}px 0`), {
    duration: 0.35,
  });
  const down = spring(0, (n) => {
    const share = Math.min(1, Math.abs(n) / 300);
    dialog.style.setProperty("--shade", 1 - share * 0.8);
    slides[at].style.transform = n
      ? `translateY(${n}px) scale(${1 - share * 0.15})`
      : "";
  });

  function show(i, velocity = 0, still = false) {
    at = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, k) => {
      // Not inert: the one on its way out may be caught by the next swipe.
      s.setAttribute("aria-hidden", k !== at);
      if (k !== at) zooms[k]?.clear();
    });
    part(".viewer-count").textContent = `${at + 1} of ${slides.length}`;
    part(".viewer-caption").textContent = name(triggers[at]);
    part("[data-do=previous]").setAttribute("aria-disabled", at === 0);
    part("[data-do=next]").setAttribute(
      "aria-disabled",
      at === slides.length - 1,
    );
    if (still) x.set(-at * width());
    else x.to(-at * width(), velocity);
    changed(at);
  }

  let way = null; // which way this swipe goes
  let from = 0;
  let peak = 0; // the furthest it got
  slides.forEach((slide, i) => {
    zooms[i] = zoom(slide, slide.firstChild, {
      rest: {
        start({ dx, dy }) {
          way = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
          peak = 0;
          from = way === "x" ? x.grab() : down.grab();
        },
        move({ dx, dy }) {
          const d = way === "x" ? dx : dy;
          if (Math.abs(d) > Math.abs(peak)) peak = d;
          if (way === "x")
            x.set(rubber(from + dx, -(slides.length - 1) * width(), 0));
          else down.set(rubber(from + dy, 0, Infinity, 60));
        },
        end({ dx, dy, vx, vy, cancelled }) {
          // On the way back means they changed their mind.
          const back = (d, v) =>
            cancelled ||
            d * peak < 0 ||
            (v * peak < 0 && Math.abs(peak - d) > 12);
          if (way === "x") {
            const far = Math.abs(dx) > width() * 0.4 || Math.abs(vx) > 400;
            // One at a time, however hard it's thrown.
            show(at + (far && !back(dx, vx) ? -Math.sign(dx) : 0), vx);
          } else if (!back(dy, vy) && aim(down.get(), vy, [0, 200]) > 0)
            close(vy);
          else down.to(0, vy);
        },
      },
    });
  });

  function open(i) {
    dialog.showModal();
    slides.forEach((s) => (s.style.transform = ""));
    down.set(0);
    show(i, 0, true);
  }
  function close(velocity = 0) {
    if (!dialog.open) return;
    if (velocity && !calm.matches) down.to(innerHeight, velocity);
    zooms[at].clear();
    dialog.close();
    // To the photo you ended on, which may not be the one you came from.
    triggers[at].focus({ preventScroll: true });
    triggers[at].scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  triggers.forEach((b, i) => b.addEventListener("click", () => open(i)));
  part("[data-do=close]").onclick = () => close();
  part("[data-do=previous]").onclick = () => show(at - 1);
  part("[data-do=next]").onclick = () => show(at + 1);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("keydown", (e) => {
    const big = zooms[at].scale() > 1.01;
    const way = {
      ArrowLeft: [1, 0],
      ArrowRight: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    }[e.key];
    if (big && way) zooms[at].move(way[0] * 80, way[1] * 80);
    else if (way && way[1]) return;
    else if (e.key === "ArrowLeft" && !big) show(at - 1);
    else if (e.key === "ArrowRight" && !big) show(at + 1);
    else if (e.key === "+" || e.key === "=") zooms[at].by(1.5);
    else if (e.key === "-") zooms[at].by(1 / 1.5);
    else if (e.key === "0") zooms[at].reset();
    else return;
    e.preventDefault();
  });
  addEventListener("resize", () => dialog.open && show(at, 0, true));
  return { open, close: () => close() };
}
