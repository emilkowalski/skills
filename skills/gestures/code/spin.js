/**
 * Turn a product around by dragging it, like the 360° pictures in a shop. It keeps turning
 * a bit when you let go. Needs drag.js and spring.js.
 *
 *   const s = spin(el, {
 *     draw: (angle) => …,              // 0 to 360: draw it like that, or
 *     frames: [img1, img2, …],         // pictures all the way around, evenly
 *     label: "Turn the chair",
 *   });
 *   s.to(90); s.by(45);                // for the buttons: give it two, for left and right
 *
 *   #el { touch-action: pan-y; cursor: grab; }
 *
 * - All the way across it is half a turn. The page still scrolls with a finger that goes up
 *   or down. Keys: left and right 15°, Home is the front.
 * - No pictures? Draw it in `draw` from its real shape: every part has a place in depth, and
 *   x = part.x * cos(angle) + part.z * sin(angle). The far ones first, and a bit darker.
 */
function spin(
  el,
  {
    draw = () => {},
    frames = [],
    label = "Turn it",
    start = 0,
    changed = () => {},
  } = {},
) {
  const round = (n) => ((n % 360) + 360) % 360;
  el.tabIndex = 0;
  el.setAttribute("role", "slider");
  el.setAttribute("aria-label", label);
  el.setAttribute("aria-valuemin", 0);
  el.setAttribute("aria-valuemax", 359);
  const angle = spring(
    start,
    (n) => {
      const a = round(n);
      const i = Math.round((a / 360) * frames.length) % (frames.length || 1);
      frames.forEach((f, k) => (f.style.visibility = k === i ? "" : "hidden"));
      draw(a);
      el.setAttribute("aria-valuenow", Math.round(a) % 360);
      el.setAttribute("aria-valuetext", `${Math.round(a) % 360} degrees`);
      changed(a);
    },
    { duration: 0.6 },
  );
  let goal = start;
  const go = (n) => {
    goal = n;
    return angle.to(n);
  };
  let k = 1;
  let last = 0;
  drag(el, {
    axis: "x",
    start() {
      k = 180 / el.offsetWidth;
      last = angle.grab();
      el.toggleAttribute("data-dragging", true);
      el.style.cursor = "grabbing";
      return { x: last / k };
    },
    move: ({ x }) => angle.set(x * k),
    end({ x, vx, cancelled }) {
      el.removeAttribute("data-dragging");
      el.style.cursor = "";
      if (cancelled) return go(last);
      goal = x * k + vx * k * 0.25;
      angle.to(goal, vx * k);
    },
  });
  el.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -15, ArrowRight: 15 }[e.key];
    if (!by && e.key !== "Home") return;
    e.preventDefault();
    go(by ? goal + by : Math.round(goal / 360) * 360);
  });
  return {
    /** The short way around. */
    to(n) {
      const now = angle.get();
      return go(now + ((((n - now) % 360) + 540) % 360) - 180);
    },
    by: (n) => go(goal + n),
    angle: () => round(angle.get()),
  };
}
