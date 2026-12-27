/**
 * Pinch, double tap, scroll and drag to zoom into something and move it around,
 * like in Photos. For viewers, crops, maps and canvases. Needs drag.js and
 * spring.js.
 *
 *   const z = zoom(frame, picture, { max: 4, changed: ({ scale, x, y }) => … });
 *   z.to(2); z.by(1.5); z.reset();       // for + and − buttons, and a slider
 *
 *   .frame { position: relative; overflow: hidden; }
 *   .frame > img { position: absolute; }  // where and how big it is at scale 1 is up to you
 *
 * - The spot under the fingers stays under the fingers.
 * - It never leaves an empty edge: past one it gives a little and comes back.
 *   Anything smaller than the frame sits in the middle.
 * - `rest: { start, move, end }` gets the one-finger drags at scale 1, with the
 *   same arguments as in drag.js. That's how a viewer swipes to the next one.
 * - Keys, when the frame has the focus: + − 0 and the arrows.
 * - To crop, make the picture cover the frame at scale 1. `z.area()` is the part
 *   you see, as { x, y, width, height } from 0 to 1 of the picture.
 */
function zoom(
  frame,
  target,
  { min = 1, max = 4, double = 2.5, changed = () => {}, rest = null } = {},
) {
  let now = { s: 1, x: 0, y: 0 };
  const fingers = new Map();
  target.style.transformOrigin = "0 0";
  frame.style.touchAction = "none";
  frame.style.userSelect = "none";

  const box = () => frame.getBoundingClientRect();
  /** Its place at scale 1, inside the frame. */
  const home = () => {
    const f = box();
    const r = target.getBoundingClientRect();
    return {
      x: r.left - f.left - now.x,
      y: r.top - f.top - now.y,
      w: r.width / now.s,
      h: r.height / now.s,
    };
  };
  const draw = (n) => {
    now = n;
    target.style.transform =
      n.s === 1 && !n.x && !n.y
        ? ""
        : `translate(${n.x}px, ${n.y}px) scale(${n.s})`;
    changed({ scale: n.s, x: n.x, y: n.y });
  };
  /** The closest place without an empty edge. */
  function inside({ s, x, y }, soft = false) {
    const f = box();
    const h = home();
    const fit = (n, from, size, all) => {
      if (size * s <= all + 0.5) {
        const middle = (all - size * s) / 2 - from;
        return soft ? middle + (n - middle) * 0.4 : middle;
      }
      const low = all - size * s - from;
      const high = -from;
      return soft ? rubber(n, low, high) : Math.max(low, Math.min(high, n));
    };
    return {
      s,
      x: fit(x, h.x, h.w, f.width),
      y: fit(y, h.y, h.h, f.height),
    };
  }
  /** The same picture at another scale, with (px, py) staying where it is. */
  function around(from, s, px, py) {
    const h = home();
    const k = s / from.s;
    return {
      s,
      x: px - h.x - (px - h.x - from.x) * k,
      y: py - h.y - (py - h.y - from.y) * k,
    };
  }

  let a = now;
  let b = now;
  const go = spring(1, (n) => {
    const mix = (k) => a[k] + (b[k] - a[k]) * n;
    if (a !== b) draw({ s: mix("s"), x: mix("x"), y: mix("y") });
  });
  function settle(to) {
    go.set(1);
    a = now;
    b = inside(to);
    // From here on a and b differ, so the spring draws.
    const from = a;
    a = b;
    go.set(0);
    a = from;
    return go.to(1);
  }
  const stop = () => {
    go.grab();
    a = b = now;
  };
  const middle = () => [box().width / 2, box().height / 2];
  const to = (s, px = middle()[0], py = middle()[1]) =>
    settle(around(now, Math.max(min, Math.min(max, s)), px, py));

  /* One finger moves it, two scale it. */
  let begin; // what a move is measured from
  let origin; // the same in the window
  let trail = [];
  let mode = null; // "pan", "pinch" or "rest"
  let moved = false;
  let tapped = null;
  const middleOf = () => {
    const f = box();
    const p = [...fingers.values()];
    const x = p.reduce((t, e) => t + e.x, 0) / p.length - f.left;
    const y = p.reduce((t, e) => t + e.y, 0) / p.length - f.top;
    const gap = p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0;
    return { x, y, gap };
  };
  function anchor() {
    stop();
    begin = { ...middleOf(), from: now };
    trail = [];
  }
  const big = () => now.s > 1.01 || !rest;

  frame.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || fingers.size > 1) return;
    if (e.target.closest("button, a, input")) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    frame.setPointerCapture(e.pointerId);
    if (fingers.size === 1) {
      moved = false;
      mode = null;
      anchor();
    } else {
      if (mode === "rest") finishRest(e, true);
      mode = "pinch";
      moved = true;
      anchor();
    }
  });
  frame.addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const m = middleOf();
    const dx = m.x - begin.x;
    const dy = m.y - begin.y;
    if (!mode) {
      if (Math.hypot(dx, dy) < 6) return;
      moved = true;
      mode = big() ? "pan" : "rest";
      begin = { ...m, from: now };
      origin = { x: e.clientX, y: e.clientY };
      if (mode === "rest") rest.start?.({ dx, dy, event: e });
    }
    // In the window: the frame itself may move along, like a slide does.
    trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (mode === "rest")
      return rest.move?.({
        dx: e.clientX - origin.x,
        dy: e.clientY - origin.y,
        event: e,
      });
    let next = begin.from;
    if (mode === "pinch") {
      const wanted = (begin.from.s * m.gap) / (begin.gap || 1);
      const s =
        wanted < min
          ? min - (min - wanted) * 0.4
          : wanted > max
            ? max + (wanted - max) * 0.25
            : wanted;
      next = around(next, s, begin.x, begin.y);
    }
    draw(
      inside(
        { s: next.s, x: next.x + m.x - begin.x, y: next.y + m.y - begin.y },
        true,
      ),
    );
  });
  function finishRest(e, cancelled) {
    const m = trail.at(-1) ?? origin;
    const v =
      cancelled || !trail.length ? { vx: 0, vy: 0 } : speed(trail, e.timeStamp);
    rest.end?.({ dx: m.x - origin.x, dy: m.y - origin.y, ...v, cancelled });
  }
  function lift(e) {
    if (!fingers.delete(e.pointerId)) return;
    const cancelled = e.type === "pointercancel";
    if (mode === "rest") {
      finishRest(e, cancelled);
      mode = null;
      return;
    }
    if (fingers.size) {
      // One finger of the two is left: it goes on moving it.
      mode = "pan";
      return anchor();
    }
    if (!moved) {
      stop();
      // Two taps in one spot. Not dblclick: touch doesn't always send that.
      const f = box();
      const spot = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      const twice =
        tapped &&
        spot.t - tapped.t < 320 &&
        Math.hypot(spot.x - tapped.x, spot.y - tapped.y) < 30;
      tapped = twice ? null : spot;
      if (twice) to(now.s > 1.05 ? 1 : double, spot.x - f.left, spot.y - f.top);
      return;
    }
    const s = Math.max(min, Math.min(max, now.s));
    if (s !== now.s) {
      const { x, y } = begin;
      settle(around(now, s, x, y));
    } else {
      const v =
        cancelled || !trail.length
          ? { vx: 0, vy: 0 }
          : speed(trail, e.timeStamp);
      settle({ s, x: now.x + v.vx * 0.15, y: now.y + v.vy * 0.15 });
    }
    mode = null;
  }
  frame.addEventListener("pointerup", lift);
  frame.addEventListener("pointercancel", lift);
  frame.addEventListener("dragstart", (e) => e.preventDefault());

  // Scrolling and pinching on a trackpad come in as the same event.
  frame.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      stop();
      const f = box();
      const s = now.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002));
      draw(
        inside(
          around(
            now,
            Math.max(min, Math.min(max, s)),
            e.clientX - f.left,
            e.clientY - f.top,
          ),
        ),
      );
    },
    { passive: false },
  );
  frame.addEventListener("keydown", (e) => {
    if (e.target !== frame || e.metaKey || e.ctrlKey) return;
    const step = 48;
    const way = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    }[e.key];
    if (e.key === "+" || e.key === "=") to(b.s * 1.4);
    else if (e.key === "-") to(b.s / 1.4);
    else if (e.key === "0") to(1);
    else if (way && big())
      settle({ s: now.s, x: b.x + way[0], y: b.y + way[1] });
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  new ResizeObserver(() => {
    if (fingers.size) return;
    stop();
    draw(inside(now));
  }).observe(frame);

  return {
    to,
    by: (k) => to(b.s * k),
    reset: () => to(1),
    /** Right away, without the trip. */
    clear() {
      stop();
      draw({ s: 1, x: 0, y: 0 });
    },
    scale: () => now.s,
    area() {
      const f = box();
      const h = home();
      const w = h.w * now.s;
      const t = h.h * now.s;
      return {
        x: -(h.x + now.x) / w,
        y: -(h.y + now.y) / t,
        width: f.width / w,
        height: f.height / t,
      };
    },
  };
}
