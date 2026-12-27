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
    const spread = (on) => () => {
      const next = on || list.matches(":hover, :focus-within");
      if (next === open) return;
      open = next;
      layout();
    };
    list.addEventListener(
      "pointerenter",
      (e) => e.pointerType === "mouse" && spread(true)(),
    );
    list.addEventListener("pointerleave", () => setTimeout(spread(false)));
    list.addEventListener("focusin", spread(true));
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
      s.setProperty("--y", `${open ? -y : -Math.min(i, VISIBLE) * PEEK}px`);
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

  return function toast(text, options = {}) {
    let { time = 4000, action } = options;
    const el = document.createElement("li");
    el.className = "toast";
    const body = document.createElement("div");
    body.className = "toast-body";
    const label = document.createElement("span");
    label.textContent = text;
    body.append(label);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action.label;
      button.onclick = () => {
        action.run();
        t.close();
      };
      body.append(button);
    }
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
      update(next, more = {}) {
        label.textContent = next;
        if ("time" in more) {
          t.pause();
          rest = time = more.time;
        }
        t.height = body.offsetHeight;
        layout();
      },
      close() {
        if (!items.includes(t)) return;
        t.pause();
        const inside = el.contains(document.activeElement);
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
        1 - Math.min(1, Math.hypot(x, Math.max(0, y)) / 300),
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
        at(side ? x : 0, side ? 0 : rubber(y, 0, Infinity, 60));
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
              : aim(place.y, vy, [0, 90]);
        if (to) {
          el.style.setProperty(
            "--drag-x",
            side ? `${Math.sign(to) * far}px` : "0px",
          );
          el.style.setProperty("--drag-y", side ? "0px" : "160px");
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
  };
})();
const toast = toasts;
