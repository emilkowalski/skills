/**
 * Stickers, pictures or text on a card that people move, turn and resize, with a
 * handle for each. Two fingers do both at once. Needs drag.js and handles.css.
 *
 *   const h = handles(card, {
 *     items: ".sticker",
 *     changed: (el, { x, y, size, turn }) => save(),
 *     removed: (el) => el.remove(),          // adds a × to the frame
 *   });
 *   h.from(tray, (button) => makeSticker(button.dataset.kind));   // drag or tap to add
 *
 *   <div class="card" id="card">             // position: relative; overflow: hidden
 *     <div class="sticker" data-x="30" data-y="40" data-size="1" data-turn="-8" data-name="Heart"> <svg>…</svg> </div>
 *
 * - data-x and data-y are its middle, in % of the card. Give stickers a width in % too,
 *   like `width: 22%`, and all of it scales with the card.
 * - Leave them out and it lands in the middle. A new one added to the card works too.
 * - The frame shows on the one that's selected. Press beside it to let go.
 * - Turning stops at every 45° for a moment, and shows the angle. With Shift, every 15°.
 * - Keys: arrows move it, with Shift by a pixel, Delete removes it. Tab goes to its
 *   handles, where the arrows turn and resize.
 * - Let the tray wrap (`flex-wrap: wrap`) and don't make it scroll: then a finger can drag
 *   one out in every direction.
 * - The frame lies over the card, not in it, so leave 48px free under the card.
 */
function handles(
  canvas,
  {
    items = ":scope > *",
    changed = () => {},
    removed,
    min = 0.4,
    max = 4,
  } = {},
) {
  const ready = new WeakSet();
  const all = () => [...canvas.querySelectorAll(items)];
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  let picked = null;
  let pinch = null;

  const layer = document.createElement("div");
  layer.className = "handles";
  layer.hidden = true;
  layer.innerHTML = `${removed ? '<button type="button" class="handles-remove" aria-label="Remove"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>' : ""}
    <div class="handles-size" role="slider" tabindex="0" aria-label="Size"></div>
    <div class="handles-turn" role="slider" tabindex="0" aria-label="Angle" aria-valuemin="-180" aria-valuemax="180"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.5v2.8h-2.8"/></svg><output></output></div>`;
  canvas.after(layer);
  const size = layer.querySelector(".handles-size");
  const turn = layer.querySelector(".handles-turn");
  const says = layer.querySelector("output");

  const read = (el) => ({
    x: Number(el.dataset.x),
    y: Number(el.dataset.y),
    size: Number(el.dataset.size) || 1,
    turn: Number(el.dataset.turn) || 0,
  });
  const round = (n) => Math.round(n * 100) / 100;
  const degrees = (n) => ((((n + 180) % 360) + 360) % 360) - 180;
  function put(el, next) {
    const p = { ...read(el), ...next };
    p.x = clamp(p.x, 0, 100);
    p.y = clamp(p.y, 0, 100);
    p.size = clamp(p.size, min, max);
    p.turn = degrees(p.turn);
    for (const k in p) el.dataset[k] = round(p[k]);
    el.style.left = `${p.x}%`;
    el.style.top = `${p.y}%`;
    el.style.rotate = `${p.turn}deg`;
    el.style.scale = p.size;
    if (el === picked) frame();
  }
  const tell = (el) => changed(el, read(el));

  function frame() {
    layer.hidden = !picked;
    if (!picked) return;
    const p = read(picked);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    Object.assign(layer.style, {
      left: `${canvas.offsetLeft + canvas.clientLeft + (p.x / 100) * w}px`,
      top: `${canvas.offsetTop + canvas.clientTop + (p.y / 100) * h}px`,
      width: `${Math.max(36, picked.offsetWidth * p.size + 12)}px`,
      height: `${Math.max(36, picked.offsetHeight * p.size + 12)}px`,
      rotate: `${p.turn}deg`,
    });
    layer.style.setProperty("--back", `${-p.turn}deg`);
    // The turn handle sits on the other side when its own is off the screen.
    if (!layer.hasAttribute("data-turning")) {
      const m = middle();
      const far = layer.offsetHeight / 2 + 26;
      const way = ((p.turn + 90) * Math.PI) / 180;
      const { clientWidth, clientHeight } = document.documentElement;
      const out = (side) => {
        const x = m.x + Math.cos(way) * far * side;
        const y = m.y + Math.sin(way) * far * side;
        return Math.max(
          14 - x,
          x - clientWidth + 14,
          14 - y,
          y - Math.max(clientHeight, innerHeight) + 14,
          0,
        );
      };
      layer.toggleAttribute("data-flip", out(1) > 0 && out(-1) < out(1));
    }
    says.textContent = `${Math.round(p.turn)}°`;
    turn.setAttribute("aria-valuenow", Math.round(p.turn));
    turn.setAttribute("aria-valuetext", `${Math.round(p.turn)} degrees`);
    size.setAttribute("aria-valuemin", min * 100);
    size.setAttribute("aria-valuemax", max * 100);
    size.setAttribute("aria-valuenow", Math.round(p.size * 100));
    size.setAttribute("aria-valuetext", `${Math.round(p.size * 100)}%`);
  }
  function pick(el) {
    if (picked === el) return;
    picked?.removeAttribute("data-picked");
    picked = el;
    el?.toggleAttribute("data-picked", true);
    // What you touch comes to the front.
    if (el) {
      const top = Math.max(0, ...all().map((o) => Number(o.style.zIndex) || 0));
      if (Number(el.style.zIndex) !== top || !top) el.style.zIndex = top + 1;
    }
    frame();
  }

  function attach(el) {
    if (ready.has(el)) return;
    ready.add(el);
    el.classList.add("handles-item");
    el.tabIndex = 0;
    if (!el.hasAttribute("role")) el.setAttribute("role", "group");
    if (el.dataset.name && !el.hasAttribute("aria-label"))
      el.setAttribute("aria-label", el.dataset.name);
    el.setAttribute("aria-description", "Arrow keys move it");
    el.querySelectorAll("img").forEach((img) => (img.draggable = false));
    el.dataset.x ||= 50;
    el.dataset.y ||= 50;
    put(el, {});
    let from;
    el.addEventListener("pointerdown", () => !pinch && pick(el));
    el.addEventListener("focus", () => pick(el));
    drag(el, {
      axis: "both",
      start() {
        from = read(el);
        el.toggleAttribute("data-dragging", true);
        layer.toggleAttribute("data-moving", true);
      },
      move({ x, y }) {
        if (pinch) return;
        put(el, {
          x: from.x + (x / canvas.clientWidth) * 100,
          y: from.y + (y / canvas.clientHeight) * 100,
        });
      },
      end({ cancelled }) {
        el.removeAttribute("data-dragging");
        layer.removeAttribute("data-moving");
        if (cancelled) put(el, from);
        tell(el);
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
        const p = read(el);
        put(el, {
          x: p.x + (by[0] / canvas.clientWidth) * 100,
          y: p.y + (by[1] / canvas.clientHeight) * 100,
        });
        tell(el);
      } else if (removed && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        away();
      } else if (e.key === "Escape") {
        el.blur();
        pick(null);
      } else if (e.key === "Tab" && !e.shiftKey && el === picked) {
        // The handles come right after it.
        e.preventDefault();
        size.focus();
      }
    });
  }
  function away() {
    const el = picked;
    pick(null);
    removed(el);
    all().at(-1)?.focus({ preventScroll: true });
  }

  /* The handles. Everything is measured from the middle of the sticker. */
  const middle = () => {
    const r = canvas.getBoundingClientRect();
    const p = read(picked);
    return {
      x: r.left + canvas.clientLeft + (p.x / 100) * canvas.clientWidth,
      y: r.top + canvas.clientTop + (p.y / 100) * canvas.clientHeight,
    };
  };
  const seen = (e) => {
    const m = middle();
    const x = e.clientX - m.x;
    const y = e.clientY - m.y;
    return { far: Math.hypot(x, y), angle: (Math.atan2(y, x) * 180) / Math.PI };
  };
  const catches = (angle, shift) => {
    if (shift) return Math.round(angle / 15) * 15;
    const near = Math.round(angle / 45) * 45;
    return Math.abs(angle - near) < 3.5 ? near : angle;
  };
  for (const [handle, move] of [
    [
      size,
      (before, first, now) => ({
        size: before.size * (now.far / Math.max(8, first.far)),
      }),
    ],
    [
      turn,
      (before, first, now, e) => ({
        turn: catches(before.turn + now.angle - first.angle, e.shiftKey),
      }),
    ],
  ]) {
    let before;
    let first;
    drag(handle, {
      axis: "both",
      start(e) {
        before = read(picked);
        first = seen(e);
        layer.toggleAttribute(
          handle === turn ? "data-turning" : "data-sizing",
          true,
        );
      },
      move: ({ event }) => put(picked, move(before, first, seen(event), event)),
      end({ cancelled }) {
        layer.removeAttribute("data-turning");
        layer.removeAttribute("data-sizing");
        put(picked, cancelled ? before : {});
        tell(picked);
      },
    });
    handle.addEventListener("keydown", (e) => {
      const way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[
        e.key
      ];
      if (e.key === "Escape") return picked.focus({ preventScroll: true });
      if (!way) return;
      e.preventDefault();
      const p = read(picked);
      put(
        picked,
        handle === turn
          ? { turn: p.turn + way * (e.shiftKey ? 1 : 5) }
          : { size: p.size * (way > 0 ? 1.1 : 1 / 1.1) },
      );
      tell(picked);
    });
  }
  layer.querySelector(".handles-remove")?.addEventListener("click", away);

  /* Two fingers, anywhere on the card, for the one that's picked. */
  const fingers = new Map();
  const span = () => {
    const [a, b] = [...fingers.values()];
    return {
      far: Math.hypot(b.x - a.x, b.y - a.y),
      angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2 && picked)
        pinch = { ...span(), before: read(picked) };
    }
    if (!e.target.closest(items) && fingers.size < 2) pick(null);
  });
  addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pinch || fingers.size !== 2) return;
    const now = span();
    const { before } = pinch;
    put(picked, {
      x: before.x + ((now.x - pinch.x) / canvas.clientWidth) * 100,
      y: before.y + ((now.y - pinch.y) / canvas.clientHeight) * 100,
      size: before.size * (now.far / pinch.far),
      turn: catches(before.turn + now.angle - pinch.angle),
    });
  });
  const lift = (e) => {
    fingers.delete(e.pointerId);
    if (pinch && !fingers.size) {
      // The one that's still being dragged ends as well, and doesn't jump.
      setTimeout(() => (pinch = null));
      tell(picked);
    }
  };
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);
  // With two fingers on it the page doesn't zoom.
  canvas.addEventListener(
    "touchmove",
    (e) => (fingers.size > 1 || pinch) && e.cancelable && e.preventDefault(),
    { passive: false },
  );
  document.addEventListener("pointerdown", (e) => {
    if (!canvas.contains(e.target) && !layer.contains(e.target)) pick(null);
  });

  const found = () => {
    all().forEach(attach);
    if (picked && !picked.isConnected) pick(null);
  };
  found();
  new MutationObserver(found).observe(canvas, {
    childList: true,
    subtree: true,
  });
  new ResizeObserver(frame).observe(canvas);

  return {
    pick,
    list: () => all().map((el) => ({ el, ...read(el) })),
    /** Drag something from a tray onto the card, or tap it to add it. */
    from(tray, make) {
      let copy = null;
      const add = (button, x, y) => {
        const el = make(button);
        el.dataset.x = x;
        el.dataset.y = y;
        canvas.append(el);
        attach(el);
        el.focus({ preventScroll: true });
        pick(el);
        tell(el);
      };
      let count = 0;
      const setup = () => {
        for (const button of tray.querySelectorAll("button")) {
          if (ready.has(button)) continue;
          ready.add(button);
          // Every next one a bit to the side, so they don't cover each other.
          button.addEventListener("click", () => {
            const n = count++;
            add(
              button,
              50 + (((n * 17) % 44) - 22) * (n ? 1 : 0),
              50 + (((n * 13) % 36) - 18) * (n ? 1 : 0),
            );
          });
          drag(button, {
            axis: "both",
            // A finger that goes sideways scrolls the tray.
            when: ({ dx, dy, type }) =>
              type === "mouse" ||
              tray.scrollWidth <= tray.clientWidth + 1 ||
              Math.abs(dy) > Math.abs(dx),
            start() {
              const r = button.getBoundingClientRect();
              copy = button.cloneNode(true);
              copy.className += " handles-copy";
              Object.assign(copy.style, {
                left: `${r.left}px`,
                top: `${r.top}px`,
                width: `${r.width}px`,
                height: `${r.height}px`,
              });
              document.body.append(copy);
            },
            move({ x, y, event }) {
              copy.style.translate = `${x}px ${y}px`;
              canvas.toggleAttribute("data-over", inside(event));
            },
            end({ cancelled, event }) {
              canvas.removeAttribute("data-over");
              copy.remove();
              if (cancelled || !inside(event)) return;
              const r = canvas.getBoundingClientRect();
              add(
                button,
                ((event.clientX - r.left) / r.width) * 100,
                ((event.clientY - r.top) / r.height) * 100,
              );
            },
          });
          button.style.touchAction =
            tray.scrollWidth > tray.clientWidth + 1 ? "pan-x" : "none";
        }
      };
      const inside = (e) => {
        const r = canvas.getBoundingClientRect();
        return (
          e.clientX > r.left &&
          e.clientX < r.right &&
          e.clientY > r.top &&
          e.clientY < r.bottom
        );
      };
      setup();
      new MutationObserver(setup).observe(tray, {
        childList: true,
        subtree: true,
      });
    },
  };
}
