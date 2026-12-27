/**
 * Drag the items of a list into another order, with a finger, a mouse or the
 * keyboard. Needs drag.js and spring.js.
 *
 *   reorder(ul, {
 *     handle: ".grip",                       // a <button aria-label="Move Socks">
 *     changed: (items) => save(items.map((li) => li.dataset.id)),
 *   });
 *
 * - Without `handle` the whole row drags, and on a phone the list can't be
 *   scrolled from it. Use a handle for anything that scrolls.
 * - Keyboard: Space or Enter on the handle picks it up, arrows move it, Space
 *   drops it, Escape puts it back.
 * - The picked up item has data-lifted: give it a shadow and scale(1.02).
 * - `changed` is called once, when it's dropped somewhere else. Its second argument is the
 *   one they moved, for a message like "Moved Socks to 3".
 */
function reorder(list, { handle, changed = () => {} } = {}) {
  const rows = () => [...list.children].filter((el) => !el.hidden);
  const name = (li) =>
    li.dataset.name ?? li.textContent.trim().replace(/\s+/g, " ");
  const offsets = new WeakMap(); // each row's spring
  const ready = new WeakSet(); // handles that already work
  const shift = (li) => {
    let s = offsets.get(li);
    if (!s) {
      s = spring(0, (n) => (li.style.translate = n ? `0 ${n}px` : ""), {
        duration: 0.25,
      });
      offsets.set(li, s);
    }
    return s;
  };

  // Says what happened to people who can't see it.
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.style.cssText =
    "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
  list.after(status);

  /** Changes the order, and slides everyone who moved from where they were. */
  function put(li, index, except) {
    const all = rows();
    const before = new Map(
      all.map((el) => [el, el.getBoundingClientRect().top]),
    );
    const others = all.filter((el) => el !== li);
    list.insertBefore(li, others[index] ?? others.at(-1)?.nextSibling ?? null);
    for (const el of rows()) {
      if (el === except) continue;
      const s = shift(el);
      const now = s.grab();
      const moved = before.get(el) - (el.getBoundingClientRect().top - now);
      if (Math.abs(moved) < 0.5 && !now) continue;
      s.set(moved);
      s.to(0);
    }
  }

  function attach(li) {
    const grip = handle ? li.querySelector(handle) : li;
    if (!grip || ready.has(grip)) return;
    ready.add(grip);
    grip.style.cursor = "grab";
    let first; // where it was, to put it back
    let start = 0; // its top when it was picked up
    let y = 0; // how far the pointer went since
    let speed = 0;
    let frame = 0;
    const scroller = (() => {
      for (let el = list; el; el = el.parentElement)
        if (
          /auto|scroll/.test(getComputedStyle(el).overflowY) &&
          el.scrollHeight > el.clientHeight
        )
          return el;
      return document.scrollingElement;
    })();

    /** Puts it under the finger, then swaps it past whoever it covers half of,
     *  so dropping it right on top of the next one works.
     *  Everything is in window coordinates, so scrolling needs no extra care. */
    const follow = () => {
      const s = shift(li);
      const home = () => li.getBoundingClientRect().top - s.get();
      const height = li.offsetHeight;
      const all = rows();
      const at = all.indexOf(li);
      // Where a row belongs, without the slide it may still be in.
      const rest = (el) =>
        el.getBoundingClientRect().top - (offsets.get(el)?.get() ?? 0);
      // It resists past the ends of the list.
      const bottom = rest(all.at(-1)) + all.at(-1).offsetHeight - height;
      const top = rubber(start + y, rest(all[0]), bottom, 60);
      s.set(top - home());
      const over = (el) => rest(el) + el.offsetHeight / 2;
      let to = at;
      while (to > 0 && top < over(all[to - 1])) to--;
      while (to < all.length - 1 && top + height > over(all[to + 1])) to++;
      if (to === at) return;
      put(li, to, li);
      s.set(top - home());
    };

    const edge = (clientY) => {
      const box =
        scroller === document.scrollingElement
          ? { top: 0, bottom: innerHeight }
          : scroller.getBoundingClientRect();
      const near = 56;
      speed =
        clientY < box.top + near
          ? (clientY - box.top - near) / 4
          : clientY > box.bottom - near
            ? (clientY - box.bottom + near) / 4
            : 0;
      if (speed && !frame) frame = requestAnimationFrame(crawl);
    };
    const crawl = () => {
      frame = 0;
      if (!speed || !li.hasAttribute("data-lifted")) return;
      const was = scroller.scrollTop;
      scroller.scrollTop += Math.max(-14, Math.min(14, speed));
      if (scroller.scrollTop !== was) follow();
      frame = requestAnimationFrame(crawl);
    };

    const lift = () => {
      first = rows().indexOf(li);
      li.toggleAttribute("data-lifted", true);
      li.style.position ||= "relative";
      li.style.zIndex = 1;
    };
    const drop = (keep, velocity = 0) => {
      speed = 0;
      if (!keep) put(li, first, null);
      const s = shift(li);
      // Its speed counts on the way home. Away from there it would overshoot,
      // and the next press would find another row in its place.
      const home = velocity * s.get() < 0 ? velocity : 0;
      s.to(0, home).then((arrived) => arrived && (li.style.zIndex = ""));
      li.removeAttribute("data-lifted");
      const at = rows().indexOf(li);
      if (keep && at !== first) changed(rows(), li);
      return at;
    };

    drag(li, {
      axis: "y",
      handle: grip,
      // Nothing scrolls from a handle, so a drag that starts sideways counts too.
      any: () => !!handle,
      start() {
        lift();
        start = li.getBoundingClientRect().top;
        y = 0;
        grip.style.cursor = "grabbing";
        return { y: 0 };
      },
      move({ y: next, event }) {
        y = next;
        follow();
        edge(event.clientY);
      },
      end({ vy, cancelled }) {
        grip.style.cursor = "grab";
        drop(!cancelled, vy);
      },
    });
    // Up and down is ours on the handle, or the browser would scroll instead.
    grip.style.touchAction = "none";

    if (!grip.matches("button, [tabindex]")) grip.tabIndex = 0;
    let held = false;
    grip.addEventListener("keydown", (e) => {
      const all = rows();
      const at = all.indexOf(li);
      const say = (text) => (status.textContent = text);
      if (e.key === " " || e.key === "Enter") {
        if (e.target !== grip) return;
        e.preventDefault();
        held = !held;
        if (held) {
          lift();
          say(
            `Picked up ${name(li)}, ${at + 1} of ${all.length}. Arrow keys move it, Space drops it, Escape cancels.`,
          );
        } else
          say(`Dropped ${name(li)} at ${drop(true) + 1} of ${all.length}.`);
      } else if (held && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        const to = Math.max(
          0,
          Math.min(all.length - 1, at + (e.key === "ArrowUp" ? -1 : 1)),
        );
        if (to === at) return;
        put(li, to, null);
        grip.focus({ preventScroll: true });
        li.scrollIntoView({ block: "nearest" });
        say(`${to + 1} of ${all.length}`);
      } else if (held && e.key === "Escape") {
        held = false;
        drop(false);
        grip.focus({ preventScroll: true });
        say(`Put ${name(li)} back.`);
      }
    });
    grip.addEventListener("blur", () => {
      if (held && document.activeElement !== grip)
        requestAnimationFrame(() => {
          if (document.activeElement === grip || !held) return;
          held = false;
          drop(true);
        });
    });
  }

  rows().forEach(attach);
  // Rows added later work too.
  new MutationObserver(() => rows().forEach(attach)).observe(list, {
    childList: true,
  });
}
