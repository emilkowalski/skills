/**
 * A drawer from the side: a menu, a cart, filters. Opens with a button, or a
 * swipe from the edge of the screen on a phone, and is thrown shut. Needs
 * drag.js, spring.js and drawer.css.
 *
 *   const d = drawer(el, { side: "left" });
 *   menuButton.onclick = () => d.open();
 *
 *   <dialog class="drawer" aria-label="Menu">
 *     <button type="button" data-close aria-label="Close">…</button> … </dialog>
 *
 * It's a <dialog>, so the focus stays inside and Escape closes it. Everything in
 * it with data-close closes it too. The content scrolls up and down.
 */
function drawer(el, { side = "left", edge = true, closed = () => {} } = {}) {
  const way = side === "left" ? -1 : 1;
  const width = () => el.offsetWidth;
  let isOpen = false;
  el.dataset.side = side;

  // 0 is open, 1 is gone.
  const x = spring(
    1,
    (n) => {
      el.style.transform = `translateX(${n * way * 100}%)`;
      el.style.setProperty("--shade", 1 - Math.max(0, Math.min(1, n)));
    },
    { duration: 0.35 },
  );
  function show() {
    if (el.open) return;
    el.showModal();
  }
  function open(velocity = 0) {
    show();
    isOpen = true;
    x.to(0, velocity);
  }
  async function close(velocity = 0) {
    if (!el.open) return;
    isOpen = false;
    if ((await x.to(1, velocity)) && !isOpen) {
      el.close();
      closed();
    }
  }
  const drags = {
    axis: "x",
    start: () => ({ x: x.grab() * way * width() }),
    move({ x: n }) {
      const share = (n * way) / width();
      x.set(share < 0 ? rubber(share, 0, 1, 0.15) : Math.min(1, share));
    },
    end({ vx, back, cancelled }) {
      const v = (vx * way) / width();
      const to = cancelled
        ? Number(!isOpen)
        : aim(x.get(), v, [0, 1], { flick: 400 / width() });
      if (to || (isOpen && !back && v > 1)) close(v);
      else open(v);
    },
  };
  drag(el, drags);
  el.addEventListener("click", (e) => {
    const r = el.getBoundingClientRect();
    const out = e.clientX < r.left || e.clientX > r.right;
    if (
      e.target.closest("[data-close]") ||
      (e.target === el && e.detail && out)
    )
      close();
  });
  el.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });

  if (edge) {
    // A strip along the edge that pulls it out. For fingers only.
    const strip = document.createElement("div");
    strip.className = "drawer-edge";
    strip.dataset.side = side;
    document.body.append(strip);
    drag(strip, {
      ...drags,
      when: ({ dx }) => dx * way < 0,
      start() {
        show();
        x.grab();
        return { x: x.get() * way * width() };
      },
    });
  }
  return { open: () => open(), close: () => close(), isOpen: () => isOpen };
}
