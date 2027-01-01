/**
 * Select several things by dragging a box over them, like files in Finder. Click
 * picks one, ⌘ or Ctrl adds one, Shift takes everything in between. Needs lasso.css.
 *
 *   const l = lasso(area, { items: ".file", changed: (elements) => … });
 *   l.clear(); l.selected();
 *
 *   <div id="area" role="listbox" aria-label="Files"> <div class="file" data-name="Notes"> … </div> … </div>
 *
 * Selected ones have aria-selected="true": style that. A double click, or Enter,
 * calls `open(element)`. The box can start anywhere, also on one of them. A finger taps to
 * add or take away, and holds for a moment and then drags for a box, so the page still
 * scrolls. If nothing has to scroll there, `touch: "drag"` starts it right away. `l.hint`
 * says how it works, for a mouse or a finger: show that one.
 * Keys: arrows, with Shift to extend, Space, ⌘A or Ctrl+A, Escape. Put what you can
 * do with them, and how many there are, in a bar that shows when it isn't empty, fixed at
 * the bottom of the screen, so it's there however far down the list they are.
 */
function lasso(
  area,
  {
    items = ":scope > *",
    changed = () => {},
    open = () => {},
    touch = "hold",
  } = {},
) {
  const all = () =>
    [...area.querySelectorAll(items)].filter((el) => el.checkVisibility());
  let on = new Set();
  let anchor = null; // where Shift counts from
  let focus = null;
  area.classList.add("lasso");
  area.setAttribute("role", "listbox");
  area.setAttribute("aria-multiselectable", "true");

  function paint(next, tell = true) {
    const same = next.size === on.size && [...next].every((el) => on.has(el));
    on = next;
    for (const el of all()) {
      el.setAttribute("role", "option");
      el.setAttribute("aria-selected", on.has(el));
      el.tabIndex = el === (focus ?? all()[0]) ? 0 : -1;
    }
    if (tell && !same) changed([...on]);
  }
  const between = (a, b) => {
    const list = all();
    const [i, j] = [list.indexOf(a), list.indexOf(b)].sort((x, y) => x - y);
    return list.slice(Math.max(0, i), j + 1);
  };
  function pick(el, { shift, add }) {
    focus = el;
    if (shift && anchor?.isConnected)
      paint(new Set([...(add ? on : []), ...between(anchor, el)]));
    else if (add) {
      const next = new Set(on);
      next.has(el) ? next.delete(el) : next.add(el);
      anchor = el;
      paint(next);
    } else {
      anchor = el;
      paint(new Set([el]));
    }
  }

  let box = null;
  let boxed = 0; // when the last box was let go
  let sure = false; // a finger that held long enough, or a mouse
  if (touch === "drag") area.style.touchAction = "none";
  area.addEventListener(
    "touchmove",
    (e) => sure && e.cancelable && e.preventDefault(),
    { passive: false },
  );
  // Holding is for the box here, not for the menu of the browser.
  area.addEventListener(
    "contextmenu",
    (e) => kind !== "mouse" && e.preventDefault(),
  );
  area.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const hit = e.target.closest(items);
    const own = hit && area.contains(hit);
    // An item may be a button itself, but not a button inside it.
    const inner = e.target.closest("button, a, input, select");
    if (inner && inner !== hit) return;
    const finger = e.pointerType !== "mouse";
    sure = !finger || touch === "drag";
    const wait =
      !sure &&
      setTimeout(() => {
        sure = true;
        navigator.vibrate?.(10);
        area.toggleAttribute("data-ready", true);
      }, 320);
    const add = finger || e.shiftKey || e.metaKey || e.ctrlKey;
    const before = add ? new Set(on) : new Set();
    // From here on in the content of the area, so scrolling along works.
    const at = (m) => {
      const r = area.getBoundingClientRect();
      return {
        x: m.x - r.left + area.scrollLeft,
        y: m.y - r.top + area.scrollTop,
      };
    };
    const first = at({ x: e.clientX, y: e.clientY });
    let mouse = { x: e.clientX, y: e.clientY };
    let frame = 0;
    if (!finger) e.preventDefault();
    const follow = () => {
      const now = at(mouse);
      if (!box) {
        const far = Math.hypot(now.x - first.x, now.y - first.y);
        if (!sure) return void (far > 8 && up()); // it's scrolling
        if (far < (finger ? 8 : 4)) return;
        area.setPointerCapture(e.pointerId);
        box = document.createElement("div");
        box.className = "lasso-box";
        area.append(box);
        frame = requestAnimationFrame(crawl);
      }
      const l = Math.max(0, Math.min(first.x, now.x));
      const t = Math.max(0, Math.min(first.y, now.y));
      const w = Math.min(area.scrollWidth, Math.max(first.x, now.x)) - l;
      const h = Math.min(area.scrollHeight, Math.max(first.y, now.y)) - t;
      Object.assign(box.style, {
        left: `${l}px`,
        top: `${t}px`,
        width: `${w}px`,
        height: `${h}px`,
      });
      const b = box.getBoundingClientRect();
      const next = new Set(before);
      for (const el of all()) {
        const r = el.getBoundingClientRect();
        if (
          r.left < b.right &&
          r.right > b.left &&
          r.top < b.bottom &&
          r.bottom > b.top
        )
          before.has(el) && !finger ? next.delete(el) : next.add(el);
      }
      paint(next);
    };
    const crawl = () => {
      frame = requestAnimationFrame(crawl);
      const r = area.getBoundingClientRect();
      const by =
        mouse.y < r.top + 24
          ? mouse.y - r.top - 24
          : mouse.y > r.bottom - 24
            ? mouse.y - r.bottom + 24
            : 0;
      if (!by) return;
      const was = area.scrollTop;
      area.scrollTop += Math.max(-14, Math.min(14, by / 3));
      if (was !== area.scrollTop) follow();
    };
    const move = (m) => {
      if (m.pointerId !== e.pointerId) return;
      mouse = { x: m.clientX, y: m.clientY };
      follow();
    };
    const up = () => {
      cancelAnimationFrame(frame);
      clearTimeout(wait);
      area.removeAttribute("data-ready");
      if (!box && !own && !finger) paint(before); // a click beside everything
      if (box) {
        boxed = performance.now();
        // The keys work from here on, Escape too.
        const el = on.has(focus) ? focus : ([...on][0] ?? all()[0]);
        if (el) {
          focus = el;
          for (const one of all()) one.tabIndex = one === el ? 0 : -1;
          el.focus({ preventScroll: true });
        }
      }
      box?.remove();
      box = null;
      sure = false;
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("keydown", key, true);
    };
    const key = (k) => {
      if (k.key !== "Escape") return;
      k.stopPropagation();
      paint(before);
      up();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("keydown", key, true);
  });
  let kind = "mouse";
  area.addEventListener("pointerdown", (e) => (kind = e.pointerType), true);
  area.addEventListener("click", (e) => {
    const el = e.target.closest(items);
    const inner = e.target.closest("button, a, input, select");
    if (!el || !area.contains(el) || (inner && inner !== el)) return;
    // The click that comes with letting go of a box isn't one on what's there.
    if (performance.now() - boxed < 60) return;
    pick(el, {
      shift: e.shiftKey,
      add: e.metaKey || e.ctrlKey || kind !== "mouse",
    });
    el.focus({ preventScroll: true });
  });
  area.addEventListener("dblclick", (e) => {
    const el = e.target.closest(items);
    if (el && kind === "mouse") open(el);
  });
  area.addEventListener("keydown", (e) => {
    const list = all();
    const at = list.indexOf(document.activeElement);
    if (e.key.toLowerCase() === "a" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      return paint(new Set(list));
    }
    if (e.key === "Escape") return paint(new Set());
    if (at < 0) return;
    if (e.key === "Enter") return open(list[at]);
    if (e.key === " ") {
      e.preventDefault();
      return pick(list[at], { add: true });
    }
    const line = list.filter(
      (el) =>
        Math.abs(
          el.getBoundingClientRect().top - list[0].getBoundingClientRect().top,
        ) < 4,
    ).length;
    const by = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -line,
      ArrowDown: line,
    }[e.key];
    const to =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? list.length - 1
          : at + (by ?? NaN);
    if (!list[to]) return;
    e.preventDefault();
    pick(list[to], { shift: e.shiftKey });
    list[to].focus({ preventScroll: true });
    list[to].scrollIntoView({ block: "nearest" });
  });
  new MutationObserver((m) => {
    if (
      m.some((r) =>
        [...r.addedNodes, ...r.removedNodes].some(
          (n) => n !== box && !n.classList?.contains("lasso-box"),
        ),
      )
    )
      paint(new Set([...on].filter((el) => el.isConnected)));
  }).observe(area, { childList: true, subtree: true });
  paint(on, false);
  return {
    hint: !matchMedia("(hover: none)").matches
      ? "Drag a box around them, or click one"
      : touch === "drag"
        ? "Drag across them, or tap one"
        : "Hold one and drag across the others, or tap them",
    clear: () => paint(new Set()),
    selected: () => [...on],
    set: (list) => paint(new Set(list)),
  };
}
