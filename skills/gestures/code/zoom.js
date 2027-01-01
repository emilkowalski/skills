/**
 * Pinch, double tap, scroll and drag to zoom into something and move it around,
 * like in Photos. For viewers, crops, maps and canvases. Needs drag.js and
 * spring.js.
 *
 *   const z = zoom(frame, picture, { max: 4, changed: ({ scale, x, y }) => … });
 *   z.to(2); z.by(1.5); z.reset();       // for + and − buttons, and a slider
 *   z.fit(); zoom(…, { fit: true });     // all of it, however small that is. For a Fit button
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
 * - `glide: false` keeps it where it was let go, for exact work. `give: false` makes the
 *   edges hard, and `nudge: 8` lets the arrows move the picture itself, by that much.
 * - Scrolling with a wheel zooms, and scrolls the page when it's all the way out.
 * - To crop a picture use crop.js. For something of your own, make the picture cover the frame at scale 1. `z.area()` is the part
 *   you see, as { x, y, width, height } from 0 to 1 of the picture.
 */
function zoom(
  frame,
  target,
  {
    min = 1,
    max = 4,
    double = 2.5,
    glide = true,
    give = true,
    nudge = 0,
    fit: whole = false,
    changed = () => {},
    rest = null,
  } = {},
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
    // What's in the middle, as a share of the picture: for when it's resized.
    const f = box();
    const h = home();
    center = {
      x: (f.width / 2 - h.x - n.x) / (h.w * n.s || 1),
      y: (f.height / 2 - h.y - n.y) / (h.h * n.s || 1),
    };
  };
  let center = null;
  /** The closest place without an empty edge. */
  function inside({ s, x, y }, bends = false) {
    const soft = bends && give;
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
  /** `quick` is for a slider, where the hand is the animation. */
  const to = (s, px = middle()[0], py = middle()[1], quick = false) => {
    if (quick) stop();
    const next = around(now, Math.max(min, Math.min(max, s)), px, py);
    if (!quick) return settle(next);
    draw(inside(next));
    a = b = now;
  };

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
  /** The scale at which you see everything. Zooming out goes at least that far. */
  function fits() {
    const f = box();
    const h = home();
    const s = Math.min(1, (f.width / h.w) * 0.96, (f.height / h.h) * 0.96);
    min = Math.min(min, s);
    return s;
  }

  frame.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || fingers.size > 1) return;
    if (e.target.closest("button, a, input")) return;
    // Its keys work after a click too.
    if (frame.tabIndex >= 0) frame.focus({ preventScroll: true });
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
      // Without the few pixels it took to notice, and no more than those.
      const part = 6 / Math.hypot(dx, dy);
      begin = {
        ...m,
        x: begin.x + dx * part,
        y: begin.y + dy * part,
        from: now,
      };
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
      const s = !give
        ? Math.max(min, Math.min(max, wanted))
        : wanted < min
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
    a = b = now;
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
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const v =
        cancelled || !trail.length || !glide || calm
          ? { vx: 0, vy: 0 }
          : speed(trail, e.timeStamp);
      settle({ s, x: now.x + v.vx * 0.15, y: now.y + v.vy * 0.15 });
    }
    mode = null;
  }
  frame.addEventListener("pointerup", lift);
  frame.addEventListener("pointercancel", lift);
  frame.addEventListener("dragstart", (e) => e.preventDefault());

  // Scrolling and pinching on a trackpad come in as the same event. All the way out,
  // it's the page that scrolls, but not halfway through one long turn of the wheel.
  let wheeled = -Infinity;
  frame.addEventListener(
    "wheel",
    (e) => {
      const out = !e.ctrlKey && e.deltaY > 0 && now.s <= min + 0.001;
      if (out && e.timeStamp - wheeled > 300) return;
      wheeled = e.timeStamp;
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
      a = b = now;
    },
    { passive: false },
  );
  frame.addEventListener("keydown", (e) => {
    if (e.target !== frame || e.metaKey || e.ctrlKey) return;
    const step = nudge ? -nudge * (e.shiftKey ? 6 : 1) : 96;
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
  // Tab to something inside brings it into view. The browser would scroll the frame.
  target.addEventListener("focusin", (e) => {
    frame.scrollTop = frame.scrollLeft = 0;
    if (fingers.size || !e.target.matches(":focus-visible")) return;
    const f = box();
    const r = e.target.getBoundingClientRect();
    const by = (from, to, low, high) =>
      to - from > high - low - 32 || (from >= low + 8 && to <= high - 8)
        ? 0
        : (low + high) / 2 - (from + to) / 2;
    const x = by(r.left, r.right, f.left, f.right);
    const y = by(r.top, r.bottom, f.top, f.bottom);
    if (x || y) settle({ s: now.s, x: now.x + x, y: now.y + y });
  });
  new ResizeObserver(() => {
    if (fingers.size) return;
    stop();
    const h = home();
    const f = box();
    const c = center ?? { x: 0.5, y: 0.5 };
    draw(
      inside({
        s: now.s,
        x: f.width / 2 - h.x - c.x * h.w * now.s,
        y: f.height / 2 - h.y - c.y * h.h * now.s,
      }),
    );
    a = b = now;
  }).observe(frame);

  if (whole) to(fits(), ...middle(), true);

  return {
    to,
    fit: () => to(fits()),
    by: (k) => to(b.s * k),
    /** Moves the picture, for arrow keys. */
    move: (x, y) => settle({ s: b.s, x: b.x + x, y: b.y + y }),
    reset: () => settle({ s: 1, x: 0, y: 0 }),
    /** Right away, without the trip. */
    clear() {
      stop();
      draw({ s: 1, x: 0, y: 0 });
    },
    scale: () => now.s,
    /** Where it comes to rest, also while it's still sliding there. */
    area() {
      const f = box();
      const h = home();
      const w = h.w * b.s;
      const t = h.h * b.s;
      return {
        x: -(h.x + b.x) / w,
        y: -(h.y + b.y) / t,
        width: f.width / w,
        height: f.height / t,
      };
    },
  };
}
