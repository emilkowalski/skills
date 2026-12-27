/**
 * Videos or cards that fill the screen, one at a time, like in TikTok or Reels: swipe up for
 * the next. Needs feed.css.
 *
 *   const f = feed(el, {
 *     changed: (item, i) => …,       // this one is on the screen now
 *     left: (item, i) => …,          // and this one isn't any more. Pause it here
 *   });
 *   f.next(); f.previous(); f.to(3);
 *
 *   <div class="feed" id="el" aria-label="Clips"> <article aria-label="Rain in Lisbon"> … </article> … </div>
 *
 * - It's the browser's own scrolling, so it has the real feel, and it never skips one. A
 *   <video> in it plays by itself, without sound, and stops when it leaves.
 * - Keys: arrows, Page Up and Down, Space. Put two buttons next to it for a mouse, and
 *   `previous` and `next` on them.
 * - Give .feed a height: 100dvh, or less when it's in a frame on a computer.
 */
function feed(
  el,
  { changed = () => {}, left = () => {}, previous, next } = {},
) {
  el.classList.add("feed");
  el.tabIndex = 0;
  el.setAttribute("role", "feed");
  const items = () => [...el.children];
  let at = 0;
  const video = (item, on) =>
    item?.querySelectorAll("video").forEach((v) => {
      v.muted = true;
      on ? v.play().catch(() => {}) : v.pause();
    });
  function buttons() {
    if (previous) previous.disabled = at === 0;
    if (next) next.disabled = at === items().length - 1;
  }
  function arrive(i) {
    if (i === at) return;
    const all = items();
    video(all[at], false);
    left(all[at], at);
    at = i;
    video(all[at], true);
    label();
    changed(all[at], at);
  }
  /** What isn't on the screen can't be reached with Tab. */
  function label() {
    const all = items();
    all.forEach((item, i) => {
      item.setAttribute("aria-posinset", i + 1);
      item.setAttribute("aria-setsize", all.length);
      item.inert = i !== at;
    });
    buttons();
  }
  const now = () => Math.round(el.scrollTop / el.clientHeight);
  el.addEventListener("scroll", () =>
    arrive(Math.max(0, Math.min(items().length - 1, now()))),
  );
  let goal = null;
  let forget;
  function to(i) {
    const n = Math.max(0, Math.min(items().length - 1, i));
    goal = n;
    clearTimeout(forget);
    forget = setTimeout(() => (goal = null), 500);
    el.scrollTo({
      top: n * el.clientHeight,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const by = (n) => to((goal ?? at) + n);
  previous?.addEventListener("click", () => by(-1));
  next?.addEventListener("click", () => by(1));
  el.addEventListener("keydown", (e) => {
    if (e.target.closest("button, a, input, textarea") && e.key === " ") return;
    const go = {
      ArrowDown: () => by(1),
      PageDown: () => by(1),
      " ": () => by(e.shiftKey ? -1 : 1),
      ArrowUp: () => by(-1),
      PageUp: () => by(-1),
      Home: () => to(0),
      End: () => to(items().length - 1),
    }[e.key];
    if (!go) return;
    e.preventDefault();
    go();
  });
  // One notch of a mouse wheel is one item, however fast it's turned.
  let quiet = 0;
  el.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      e.preventDefault();
      const t = performance.now();
      const fresh = t - quiet > 180;
      quiet = t;
      if (fresh && Math.abs(e.deltaY) > 3) by(Math.sign(e.deltaY));
    },
    { passive: false },
  );
  new ResizeObserver(() =>
    el.scrollTo({ top: at * el.clientHeight, behavior: "instant" }),
  ).observe(el);
  label();
  video(items()[0], true);
  return { next: () => by(1), previous: () => by(-1), to, at: () => at };
}
