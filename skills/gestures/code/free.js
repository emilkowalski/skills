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
 *   <div class="note" data-x="40" data-y="80" data-name="Buy film"> … </div>
 *
 * - data-x and data-y are its place in px. It keeps them up to date, as well as
 *   data-z, the order they lie in. What you touch comes to the front.
 * - They can't get lost: they stay inside the canvas, also when it gets smaller.
 * - Keys, on an item: arrows move it by 8px, with Shift by 1, Delete calls
 *   `removed`. Text you can edit inside it works like normal.
 * - Items added later work too. The one you hold has data-lifted.
 */
function free(canvas, { items = "*", changed = () => {}, removed } = {}) {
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

  function attach(el) {
    if (ready.has(el)) return;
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
    el.addEventListener("pointerdown", () => front(el));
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
      },
      end({ x, y, cancelled }) {
        el.removeAttribute("data-lifted");
        const from = place();
        // It stays where it was let go, also when that was quick. Only from past
        // an edge it comes back.
        const to = cancelled ? a : keep(el, x, y);
        b = to;
        a = to;
        glide.set(0);
        a = from;
        glide.to(1);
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
  }
  all().forEach(attach);
  new MutationObserver(() => all().forEach(attach)).observe(canvas, {
    childList: true,
  });
  new ResizeObserver(() => all().forEach((el) => el.__keep?.())).observe(
    canvas,
  );
}
