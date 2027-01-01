/**
 * Slide to do something: unlock, pay, accept a ride. The handle has to go all
 * the way, or it comes back. Needs drag.js, spring.js and commit.css.
 *
 *   const c = commit(el, { run: async () => { await pay(); } });
 *   c.reset();
 *
 *   <div class="commit">Slide to pay €24.00</div>
 *
 * While `run` is busy it shows a spinner, and a check when it's done. If `run`
 * throws, it goes back to the start: say what went wrong next to it. Keyboard and
 * screen readers get a button: Enter or Space.
 */
function commit(el, { run, done = "Done" }) {
  const text = el.textContent.trim();
  const icon = (d) =>
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  el.innerHTML = `<span class="commit-fill"></span><span class="commit-text"></span>
    <button type="button" class="commit-knob">${icon("M5 12h14M13 6l6 6-6 6")}</button><span class="commit-status" role="status"></span>`;
  const label = el.querySelector(".commit-text");
  const knob = el.querySelector(".commit-knob");
  const fill = el.querySelector(".commit-fill");
  const status = el.querySelector(".commit-status");
  label.textContent = text;
  label.setAttribute("aria-hidden", "true");
  knob.setAttribute("aria-label", text.replace(/^slide/i, "Press"));
  let state = "ready";
  const room = () => el.clientWidth - knob.offsetWidth - 8;
  const x = spring(0, (n) => {
    const at = Math.max(0, n);
    knob.style.transform = `translateX(${at}px)`;
    fill.style.clipPath = `inset(0 ${el.clientWidth - at - knob.offsetWidth - 8}px 0 0 round 999px)`;
    label.style.opacity =
      state === "done" ? 1 : Math.max(0, 1 - (at / room()) * 1.6);
  });
  async function go(velocity = 0) {
    if (state !== "ready") return;
    state = "busy";
    el.dataset.state = state;
    x.to(room(), velocity);
    navigator.vibrate?.(10);
    knob.innerHTML = '<span class="commit-spin"></span>';
    status.textContent = "Working…";
    try {
      await run();
      state = el.dataset.state = "done";
      knob.innerHTML = icon("M5 12.5l4.5 4.5L19 7.5");
      knob.setAttribute("aria-disabled", "true");
      label.textContent = done;
      label.style.opacity = 1;
      status.textContent = done;
    } catch {
      reset();
    }
  }
  function reset() {
    state = el.dataset.state = "ready";
    knob.innerHTML = icon("M5 12h14M13 6l6 6-6 6");
    knob.removeAttribute("aria-disabled");
    label.textContent = text;
    status.textContent = "";
    x.to(0);
  }
  drag(el, {
    axis: "x",
    when: ({ target }) => state === "ready" && knob.contains(target),
    start: () => ({ x: x.grab() }),
    move: ({ x: n }) => x.set(rubber(n, 0, room(), 30)),
    end({ x: n, vx, back, cancelled }) {
      // Being fast isn't enough here. It has to get there.
      if (!cancelled && !back && n > room() * 0.9) go(vx);
      else x.to(0, Math.min(0, vx));
    },
  });
  knob.addEventListener("click", (e) => {
    if (e.detail === 0) return go(); // from the keyboard or a screen reader
    // A tap shows which way.
    if (state === "ready")
      x.to(28).then((there) => there && state === "ready" && x.to(0));
  });
  new ResizeObserver(() => state !== "ready" && x.set(room())).observe(el);
  return { reset };
}
