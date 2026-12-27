/**
 * A sheet that comes up from the bottom, stops at one or more heights, and can
 * be thrown between them or away. Needs drag.js and spring.js.
 *
 *   const s = sheet(el, { stops: [0.3, 0.95] });      // shares of the window
 *   s.open(); s.open(1); s.close();
 *   sheet(el, { stops: ["auto"], modal: true })        // as tall as its content
 *   sheet(el, { stops: [".peek", 0.95] })             // down to the end of .peek, whatever its height
 *   sheet(el, { stops: [120, 0.95], closable: false }) // px works too; always peeks
 *   { closed: () => …, moved: (share) => … }           // share: 0 gone, 1 full height
 *
 *   <section class="sheet" aria-label="Filters">
 *     <div class="sheet-grip"></div>
 *     <div class="sheet-scroll"> … </div>
 *   </section>
 *
 * Give it a visible Close button at the top, unless it always peeks.
 *
 * Below its full height the whole sheet drags. At full height the content
 * scrolls, and pulling it down from the top drags the sheet again.
 */
function sheet(
  el,
  {
    stops = [0.5, 0.95],
    modal = false,
    closable = true,
    closed = () => {},
    moved = () => {},
  } = {},
) {
  const scroller = el.querySelector(".sheet-scroll") ?? el;
  const grip = el.querySelector(".sheet-grip");
  let shade = null;
  let isOpen = false;
  let before = null; // who had the focus
  let at = 0; // the stop it's on

  /** The stops as distances from fully up, the highest one first. */
  const full = () => el.offsetHeight;
  const tall = (s) => {
    if (typeof s === "string" && s !== "auto") {
      const end = el.querySelector(s).getBoundingClientRect().bottom;
      const start = el.getBoundingClientRect().top;
      return Math.min(full(), end - start + scroller.scrollTop + 20);
    }
    return s === "auto"
      ? full()
      : s <= 1
        ? Math.min(full(), s * innerHeight)
        : Math.min(full(), s);
  };
  const spots = () => stops.map((s) => full() - tall(s));
  const top = () => Math.min(...spots());
  /** What comes after `.peek` shows as it goes up, so no half line sticks out. */
  const peek = stops.find((s) => typeof s === "string" && s !== "auto");
  function hide(n) {
    if (!peek) return;
    const low = full() - tall(peek);
    if (low <= top() + 1) return;
    const share = Math.max(0, Math.min(1, (low - n) / 48));
    let part = el.querySelector(peek);
    while ((part = part.nextElementSibling)) part.style.opacity = share;
  }

  // Never taller than its highest stop, or the end of the content stays off the screen.
  if (!stops.includes("auto")) {
    const most = stops.filter((s) => typeof s === "number");
    const css = most.map((s) => (s <= 1 ? `${s * 100}dvh` : `${s}px`));
    if (most.length)
      el.style.maxHeight = `min(100dvh - 24px, max(${css.join(", ")}))`;
  }

  el.style.visibility = "hidden";
  el.inert = true;
  const y = spring(
    10_000,
    (n) => {
      el.style.transform = `translateY(${n}px)`;
      const share = Math.max(0, Math.min(1, 1 - n / full()));
      if (shade) shade.style.opacity = share;
      hide(n);
      moved(share);
    },
    { duration: 0.4 },
  );

  /** Only at the top does the content scroll. */
  const settle = () => {
    const up = isOpen && Math.abs(y.get() - top()) < 1;
    scroller.style.overflowY = up ? "auto" : "hidden";
    // Fingers may scroll it up. Pulling down from its start is ours.
    scroller.style.touchAction = up
      ? scroller.scrollTop > 0
        ? "pan-y"
        : "pan-down"
      : "none";
  };
  scroller.style.overscrollBehavior = "contain";
  scroller.addEventListener("scroll", settle, { passive: true });

  async function go(to, velocity) {
    // Lower down it shows its start again, with the title.
    if (isOpen && to - top() > 1 && scroller.scrollTop > 0)
      scroller.scrollTo({
        top: 0,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    const arrived = await y.to(to, velocity);
    if (arrived) settle();
    return arrived;
  }

  function open(index = 0, velocity) {
    const fresh = !isOpen;
    isOpen = true;
    at = index;
    el.style.visibility = "";
    el.inert = false;
    if (fresh) {
      if (y.get() > full()) y.set(full());
      scroller.scrollTop = 0;
      if (modal) {
        before = document.activeElement;
        shade ??= Object.assign(document.createElement("div"), {
          className: "sheet-shade",
        });
        shade.onclick = () => close();
        el.before(shade);
        // The page behind it can't be reached or scrolled.
        for (const other of el.parentElement.children)
          if (other !== el && other !== shade && !other.inert) {
            other.inert = true;
            other.dataset.behind = "";
          }
        document.documentElement.style.overflow = "hidden";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-modal", "true");
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
      }
    }
    settle();
    return go(spots()[index], velocity);
  }

  async function close(velocity) {
    if (!isOpen) return;
    isOpen = false;
    el.inert = true;
    if (modal) {
      for (const other of document.querySelectorAll("[data-behind]")) {
        other.inert = false;
        delete other.dataset.behind;
      }
      document.documentElement.style.overflow = "";
      before?.focus?.({ preventScroll: true });
    }
    closed();
    if ((await go(full(), velocity)) && !isOpen) {
      el.style.visibility = "hidden";
      shade?.remove();
    }
  }

  drag(el, {
    axis: "y",
    // At the top, only a downward pull from the start of the content is ours.
    when: ({ dy, target }) =>
      grip?.contains(target) ||
      !scroller.contains(target) ||
      y.get() - top() > 1 ||
      (dy > 0 && scroller.scrollTop <= 0),
    start: () => ({ y: y.grab() }),
    move: ({ y: next }) => y.set(rubber(next, top(), full(), 160)),
    end({ y: now, vy, cancelled }) {
      const all = closable ? [...spots(), full()] : spots();
      const to = cancelled ? spots()[at] : aim(now, vy, all);
      if (closable && to === full()) return close(vy);
      at = spots().indexOf(to);
      go(to, vy);
    },
  });
  if (scroller !== el) settle();

  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen && closable && !e.defaultPrevented)
      close();
  });
  // Tab got to something that's still below the window: up it comes.
  scroller.addEventListener("focusin", (e) => {
    if (!isOpen || e.target.getBoundingClientRect().bottom <= innerHeight)
      return;
    const highest = spots().indexOf(top());
    if (at !== highest) open(highest);
  });
  // The grip is a button for people who can't drag.
  if (grip) {
    grip.tabIndex = 0;
    grip.setAttribute("role", "button");
    grip.setAttribute("aria-label", "Resize or close");
    const step = (by) => {
      const order = spots()
        .map((s, i) => [s, i])
        .sort((a, b) => b[0] - a[0])
        .map(([, i]) => i); // lowest first
      const next = order.indexOf(at) + by;
      if (next < 0) return closable && close();
      open(order[Math.min(next, order.length - 1)]);
    };
    grip.addEventListener("keydown", (e) => {
      const press = highest() ? -1 : 1; // up, and then down again
      const by = { ArrowUp: 1, ArrowDown: -1, Enter: press, " ": press }[e.key];
      if (!by) return;
      e.preventDefault();
      step(by);
    });
    const highest = () => Math.abs(spots()[at] - top()) < 1;
    grip.addEventListener("click", () => step(highest() ? -1 : 1));
  }

  addEventListener("resize", () => isOpen && y.set(spots()[at]));
  return { open, close, isOpen: () => isOpen };
}
