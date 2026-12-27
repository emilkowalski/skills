/**
 * A column of values that spins, like the time picker on an iPhone. Put a few
 * next to each other for hours and minutes. Needs drag.js and wheel.css.
 *
 *   const hours = wheel(el, {
 *     values: Array.from({ length: 24 }, (_, i) => i), value: 7, label: "Hours",
 *     format: (n) => String(n).padStart(2, "0"),
 *     changed: (n) => …,                  // each one that goes by, to show it
 *     done: (n) => …,                     // where it came to rest, to save it
 *   });
 *   hours.set(8); hours.value();          // always the one it's on, or on its way to
 *   wheel(el, { …, loop: true })          // 59 is right above 00: for hours and minutes
 *
 *   <div class="wheels"> <div id="hours"></div> <div id="minutes"></div> </div>
 *
 * Fingers and trackpads use the browser's own scrolling, so it has the real
 * momentum. A mouse can drag it or click a value. Keys: arrows, Page Up, Page
 * Down, Home, End, or type the number.
 */
function wheel(
  el,
  {
    values: once,
    value = once[0],
    label,
    format = String,
    loop = false,
    changed = () => {},
    done = () => {},
  },
) {
  // Going round and round is the same values many times over. At rest it moves
  // to the ones in the middle, which nobody can see.
  const ROUNDS = loop ? 9 : 1;
  const values = Array.from({ length: ROUNDS }, () => once).flat();
  const middle = once.length * Math.floor(ROUNDS / 2);
  const ROW = 40; // the same as in wheel.css
  el.classList.add("wheel");
  el.tabIndex = 0;
  el.setAttribute("role", "spinbutton");
  if (label) el.setAttribute("aria-label", label);
  el.innerHTML = values
    .map((v) => `<div class="wheel-row" aria-hidden="true">${format(v)}</div>`)
    .join("");
  const rows = [...el.children];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let at = middle + Math.max(0, once.indexOf(value));
  let said = values[at];
  let kept = said;

  const aria = () => {
    el.setAttribute("aria-valuetext", format(values[at]));
    el.setAttribute("aria-valuenow", at % once.length);
    el.setAttribute("aria-valuemin", 0);
    el.setAttribute("aria-valuemax", once.length - 1);
  };
  /** Every row turns away from the middle, like on a drum. */
  function draw() {
    const mid = el.scrollTop / ROW;
    rows.forEach((row, i) => {
      const off = i - mid;
      if (Math.abs(off) > 4) return void (row.style.visibility = "hidden");
      row.style.visibility = "";
      row.style.transform = calm.matches ? "" : `rotateX(${off * -20}deg)`;
      row.style.opacity = Math.max(0.15, 1 - Math.abs(off) * 0.32);
    });
  }
  function tell() {
    if (values[at] === said) return;
    said = values[at];
    changed(said);
  }
  function rest() {
    heading = false;
    if (loop && Math.abs(at - middle) >= once.length)
      go(middle + (at % once.length), true);
    tell();
    if (said === kept) return;
    kept = said;
    done(said);
  }
  let quiet;
  const later = (ms) => {
    clearTimeout(quiet);
    quiet = setTimeout(rest, ms);
  };
  el.addEventListener("scroll", () => {
    draw();
    const i = Math.max(
      0,
      Math.min(values.length - 1, Math.round(el.scrollTop / ROW)),
    );
    if (i !== at && !heading) {
      at = i;
      aria();
      tell();
    }
    later(100);
  });
  let heading = false; // on the way because of a key or a click
  function go(i, now = false) {
    at = Math.max(0, Math.min(values.length - 1, i));
    aria();
    heading = !now && Math.abs(el.scrollTop - at * ROW) > 1;
    el.scrollTo({
      top: at * ROW,
      behavior: now || calm.matches ? "instant" : "smooth",
    });
    if (now) return;
    // Known right away, however long the trip is: they may press Save now.
    tell();
    later(250);
  }

  let typed = "";
  let forget;
  el.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const to = {
      ArrowUp: at - 1,
      ArrowDown: at + 1,
      PageUp: at - 5,
      PageDown: at + 5,
      Home: at - (at % once.length),
      End: at - (at % once.length) + once.length - 1,
    }[e.key];
    if (to !== undefined) go(to);
    else if (/^[0-9a-z]$/i.test(e.key)) {
      clearTimeout(forget);
      forget = setTimeout(() => (typed = ""), 800);
      typed += e.key.toLowerCase();
      const same = (v) =>
        String(v).toLowerCase() === typed ||
        format(v).toLowerCase() === typed ||
        format(v).toLowerCase().startsWith(typed);
      const exact = once.findIndex((v) => String(v).toLowerCase() === typed);
      const i = exact >= 0 ? exact : once.findIndex(same);
      if (i < 0) typed = e.key.toLowerCase();
      if (i >= 0) go(at - (at % once.length) + i);
    } else return;
    e.preventDefault();
  });

  let from = 0;
  let dragged = false;
  drag(el, {
    axis: "y",
    when: ({ type }) => type === "mouse",
    start() {
      dragged = true;
      heading = false;
      el.style.scrollSnapType = "none";
      from = el.scrollTop;
      el.scrollTo({ top: from, behavior: "instant" });
      return { y: -from };
    },
    move: ({ y }) => (el.scrollTop = -y),
    end({ y, vy, cancelled }) {
      go(Math.round((cancelled ? from : -y - vy * 0.15) / ROW));
      const back = () => (el.style.scrollSnapType = "");
      el.addEventListener("scrollend", back, { once: true });
      setTimeout(back, 700);
      setTimeout(() => (dragged = false));
    },
  });
  el.style.touchAction = ""; // fingers scroll it natively
  el.addEventListener("click", (e) => {
    const i = rows.indexOf(e.target.closest(".wheel-row"));
    if (i >= 0 && !dragged) go(i);
  });

  const start = () => (go(at, true), draw());
  start();
  // It can't scroll yet while it's in something that's closed.
  new ResizeObserver(start).observe(el);
  return {
    value: () => values[at],
    set(v) {
      const i = once.indexOf(v);
      if (i < 0) return;
      said = kept = v;
      go(at - (at % once.length) + i);
    },
  };
}
