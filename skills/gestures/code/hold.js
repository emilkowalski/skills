/**
 * Press and hold to do something you can't take back. Works with a finger, a
 * mouse, Space and Enter. Letting go, sliding off, Escape or leaving the button
 * cancels. Needs hold.css.
 *
 *   <button class="hold" type="button">Hold to delete</button>
 *   hold(button, { time: 1500, run: deleteWorkspace });
 *
 * It makes the fill itself, with a copy of your label in the light color, so
 * the text is readable on both sides of the edge. Don't add one, and set the
 * colors with --hold-bg, --hold-text, --hold-fill and --hold-fill-text. Leave
 * the label as it is while it's held: the fill already says what's happening.
 * The label says to hold: "Hold to delete", not "Delete". A quick tap shows
 * `hint` above the button for a moment. Give it `done: "Deleted"` if the button stays:
 * that's what it says from then on, right where they're looking.
 *
 * The button gets data-holding while it's pressed and data-done after. A timer
 * decides, never the end of an animation.
 */
function hold(button, { time = 1500, run, hint = "Press and hold", done }) {
  const label = document.createElement("span");
  label.className = "hold-label";
  label.append(...button.childNodes);
  const fill = document.createElement("span");
  fill.className = "hold-fill";
  fill.setAttribute("aria-hidden", "true");
  fill.append(label.cloneNode(true));
  button.append(label, fill);
  if (!button.getAttribute("aria-description"))
    button.setAttribute("aria-description", hint);

  // A tap says what to do instead of doing nothing.
  const tip = document.createElement("div");
  tip.className = "hold-tip";
  tip.popover = "manual";
  tip.textContent = hint;
  tip.setAttribute("role", "status");
  let away;
  function explain() {
    clearTimeout(away);
    document.body.append(tip);
    tip.showPopover();
    const b = button.getBoundingClientRect();
    const w = tip.offsetWidth;
    const above = b.top - tip.offsetHeight - 8;
    tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2))}px`;
    tip.style.top = `${above < 8 ? b.bottom + 8 : above}px`;
    away = setTimeout(hush, 1800);
  }
  const hush = () => {
    clearTimeout(away);
    tip.remove();
  };
  addEventListener("scroll", hush, true);

  let first = null; // the label from before
  let pointer = null;
  let holding = false;
  let share = 0; // how full it is
  let from = 0;
  let frame = 0;

  // Drawn from the clock, so what you see is always the time that's left. That
  // also counts for people who asked for less motion: it isn't decoration.
  const draw = () =>
    (fill.style.clipPath = `inset(0 ${100 - share * 100}% 0 0)`);
  draw();

  /** They're still pressing. What takes this button's place, like an Undo,
   *  shouldn't get the click when they let go, or the repeats of the key. */
  function release() {
    const stop = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const all = { capture: true };
    addEventListener("click", stop, all);
    addEventListener("keydown", stop, all);
    const over = () =>
      setTimeout(() => {
        removeEventListener("click", stop, all);
        removeEventListener("keydown", stop, all);
        for (const type of ups) removeEventListener(type, over, all);
      }, 50);
    const ups = ["pointerup", "pointercancel", "keyup"];
    for (const type of ups) addEventListener(type, over, all);
  }

  function press() {
    if (holding || button.disabled || button.hasAttribute("data-done")) return;
    hush();
    holding = true;
    button.toggleAttribute("data-holding", true);
    share = 0;
    from = performance.now();
    cancelAnimationFrame(frame);
    const step = (now) => {
      share = Math.max(0, Math.min(1, (now - from) / time));
      draw();
      if (share < 1) return void (frame = requestAnimationFrame(step));
      holding = false;
      button.removeAttribute("data-holding");
      button.toggleAttribute("data-done", true);
      navigator.vibrate?.(10);
      release();
      if (done) {
        first ??= [...label.childNodes];
        label.textContent = fill.firstChild.textContent = done;
        // "Press and hold" isn't true any more either.
        button.setAttribute("aria-disabled", "true");
      }
      run();
    };
    frame = requestAnimationFrame(step);
  }

  function cancel(letGo = false) {
    pointer = null;
    if (!holding) return;
    if (letGo && performance.now() - from < Math.min(400, time / 2)) explain();
    holding = false;
    button.removeAttribute("data-holding");
    cancelAnimationFrame(frame);
    // Back quickly, from where it was.
    let before = performance.now();
    const step = (now) => {
      share = Math.max(0, share - (now - before) / 200);
      before = now;
      draw();
      if (share) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  button.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || pointer !== null) return;
    pointer = e.pointerId;
    press();
  });
  // Touch keeps sending its moves to the button, and no pointerleave, so ask
  // where the finger is.
  button.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointer) return;
    const r = button.getBoundingClientRect();
    const near = 12;
    if (
      e.clientX < r.left - near ||
      e.clientX > r.right + near ||
      e.clientY < r.top - near ||
      e.clientY > r.bottom + near
    )
      cancel();
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"])
    button.addEventListener(
      type,
      (e) => e.pointerId === pointer && cancel(type === "pointerup"),
    );
  addEventListener("keydown", (e) => e.key === "Escape" && cancel());
  button.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  button.addEventListener(
    "keyup",
    (e) => (e.key === " " || e.key === "Enter") && cancel(true),
  );
  button.addEventListener("blur", () => cancel());
  addEventListener("blur", () => cancel()); // switched to another window
  button.addEventListener("contextmenu", (e) => e.preventDefault());
  return {
    /** Makes it usable again, for a button that stays. */
    reset() {
      button.removeAttribute("data-done");
      button.removeAttribute("aria-disabled");
      if (first) {
        label.replaceChildren(...first);
        fill.replaceChildren(label.cloneNode(true));
      }
      share = 0;
      draw();
    },
  };
}
