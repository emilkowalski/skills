/**
 * A line between two panels that you drag to resize them, with a mouse, a
 * finger or the arrow keys. Needs drag.js.
 *
 *   split(line, {
 *     size: 280, min: 180, max: 480,       // px, of the panel before the line
 *     collapse: true,                      // pulled well under min, it closes
 *     rest: 280,                           // what the other panel always keeps
 *     changed: (px) => localStorage.setItem("sidebar", px),   // 0 when it's closed
 *   });
 *
 *   <div class="split"> <aside>…</aside> <div class="line"></div> <main>…</main> </div>
 *   .split { display: grid; grid-template-columns: var(--size) auto minmax(0, 1fr); }
 *   .split > aside { min-width: 0; overflow: hidden; }
 *   .line { position: relative; width: 1px; background: #e5e5e5; cursor: col-resize; }
 *   .line::before { content: ""; position: absolute; inset: 0 -8px; z-index: 1; }  // easy to grab
 *   .line::after { content: ""; position: absolute; inset: 0; margin: auto; width: 5px; height: 36px;
 *     translate: -2px; border-radius: 3px; background: #a3a3a3; }   // a grip, so people see that it moves
 *   .line:is(:hover, :focus-visible, [data-dragging]) { background: #2563eb; }
 *
 * Two columns don't fit on a phone. Two things people look at together, like a text and
 * its preview, go on top of each other there, and the line still works:
 *   split(line, { …, vertical: "(max-width: 640px)" })
 *   @media (max-width: 640px) {
 *     .split { height: 80dvh; grid-template: var(--size) auto minmax(0, 1fr) / minmax(0, 1fr); }
 *     .split > * { overflow: auto; }   .line { width: auto; height: 1px; cursor: row-resize; overflow: visible; }
 *     .line::before { inset: -14px 0; }   .line::after { width: 36px; height: 5px; translate: 0 -2px; }
 *   }
 * A list and what's picked in it show one at a time instead:
 *   @media (max-width: 640px) {
 *     .split { grid-template-columns: minmax(0, 1fr); }
 *     .line, .split:not([data-open]) > main, .split[data-open] > aside { display: none; }
 *   }
 * Picking something in the list sets data-open on .split, and a Back button at
 * the top of <main>, only shown on phones, takes it off. Move the focus along.
 *
 * `vertical: true` for panels that are always on top of each other: turn the rows and the
 * grip as above, and `min: 88` keeps a few lines of the first one. Double click or Enter goes back to `size`. `--size` is set on the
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
    rest = 240,
    label = "Resize",
    changed = () => {},
  },
) {
  const box = line.parentElement;
  const query = typeof vertical === "string" ? matchMedia(vertical) : null;
  const up = () => (query ? query.matches : vertical);
  const all = () => (up() ? box.offsetHeight : box.offsetWidth);
  // On top of each other there's less room. A few lines are worth keeping there too.
  const low = () =>
    up() ? Math.min(vertical === true ? min : 120, all() * 0.35) : min;
  // The other one stays usable too, however big max is.
  const top = () =>
    Math.max(
      low(),
      Math.min(
        up() ? Infinity : max,
        all() - Math.min(up() ? 120 : rest, all() * (up() ? 0.35 : 0.45)),
      ),
    );
  const usual = () => (query?.matches ? all() / 2 : size);
  let now = start;
  let want = start; // what they chose, also while the window is too small for it
  const set = (n) => {
    now =
      collapse && n < low() / 2
        ? 0
        : Math.round(Math.max(low(), Math.min(top(), n)));
    box.style.setProperty("--size", `${now}px`);
    box.toggleAttribute("data-collapsed", now === 0);
    line.setAttribute("aria-orientation", up() ? "horizontal" : "vertical");
    line.setAttribute("aria-valuenow", now);
    line.setAttribute("aria-valuemin", collapse ? 0 : low());
    line.setAttribute("aria-valuemax", Math.round(top()));
    line.setAttribute("aria-valuetext", now ? `${now} pixels` : "Closed");
  };
  const save = (n) => {
    set(n);
    want = now;
    changed(now);
  };
  line.tabIndex = 0;
  line.setAttribute("role", "separator");
  if (!line.hasAttribute("aria-label")) line.setAttribute("aria-label", label);

  let before = 0;
  drag(line, {
    axis: "both",
    start() {
      before = now;
      line.toggleAttribute("data-dragging", true);
      // The cursor stays right when it's ahead of the line.
      document.documentElement.style.cursor = up()
        ? "row-resize"
        : "col-resize";
      return { x: now, y: now };
    },
    move: (p) => set(up() ? p.y : p.x),
    end({ cancelled }) {
      line.removeAttribute("data-dragging");
      document.documentElement.style.cursor = "";
      save(cancelled ? before : now);
    },
  });
  line.style.touchAction = "none";
  line.addEventListener("dblclick", () => save(usual()));
  line.addEventListener("keydown", (e) => {
    const less = up() ? "ArrowUp" : "ArrowLeft";
    const more = up() ? "ArrowDown" : "ArrowRight";
    const step = e.shiftKey ? 64 : 16;
    const to = {
      [less]: collapse && now === low() ? 0 : now - step,
      [more]: now ? now + step : low(),
      Home: low(),
      End: top(),
      Enter: usual(),
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    save(to);
  });
  addEventListener("resize", () => now && set(want));
  // Turned around, half of it is a good start.
  query?.addEventListener("change", () => set((want = usual())));
  set((want = query?.matches ? usual() : start));
  return { set: save, toggle: () => save(now ? 0 : usual()), size: () => now };
}
