/**
 * Drag things into groups: guests to tables, files into folders, answers into boxes.
 * Needs drag.js and drop.css.
 *
 *   const d = drop(el, {
 *     items: ".guest",
 *     zones: ".table",                      // the list they come from is one of these too
 *     accepts: (item, zone) => seats(zone) > taken(zone) || "Table 2 is full",
 *     changed: ({ item, from, to }) => save(),
 *   });
 *   d.undo(); d.move(item, zone);
 *
 *   <div id="el">
 *     <section class="table" data-name="Table 1"> <h2>Table 1 <span data-count></span></h2>
 *       <div data-list> <button type="button" class="guest" data-name="Ana Ruiz">Ana</button> … </div>
 *
 * - An item goes into the [data-list] of the zone, or into the zone itself without one.
 *   Elements with data-count show how many are in there. Don't count them yourself.
 * - `accepts` gives true, or false, or a text that says why not. It's shown at the zone, and
 *   the item goes back.
 * - Without dragging: press an item, or Enter on it, and then the zone. Arrows go through the
 *   zones, Escape lets go. ⌘Z or Ctrl+Z undoes. `d.hint` says how, for this device.
 * - Make items a <button>. The one that's picked has data-picked, the zone under it data-over,
 *   one that's full data-no.
 */
function drop(
  el,
  { items, zones, accepts = () => true, changed = () => {} } = {},
) {
  const all = () => [...el.querySelectorAll(zones)];
  const name = (n) => n.dataset.name ?? n.textContent.trim();
  const listOf = (zone) => zone.querySelector("[data-list]") ?? zone;
  const zoneOf = (item) => item.closest(zones);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const ready = new WeakSet();
  const past = [];
  let picked = null;
  el.classList.add("drop");
  const status = document.createElement("div");
  status.className = "drop-status";
  status.setAttribute("role", "status");
  const why = document.createElement("div");
  why.className = "drop-why";
  why.popover = "manual";
  el.after(status, why);
  const say = (text) => (status.textContent = text);

  function count() {
    for (const zone of all()) {
      const n = zone.querySelectorAll(items).length;
      for (const c of zone.querySelectorAll("[data-count]")) c.textContent = n;
      zone.toggleAttribute("data-empty", !n);
    }
  }
  /** Does it, and everything that moves because of it slides there. */
  function slide(run, first) {
    const before = new Map(
      [...el.querySelectorAll(items)].map((i) => [
        i,
        i.getBoundingClientRect(),
      ]),
    );
    if (first) before.set(first.item, first.box);
    run();
    count();
    if (calm.matches) return;
    for (const [item, was] of before) {
      if (!item.isConnected) continue;
      const now = item.getBoundingClientRect();
      const x = was.left - now.left;
      const y = was.top - now.top;
      if (Math.abs(x) + Math.abs(y) < 1) continue;
      item.animate(
        [
          { translate: `${x}px ${y}px`, zIndex: 1 },
          { translate: "0 0", zIndex: 1 },
        ],
        { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    }
  }
  let away;
  function refuse(zone, reason) {
    const text =
      typeof reason === "string" ? reason : `${name(zone)} can’t take it`;
    why.textContent = text;
    say(text);
    why.showPopover();
    const r = zone.getBoundingClientRect();
    const left = r.left + r.width / 2 - why.offsetWidth / 2;
    why.style.left = `${Math.max(8, Math.min(document.documentElement.clientWidth - why.offsetWidth - 8, left))}px`;
    why.style.top = `${Math.max(8, Math.min(innerHeight - 48, r.top + 8))}px`;
    clearTimeout(away);
    away = setTimeout(() => why.hidePopover(), 2200);
  }
  function move(item, zone, first) {
    const from = zoneOf(item);
    const ok = zone === from || accepts(item, zone);
    if (ok !== true) {
      refuse(zone, ok);
      slide(() => {}, first);
      return false;
    }
    const next = item.nextElementSibling;
    if (zone === from) {
      slide(() => {}, first);
      return true;
    }
    slide(() => listOf(zone).append(item), first);
    past.push({ item, from, next });
    say(`${name(item)}: ${name(zone)}`);
    changed({ item, from, to: zone });
    return true;
  }
  function undo() {
    const last = past.pop();
    if (!last) return;
    const { item, from, next } = last;
    const to = zoneOf(item);
    slide(() => {
      const list = listOf(from);
      list.insertBefore(item, next?.parentElement === list ? next : null);
    });
    say(`${name(item)} is back in ${name(from)}`);
    changed({ item, from: to, to: from });
  }

  /* Pressing instead of dragging. */
  function pick(item) {
    picked?.removeAttribute("data-picked");
    picked?.setAttribute("aria-pressed", "false");
    picked = item;
    el.toggleAttribute("data-picking", !!item);
    over(null);
    if (!item) return;
    item.toggleAttribute("data-picked", true);
    item.setAttribute("aria-pressed", "true");
    say(`${name(item)} picked. Now choose where it goes.`);
  }
  let at = null;
  function over(zone, item = picked) {
    if (zone === at) return;
    for (const a of ["data-over", "data-no"]) at?.removeAttribute(a);
    at = zone;
    if (!zone) return;
    const ok = zone === zoneOf(item) || accepts(item, zone) === true;
    zone.toggleAttribute(ok ? "data-over" : "data-no", true);
  }

  function attach(item) {
    if (ready.has(item)) return;
    ready.add(item);
    item.classList.add("drop-item");
    item.setAttribute("aria-pressed", "false");
    if (item.localName !== "button") item.tabIndex = 0;
    let copy;
    let start;
    let frame = 0;
    let mouse;
    const find = () => {
      copy.style.visibility = "hidden";
      const under = document.elementFromPoint(mouse.x, mouse.y);
      copy.style.visibility = "";
      const zone = under?.closest(zones);
      over(zone && el.contains(zone) ? zone : null, item);
    };
    drag(item, {
      axis: "both",
      // A list that scrolls sideways still does.
      when: ({ dx, dy, type }) => {
        const list = item.parentElement;
        const scrolls = list.scrollWidth > list.clientWidth + 2;
        return type === "mouse" || !scrolls || Math.abs(dy) > Math.abs(dx);
      },
      start() {
        pick(null);
        const r = (start = item.getBoundingClientRect());
        copy = item.cloneNode(true);
        copy.removeAttribute("id");
        copy.classList.add("drop-copy");
        Object.assign(copy.style, {
          left: `${r.left}px`,
          top: `${r.top}px`,
          width: `${r.width}px`,
          height: `${r.height}px`,
        });
        document.body.append(copy);
        item.toggleAttribute("data-lifted", true);
        const crawl = () => {
          frame = requestAnimationFrame(crawl);
          if (!mouse) return;
          const edge = 56;
          const by =
            mouse.y < edge
              ? mouse.y - edge
              : mouse.y > innerHeight - edge
                ? mouse.y - innerHeight + edge
                : 0;
          if (!by) return;
          scrollBy({ top: by / 4, behavior: "instant" });
          find();
        };
        crawl();
      },
      move({ x, y, event }) {
        copy.style.translate = `${x}px ${y}px`;
        mouse = { x: event.clientX, y: event.clientY };
        find();
      },
      end({ cancelled }) {
        cancelAnimationFrame(frame);
        const zone = at;
        const box = copy.getBoundingClientRect();
        copy.remove();
        over(null);
        item.removeAttribute("data-lifted");
        const first = { item, box };
        if (cancelled || !zone) slide(() => {}, first);
        else move(item, zone, first);
      },
    });
    const list = item.parentElement;
    item.style.touchAction =
      list.scrollWidth > list.clientWidth + 2 ? "pan-x" : "none";
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      pick(picked === item ? null : item);
    });
  }
  el.addEventListener("click", (e) => {
    const zone = e.target.closest(zones);
    if (!picked || !zone) return;
    const item = picked;
    pick(null);
    move(item, zone);
  });
  el.addEventListener("pointermove", (e) => {
    if (picked && e.pointerType === "mouse") over(e.target.closest(zones));
  });
  document.addEventListener(
    "click",
    (e) => !el.contains(e.target) && pick(null),
  );
  el.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return undo();
    }
    const item = e.target.closest(items);
    if (item && item.localName !== "button" && /^(Enter| )$/.test(e.key)) {
      e.preventDefault();
      if (!picked) return pick(item);
    }
    if (!picked) return;
    const list = all();
    const now = list.indexOf(at ?? zoneOf(picked));
    const to = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      e.key
    ];
    if (to) {
      e.preventDefault();
      const zone = list[(now + to + list.length) % list.length];
      over(zone);
      zone.scrollIntoView({ block: "nearest", behavior: "instant" });
      const ok = zone.hasAttribute("data-over");
      say(`${name(zone)}${ok ? "" : ", full"}`);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      pick(null);
    } else if (/^(Enter| )$/.test(e.key) && at) {
      e.preventDefault();
      const mine = picked;
      const zone = at;
      pick(null);
      move(mine, zone);
      mine.focus({ preventScroll: true });
    }
  });

  const found = () => {
    el.querySelectorAll(items).forEach(attach);
    count();
  };
  found();
  // Only when items come or go. Its own counting changes no items.
  new MutationObserver((list) => {
    if (
      list.some((m) =>
        [...m.addedNodes, ...m.removedNodes].some(
          (n) => n.matches?.(items) || n.querySelector?.(items),
        ),
      )
    )
      found();
  }).observe(el, { childList: true, subtree: true });
  return {
    hint: matchMedia("(hover: none)").matches
      ? "Drag one over, or tap it and then where it goes"
      : "Drag one over, or click it and then where it goes",
    move,
    undo,
  };
}
