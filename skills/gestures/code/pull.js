/**
 * Pull down at the top of a list to refresh it. Needs drag.js and spring.js.
 *
 *   pull(list, { refresh: async () => { … } });
 *
 * `list` is the element that scrolls, or document.documentElement. The spinner
 * is made for you, with class="pull", and turns with the finger. It also has
 * data-ready once letting go will refresh, and data-busy while it does. Always
 * keep a normal refresh button too, that calls the `refresh()` this returns, and
 * don't write "Pull down to refresh" above the list: it's wrong while it refreshes.
 */
function pull(list, { refresh, reach = 72 } = {}) {
  const page = list === document.documentElement;
  const content = page ? document.body : list;
  const spinner = document.createElement("div");
  spinner.className = "pull";
  spinner.setAttribute("aria-hidden", "true");
  spinner.innerHTML =
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9" pathLength="100" stroke-dasharray="0 100"/></svg>';
  const ring = spinner.querySelector("circle");
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.style.cssText =
    "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
  content.prepend(spinner, status);
  let busy = false;
  let idle = true; // it wasn't refreshing when this pull began

  // The browser's own pull to refresh would come on top of this one.
  list.style.overscrollBehaviorY = "contain";
  // At the top, up is scrolling and down is ours. Anywhere else both scroll.
  const allow = () =>
    (list.style.touchAction = list.scrollTop > 0 ? "pan-y" : "pan-down");
  (page ? window : list).addEventListener("scroll", allow, { passive: true });

  const y = spring(0, (n) => {
    const share = Math.min(1, n / reach);
    spinner.style.height = `${Math.max(0, n)}px`;
    spinner.style.opacity = share;
    if (busy) return;
    ring.setAttribute("stroke-dasharray", `${share * 80} 100`);
    spinner.firstChild.style.rotate = `${share * 270}deg`;
    spinner.toggleAttribute("data-ready", n >= reach);
  });

  async function run(velocity) {
    if (busy) return;
    busy = true;
    spinner.toggleAttribute("data-busy", true);
    status.textContent = "Refreshing";
    ring.setAttribute("stroke-dasharray", "75 100"); // also from a button
    // From a button, further down: go to where it shows.
    if (list.scrollTop > 0) list.scrollTo({ top: 0, behavior: "instant" });
    y.to(reach * 0.8, velocity);
    try {
      // Long enough to see that something happened.
      await Promise.all([refresh(), new Promise((r) => setTimeout(r, 500))]);
      status.textContent = "Up to date";
    } catch {
      status.textContent = "Couldn’t refresh";
    }
    await y.to(0);
    busy = false;
    spinner.removeAttribute("data-busy");
    spinner.removeAttribute("data-ready");
  }

  drag(list, {
    axis: "y",
    // Also while it's refreshing, or the mouse would select text instead.
    when: ({ dy }) => dy > 0 && list.scrollTop <= 0,
    start() {
      idle = !busy;
      return { y: idle ? y.grab() : 0 };
    },
    // It gets heavier the further you pull.
    move: ({ y: n }) => idle && y.set(rubber(n, 0, 0, 260)),
    end({ vy, cancelled }) {
      if (!idle) return;
      // Pushing back up means never mind.
      if (!cancelled && y.get() >= reach && vy > -200) return run(vy);
      y.to(0);
    },
  });
  allow();

  // A pull that starts a little further down first scrolls to the top, and then
  // goes on as this one. The browser has the pointer by then, but it still tells
  // where the finger is.
  const place = page ? window : list;
  let further = null;
  place.addEventListener(
    "touchstart",
    (e) => {
      const lower = list.scrollTop > 0 && e.touches.length === 1 && !busy;
      further = lower ? { from: null, trail: [] } : null;
    },
    { passive: true },
  );
  place.addEventListener(
    "touchmove",
    (e) => {
      if (!further) return;
      const at = e.touches[0].clientY;
      if (list.scrollTop > 0) {
        if (further.from !== null) y.set(0);
        further.from = null;
        return;
      }
      if (further.from === null) {
        further.from = at;
        y.grab();
      }
      further.trail.push({ x: 0, y: at, t: e.timeStamp });
      y.set(at > further.from ? rubber(at - further.from, 0, 0, 260) : 0);
    },
    { passive: true },
  );
  const lift = (e) => {
    const { from, trail } = further ?? {};
    further = null;
    if (from == null || !trail.length) return;
    const { vy } = speed(trail, e.timeStamp);
    if (e.type === "touchend" && y.get() >= reach && vy > -200) run(vy);
    else y.to(0);
  };
  place.addEventListener("touchend", lift);
  place.addEventListener("touchcancel", lift);
  return { refresh: () => run() };
}
