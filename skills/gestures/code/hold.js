/**
 * Press and hold to do something you can't take back. Works with a finger, a
 * mouse, Space and Enter. Sliding off or letting go early cancels.
 *
 *   hold(button, { time: 1500, run: deleteWorkspace });
 *
 * The button gets data-holding while it's pressed and data-done after. A timer
 * decides, never the end of an animation: pressing again while the fill runs
 * back makes that animation shorter, and it would fire early.
 *
 *   .hold { position: relative; touch-action: manipulation; user-select: none;
 *           -webkit-user-select: none; -webkit-touch-callout: none; }
 *   .hold .fill { position: absolute; inset: 0; clip-path: inset(0 100% 0 0);
 *                 transition: clip-path 200ms ease-out; }              // back: quick
 *   .hold[data-holding] .fill { clip-path: inset(0);
 *                 transition: clip-path var(--hold-time) linear; }     // steady: it shows time
 *
 * Put a copy of the label inside .fill, aria-hidden and in the light color, so
 * the text stays readable on both sides of the edge.
 */
function hold(button, { time = 1500, run, hint = "Hold to confirm" }) {
  button.style.setProperty("--hold-time", `${time}ms`);
  if (!button.getAttribute("aria-description"))
    button.setAttribute("aria-description", hint);
  let timer = 0;
  let pointer = null;

  function press() {
    if (timer || button.disabled) return;
    // Always from empty, so the fill shows the time that's really left.
    const fill = button.querySelector(".fill");
    if (fill) {
      fill.style.transition = "none";
      fill.style.clipPath = "inset(0 100% 0 0)";
      fill.offsetWidth; // makes the browser take that in first
      fill.style.transition = fill.style.clipPath = "";
    }
    button.toggleAttribute("data-holding", true);
    timer = setTimeout(() => {
      cancel();
      button.toggleAttribute("data-done", true);
      navigator.vibrate?.(10);
      run();
    }, time);
  }
  function cancel() {
    clearTimeout(timer);
    timer = 0;
    pointer = null;
    button.removeAttribute("data-holding");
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
    button.addEventListener(type, (e) => e.pointerId === pointer && cancel());
  button.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cancel();
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  button.addEventListener(
    "keyup",
    (e) => (e.key === " " || e.key === "Enter") && cancel(),
  );
  button.addEventListener("blur", cancel);
  button.addEventListener("contextmenu", (e) => e.preventDefault());
}
