/**
 * Press and hold for a menu, like on a message or a photo. A right click opens
 * it with a mouse, and so do Shift+F10 and the menu key. Needs press.css.
 *
 *   press(el, [
 *     { label: "Reply", run: () => … },
 *     { label: "Copy", run: () => … },
 *     { label: "Delete", run: () => …, danger: true },
 *   ]);
 *
 * Give it a function instead of a list to make the list when it opens. A finger
 * can slide from the press onto an item and let go there. Also put a visible "…"
 * button with the same actions on it: `press(el, list, { button })`.
 */
function press(el, list, { button, time = 420 } = {}) {
  const menu = document.createElement("div");
  menu.className = "press-menu";
  menu.setAttribute("role", "menu");
  menu.popover = "manual"; // "auto" would close when the finger lifts
  document.body.append(menu);
  el.classList.add("press");
  let timer;
  let from = null;
  let held = false; // the finger that opened it is still down

  function swallowClick(ms = 600) {
    const swallow = (c) => {
      c.preventDefault();
      c.stopPropagation();
    };
    addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", swallow, true), ms);
  }

  const items = () => [...menu.children];
  const light = (item) => {
    for (const i of items()) i.toggleAttribute("data-on", i === item);
  };
  function show(x, y, focus) {
    menu.replaceChildren(
      ...(typeof list === "function" ? list() : list).map((entry) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "menuitem");
        b.tabIndex = -1;
        b.textContent = entry.label;
        b.toggleAttribute("data-danger", !!entry.danger);
        b.onclick = () => {
          menu.hidePopover();
          entry.run();
        };
        return b;
      }),
    );
    menu.showPopover();
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const left = Math.max(8, Math.min(x, innerWidth - w - 8));
    const up = y + h > innerHeight - 8;
    menu.style.left = `${left}px`;
    menu.style.top = `${Math.max(8, up ? y - h : y)}px`;
    menu.style.transformOrigin = `${x - left}px ${up ? "100%" : "0"}`;
    if (focus) items()[0]?.focus({ preventScroll: true });
    else menu.focus({ preventScroll: true });
  }
  menu.tabIndex = -1;

  const stop = () => {
    clearTimeout(timer);
    el.removeAttribute("data-pressed");
  };
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !e.isPrimary) return;
    from = { x: e.clientX, y: e.clientY };
    el.toggleAttribute("data-pressed", true);
    timer = setTimeout(() => {
      held = true;
      el.removeAttribute("data-pressed");
      navigator.vibrate?.(10);
      show(from.x, from.y + 12);
    }, time);
  });
  addEventListener("pointermove", (e) => {
    if (!from || !e.isPrimary) return;
    const far = Math.hypot(e.clientX - from.x, e.clientY - from.y);
    if (!held && far > 8) stop();
    if (held)
      light(
        far > 8 &&
          document
            .elementFromPoint(e.clientX, e.clientY)
            ?.closest('.press-menu [role="menuitem"]'),
      );
  });
  // Scrolling starts before the menu does, never after.
  el.addEventListener("touchmove", (e) => held && e.preventDefault(), {
    passive: false,
  });
  const up = (e) => {
    if (!from || !e.isPrimary) return;
    from = null;
    stop();
    if (!held) return;
    held = false;
    const on = items().find((i) => i.hasAttribute("data-on"));
    if (e.type === "pointerup" && on) on.click();
    // The click that comes with lifting it isn't one on what's underneath.
    swallowClick(60);
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  const isOpen = () => menu.matches(":popover-open");
  // A press beside it closes it, and does nothing else.
  addEventListener(
    "pointerdown",
    (e) => {
      if (!isOpen() || held || menu.contains(e.target)) return;
      menu.hidePopover();
      if (button?.contains(e.target)) swallowClick();
    },
    true,
  );
  addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape" || !isOpen()) return;
      e.stopPropagation();
      e.preventDefault();
      menu.hidePopover();
    },
    true,
  );
  for (const type of ["scroll", "resize"])
    addEventListener(type, () => isOpen() && menu.hidePopover(), true);
  el.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    if (from || held) return; // Android sends one for the hold as well
    const r = el.getBoundingClientRect();
    const keys = e.button !== 2;
    show(keys ? r.left + 16 : e.clientX, keys ? r.top + 16 : e.clientY, keys);
  });
  button?.setAttribute("aria-haspopup", "menu");
  button?.addEventListener("click", (e) => {
    e.stopPropagation();
    const r = button.getBoundingClientRect();
    show(r.left, r.bottom + 6, e.detail === 0);
  });
  menu.addEventListener("keydown", (e) => {
    const all = items();
    const at = all.indexOf(document.activeElement);
    const to = {
      ArrowDown: all[(at + 1) % all.length],
      ArrowUp: all.at(at <= 0 ? -1 : at - 1),
      Home: all[0],
      End: all.at(-1),
    }[e.key];
    if (e.key === "Tab") menu.hidePopover();
    if (!to) return;
    e.preventDefault();
    to.focus();
  });
  menu.addEventListener("toggle", (e) => {
    if (e.newState !== "closed") return;
    if (
      menu.contains(document.activeElement) ||
      document.activeElement === document.body
    )
      (button ?? el).focus?.({ preventScroll: true });
  });
}
