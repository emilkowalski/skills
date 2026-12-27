/**
 * Paint over a grid to choose: free hours in a week, seats, pixels, opening times.
 * Press one and drag, and everything in between gets the same. Needs cells.css.
 *
 *   const c = cells(grid, { changed: (on) => save(on.map((el) => el.dataset.slot)) });
 *   c.clear(); c.on();
 *
 *   <div id="grid" class="cells" style="--columns: 5" aria-label="When are you free?">
 *     <button data-slot="mon-9" aria-label="Monday 9 AM"></button> …   // row by row
 *
 * - Chosen ones have aria-pressed="true": style that. Add it to start with some on.
 *   A disabled one stays as it is.
 * - Pressing one that's off turns on, pressing one that's on turns off, for the whole
 *   drag. It's a block from where you started, so you can go back and take less.
 * - A finger taps one, or holds for a moment and then drags, so the page still scrolls.
 *   Say that on a phone, above the grid: `c.hint` does. Held at the top or the bottom of
 *   the screen, it scrolls along.
 * - The names of the days, or whatever is on top, stay in view: position: sticky; top: 0.
 * - All of it can be chosen: the whole day from 0 to 24 h, unless they said which hours.
 * - Keys: arrows, Space, and Shift with an arrow to paint along.
 */
function cells(grid, { changed = () => {} } = {}) {
  const all = () => [...grid.querySelectorAll("button")];
  const wide = () =>
    parseInt(getComputedStyle(grid).getPropertyValue("--columns")) || 1;
  const isOn = (el) => el.getAttribute("aria-pressed") === "true";
  const set = (el, on) => el.disabled || el.setAttribute("aria-pressed", on);
  const on = () => all().filter(isOn);
  grid.setAttribute("role", "group");
  all().forEach((el, i) => {
    if (!el.hasAttribute("aria-pressed"))
      el.setAttribute("aria-pressed", false);
    el.type = "button";
    el.tabIndex = i ? -1 : 0;
  });

  let id = null;
  let state = null; // { from, value, before }
  let timer;
  let first;
  let finger; // where it is now
  let frame;
  const at = (e) =>
    all().indexOf(
      document.elementFromPoint(e.clientX, e.clientY)?.closest?.("button"),
    );
  function begin(i) {
    const list = all();
    state = { from: i, value: !isOn(list[i]), before: list.map(isOn) };
    grid.toggleAttribute("data-painting", true);
    paint(i);
    finger = null;
    frame = requestAnimationFrame(crawl);
  }
  /** What scrolls: something around the grid, or the page. */
  function scroller() {
    let el = grid;
    while ((el = el.parentElement) && el !== document.body)
      if (
        el.scrollHeight > el.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(el).overflowY)
      )
        return el;
    return document.scrollingElement;
  }
  function crawl() {
    if (!state) return;
    frame = requestAnimationFrame(crawl);
    if (!finger) return;
    const el = scroller();
    const page = el === document.scrollingElement;
    const r = page
      ? { top: 0, bottom: innerHeight }
      : el.getBoundingClientRect();
    const low = Math.min(innerHeight, r.bottom) - 44;
    const high = Math.max(0, r.top) + 44;
    const by =
      finger.y > low ? finger.y - low : finger.y < high ? finger.y - high : 0;
    if (!by) return;
    const was = el.scrollTop;
    el.scrollTop += Math.max(-10, Math.min(10, by / 4));
    if (el.scrollTop !== was) follow();
  }
  function paint(i) {
    const n = wide();
    const [r1, r2] = [state.from, i]
      .map((k) => Math.floor(k / n))
      .sort((a, b) => a - b);
    const [c1, c2] = [state.from, i].map((k) => k % n).sort((a, b) => a - b);
    all().forEach((el, k) => {
      const r = Math.floor(k / n);
      const c = k % n;
      const within = r >= r1 && r <= r2 && c >= c1 && c <= c2;
      set(el, within ? state.value : state.before[k]);
    });
  }
  function done(keep = true) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (state && !keep) all().forEach((el, k) => set(el, state.before[k]));
    const was = state;
    state = null;
    id = null;
    grid.removeAttribute("data-painting");
    if (was && keep) changed(on());
  }
  grid.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || id !== null) return;
    const i = at(e);
    if (i < 0 || all()[i].disabled) return;
    id = e.pointerId;
    first = { x: e.clientX, y: e.clientY, i };
    focus(i);
    if (e.pointerType === "mouse") {
      e.preventDefault();
      all()[i].focus({ preventScroll: true });
      begin(i);
    } else {
      grid.releasePointerCapture?.(id);
      timer = setTimeout(() => {
        navigator.vibrate?.(10);
        begin(i);
      }, 280);
    }
  });
  addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    if (!state) {
      if (Math.hypot(e.clientX - first.x, e.clientY - first.y) > 8) done();
      return;
    }
    finger = { x: e.clientX, y: e.clientY };
    follow();
  });
  /** Outside it counts as the closest one inside. */
  function follow() {
    const r = grid.getBoundingClientRect();
    const i = at({
      clientX: Math.max(r.left + 2, Math.min(r.right - 2, finger.x)),
      clientY: Math.max(
        Math.max(0, r.top) + 2,
        Math.min(Math.min(innerHeight, r.bottom) - 2, finger.y),
      ),
    });
    if (i >= 0) paint(i);
  }
  addEventListener("pointerup", (e) => {
    if (e.pointerId !== id) return;
    if (!state) begin(first.i); // a tap
    done();
  });
  addEventListener("pointercancel", (e) => e.pointerId === id && done(!state));
  grid.addEventListener("touchmove", (e) => state && e.preventDefault(), {
    passive: false,
  });
  grid.addEventListener("contextmenu", (e) => e.preventDefault());
  // The pointer did it already. This one is from the keyboard.
  grid.addEventListener("click", (e) => {
    const el = e.target.closest("button");
    if (!el || e.detail !== 0) return;
    set(el, !isOn(el));
    changed(on());
  });
  function focus(i) {
    all().forEach((el, k) => (el.tabIndex = k === i ? 0 : -1));
  }
  grid.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state) return done(false);
    const list = all();
    const i = list.indexOf(document.activeElement);
    const n = wide();
    const to = {
      ArrowLeft: i % n ? i - 1 : -1,
      ArrowRight: i % n < n - 1 ? i + 1 : -1,
      ArrowUp: i - n,
      ArrowDown: i + n,
      Home: i - (i % n),
      End: i - (i % n) + n - 1,
    }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    if (!list[to]) return;
    if (e.shiftKey) {
      set(list[to], isOn(list[i]));
      changed(on());
    }
    focus(to);
    list[to].focus();
  });
  return {
    on,
    clear() {
      all().forEach((el) => set(el, false));
      changed([]);
    },
    hint: matchMedia("(pointer: coarse)").matches
      ? "Tap one, or hold and drag to choose several."
      : "Click one, or drag to choose several.",
  };
}
