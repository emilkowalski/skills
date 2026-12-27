/**
 * A dot you drag in two directions at once: the square of a color picker, an
 * equalizer, a focus point on a photo. Needs drag.js.
 *
 *   const p = pad(square, { x: 0.8, y: 0.3, label: "Color",
 *     format: (x, y) => `Saturation ${Math.round(x * 100)}%, brightness ${Math.round((1 - y) * 100)}%`,
 *     changed: (x, y) => … });                      // from 0 to 1, from the top left
 *   p.set(0.2, 0.5);
 *
 *   <div class="pad"><div class="pad-dot"></div></div>
 *   .pad { position: relative; aspect-ratio: 1; cursor: crosshair; }
 *   .pad-dot { position: absolute; left: var(--x); top: var(--y); width: 24px; height: 24px;
 *              translate: -50% -50%; border-radius: 50%; border: 3px solid #fff;
 *              box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3); }
 *
 * It jumps to where you press and follows from there, also outside the edges.
 * Keep the hue apart from the color it makes: gray and black have no hue, so
 * reading it back from the hex would lose it. A hue strip is a slider().
 */
function pad(
  el,
  { x = 0.5, y = 0.5, label, format, changed = () => {}, done = () => {} } = {},
) {
  const dot = el.querySelector(".pad-dot");
  const keep = (n) => Math.max(0, Math.min(1, n));
  function draw() {
    el.style.setProperty("--x", `${x * 100}%`);
    el.style.setProperty("--y", `${y * 100}%`);
    dot.setAttribute("aria-valuenow", Math.round(x * 100));
    dot.setAttribute(
      "aria-valuetext",
      format?.(x, y) ??
        `${Math.round(x * 100)}% across, ${Math.round(y * 100)}% down`,
    );
  }
  function set(nx, ny, tell = true) {
    nx = keep(nx);
    ny = keep(ny);
    if (nx === x && ny === y) return;
    x = nx;
    y = ny;
    draw();
    if (tell) changed(x, y);
  }
  dot.tabIndex = 0;
  dot.setAttribute("role", "slider");
  dot.setAttribute("aria-roledescription", "2D slider");
  dot.setAttribute("aria-valuemin", 0);
  dot.setAttribute("aria-valuemax", 100);
  if (label) dot.setAttribute("aria-label", label);

  const follow = (e) => {
    const r = el.getBoundingClientRect();
    set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  let before;
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    before = [x, y];
    follow(e);
    dot.style.outline = "none"; // that's for the keyboard
    dot.focus({ preventScroll: true });
    e.preventDefault();
  });
  el.addEventListener("click", () => done(x, y));
  for (const type of ["keydown", "blur"])
    dot.addEventListener(type, () => (dot.style.outline = ""));
  drag(el, {
    axis: "both",
    move: ({ event }) => follow(event),
    end({ cancelled }) {
      if (cancelled) set(...before);
      done(x, y);
    },
  });
  dot.addEventListener("keydown", (e) => {
    const n = e.shiftKey ? 0.1 : 0.01;
    const by = {
      ArrowLeft: [-n, 0],
      ArrowRight: [n, 0],
      ArrowUp: [0, -n],
      ArrowDown: [0, n],
    }[e.key];
    if (!by) return;
    e.preventDefault();
    set(x + by[0], y + by[1]);
    done(x, y);
  });
  draw();
  return { set: (nx, ny) => set(nx, ny, false), value: () => [x, y] };
}
