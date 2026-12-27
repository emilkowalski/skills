/**
 * Toasts that stack, like Sonner's: the newest in front, the others peeking out
 * behind it. Point at them or focus one and they spread out and wait. Swipe one
 * down or to the side to get rid of it, or use its close button or Escape.
 * Needs drag.js, spring.js and toasts.css.
 *
 *   toast("Deploy finished");
 *   toast("Message archived", { action: { label: "Undo", run: restore } });
 *   const t = toast("Deploying…", { time: Infinity });
 *   t.update("Deployed", { time: 4000 });
 *   toast("Sorted as Business", { id: "undo", action });   // takes the place of the last "undo"
 *   toast.close("undo");
 *
 * Give toasts with an Undo an `id`, so there's one, and `many`, or the second of two quick
 * ones takes away the Undo of the first. With it, one Undo brings back all of them:
 *   toast(`${name} archived`, { id: "archive", many: (n) => `${n} archived`,
 *     action: { label: "Undo", run: () => putBack(item) } });
 * Close it when that is undone some other way. When buttons or a [data-clear] are where it would
 * come up and can't be scrolled away, it comes in at the top instead.
 *
 * From the keyboard: ⌘Z or Ctrl+Z presses its Undo, and it waits while somebody is on the
 * way to it with Tab.
 *
 * In React use Sonner instead.
 */
const toasts = (() => {
  const VISIBLE = 3;
  const GAP = 12;
  const PEEK = 14;
  let list; // the <ol>, made on first use
  let items = []; // the newest first
  let open = false;
  let dir = 1; // -1 when they come in at the top

  /** Is there something to press in the corner, that stays there? 2 is where people aim. */
  function taken(top) {
    const wide = Math.min(356, innerWidth - 32);
    const more =
      document.documentElement.scrollHeight - scrollY - innerHeight > 80;
    let most = 0;
    for (const x of [0.08, 0.3, 0.5, 0.7, 0.92])
      for (const y of [24, 44, 64]) {
        const hit = document
          .elementFromPoint(
            innerWidth - 16 - wide * x,
            top ? y : innerHeight - y,
          )
          ?.closest(
            "button, a, input, select, textarea, [tabindex='0'], [data-clear]",
          );
        if (!hit || hit.offsetHeight > innerHeight / 2) continue;
        if (hit.matches("[data-clear]")) return 2;
        if (!more || top) most = 1;
        for (let n = hit; n; n = n.parentElement)
          if (/fixed|sticky/.test(getComputedStyle(n).position)) most = 1;
      }
    return most;
  }

  function box() {
    if (list) return list;
    list = document.createElement("ol");
    list.className = "toasts";
    list.tabIndex = -1;
    // Read out when one comes in, without taking the focus.
    list.setAttribute("role", "region");
    list.setAttribute("aria-label", "Notifications");
    list.setAttribute("aria-live", "polite");
    document.body.append(list);
    const mouse = matchMedia("(hover: hover)"); // a tap leaves :hover on
    // A tap on Undo isn't asking to see the others. A tap on a toast is.
    const looking = () =>
      document.activeElement === list ||
      !!list.querySelector(":focus-visible") ||
      (mouse.matches && list.matches(":hover"));
    const spread = (on) => () => {
      const next = on || looking();
      if (next === open) return;
      open = next;
      layout();
    };
    list.addEventListener(
      "pointerenter",
      (e) => e.pointerType === "mouse" && spread(true)(),
    );
    list.addEventListener("pointerleave", () => setTimeout(spread(false)));
    list.addEventListener("focusin", spread(false));
    list.addEventListener("focusout", () => setTimeout(spread(false)));
    list.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      (items.find((t) => t.el.contains(e.target)) ?? items[0])?.close();
    });
    // On a phone nothing is left by moving away, so a tap elsewhere closes it.
    document.addEventListener("pointerdown", (e) => {
      if (list.contains(e.target)) return;
      if (list.contains(document.activeElement)) document.activeElement.blur();
    });
    addEventListener("keydown", (e) => {
      // Tab through a long list takes a while: whoever does that gets the time.
      if (e.key === "Tab") items[0]?.wait();
      if (e.key.toLowerCase() !== "z" || e.shiftKey || e.defaultPrevented)
        return;
      if (!(e.metaKey || e.ctrlKey)) return;
      if (
        e.target.closest?.(
          "input:not([type=checkbox], [type=radio]), textarea, [contenteditable]",
        )
      )
        return;
      if (items[0]?.undo()) e.preventDefault();
    });
    // A hidden tab doesn't count: nobody saw it.
    document.addEventListener("visibilitychange", () => clocks());
    return list;
  }

  /** Only the one in front is read, so only its time runs. The ones behind it
   *  wait, and then get at least two seconds of their own. */
  const clocks = () =>
    items.forEach((t, i) =>
      i || open || document.hidden ? t.pause() : t.resume(),
    );

  /** Every toast's place follows from its position in the stack. CSS does the
   *  moving, so a new one arriving just gives the others a new target. */
  function layout() {
    let y = 0;
    const front = items[0]?.el.offsetHeight ?? 0;
    // Spread out it leaves most of a phone free. The rest waits its turn.
    let room = innerHeight * 0.4;
    let more = true;
    items.forEach((t, i) => {
      const s = t.el.style;
      room -= t.height + GAP;
      if (room < 0 && i > 0) more = false;
      const shown = open ? more : i < VISIBLE;
      s.setProperty(
        "--y",
        `${(open ? -y : -Math.min(i, VISIBLE) * PEEK) * dir}px`,
      );
      s.setProperty("--scale", open ? 1 : 1 - i * 0.05);
      s.setProperty(
        "--height",
        open || i === 0 ? `${t.height}px` : `${front}px`,
      );
      s.zIndex = items.length - i;
      t.el.toggleAttribute("data-behind", !open && i > 0);
      t.el.toggleAttribute("data-hidden", !shown);
      t.el.inert = !shown || (!open && i > 0);
      if (shown) y += t.height + GAP;
    });
    clocks();
    // One area to point at, so it doesn't close in the gaps between them.
    list.style.height = `${open ? y - GAP : front}px`;
  }

  function toast(text, options = {}) {
    let { time = 4000, action, id, many } = options;
    const same = id !== undefined && items.find((t) => t.id === id);
    if (same && many && action && same.runs.length) {
      // The newest is undone first, so everything finds its old place.
      const runs = [action.run, ...same.runs];
      same.update(many(runs.length), {
        time,
        action: { ...action, run: () => runs.forEach((run) => run()) },
      });
      same.runs = runs;
      return same;
    }
    if (same) {
      same.runs = many && action ? [action.run] : [];
      return same.update(text, { time, action });
    }
    const el = document.createElement("li");
    el.className = "toast";
    const body = document.createElement("div");
    body.className = "toast-body";
    const label = document.createElement("span");
    label.textContent = text;
    const button = document.createElement("button");
    button.type = "button";
    button.onclick = () => {
      const { run } = action;
      t.close();
      run();
    };
    const offer = () => {
      button.hidden = !action;
      button.textContent = action?.label ?? "";
    };
    offer();
    body.append(label, button);
    const x = document.createElement("button");
    x.type = "button";
    x.className = "toast-close";
    x.setAttribute("aria-label", "Dismiss");
    x.innerHTML =
      '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    x.onclick = () => t.close();
    body.append(x);
    el.append(body);

    let timer;
    let since = 0;
    let rest = time;
    const t = {
      el,
      id,
      runs: many && action ? [action.run] : [],
      height: 0,
      pause() {
        if (!timer) return;
        clearTimeout(timer);
        timer = 0;
        rest -= performance.now() - since;
      },
      resume() {
        if (timer || rest === Infinity || !items.includes(t)) return;
        since = performance.now();
        timer = setTimeout(
          () => t.close(),
          Math.max(rest, Math.min(time, 2000)),
        );
      },
      /** At least four seconds more, for a toast with something to press. */
      wait() {
        if (!action || rest === Infinity) return;
        const running = !!timer;
        t.pause();
        rest = Math.max(rest, 4000);
        if (running) t.resume();
      },
      undo() {
        if (!action || !/undo/i.test(action.label)) return false;
        button.click();
        return true;
      },
      update(next, more = {}) {
        label.textContent = next;
        if ("action" in more) {
          action = more.action;
          offer();
        }
        if ("time" in more) {
          t.pause();
          rest = time = more.time;
        }
        t.height = body.offsetHeight;
        layout();
        return t;
      },
      close() {
        if (!items.includes(t)) return;
        t.pause();
        const inside = !!el.querySelector(":focus-visible");
        items = items.filter((o) => o !== t);
        if (inside) {
          const other = items[0]?.el;
          if (other) other.inert = false;
          (other?.querySelector("button") ?? list).focus({
            preventScroll: true,
          });
        }
        el.toggleAttribute("data-leaving", true);
        el.inert = true;
        layout();
        const gone = () => el.remove();
        el.addEventListener("transitionend", (e) => e.target === el && gone());
        setTimeout(gone, 600);
      },
    };

    if (!items.length) {
      dir = taken(false) > taken(true) ? -1 : 1;
      box().toggleAttribute("data-top", dir < 0);
    }
    items.unshift(t);
    box().prepend(el);
    t.height = body.offsetHeight;
    layout();

    // It leaves the way it came, or to either side.
    const place = { x: 0, y: 0 };
    const at = (x, y) => {
      place.x = x;
      place.y = y;
      el.style.setProperty("--drag-x", `${x}px`);
      el.style.setProperty("--drag-y", `${y}px`);
      el.style.setProperty(
        "--fade",
        1 - Math.min(1, Math.hypot(x, Math.max(0, y * dir)) / 300),
      );
    };
    const back = spring(1, (n) => n !== 1 && at(from.x * n, from.y * n));
    const from = { x: 0, y: 0 };
    drag(el, {
      start() {
        back.grab();
        t.pause();
        el.toggleAttribute("data-dragging", true);
        return { ...place };
      },
      move({ x, y, dx, dy }) {
        // One direction at a time: whichever it went first.
        const side = Math.abs(dx) > Math.abs(dy);
        at(side ? x : 0, side ? 0 : rubber(y * dir, 0, Infinity, 60) * dir);
      },
      end({ vx, vy, back: returning, cancelled }) {
        el.removeAttribute("data-dragging");
        const side = Math.abs(place.x) > Math.abs(place.y);
        const far = innerWidth;
        const wide = el.offsetWidth * 0.9; // so past its middle is enough
        const to =
          cancelled || returning
            ? 0
            : side
              ? aim(place.x, vx, [-wide, 0, wide])
              : aim(place.y * dir, vy * dir, [0, 90]);
        if (to) {
          el.style.setProperty(
            "--drag-x",
            side ? `${Math.sign(to) * far}px` : "0px",
          );
          el.style.setProperty("--drag-y", side ? "0px" : `${160 * dir}px`);
          return t.close();
        }
        from.x = place.x;
        from.y = place.y;
        back.set(1);
        back.to(0).then((arrived) => arrived && at(0, 0));
        clocks();
      },
    });
    return t;
  }
  toast.close = (id) =>
    items
      .filter((t) => id === undefined || t.id === id)
      .forEach((t) => t.close());
  return toast;
})();
const toast = toasts;
