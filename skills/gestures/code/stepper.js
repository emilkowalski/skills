/**
 * A number with − and +: guests, a quantity in a cart, minutes. Holding one keeps going,
 * faster and faster, and you can type in it. Needs stepper.css.
 *
 *   const s = stepper(el, {
 *     label: "Guests", value: 2, min: 1, max: 12, step: 1,
 *     format: (n) => `${n} guests`,          // for screen readers
 *     changed: (n) => …,
 *     below: () => remove(),                 // − at the lowest, like removing it from the cart
 *   });
 *   s.set(4); s.value();
 *
 *   <div id="el"></div>
 *
 * - It never gets wider with a longer number, so the buttons stay under the finger.
 * - At the end the button is off, and holding stops there. A finger that slides away while
 *   holding stops it too, and the page scrolls as always.
 * - Keys in the field: up and down, with Shift ten at a time.
 */
function stepper(
  el,
  {
    label = "Amount",
    value = 1,
    min = 0,
    max = 99,
    step = 1,
    format = (n) => String(n),
    changed = () => {},
    below = null,
  } = {},
) {
  const digits = (String(step).split(".")[1] ?? "").length;
  const keep = (n) => Number(Math.max(min, Math.min(max, n)).toFixed(digits));
  let now = keep(value);
  el.classList.add("stepper");
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", label);
  const button = (name, path) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `${name} ${label.toLowerCase()}`);
    b.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>`;
    return b;
  };
  const less = button("Fewer", "M5 10h10");
  const more = button("More", "M5 10h10M10 5v10");
  const field = document.createElement("input");
  field.inputMode = digits ? "decimal" : "numeric";
  field.autocomplete = "off";
  field.setAttribute("role", "spinbutton");
  field.setAttribute("aria-label", label);
  field.setAttribute("aria-valuemin", min);
  field.setAttribute("aria-valuemax", max);
  const longest = Math.max(String(max).length, String(min).length);
  field.style.width = `calc(${Math.max(2, longest) + digits}ch + 12px)`;
  el.replaceChildren(less, field, more);

  function draw() {
    field.value = now.toFixed(digits);
    field.setAttribute("aria-valuenow", now);
    field.setAttribute("aria-valuetext", format(now));
    // Off, but still there for the keyboard: the focus would jump away.
    less.setAttribute("aria-disabled", now <= min && !below);
    more.setAttribute("aria-disabled", now >= max);
  }
  function set(n, tell = true) {
    const next = keep(n);
    const same = next === now;
    now = next;
    draw();
    if (!same && tell) changed(now);
    return !same;
  }
  for (const [b, by] of [
    [less, -step],
    [more, step],
  ]) {
    let timer;
    let held = false;
    const stop = () => clearTimeout(timer);
    b.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      held = false;
      let gap = 160;
      const again = () => {
        held = true;
        if (!set(now + by)) return;
        gap = Math.max(40, gap * 0.9);
        timer = setTimeout(again, gap);
      };
      timer = setTimeout(again, 420);
      // A finger that goes off it, or a menu that opens.
      const off = (m) => {
        const r = b.getBoundingClientRect();
        if (
          m.type === "pointermove" &&
          m.clientX > r.left - 16 &&
          m.clientX < r.right + 16 &&
          m.clientY > r.top - 16 &&
          m.clientY < r.bottom + 16
        )
          return;
        stop();
        for (const t of ["pointermove", "pointerup", "pointercancel", "blur"])
          removeEventListener(t, off);
      };
      for (const t of ["pointermove", "pointerup", "pointercancel", "blur"])
        addEventListener(t, off);
    });
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("click", () => {
      if (held) return void (held = false);
      if (by < 0 && now <= min && below) return below();
      set(now + by);
    });
  }
  const typed = () => {
    const n = Number(field.value.replace(",", ".").replace(/[^\d.-]/g, ""));
    set(field.value.trim() && Number.isFinite(n) ? n : now);
  };
  field.addEventListener("focus", () => field.select());
  field.addEventListener("blur", typed);
  field.addEventListener("keydown", (e) => {
    if (e.key === "Enter") return typed();
    if (e.key === "Escape") return draw();
    const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    typed();
    set(now + by * step * (e.shiftKey ? 10 : 1));
  });
  draw();
  return { set: (n) => set(n, false), value: () => now };
}
