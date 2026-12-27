/**
 * A line between two panels that you drag to resize them, with a mouse, a
 * finger or the arrow keys. Needs drag.js.
 *
 *   split(line, {
 *     size: 280, min: 180, max: 480,       // px, of the panel before the line
 *     collapse: true,                      // pulled well under min, it closes
 *     changed: (px) => localStorage.setItem("sidebar", px),   // 0 when it's closed
 *   });
 *
 *   <div class="split"> <aside>…</aside> <div class="line"></div> <main>…</main> </div>
 *   .split { display: grid; grid-template-columns: var(--size) auto minmax(0, 1fr); }
 *   .split > aside { min-width: 0; overflow: hidden; }
 *   .line { position: relative; width: 1px; background: #e5e5e5; cursor: col-resize; }
 *   .line::before { content: ""; position: absolute; inset: 0 -8px; z-index: 1; }  // easy to grab
 *   .line:is(:hover, :focus-visible, [data-dragging]) { background: #2563eb; }
 *
 * Two columns don't fit on a phone, so there it shows one at a time:
 *   @media (max-width: 640px) {
 *     .split { grid-template-columns: minmax(0, 1fr); }
 *     .line, .split:not([data-open]) > main, .split[data-open] > aside { display: none; }
 *   }
 * Picking something in the list sets data-open on .split, and a Back button at
 * the top of <main>, only shown on phones, takes it off. Move the focus along.
 *
 * `vertical: true` for panels on top of each other: grid-template-rows and
 * row-resize. Double click or Enter goes back to `size`. `--size` is set on the
 * parent of the line.
 */
function split(
  line,
  {
    size,
    min = 160,
    max = Infinity,
    start = size,
    vertical = false,
    collapse = false,
    label = "Resize",
    changed = () => {},
  },
) {
  const box = line.parentElement;
  const k = vertical ? "y" : "x";
  // It never takes the whole window, however big max is.
  const top = () =>
    Math.max(
      min,
      Math.min(max, (vertical ? box.offsetHeight : box.offsetWidth) - 120),
    );
  let now = start;
  const set = (n) => {
    now =
      collapse && n < min / 2
        ? 0
        : Math.round(Math.max(min, Math.min(top(), n)));
    box.style.setProperty("--size", `${now}px`);
    box.toggleAttribute("data-collapsed", now === 0);
    line.setAttribute("aria-valuenow", now);
    line.setAttribute("aria-valuemin", collapse ? 0 : min);
    line.setAttribute("aria-valuemax", Math.round(top()));
    line.setAttribute("aria-valuetext", now ? `${now} pixels` : "Closed");
  };
  const save = (n) => {
    set(n);
    changed(now);
  };
  line.tabIndex = 0;
  line.setAttribute("role", "separator");
  line.setAttribute("aria-orientation", vertical ? "horizontal" : "vertical");
  if (!line.hasAttribute("aria-label")) line.setAttribute("aria-label", label);

  let before = 0;
  drag(line, {
    axis: k,
    start() {
      before = now;
      line.toggleAttribute("data-dragging", true);
      // The cursor stays right when it's ahead of the line.
      document.documentElement.style.cursor = vertical
        ? "row-resize"
        : "col-resize";
      return { [k]: now };
    },
    move: (p) => set(p[k]),
    end({ cancelled }) {
      line.removeAttribute("data-dragging");
      document.documentElement.style.cursor = "";
      save(cancelled ? before : now);
    },
  });
  line.style.touchAction = "none";
  line.addEventListener("dblclick", () => save(size));
  line.addEventListener("keydown", (e) => {
    const less = vertical ? "ArrowUp" : "ArrowLeft";
    const more = vertical ? "ArrowDown" : "ArrowRight";
    const step = e.shiftKey ? 64 : 16;
    const to = {
      [less]: collapse && now === min ? 0 : now - step,
      [more]: now ? now + step : min,
      Home: min,
      End: top(),
      Enter: size,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    save(to);
  });
  addEventListener("resize", () => now && set(now));
  set(start);
  return { set: save, toggle: () => save(now ? 0 : size), size: () => now };
}
