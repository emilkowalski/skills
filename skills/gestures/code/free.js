/**
 * Things you drag around freely on a canvas and that stay where you put them:
 * notes, pictures, widgets, chat bubbles. Needs drag.js and spring.js.
 *
 *   free(canvas, {
 *     items: ".note",
 *     changed: (el, { x, y, z }) => save(el.dataset.id, { x, y, z }),
 *   });
 *
 *   .canvas { position: relative; overflow: hidden; }   .note { position: absolute; left: 0; top: 0; }
 *   <div class="note" data-name="Buy film"> … </div>
 *   Saved before: <div class="note" data-x="40" data-y="80" data-z="3" …>
 *
 * - data-x and data-y are its place in px. It keeps them up to date, as well as
 *   data-z, the order they lie in. What you touch comes to the front.
 * - Don't make up places. Without data-x and data-y each one gets a free spot on
 *   any screen, and six is as many as fit on a phone with a bin: do that for the ones you start with and for new ones. Places you
 *   pick yourself, or fractions of the width, end up as a pile on a phone.
 * - They can't get lost: they stay inside the canvas, also when it gets smaller.
 * - Keys, on an item: arrows move it by 8px, with Shift by 1, Delete calls
 *   `removed`. Text you can edit inside it works like normal.
 * - `bin: element` is a place to throw things away: drop one on it, or fling it that
 *   way. It flies in, and then `removed` is called. Offer Undo there: put the same
 *   element back with `canvas.append(el)`. The bin has data-over while one is above it. Put
 *   it inside the canvas, or what flies there is cut off at the edge.
 * - `slides: true` is for a table you fling things across: they slide on, and bounce off
 *   the sides. You can catch them on the way.
 *   The result has `fling(el, vx, vy)` in px per second, for a Shake button.
 * - Items added later work too. The one you hold has data-lifted.
 */
function free(
  canvas,
  { items = "*", changed = () => {}, removed, bin, slides = false } = {},
) {
  bin?.toggleAttribute("data-clear", true); // a toast never covers it
  const ready = new WeakSet();
  const all = () => [...canvas.querySelectorAll(`:scope > ${items}`)];
  const front = (el) => {
    const top = Math.max(0, ...all().map((o) => Number(o.dataset.z) || 0));
    if (Number(el.dataset.z) === top && top) return;
    el.dataset.z = top + 1;
    el.style.zIndex = top + 1;
  };
  const room = (el) => ({
    x: Math.max(0, canvas.clientWidth - el.offsetWidth),
    y: Math.max(0, canvas.clientHeight - el.offsetHeight),
  });
  const keep = (el, x, y) => {
    const r = room(el);
    return [Math.max(0, Math.min(r.x, x)), Math.max(0, Math.min(r.y, y))];
  };

  // The place where it covers the others the least, looking from the top.
  function spot(el, others) {
    const r = room(el);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const gap = 12;
    const boxes = others.map((o) => ({
      x: Number(o.dataset.x) || 0,
      y: Number(o.dataset.y) || 0,
      w: o.offsetWidth,
      h: o.offsetHeight,
    }));
    if (bin) {
      const c = canvas.getBoundingClientRect();
      const b = bin.getBoundingClientRect();
      boxes.push({
        x: b.left - c.left,
        y: b.top - c.top,
        w: b.width,
        h: b.height,
      });
    }
    let best = null;
    for (let y = Math.min(gap, r.y); y <= r.y; y += 12)
      for (let x = Math.min(gap, r.x); x <= r.x; x += 12) {
        let covers = 0;
        for (const b of boxes)
          covers +=
            Math.max(0, Math.min(x + w, b.x + b.w) - Math.max(x, b.x) + gap) *
            Math.max(0, Math.min(y + h, b.y + b.h) - Math.max(y, b.y) + gap);
        if (!best || covers < best.covers) best = { x, y, covers };
        if (!covers) return best;
      }
    return best ?? { x: 0, y: 0 };
  }
  // Where people put them. When the window gets narrow and wide again, they go
  // back there.
  const wanted = new WeakMap();
  const want = (el) => {
    const { x, y } = el.dataset;
    if (x && y) wanted.set(el, [Number(x), Number(y)]);
  };
  // The ones that fit keep their place. The rest goes around them.
  function settle(els) {
    const homeless = els.filter((el) => {
      const r = room(el);
      const [x, y] = wanted.get(el) ?? [Infinity, Infinity];
      if (x > r.x || y > r.y) return true;
      el.dataset.x = x;
      el.dataset.y = y;
    });
    const placed = all().filter((el) => !homeless.includes(el));
    for (const el of homeless) {
      const { x, y } = spot(el, placed);
      el.dataset.x = x;
      el.dataset.y = y;
      placed.push(el);
    }
  }

  /** Is it over the bin, or on its way there? */
  function binned(el, vx, vy) {
    if (!bin) return false;
    const a = el.getBoundingClientRect();
    const b = bin.getBoundingClientRect();
    const x = a.left + a.width / 2;
    const y = a.top + a.height / 2;
    const near = (px, py, more) =>
      px > b.left - more &&
      px < b.right + more &&
      py > b.top - more &&
      py < b.bottom + more;
    const over =
      near(x, y, 16) ||
      (a.left < b.right - 12 &&
        a.right > b.left + 12 &&
        a.top < b.bottom - 12 &&
        a.bottom > b.top + 12);
    if (over || Math.hypot(vx, vy) < 500) return over;
    // Where it would come by in the next moment. Nobody aims that well, so close is
    // enough, and from further away a bit more so.
    for (let t = 0; t < 0.6; t += 0.02)
      if (near(x + vx * t, y + vy * t, 40 + t * 120)) return true;
    return false;
  }
  function toss(el, vx, vy) {
    const a = el.getBoundingClientRect();
    const b = bin.getBoundingClientRect();
    const x = b.left + b.width / 2 - (a.left + a.width / 2);
    const y = b.top + b.height / 2 - (a.top + a.height / 2);
    const far = Math.hypot(x, y);
    const time = Math.max(
      160,
      Math.min(420, (far / Math.max(900, Math.hypot(vx, vy))) * 1000),
    );
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.style.pointerEvents = "none";
    el.style.zIndex = 9999;
    const [x0, y0] = [Number(el.dataset.x), Number(el.dataset.y)];
    const to = (k, s) =>
      `translate(${x0 + x * k}px, ${y0 + y * k}px) scale(${s})`;
    const fly = el.animate(
      calm
        ? { opacity: [1, 0] }
        : [
            { transform: to(0, 1), opacity: 1 },
            { transform: to(0.7, 0.6), opacity: 1, offset: 0.7 },
            { transform: to(1, 0.1), opacity: 0 },
          ],
      { duration: calm ? 150 : time, easing: "linear", fill: "forwards" },
    );
    return fly.finished.then(() => {
      fly.cancel();
      el.style.pointerEvents = "";
      el.style.zIndex = el.dataset.z ?? "";
    });
  }

  function attach(el) {
    ready.add(el);
    el.tabIndex = 0;
    if (!el.hasAttribute("role")) el.setAttribute("role", "group");
    if (!el.hasAttribute("aria-label") && el.dataset.name)
      el.setAttribute("aria-label", el.dataset.name);
    el.setAttribute("aria-description", "Arrow keys move it");
    el.style.zIndex = el.dataset.z ?? "";
    el.querySelectorAll("img").forEach((img) => (img.draggable = false));
    const draw = (x, y) => {
      el.dataset.x = Math.round(x);
      el.dataset.y = Math.round(y);
      el.style.transform = `translate(${x}px, ${y}px)`;
    };
    const place = () => [Number(el.dataset.x) || 0, Number(el.dataset.y) || 0];
    const tell = () => {
      want(el);
      const [x, y] = place();
      changed(el, { x, y, z: Number(el.dataset.z) || 0 });
    };
    draw(...keep(el, ...place()));

    let a = [0, 0];
    let b = a; // the same one means nothing to draw
    const glide = spring(
      1,
      (n) =>
        a !== b && draw(a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n),
      { duration: 0.3 },
    );
    /** Slides on and slows down. At a side it turns around, and loses some speed. */
    let sliding = 0;
    const stop = () => {
      if (!sliding) return;
      cancelAnimationFrame(sliding);
      sliding = 0;
      if (el.isConnected) tell();
    };
    el.__fling = (vx, vy) => {
      stop();
      glide.grab();
      a = b;
      let [x, y] = place();
      const go = (dt) => {
        const r = room(el);
        x += vx * dt;
        y += vy * dt;
        if (x < 0 || x > r.x) vx = Math.abs(vx) * (x < 0 ? 0.7 : -0.7);
        if (y < 0 || y > r.y) vy = Math.abs(vy) * (y < 0 ? 0.7 : -0.7);
        [x, y] = keep(el, x, y);
        const slower = Math.exp(-dt * 2.2);
        vx *= slower;
        vy *= slower;
        return Math.hypot(vx, vy) > 15;
      };
      // With reduced motion it's where it would end, without the trip.
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        while (go(0.016));
        draw(x, y);
        return tell();
      }
      let last = performance.now();
      const step = (now) => {
        const on = go(Math.min(0.05, Math.max(0, now - last) / 1000));
        last = now;
        draw(x, y);
        if (el.isConnected && on) sliding = requestAnimationFrame(step);
        else stop();
      };
      sliding = requestAnimationFrame(step);
    };
    el.addEventListener("pointerdown", () => (stop(), front(el)));
    drag(el, {
      axis: "both",
      // Text being edited is for selecting.
      when: ({ target }) => !target.closest("[contenteditable]:focus"),
      start() {
        glide.grab();
        a = b = place();
        el.toggleAttribute("data-lifted", true);
        return { x: a[0], y: a[1] };
      },
      move({ x, y }) {
        const r = room(el);
        draw(rubber(x, 0, r.x, 80), rubber(y, 0, r.y, 80));
        bin?.toggleAttribute("data-over", binned(el, 0, 0));
      },
      end({ x, y, vx, vy, cancelled }) {
        el.removeAttribute("data-lifted");
        bin?.removeAttribute("data-over");
        if (!cancelled && binned(el, vx, vy)) {
          return toss(el, vx, vy).then(() => {
            // Back where it came from, for an Undo.
            draw(...a);
            removed?.(el);
          });
        }
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (slides && !cancelled && !calm && Math.hypot(vx, vy) > 150)
          return el.__fling(vx, vy);
        const from = place();
        // It stays where it was let go, also when that was quick. Only from past
        // an edge it comes back.
        const to = cancelled ? a : keep(el, x, y);
        b = to;
        a = to;
        glide.set(0);
        a = from;
        glide.to(1);
        wanted.set(el, b.map(Math.round));
        changed(el, {
          x: Math.round(b[0]),
          y: Math.round(b[1]),
          z: Number(el.dataset.z) || 0,
        });
      },
    });
    el.addEventListener("keydown", (e) => {
      if (e.target !== el) return;
      const n = e.shiftKey ? 1 : 8;
      const by = {
        ArrowLeft: [-n, 0],
        ArrowRight: [n, 0],
        ArrowUp: [0, -n],
        ArrowDown: [0, n],
      }[e.key];
      if (by) {
        e.preventDefault();
        stop();
        front(el);
        const [x, y] = place();
        draw(...keep(el, x + by[0], y + by[1]));
        tell();
      } else if (removed && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        removed(el);
      }
    });
    el.__keep = () => draw(...keep(el, ...place()));
    // A mouse on text you can edit starts selecting it. Here it drags, and only a
    // click goes into the text, at that spot.
    const text = (e) => {
      const t = e.target.closest?.("[contenteditable]");
      return t && !t.matches(":focus") ? t : null;
    };
    el.addEventListener("mousedown", (e) => text(e) && e.preventDefault());
    el.addEventListener("click", (e) => {
      const t = text(e);
      if (!t) return;
      t.focus({ preventScroll: true });
      const at = document.caretPositionFromPoint?.(e.clientX, e.clientY);
      if (at && t.contains(at.offsetNode))
        getSelection().collapse(at.offsetNode, at.offset);
    });
  }
  const found = () => {
    const els = all().filter((el) => !ready.has(el));
    els.forEach(want);
    settle(els);
    els.forEach(attach);
  };
  found();
  new MutationObserver(found).observe(canvas, { childList: true });
  new ResizeObserver(() => {
    // Not while someone types: the keyboard of a phone makes it smaller too.
    if (canvas.contains(document.activeElement?.closest("[contenteditable]")))
      return;
    const els = all().filter((el) => !el.matches("[data-lifted]"));
    settle(els);
    els.forEach((el) => el.__keep?.());
  }).observe(canvas);
  return {
    fling: (el, vx, vy) => el.__fling?.(vx, vy),
  };
}
