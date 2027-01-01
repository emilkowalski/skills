/**
 * Opens `panel` from `trigger`: next to it, growing out of it, and inside the
 * window. Needs popups.css. The browser closes it on Escape and on a click
 * outside, and gives the focus back.
 *
 *   popup(button, panel);                 // a popover: anything can be in it
 *   popup(button, list, { menu: true });  // role="menu": arrows, Home, End, typing
 *
 * For a dialog use <dialog> with showModal() and the same CSS. It keeps the
 * focus inside and the page behind it out of reach.
 */
function popup(
  trigger,
  panel,
  { menu = false, gap = 6, align = "start" } = {},
) {
  panel.popover = "auto";
  // The browser's own link between the two, so a click on the trigger closes
  // it instead of closing and opening again. Also sets aria-expanded.
  trigger.popoverTargetElement = panel;
  trigger.setAttribute("aria-haspopup", menu ? "menu" : "dialog");

  const put = () => attach(trigger, panel, { gap, align });
  panel.addEventListener("beforetoggle", (e) => {
    if (e.newState === "open") requestAnimationFrame(put);
  });
  panel.addEventListener("toggle", (e) => {
    const on = e.newState === "open";
    for (const type of ["scroll", "resize"])
      window[on ? "addEventListener" : "removeEventListener"](type, put, true);
    if (on) put();
    if (on && menu) items()[0]?.focus({ preventScroll: true });
    // With the keyboard you go in right away, to what's chosen now.
    if (on && !menu && trigger.matches(":focus-visible"))
      (
        panel.querySelector(
          "[autofocus], [aria-pressed=true], [aria-checked=true]",
        ) ?? panel.querySelector("button, input, select, textarea, a[href]")
      )?.focus({ preventScroll: true });
    // The browser gives the focus back to who had it. With a mouse in Safari, or
    // in a toolbar that keeps the text selected, that can be nobody.
    if (!on && document.activeElement === document.body)
      trigger.focus({ preventScroll: true });
  });
  if (!menu) return arrows(trigger, panel);
  // Enter pressed twice chooses once. The second one would open it again.
  let chosen = -Infinity;
  trigger.addEventListener("click", (e) => {
    if (!e.detail && performance.now() - chosen < 400) e.preventDefault();
  });

  panel.setAttribute("role", "menu");
  const items = () => [
    ...panel.querySelectorAll('[role^="menuitem"]:not([aria-disabled="true"])'),
  ];
  for (const item of items()) item.tabIndex = -1;
  trigger.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    panel.showPopover({ source: trigger });
    if (e.key === "ArrowUp")
      requestAnimationFrame(() => items().at(-1)?.focus());
  });
  let typed = "";
  let forget;
  panel.addEventListener("keydown", (e) => {
    const all = items();
    const at = all.indexOf(document.activeElement);
    const to = {
      ArrowDown: all[(at + 1) % all.length],
      ArrowUp: all[(at - 1 + all.length) % all.length],
      Home: all[0],
      End: all.at(-1),
    }[e.key];
    if (to) {
      e.preventDefault();
      to.focus();
    } else if (e.key === "Tab") {
      panel.hidePopover();
    } else if (
      e.key.length === 1 &&
      /\S/.test(e.key) &&
      !e.metaKey &&
      !e.ctrlKey
    ) {
      clearTimeout(forget);
      forget = setTimeout(() => (typed = ""), 500);
      typed += e.key.toLowerCase();
      all
        .find((i) => i.textContent.trim().toLowerCase().startsWith(typed))
        ?.focus();
    }
  });
  panel.addEventListener("click", (e) => {
    if (!e.target.closest('[role^="menuitem"]')) return;
    chosen = performance.now();
    panel.hidePopover();
  });
}

/** The arrows go from one button to the next in a popover, like the colors in a
 *  palette. Also when the focus stayed in a text editor: with a palette open, the
 *  arrows and Enter aren't for the text. */
function arrows(trigger, panel) {
  const ways = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  const middle = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const key = (e) => {
    const on = document.activeElement;
    const inside = panel.contains(on);
    const way = ways[e.key];
    if (!way && (inside || e.key !== "Enter" || on === trigger)) return;
    if (inside && !on.matches("button, a")) return; // a field or a slider
    const all = [...panel.querySelectorAll("button:not(:disabled), a[href]")];
    if (!all.length || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (!inside)
      return (
        all.find((b) =>
          b.matches("[aria-pressed=true], [aria-checked=true]"),
        ) ?? all[0]
      ).focus();
    // The closest one that way. Off to the side counts for more.
    const [x, y] = middle(on);
    let best = null;
    let least = Infinity;
    for (const b of all) {
      const [bx, by] = middle(b);
      const ahead = (bx - x) * way[0] + (by - y) * way[1];
      const aside = Math.abs((bx - x) * way[1]) + Math.abs((by - y) * way[0]);
      if (ahead > 1 && ahead + aside * 3 < least) {
        best = b;
        least = ahead + aside * 3;
      }
    }
    best?.focus();
  };
  panel.addEventListener("toggle", (e) =>
    document[
      e.newState === "open" ? "addEventListener" : "removeEventListener"
    ]("keydown", key, true),
  );
}

/** Puts a panel under its trigger, or above it when there's no room. */
function attach(
  trigger,
  panel,
  { gap = 6, align = "start", side = "bottom" } = {},
) {
  const t = trigger.getBoundingClientRect();
  const w = panel.offsetWidth; // not the rect: it's scaled while it opens
  const h = panel.offsetHeight;
  const edge = 8;
  const below = innerHeight - t.bottom - gap - edge;
  const above = t.top - gap - edge;
  const up =
    side === "bottom"
      ? h > below && above > below
      : !(h > above && below > above);
  const want = {
    start: t.left,
    center: t.left + t.width / 2 - w / 2,
    end: t.right - w,
  }[align];
  const x = Math.max(edge, Math.min(want, innerWidth - w - edge));
  const y = up ? Math.max(edge, t.top - gap - h) : t.bottom + gap;
  panel.style.left = `${x}px`;
  panel.style.top = `${y}px`;
  panel.style.maxHeight = `${Math.max(above, below)}px`;
  // It grows out of the middle of what you pressed.
  panel.style.setProperty(
    "--origin",
    `${t.left + t.width / 2 - x}px ${up ? "100%" : "0%"}`,
  );
}

/**
 * Tooltips for everything with data-tip="Bold". The first one waits, so passing
 * by doesn't set it off. While you're looking around, the next ones are there
 * right away. None on touch, where nothing can hover. An icon button still
 * needs its own aria-label.
 */
function tooltips(root = document, { wait = 400 } = {}) {
  const tip = document.createElement("div");
  tip.className = "tooltip";
  tip.popover = "manual";
  tip.setAttribute("aria-hidden", "true"); // the button already has a name
  document.body.append(tip);
  let timer;
  let owner = null;
  let left = 0;

  const show = (el, now) => {
    clearTimeout(timer);
    const open = () => {
      owner = el;
      tip.textContent = el.dataset.tip;
      tip.toggleAttribute("data-instant", now);
      if (!tip.matches(":popover-open")) tip.showPopover();
      attach(el, tip, { align: "center", side: "top" });
    };
    if (now) open();
    else timer = setTimeout(open, wait);
  };
  const hide = () => {
    clearTimeout(timer);
    if (!owner) return;
    owner = null;
    left = performance.now();
    if (tip.matches(":popover-open")) tip.hidePopover();
  };

  root.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = e.target.closest("[data-tip]");
    if (el === owner) return;
    const warm = owner || performance.now() - left < 300;
    clearTimeout(timer);
    if (el) show(el, !!warm);
    else hide();
  });
  root.addEventListener("focusin", (e) => {
    const el = e.target.closest("[data-tip]");
    if (el?.matches(":focus-visible")) show(el, true);
  });
  root.addEventListener("focusout", hide);
  root.addEventListener("pointerdown", hide);
  addEventListener("scroll", hide, true);
  addEventListener("keydown", (e) => e.key === "Escape" && hide(), true);
}
