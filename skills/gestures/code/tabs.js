/**
 * Tabs with panels you can swipe between. The line under them follows the
 * finger. Needs drag.js, spring.js, carousel.js and tabs.css.
 *
 *   tabs(el, { changed: (i) => … });
 *
 *   <div class="tabs" id="el">
 *     <div class="tab-list" aria-label="Library">
 *       <button type="button">Songs</button> <button type="button">Albums</button> …
 *     </div>
 *     <div class="tab-panels"> <section>…</section> <section>…</section> … </div>
 *   </div>
 *
 * Each panel scrolls up and down by itself and remembers where it was. Give
 * .tabs a height, like 100dvh.
 */
function tabs(el, { changed = () => {} } = {}) {
  const list = el.querySelector(".tab-list");
  const strip = el.querySelector(".tab-panels");
  const all = [...list.querySelectorAll("button")];
  const panels = [...strip.children];
  const line = document.createElement("span");
  line.className = "tab-line";
  list.setAttribute("role", "tablist");
  list.append(line);
  const id = `tabs-${Math.random().toString(36).slice(2, 7)}`;

  /** Between two tabs the line is between the two in place and width. */
  function draw() {
    const n = Math.max(
      0,
      Math.min(all.length - 1, strip.scrollLeft / (strip.clientWidth || 1)),
    );
    const a = all[Math.floor(n)];
    const b = all[Math.ceil(n)];
    const part = n % 1;
    const mix = (k) => a[k] + (b[k] - a[k]) * part;
    line.style.transform = `translateX(${mix("offsetLeft")}px) scaleX(${mix("offsetWidth") / 100})`;
  }
  const slides = carousel(strip, {
    changed(i) {
      all.forEach((t, k) => {
        t.setAttribute("aria-selected", k === i);
        t.tabIndex = k === i ? 0 : -1;
        panels[k].inert = k !== i;
      });
      // After a swipe the focus goes along, so the arrows count from here.
      if (list.contains(document.activeElement))
        all[i].focus({ preventScroll: true });
      // Not scrollIntoView: that also scrolls the page.
      const t = all[i];
      const to = t.offsetLeft - (list.clientWidth - t.offsetWidth) / 2;
      list.scrollTo({ left: to, behavior: "smooth" });
      changed(i);
    },
  });
  all.forEach((tab, i) => {
    tab.setAttribute("role", "tab");
    tab.id = `${id}-${i}`;
    panels[i].id ||= `${id}-panel-${i}`;
    panels[i].setAttribute("role", "tabpanel");
    panels[i].setAttribute("aria-labelledby", tab.id);
    tab.setAttribute("aria-controls", panels[i].id);
    tab.addEventListener("click", () => slides.go(i));
    tab.addEventListener("keydown", (e) => {
      const to = {
        ArrowLeft: (i - 1 + all.length) % all.length,
        ArrowRight: (i + 1) % all.length,
        Home: 0,
        End: all.length - 1,
      }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      slides.go(to);
      all[to].focus({ preventScroll: true });
    });
  });
  // The tabs are the control, so the strip isn't one as well.
  strip.removeAttribute("tabindex");
  strip.removeAttribute("role");
  strip.removeAttribute("aria-roledescription");
  strip.addEventListener("scroll", draw, { passive: true });
  new ResizeObserver(draw).observe(el);
  document.fonts?.ready.then(draw);
  draw();
  return { go: slides.go, index: slides.index };
}
