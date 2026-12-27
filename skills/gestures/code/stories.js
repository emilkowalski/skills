/**
 * Stories: each one shows for a few seconds with a bar that fills up on top.
 * Tap the right side for the next one, the left for the one before, hold to
 * pause, swipe down to close. Needs drag.js, spring.js and stories.css.
 *
 *   const s = stories(dialog, { time: 5000, closed: () => …, changed: (i) => … });
 *   trigger.onclick = () => s.open();         // or s.open(2)
 *
 *   <dialog class="stories" aria-label="Today at Nonna's">
 *     <article class="story" aria-label="Fresh pasta"> picture
 *       <div class="story-text"> title, text, links, in white </div> </article> …
 *   </dialog>
 *
 * It makes the bars and the close, pause, previous and next buttons itself.
 * Links and buttons in a story keep working. Keys: arrows, Space, Escape.
 */
function stories(
  dialog,
  { time = 5000, closed = () => {}, changed = () => {} } = {},
) {
  const all = [...dialog.querySelectorAll(".story")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const icon = (d) =>
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const PAUSE = icon("M9 5v14M15 5v14");
  const PLAY = icon("M7 5l12 7-12 7z");
  const top = document.createElement("div");
  top.className = "stories-top";
  top.innerHTML = `<div class="stories-bars" aria-hidden="true">${all.map(() => "<i><b></b></i>").join("")}</div>
    <div class="stories-buttons">
      <button type="button" data-do="pause"></button>
      <button type="button" data-do="close" aria-label="Close">${icon("M6 6l12 12M18 6L6 18")}</button>
    </div>`;
  dialog.append(top);
  const status = document.createElement("p");
  status.className = "stories-status";
  status.setAttribute("role", "status");
  dialog.append(status);
  const bars = [...top.querySelectorAll("b")];
  const pauseButton = top.querySelector("[data-do=pause]");
  // Beside it on a computer, for the keyboard and screen readers on a phone.
  const arrows = ["previous", "next"].map((name, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "stories-arrow";
    b.dataset.do = name;
    b.setAttribute("aria-label", i ? "Next story" : "Previous story");
    b.innerHTML = icon(i ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7");
    b.onclick = () => go(at + (i ? 1 : -1));
    dialog.append(b);
    return b;
  });

  dialog.tabIndex = -1;
  let at = 0;
  let done = 0; // ms of this one that have been seen
  let last = 0;
  let frame = 0;
  let stopped = false; // with the button, so it stays that way
  const waiting = new Set(); // a finger, a hidden tab

  function run(now) {
    frame = requestAnimationFrame(run);
    const still = stopped || waiting.size;
    if (!still) done += Math.min(100, now - last);
    last = now;
    bars[at].style.transform = `scaleX(${Math.min(1, done / time)})`;
    if (done >= time) go(at + 1, true);
  }
  function button() {
    pauseButton.innerHTML = stopped ? PLAY : PAUSE;
    pauseButton.setAttribute("aria-label", stopped ? "Play" : "Pause");
  }
  function go(i, byItself = false) {
    if (i >= all.length) {
      if (byItself) return close();
      i = all.length - 1;
      if (at === i) return close();
    }
    at = Math.max(0, i);
    done = 0;
    all.forEach((s, k) => {
      s.toggleAttribute("data-current", k === at);
      s.inert = k !== at;
    });
    // A link in the one before may have had the focus. The keys need it here.
    if (
      !dialog.contains(document.activeElement) ||
      all.some((s) => s.inert && s.contains(document.activeElement))
    )
      dialog.focus({ preventScroll: true });
    bars.forEach((b, k) => (b.style.transform = `scaleX(${k < at ? 1 : 0})`));
    arrows[0].setAttribute("aria-disabled", at === 0);
    status.textContent = `${at + 1} of ${all.length}. ${all[at].getAttribute("aria-label") ?? ""}`;
    changed(at);
  }

  const y = spring(0, (n) => {
    const share = Math.min(1, Math.max(0, n) / 400);
    dialog.style.transform = n
      ? `translateY(${n}px) scale(${1 - share * 0.1})`
      : "";
    dialog.style.setProperty("--shade", 1 - share);
  });
  function open(i = 0) {
    stopped = calm.matches; // nothing moves on by itself for them
    waiting.clear();
    button();
    y.set(0);
    dialog.showModal();
    go(i);
    last = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(run);
  }
  async function close(velocity = 0) {
    if (!dialog.open) return;
    cancelAnimationFrame(frame);
    if (velocity || y.get()) await y.to(innerHeight, velocity);
    dialog.close();
    y.set(0);
    closed();
  }

  /* A tap is short and stays in place. Anything longer was a pause. */
  let press = null;
  const own = (e) => e.target.closest("a, button, input");
  dialog.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary || own(e) || e.target === dialog) return;
    press = { x: e.clientX, y: e.clientY, t: performance.now() };
    waiting.add("finger");
    top.toggleAttribute("data-quiet", true);
  });
  const up = (e) => {
    if (!press || !e.isPrimary) return;
    const p = press;
    press = null;
    waiting.delete("finger");
    top.removeAttribute("data-quiet");
    if (e.type === "pointercancel") return;
    if (performance.now() - p.t > 250) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) return;
    const r = dialog.getBoundingClientRect();
    go(at + (p.x - r.left < r.width / 3 ? -1 : 1));
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  dialog.addEventListener("contextmenu", (e) => own(e) || e.preventDefault());

  drag(dialog, {
    axis: "both",
    start: () => ({ y: y.grab() }),
    move: ({ y: n }) => y.set(rubber(n, 0, Infinity, 40)),
    end({ dx, dy, vx, vy, back, cancelled }) {
      // To the side is the next one too.
      if (!cancelled && Math.abs(dx) > Math.abs(dy)) {
        y.to(0);
        if (!back && (Math.abs(dx) > 60 || Math.abs(vx) > 400))
          go(at + (dx < 0 ? 1 : -1));
        return;
      }
      if (!cancelled && !back && aim(y.get(), vy, [0, 240]) > 0) close(vy);
      else y.to(0, vy);
    },
  });

  pauseButton.onclick = () => {
    stopped = !stopped;
    button();
  };
  top.querySelector("[data-do=close]").onclick = () => close();
  dialog.addEventListener("click", (e) => {
    // Beside it, on a computer.
    const r = dialog.getBoundingClientRect();
    const out = e.clientX < r.left || e.clientX > r.right;
    if (e.target === dialog && e.detail && out) close();
  });
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else if (e.key === " " && !own(e)) pauseButton.click();
    else return;
    e.preventDefault();
  });
  document.addEventListener("visibilitychange", () =>
    document.hidden ? waiting.add("tab") : waiting.delete("tab"),
  );
  return { open, close: () => close(), go };
}
