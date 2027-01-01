/**
 * Follows a finger, pen or mouse, and says what the person meant when they let
 * go. Every swipe, sheet, slider, carousel and reorder starts here.
 *
 *   const stop = drag(card, {
 *     axis: "x",                           // "x", "y" or "both"
 *     start: () => x.grab(),               // where it is on screen right now
 *     move: ({ x: next }) => x.set(next),
 *     end: ({ x: at, vx, back }) => x.to(back ? 0 : aim(at, vx, [-400, 0, 400]), vx),
 *   });
 *
 * `when: ({ dx, dy, target, type }) => boolean` decides, as it starts, if this one is
 * a drag at all: a sheet says no while its content is being scrolled.
 *
 * `any: (target) => boolean` is for a spot where nothing scrolls, like a handle:
 * from there it starts in every direction, and still moves along its axis.
 *
 * `every: 6` is for painting, rubbing, picking things up along the way, or anything that
 * asks what's under the finger. A quick finger skips 50px between two moves. With this,
 * `move` is called for a point every 6px, from the one that was pressed, and
 * `document.elementFromPoint(event.clientX, event.clientY)` misses nothing.
 *
 * What it takes care of:
 * - The page still scrolls the other way, and a tap is still a tap.
 * - Dragged away and back to where they started, it's exactly where it was. Don't add an
 *   offset of your own, and don't call that a change.
 * - It keeps following outside the element, and ignores a second finger.
 * - Speed is the last moment's, in px/s. Zero if the finger rested first.
 * - `back` is true if it was on its way back when they let go: they changed their
 *   mind. For anything that swipes away, that means it stays.
 * - If the browser takes over, or Escape is pressed, `cancelled` is true.
 */
function drag(
  el,
  { axis = "both", start, move, end, when, any, every = 0, handle = el },
) {
  const SLOP = axis === "both" ? 3 : 6; // px before a press becomes a drag
  let id = null;
  let active = false;
  let from, base, trail, pressed, passed;

  // Tells the browser which way it may still scroll. Without this, touch
  // drags get cancelled after a few pixels.
  handle.style.touchAction = { x: "pan-y", y: "pan-x", both: "none" }[axis];

  // The few pixels it took to notice are left out, so it doesn't jump, and given back
  // over the next ones. So it's right under the finger, and exactly where it was when
  // the finger goes back to where it started.
  const place = (e) => {
    const raw = { x: e.clientX - from.x, y: e.clientY - from.y };
    const far = {
      x: Math.abs(raw.x),
      y: Math.abs(raw.y),
      both: Math.max(Math.abs(raw.x), Math.abs(raw.y)),
    }[axis];
    const left = SLOP * Math.max(0, 1 - (far - SLOP) / 34);
    const part = far > SLOP ? 1 - left / far : 0;
    const dx = axis === "y" ? raw.x : raw.x * part;
    const dy = axis === "x" ? raw.y : raw.y * part;
    return {
      x: base.x + (axis === "y" ? 0 : dx),
      y: base.y + (axis === "x" ? 0 : dy),
      dx,
      dy,
      event: e,
    };
  };

  function down(e) {
    if (id !== null || e.button !== 0) return;
    // Controls inside keep working: only the press itself is watched here.
    if (e.target.closest("input, textarea, select, [data-no-drag]")) return;
    id = e.pointerId;
    active = false;
    pressed = e.target;
    from = { x: e.clientX, y: e.clientY };
    trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    addEventListener("pointermove", moved);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("keydown", key, true);
  }

  function moved(e) {
    if (e.pointerId !== id) return;
    if (!active) {
      const dx = Math.abs(e.clientX - from.x);
      const dy = Math.abs(e.clientY - from.y);
      if (Math.max(dx, dy) < SLOP) return;
      // Going the other way is scrolling or selecting, not this drag.
      const other = (axis === "x" && dy > dx) || (axis === "y" && dx > dy);
      if (other && !any?.(pressed)) return done();
      const way = {
        dx: e.clientX - from.x,
        dy: e.clientY - from.y,
        target: pressed,
        type: e.pointerType,
      };
      if (when && !when(way)) return done();
      active = true;
      base = { x: 0, y: 0, ...start?.(e) };
      passed = null;
      handle.setPointerCapture(id);
      document.documentElement.style.userSelect = "none";
      getSelection()?.removeAllRanges(); // a mouse may have started one
    }
    trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (every) along(e);
    else move(place(e));
  }

  /** All the points between the last one and this one. */
  function along(e) {
    const tell = (x, y) => {
      const { target, pointerType, timeStamp } = e;
      const event = { clientX: x, clientY: y, target, pointerType, timeStamp };
      move(place(event));
      passed = { x, y };
    };
    if (!passed) tell(from.x, from.y);
    const all = e.getCoalescedEvents?.() ?? [];
    for (const p of all.length ? all : [e]) {
      const a = passed;
      const far = Math.hypot(p.clientX - a.x, p.clientY - a.y);
      const n = Math.ceil(far / every);
      for (let k = 1; k <= n; k++)
        tell(
          a.x + ((p.clientX - a.x) * k) / n,
          a.y + ((p.clientY - a.y) * k) / n,
        );
    }
  }

  function up(e) {
    if (e.pointerId !== id) return;
    if (active) finish(e, e.type === "pointercancel");
    done();
  }

  function key(e) {
    if (e.key !== "Escape" || !active) return;
    e.stopPropagation();
    finish(e, true);
    done();
  }

  function finish(e, cancelled) {
    const last = trail.at(-1);
    const point = cancelled
      ? { clientX: last.x, clientY: last.y }
      : { clientX: e.clientX, clientY: e.clientY };
    const { vx, vy } = cancelled ? { vx: 0, vy: 0 } : speed(trail, e.timeStamp);
    const k =
      axis === "y" ||
      (axis === "both" && Math.abs(last.y - from.y) > Math.abs(last.x - from.x))
        ? "y"
        : "x";
    const v = k === "x" ? vx : vy;
    // The furthest it got, on either side.
    const peak = trail.reduce(
      (far, p) =>
        Math.abs(p[k] - from[k]) > Math.abs(far) ? p[k] - from[k] : far,
      0,
    );
    // The click that follows a drag isn't a click on what's underneath.
    const swallow = (c) => {
      c.stopPropagation();
      c.preventDefault();
    };
    addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", swallow, true));
    end({
      ...place(point),
      vx: axis === "y" ? 0 : vx,
      vy: axis === "x" ? 0 : vy,
      // More than a finger's wobble as it lifts.
      back:
        Math.abs(v) > 100 &&
        Math.sign(v) === -Math.sign(peak) &&
        Math.abs(peak - (last[k] - from[k])) > 12,
      cancelled,
      event: e,
    });
  }

  function done() {
    if (active && handle.hasPointerCapture(id))
      handle.releasePointerCapture(id);
    if (active) document.documentElement.style.userSelect = "";
    id = null;
    active = false;
    removeEventListener("pointermove", moved);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
    removeEventListener("keydown", key, true);
  }

  // Images and links have a drag of their own, which would cancel this one.
  const native = (e) => e.preventDefault();
  // Something inside that scrolls has a touch-action of its own, and the browser
  // would take over from there. Not while this is on.
  const still = (e) => active && e.cancelable && e.preventDefault();
  handle.addEventListener("touchmove", still, { passive: false });
  handle.addEventListener("pointerdown", down);
  handle.addEventListener("dragstart", native);
  return () => {
    done();
    handle.removeEventListener("pointerdown", down);
    handle.removeEventListener("dragstart", native);
    handle.removeEventListener("touchmove", still);
  };
}

/**
 * Speed at release, in px/s, from the last moves in one direction. A finger
 * that stopped sends no more moves, so the old ones would still look fast, and
 * an average over a longer time hides a quick change of mind.
 */
function speed(trail, now) {
  const last = trail.at(-1);
  if (now - last.t > 50) return { vx: 0, vy: 0 };
  const along = (k) => {
    let first = last;
    let sign = 0;
    for (let i = trail.length - 2; i >= 0; i--) {
      const step = first[k] - trail[i][k];
      if (last.t - trail[i].t > 60) break;
      if (step && sign && Math.sign(step) !== sign) break;
      if (step) sign = Math.sign(step);
      first = trail[i];
    }
    // A finger wobbles as it lifts. A few pixels aren't a flick.
    if (Math.abs(last[k] - first[k]) < 10) return 0;
    const time = last.t - first.t;
    return time ? ((last[k] - first[k]) / time) * 1000 : 0;
  };
  return { vx: along("x"), vy: along("y") };
}

/**
 * Which stop it's headed for: the closest one to where it would coast to. A
 * flick always gets at least to the next stop in its direction, and never to
 * one behind it, so flicking back cancels from anywhere.
 */
function aim(at, velocity, stops, { flick = 400 } = {}) {
  const sorted = [...stops].sort((a, b) => a - b);
  const closest = (n, list) =>
    list.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
  if (Math.abs(velocity) < flick) return closest(at, sorted);
  const ahead = sorted.filter((s) => (velocity > 0 ? s > at : s < at));
  if (!ahead.length) return velocity > 0 ? sorted.at(-1) : sorted[0];
  return closest(at + velocity * 0.12, ahead);
}

/** Past an edge it follows less and less, instead of hitting a wall. */
function rubber(n, min, max, size = 300) {
  const pull = (over) => (over * size * 0.55) / (size + 0.55 * over);
  if (n < min) return min - pull(min - n);
  if (n > max) return max + pull(n - max);
  return n;
}
