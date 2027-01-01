/**
 * Tick a lot of rows in one go: press a checkbox and slide along the others, like in the
 * photos on a phone or in a mail app. Slide back and they go back to how they were. Needs
 * sweep.css.
 *
 *   const s = sweep(list, { items: "li", changed: (rows) => bar(rows.length) });
 *   s.selected(); s.all(); s.none(); s.undo();
 *
 *   <ul id="list"> <li> <label class="sweep"><input type="checkbox" aria-label="Select Ana Ruiz"></label> … </li> … </ul>
 *
 * - The first one decides: if it gets ticked, all of them do, and the other way around.
 * - From the checkbox it starts right away, and the page scrolls everywhere else. Near the
 *   top or bottom of the screen it scrolls along.
 * - A click ticks one, Shift and a click takes everything in between, and the keyboard
 *   works as always: these are real checkboxes. Anything can go in the label, like a round
 *   picture: put the input first, it fills the label and can't be seen.
 * - A row that's ticked has data-selected. Show how many there are, and what can be done
 *   with them, in a bar at the bottom that has its space from the start or lies over the
 *   page, so the rows don't move away from under the finger.
 */
function sweep(list, { items = "li", changed = () => {} } = {}) {
  const rows = () =>
    [...list.querySelectorAll(items)].filter(
      (r) => r.checkVisibility() && r.querySelector(".sweep input"),
    );
  const input = (row) => row.querySelector(".sweep input");
  const picked = () => rows().filter((r) => input(r).checked);
  let last = null; // where Shift counts from
  let before = null; // for undo
  let told = "";

  function draw() {
    for (const r of rows())
      r.toggleAttribute("data-selected", input(r).checked);
  }
  function tell() {
    draw();
    const now = picked();
    const key = now.map((r) => rows().indexOf(r)).join();
    if (key === told) return;
    told = key;
    changed(now);
  }
  const state = () => new Map(rows().map((r) => [r, input(r).checked]));
  const put = (map) => {
    for (const [r, on] of map) if (r.isConnected) input(r).checked = on;
  };

  list.addEventListener("pointerdown", (e) => {
    const box = e.target.closest?.(".sweep");
    const row = box?.closest(items);
    if (!row || e.button !== 0 || e.shiftKey || !e.isPrimary) return;
    const id = e.pointerId;
    const start = state();
    const on = !input(row).checked;
    const y0 = e.clientY;
    let y = y0;
    let going = false;
    let frame = 0;
    const to = () => {
      const all = rows();
      const a = all.indexOf(row);
      // The closest row, also when the finger is beside the list or past its end.
      let b = a;
      let near = Infinity;
      all.forEach((r, i) => {
        const q = r.getBoundingClientRect();
        const far = Math.max(q.top - y, y - q.bottom, 0);
        if (far < near) [near, b] = [far, i];
      });
      const [m, n] = a < b ? [a, b] : [b, a];
      all.forEach((r, i) => {
        input(r).checked = i >= m && i <= n ? on : start.get(r);
      });
      tell();
    };
    const crawl = () => {
      frame = requestAnimationFrame(crawl);
      const scroller = scrolls(list);
      const r =
        scroller === document.scrollingElement
          ? { top: 0, bottom: innerHeight }
          : scroller.getBoundingClientRect();
      const a = Math.max(0, r.top) + 56;
      const b = Math.min(innerHeight, r.bottom) - 56;
      const by = y < a ? (y - a) / 5 : y > b ? (y - b) / 5 : 0;
      const was = scroller.scrollTop;
      scroller.scrollTop += Math.max(-12, Math.min(12, by));
      if (scroller.scrollTop !== was) to();
    };
    const move = (m) => {
      if (m.pointerId !== id) return;
      y = m.clientY;
      if (!going) {
        if (Math.abs(y - y0) < 6) return;
        going = true;
        list.toggleAttribute("data-sweeping", true);
        frame = requestAnimationFrame(crawl);
      }
      to();
    };
    const up = (u) => {
      if (u.pointerId !== undefined && u.pointerId !== id) return;
      if (u.type === "keydown" && u.key !== "Escape") return;
      for (const t of ["pointermove", "pointerup", "pointercancel", "keydown"])
        removeEventListener(t, t === "pointermove" ? move : up, true);
      cancelAnimationFrame(frame);
      list.removeAttribute("data-sweeping");
      if (!going) return;
      if (u.type !== "pointerup") {
        put(start);
        return tell();
      }
      before = start;
      last = row;
      // Lifting it isn't a click on the box it ended on.
      const swallow = (c) => {
        c.preventDefault();
        c.stopPropagation();
      };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, true), 50);
    };
    addEventListener("pointermove", move, true);
    for (const t of ["pointerup", "pointercancel", "keydown"])
      addEventListener(t, up, true);
  });
  const scrolls = (n) => {
    for (; n && n !== document.body; n = n.parentElement)
      if (
        n.scrollHeight > n.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(n).overflowY)
      )
        return n;
    return document.scrollingElement;
  };
  let shift = false;
  list.addEventListener("click", (e) => (shift = e.shiftKey), true);
  list.addEventListener("mousedown", (e) => {
    if (e.shiftKey && e.target.closest(".sweep")) e.preventDefault(); // no text
  });
  list.addEventListener("change", (e) => {
    const row = e.target.closest?.(items);
    if (!row || e.target !== input(row)) return;
    const on = e.target.checked;
    before = state();
    before.set(row, !on);
    const all = rows();
    if (shift && last?.isConnected) {
      const [a, b] = [all.indexOf(last), all.indexOf(row)].sort(
        (m, n) => m - n,
      );
      for (const r of all.slice(a, b + 1)) input(r).checked = on;
    }
    shift = false;
    last = row;
    tell();
  });
  const every = (on) => () => {
    before = state();
    for (const r of rows()) input(r).checked = on;
    tell();
  };
  draw();
  return {
    selected: picked,
    all: every(true),
    none: every(false),
    undo() {
      if (!before) return;
      const now = state();
      put(before);
      before = now;
      tell();
    },
  };
}
