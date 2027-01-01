/**
 * Handles you drag along a track: a value, a range with two ends, or the line
 * in a before/after picture. Needs drag.js and slider.css.
 *
 *   slider(track, { min: 0, max: 2000, step: 10, values: [200, 900],
 *     labels: ["Lowest price", "Highest price"], format: (n) => `€${n}`,
 *     changed: ([low, high]) => …, done: ([low, high]) => save() });
 *
 *   <div class="track"><div class="fill"></div><div class="thumb"></div><div class="thumb"></div></div>
 *
 * It puts the handles in their places, so don't give them a `left`. It also sets
 * --a and --b on the track, where they are from 0% to 100% (with one handle --a
 * stays 0%), and --n, the last one from 0 to 100 without a unit.
 *
 * What you write next to it, like a price or "60% restored", belongs in
 * `changed`, so it's right while it's dragged. `done` is for saving.
 *
 * To type the values too, give it the inputs: `fields: [lowInput, highInput]`. It
 * keeps both in step, and reads "450", "1,200", "€450.00" and "450,50". Use
 * <input type="text" inputmode="decimal"> with a label.
 *
 * `whole: true` lets you drag the part between two handles as well. With `gap` it never
 * gets shorter than that. To cut audio or video use trim.js.
 *
 * `fixed: true` is for a slider where the page doesn't need to scroll, like a hue
 * strip: it follows a finger that starts in any direction.
 *
 * For a before/after picture use `compare`, at the end of this file.
 */
function slider(
  track,
  {
    min = 0,
    max = 100,
    step = 1,
    values = [50],
    labels = [],
    format = String,
    fields = [],
    whole = false,
    fixed = false,
    changed = () => {},
    done = () => {},
    gap = 0,
  } = {},
) {
  // At the ends half of a handle lies outside of it, and has to be there to grab.
  if (!track.classList.contains("compare")) track.style.overflow = "visible";
  const thumbs = [...track.querySelectorAll(".thumb")].slice(0, values.length);
  const now = [...values];
  const share = (n) => (n - min) / (max - min);
  const snap = (n) => {
    const stepped = min + Math.round((n - min) / step) * step;
    return Number(Math.max(min, Math.min(max, stepped)).toFixed(6));
  };

  function draw() {
    const [a, b] = now.length === 1 ? [min, now[0]] : now;
    track.style.setProperty("--a", `${share(a) * 100}%`);
    track.style.setProperty("--b", `${share(b) * 100}%`);
    track.style.setProperty("--n", share(b) * 100);
    thumbs.forEach((thumb, i) => {
      thumb.style.left = `${share(now[i]) * 100}%`;
      thumb.setAttribute("aria-valuemin", i ? now[i - 1] + gap : min);
      thumb.setAttribute(
        "aria-valuemax",
        i < now.length - 1 ? now[i + 1] - gap : max,
      );
      if (fields[i] && fields[i] !== document.activeElement)
        fields[i].value = format(now[i]);
      thumb.setAttribute("aria-valuenow", now[i]);
      thumb.setAttribute("aria-valuetext", format(now[i]));
    });
  }
  /** Handles stop at each other, they don't cross. */
  function set(i, n, exact = false) {
    const low = i ? now[i - 1] + gap : min;
    const high = i < now.length - 1 ? now[i + 1] - gap : max;
    const next = Math.max(
      low,
      Math.min(high, exact ? (step % 1 ? n : Math.round(n)) : snap(n)),
    );
    if (next === now[i]) return;
    now[i] = next;
    draw();
    changed([...now]);
  }

  thumbs.forEach((thumb, i) => {
    thumb.setAttribute("role", "slider");
    thumb.tabIndex = 0;
    if (labels[i]) thumb.setAttribute("aria-label", labels[i]);
    for (const type of ["keydown", "blur"])
      thumb.addEventListener(type, () => {
        thumb.style.outline = "";
        thumb.removeAttribute("data-pointer");
      });
    thumb.addEventListener("keydown", (e) => {
      const big = Math.max(step, snap(min + (max - min) / 10) - min);
      const by = {
        ArrowRight: step,
        ArrowUp: step,
        ArrowLeft: -step,
        ArrowDown: -step,
        PageUp: big,
        PageDown: -big,
      }[e.key];
      const to = { Home: min, End: max }[e.key] ?? (by && now[i] + by);
      if (to === undefined) return;
      e.preventDefault();
      set(i, to);
      done([...now]);
    });
  });

  // Typed values count when they press Enter or leave the field, and aren't rounded
  // to a step: 159 is 159, but 159.50 is 160 when the steps are whole. Something that isn't a number puts the old one back.
  const reads = fields.map((field, i) => {
    let typed = false;
    const read = () => {
      const n = number(field.value);
      if (typed && field.value !== format(now[i]) && !Number.isNaN(n)) {
        typed = false;
        set(i, n, true);
        done([...now]);
      }
      typed = false;
      field.value = format(now[i]);
    };
    field?.addEventListener("input", () => (typed = true));
    field?.addEventListener("focus", () => field.select());
    field?.addEventListener("blur", read);
    field?.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        typed = false;
        field.value = format(now[i]);
      }
      if (e.key !== "Enter") return;
      e.preventDefault();
      read();
      field.select();
    });
    return field ? read : () => {};
  });

  let held = 0;
  let off = 0; // between the finger and the middle of the handle
  let began = 0; // where it was pressed
  let beside = false; // on a handle, but next to its middle
  const at = (x) => {
    const r = track.getBoundingClientRect();
    return min + ((x - r.left) / r.width) * (max - min);
  };
  /** Picks the handle for a press at `x`, and brings it there if it wasn't on
   *  one. */
  function take(x, target) {
    began = x;
    const n = at(x);
    let on = thumbs.indexOf(target.closest(".thumb"));
    // Two handles close together cover each other. It's the one whose middle is
    // closest, not the one that happens to lie on top.
    if (on >= 0)
      on = now.reduce(
        (best, v, i) => (Math.abs(v - n) < Math.abs(now[best] - n) ? i : best),
        on,
      );
    held = on;
    off = on < 0 ? 0 : n - now[on];
    const r = track.getBoundingClientRect();
    beside = on >= 0 && Math.abs(x - r.left - share(now[on]) * r.width) > 10;
    if (on < 0) {
      // The closest one. If they're on top of each other, the one that can go
      // that way.
      held = now.reduce((best, v, i) => {
        const d = Math.abs(v - n) - Math.abs(now[best] - n);
        return d < 0 || (d === 0 && n > v) ? i : best;
      }, 0);
      set(held, n);
    }
    // The outline is for the keyboard.
    thumbs[held].style.outline = "none";
    thumbs[held].toggleAttribute("data-pointer", true);
    thumbs[held].focus({ preventScroll: true });
  }
  let both = null; // where the two were, when the part between them is dragged
  const inner = (n) => whole && now.length === 2 && n > now[0] && n < now[1];
  let pressed = null;
  let stacked = false; // both handles in one spot when the drag began
  let before = null; // to go back to if it's cancelled
  track.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    // What was typed counts first, and doesn't undo this press as the field is left.
    reads.forEach((read) => read());
    before = [...now];
    beside = false;
    pressed = { x: e.clientX, target: e.target };
    both = null;
    if (e.pointerType === "touch") return; // might be scrolling the page
    if (inner(at(e.clientX)) && !e.target.closest(".thumb")) return;
    take(e.clientX, e.target);
    pressed = null;
    e.preventDefault(); // keeps the focus, and doesn't select the page
  });
  // A tap, or the end of a press with the mouse.
  track.addEventListener("click", () => {
    // In a trimmer, a click between the handles doesn't move them.
    if (pressed && !inner(at(pressed.x))) take(pressed.x, pressed.target);
    pressed = null;
    // A handle takes presses next to it as well. One that wasn't a drag means that spot.
    if (beside) set(held, at(began));
    beside = false;
    if (before?.some((n, i) => n !== now[i])) done([...now]);
  });
  drag(track, {
    axis: "x",
    any: () => fixed,
    start() {
      if (pressed && !pressed.target.closest(".thumb") && inner(at(pressed.x)))
        both = { at: at(pressed.x), low: now[0], high: now[1] };
      else if (pressed) take(pressed.x, pressed.target);
      pressed = null;
      beside = false;
      stacked = now.length > 1 && now[0] === now[1];
      track.toggleAttribute("data-dragging", true);
    },
    move({ event }) {
      if (both) {
        const by = Math.max(
          min - both.low,
          Math.min(max - both.high, at(event.clientX) - both.at),
        );
        const low = snap(both.low + by);
        const high = snap(low + both.high - both.low);
        if (low === now[0]) return;
        now[0] = low;
        now[1] = high;
        draw();
        return changed([...now]);
      }
      // Grabbed at its side, it comes under the finger over the first few pixels.
      const far = Math.min(1, Math.abs(event.clientX - began) / 60);
      const n = at(event.clientX) - off * (1 - far);
      // The way it's dragged decides which one it is.
      if (stacked && n !== now[0]) held = n > now[0] ? 1 : 0;
      stacked = false;
      set(held, n);
    },
    end({ cancelled }) {
      track.removeAttribute("data-dragging");
      if (cancelled) before.forEach((n, i) => (now[i] = n));
      draw();
      changed([...now]);
      if (!cancelled) done([...now]);
    },
  });
  if (fixed) track.style.touchAction = "none";
  draw();
  return {
    values: () => [...now],
    set(next) {
      next.forEach((n, i) => (now[i] = snap(n)));
      draw();
    },
  };
}

/** What someone meant by "1,200", "1.200,50", "€ 450.00" or "-100". */
function number(text) {
  const n = text.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(n)) return NaN;
  // The last mark is the decimal one, unless three digits follow it, or it's
  // there more than once.
  const mark = n.match(/[.,](?=\d*$)/)?.[0];
  const cents =
    mark && !/[.,]\d{3}$/.test(n) && n.split(mark).length === 2 ? mark : null;
  const whole = [...n].filter((c) => /[\d-]/.test(c) || c === cents).join("");
  return Number(whole.replace(",", "."));
}

/**
 * A before and an after in one picture, with a line you drag. Needs slider.css.
 *
 *   const c = compare(el, { label: "Restoration", changed: (share) => … });
 *   c.show("before"); c.show("after"); c.show(50);
 *
 *   <div class="compare">
 *     <img class="before" alt="…"> <img class="after" alt="…">   (or two <svg>s)
 *   </div>
 *
 * It adds the line and the two tags. The before is on the left of the line, the
 * after on the right. `share` is how much of the after you see, 0 to 100.
 */
function compare(
  el,
  {
    label = "Before and after",
    names = ["Before", "After"],
    start = 50,
    changed = () => {},
  } = {},
) {
  el.classList.add("track");
  const add = (className, text = "") => {
    const part = document.createElement("div");
    part.className = className;
    part.textContent = text;
    el.append(part);
  };
  add("tag-before", names[0]);
  add("tag-after", names[1]);
  add("thumb");
  const line = slider(el, {
    values: [100 - start],
    labels: [label],
    format: (n) => `${names[1]} ${100 - n}%`,
    changed: ([n]) => changed(100 - n),
  });
  changed(start);
  let frame;
  el.addEventListener("pointerdown", () => cancelAnimationFrame(frame), true);
  el.addEventListener("keydown", () => cancelAnimationFrame(frame), true);
  return {
    show(what) {
      const to = 100 - ({ before: 0, after: 100 }[what] ?? what);
      const from = line.values()[0];
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const began = performance.now();
      cancelAnimationFrame(frame);
      const step = (now) => {
        const t = calm ? 1 : Math.min(1, Math.max(0, now - began) / 350);
        const n = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
        line.set([n]);
        changed(100 - n);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      step(calm ? began : performance.now());
    },
  };
}
