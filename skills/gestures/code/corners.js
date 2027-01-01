/**
 * Something small that floats over the page and goes to a corner when you throw it: your
 * own picture in a call, a video that keeps playing, a chat bubble. Needs drag.js,
 * spring.js and corners.css.
 *
 *   const c = corners(el, { at: "bottom right", margin: 16, changed: (corner) => save(corner) });
 *   c.to("top left");
 *
 *   <div class="corners" id="el" aria-label="Your camera"> … </div>
 *
 * - It goes to the corner it was thrown at, and at the speed it was thrown. Dropped, it goes
 *   to the closest one. On something as low as a phone on its side it still fits.
 * - `inside: element` keeps it in there, and not in the window. Give that position: relative.
 *   `keep: { top: 64, bottom: 88 }` leaves room for a header or a bar with buttons.
 * - Keys, when it has the focus: the arrows. Buttons in it work as always, and a click on
 *   it is still a click.
 */
function corners(
  el,
  {
    at = "bottom right",
    margin = 16,
    inside = null,
    keep = {},
    changed = () => {},
  } = {},
) {
  if (inside) inside.append(el);
  el.classList.add("corners");
  if (inside) el.style.position = "absolute";
  el.tabIndex = 0;
  if (!el.hasAttribute("role")) el.setAttribute("role", "group");
  el.setAttribute("aria-description", "Arrow keys move it to another corner");
  let corner = at;
  const place = { x: 0, y: 0 };
  const draw = () =>
    (el.style.transform = `translate(${place.x}px, ${place.y}px)`);
  const x = spring(0, (n) => ((place.x = n), draw()), {
    duration: 0.45,
    bounce: 0.12,
  });
  const y = spring(0, (n) => ((place.y = n), draw()), {
    duration: 0.45,
    bounce: 0.12,
  });
  const room = () => {
    const w = inside?.clientWidth ?? document.documentElement.clientWidth;
    const h = inside?.clientHeight ?? innerHeight;
    return {
      left: margin,
      right: Math.max(margin, w - el.offsetWidth - margin),
      top: margin + (keep.top ?? 0),
      bottom: Math.max(
        margin,
        h - el.offsetHeight - margin - (keep.bottom ?? 0),
      ),
    };
  };
  const spot = (name) => {
    const r = room();
    const [v, h] = name.split(" ");
    return { x: r[h], y: r[v] };
  };
  function go(name, vx = 0, vy = 0) {
    const to = spot(name);
    x.to(to.x, vx);
    y.to(to.y, vy);
    if (name === corner) return;
    corner = name;
    el.dataset.corner = name;
    changed(name);
  }
  function jump() {
    const to = spot(corner);
    x.set(to.x);
    y.set(to.y);
  }
  el.dataset.corner = corner;
  jump();
  drag(el, {
    axis: "both",
    start() {
      el.toggleAttribute("data-dragging", true);
      return { x: x.grab(), y: y.grab() };
    },
    move({ x: nx, y: ny }) {
      const r = room();
      x.set(rubber(nx, r.left, r.right, 80));
      y.set(rubber(ny, r.top, r.bottom, 80));
    },
    end({ vx, vy, cancelled }) {
      el.removeAttribute("data-dragging");
      if (cancelled) return go(corner);
      const r = room();
      // Where it would roll to decides.
      const h = place.x + vx * 0.35 > (r.left + r.right) / 2 ? "right" : "left";
      const v = place.y + vy * 0.35 > (r.top + r.bottom) / 2 ? "bottom" : "top";
      go(`${v} ${h}`, vx, vy);
    },
  });
  el.addEventListener("keydown", (e) => {
    if (e.target !== el) return;
    let [v, h] = corner.split(" ");
    if (e.key === "ArrowLeft") h = "left";
    else if (e.key === "ArrowRight") h = "right";
    else if (e.key === "ArrowUp") v = "top";
    else if (e.key === "ArrowDown") v = "bottom";
    else return;
    e.preventDefault();
    go(`${v} ${h}`);
  });
  addEventListener("resize", jump);
  new ResizeObserver(
    () => !el.hasAttribute("data-dragging") && go(corner),
  ).observe(el);
  return { to: (name) => go(name), at: () => corner };
}
