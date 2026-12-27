/**
 * Things in a grid you drag into another order: photos, app icons, widgets.
 * With a mouse right away, with a finger after holding it a moment, so the page
 * still scrolls. Needs drag.js and spring.js.
 *
 *   tiles(grid, { changed: (elements) => save(elements.map((el) => el.dataset.id)) });
 *
 *   <ul id="grid"> <li data-name="Beach"> … </li> … </ul>
 *
 * The code moves the elements. Keyboard: Space picks one up, the arrows move it,
 * Space drops it, Escape puts it back. The one you hold has data-lifted.
 */
function tiles(grid, { changed = () => {} } = {}) {
  const all = () => [...grid.children].filter((el) => !el.hidden);
  const name = (el) =>
    el.dataset.name ?? el.textContent.trim().replace(/\s+/g, " ");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const ready = new WeakSet();
  const slides = new WeakMap();
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.style.cssText =
    "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
  grid.after(status);
  const say = (text) => (status.textContent = text);

  function put(el, index, except) {
    const before = new Map(all().map((o) => [o, o.getBoundingClientRect()]));
    const others = all().filter((o) => o !== el);
    grid.insertBefore(el, others[index] ?? null);
    for (const o of all()) {
      if (o === except) continue;
      slides.get(o)?.cancel();
      const a = before.get(o);
      const b = o.getBoundingClientRect();
      const x = a.left - b.left;
      const y = a.top - b.top;
      if (calm.matches || Math.abs(x) + Math.abs(y) < 1) continue;
      slides.set(
        o,
        o.animate(
          { translate: [`${x}px ${y}px`, "0 0"] },
          { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
        ),
      );
    }
  }

  function attach(el) {
    if (ready.has(el)) return;
    ready.add(el);
    el.style.cursor = "grab";
    el.style.userSelect = el.style.webkitUserSelect = "none";
    el.style.webkitTouchCallout = "none";
    el.tabIndex = 0;
    el.setAttribute("aria-roledescription", "sortable");
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", name(el));
    el.querySelectorAll("img").forEach((img) => (img.draggable = false));
    let first = 0;
    let from; // where its middle was when it was picked up, on the page
    let go = { x: 0, y: 0 };
    let ready_ = false; // a finger has been on it long enough
    let timer;

    const home = () => {
      const was = el.style.transform;
      el.style.transform = "none";
      const r = el.getBoundingClientRect();
      el.style.transform = was;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const draw = () => {
      const h = home();
      el.style.transform = `translate(${from.x + go.x - h.x}px, ${from.y + go.y - h.y}px) scale(1.04)`;
    };
    function follow() {
      const x = from.x + go.x;
      const y = from.y + go.y;
      // The place it's over, without the slides the others may still be in.
      const at = all().indexOf(el);
      const spots = all().map((o) => {
        const r = o.getBoundingClientRect();
        const s =
          o === el ? ["0", "0"] : getComputedStyle(o).translate.split(" ");
        const m =
          o === el
            ? home()
            : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        return {
          x: m.x - (parseFloat(s[0]) || 0),
          y: m.y - (parseFloat(s[1]) || 0),
          w: r.width,
          h: r.height,
        };
      });
      const to = spots.findIndex(
        (s) => Math.abs(s.x - x) < s.w * 0.4 && Math.abs(s.y - y) < s.h * 0.4,
      );
      if (to >= 0 && to !== at) put(el, to, el);
      draw();
    }
    const lift = () => {
      first = all().indexOf(el);
      el.toggleAttribute("data-lifted", true);
      el.style.position ||= "relative";
      el.style.zIndex = 1;
    };
    function drop(keep) {
      const r = el.getBoundingClientRect();
      if (!keep) put(el, first, el);
      el.style.transform = "";
      el.removeAttribute("data-lifted");
      const b = el.getBoundingClientRect();
      const x = r.left + r.width / 2 - b.left - b.width / 2;
      const y = r.top + r.height / 2 - b.top - b.height / 2;
      const fly = el.animate(
        { translate: [`${x}px ${y}px`, "0 0"], scale: [1.04, 1] },
        {
          duration: calm.matches ? 0 : 260,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        },
      );
      slides.set(el, fly);
      fly.onfinish = () => (el.style.zIndex = "");
      const at = all().indexOf(el);
      if (keep && at !== first) changed(all());
      return at;
    }

    let scroll = 0;
    let near = 0;
    const crawl = () => {
      scroll = 0;
      if (!near || !el.hasAttribute("data-lifted")) return;
      const was = scrollY;
      scrollBy(0, near);
      if (scrollY !== was) follow();
      scroll = requestAnimationFrame(crawl);
    };
    el.addEventListener("pointerdown", (e) => {
      ready_ = e.pointerType === "mouse";
      if (ready_) return;
      timer = setTimeout(() => {
        ready_ = true;
        el.style.scale = 1.04;
        navigator.vibrate?.(10);
      }, 280);
    });
    const over = () => {
      clearTimeout(timer);
      el.style.scale = "";
      ready_ = false;
    };
    for (const type of ["pointerup", "pointercancel"])
      el.addEventListener(type, over);
    // Before that moment it's scrolling, after it the page holds still.
    el.addEventListener(
      "touchmove",
      (e) => (ready_ ? e.preventDefault() : clearTimeout(timer)),
      {
        passive: false,
      },
    );
    el.addEventListener("contextmenu", (e) => ready_ && e.preventDefault());
    drag(el, {
      axis: "both",
      when: () => ready_,
      start() {
        el.style.scale = "";
        from = home();
        go = { x: 0, y: 0 };
        lift();
        return { x: 0, y: 0 };
      },
      move({ x, y, event }) {
        go = { x, y };
        follow();
        const p = event.clientY;
        near =
          p < 60
            ? (p - 60) / 4
            : p > innerHeight - 60
              ? (p - innerHeight + 60) / 4
              : 0;
        if (near && !scroll) scroll = requestAnimationFrame(crawl);
      },
      end({ cancelled }) {
        near = 0;
        drop(!cancelled);
      },
    });
    el.style.touchAction = "manipulation";

    let held = false;
    el.addEventListener("keydown", (e) => {
      if (e.target !== el) return;
      const at = all().indexOf(el);
      if (e.key === " ") {
        e.preventDefault();
        held = !held;
        if (held) {
          lift();
          say(
            `Picked up ${name(el)}, ${at + 1} of ${all().length}. The arrow keys move it, Space drops it, Escape cancels.`,
          );
        } else
          say(`Dropped ${name(el)} at ${drop(true) + 1} of ${all().length}.`);
        return;
      }
      if (held && e.key === "Escape") {
        held = false;
        drop(false);
        el.focus({ preventScroll: true });
        return say(`Put ${name(el)} back.`);
      }
      const r = grid.children[0].getBoundingClientRect();
      const columns = all().filter(
        (o) =>
          Math.abs(
            o.getBoundingClientRect().top -
              all()[0].getBoundingClientRect().top,
          ) <
          r.height / 2,
      ).length;
      const by = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -columns,
        ArrowDown: columns,
      }[e.key];
      const to = at + by;
      if (!by || to < 0 || to >= all().length) return;
      e.preventDefault();
      if (!held) return all()[to].focus();
      put(el, to, null);
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "nearest" });
      say(`${to + 1} of ${all().length}`);
    });
    el.addEventListener("blur", () =>
      requestAnimationFrame(() => {
        if (!held || document.activeElement === el) return;
        held = false;
        drop(true);
      }),
    );
  }
  all().forEach(attach);
  new MutationObserver(() => all().forEach(attach)).observe(grid, {
    childList: true,
  });
}
