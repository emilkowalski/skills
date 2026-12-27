/**
 * Handles you drag along a track: a value, a range with two ends, or the line
 * in a before/after picture. Needs drag.js.
 *
 *   slider(track, { min: 0, max: 2000, step: 10, values: [200, 900],
 *     labels: ["Lowest price", "Highest price"], format: (n) => `€${n}`,
 *     changed: ([low, high]) => …, done: ([low, high]) => save() });
 *
 *   <div class="track"><div class="fill"></div><div class="thumb"></div><div class="thumb"></div></div>
 *
 * It sets --a and --b on the track, from 0% to 100%. With one handle, --a stays 0%:
 *   .thumb { position: absolute; translate: -50% 0; left: var(--b) }  .thumb:first-of-type { left: var(--a) }
 *   .fill  { position: absolute; left: var(--a); right: calc(100% - var(--b)) }
 *   .after { clip-path: inset(0 0 0 var(--b)) }      // a before/after picture
 *
 * And --n, the last handle from 0 to 100 without a unit. For a before/after
 * picture, use it to take each label away before the line gets to it:
 *   .label-before { opacity: calc((var(--n) - 18) / 8) }
 *   .label-after  { opacity: calc((82 - var(--n)) / 8) }
 * What you write next to it, like a price or "60% restored", belongs in
 * `changed`, so it's right while it's dragged. `done` is for saving.
 *
 * Make the thumbs at least 24px and the track's own box 44px high, so a finger
 * can hit them. For a single plain value, <input type="range"> is simpler.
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
    changed = () => {},
    done = () => {},
    gap = 0,
  } = {},
) {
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
      thumb.setAttribute("aria-valuemin", i ? now[i - 1] + gap : min);
      thumb.setAttribute(
        "aria-valuemax",
        i < now.length - 1 ? now[i + 1] - gap : max,
      );
      thumb.setAttribute("aria-valuenow", now[i]);
      thumb.setAttribute("aria-valuetext", format(now[i]));
    });
  }
  /** Handles stop at each other, they don't cross. */
  function set(i, n) {
    const low = i ? now[i - 1] + gap : min;
    const high = i < now.length - 1 ? now[i + 1] - gap : max;
    const next = Math.max(low, Math.min(high, snap(n)));
    if (next === now[i]) return;
    now[i] = next;
    draw();
    changed([...now]);
  }

  thumbs.forEach((thumb, i) => {
    thumb.setAttribute("role", "slider");
    thumb.tabIndex = 0;
    if (labels[i]) thumb.setAttribute("aria-label", labels[i]);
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

  let held = 0;
  let off = 0; // between the finger and the middle of the handle
  const at = (x) => {
    const r = track.getBoundingClientRect();
    return min + ((x - r.left) / r.width) * (max - min);
  };
  /** Picks the handle for a press at `x`, and brings it there if it wasn't on
   *  one. */
  function take(x, target) {
    const on = thumbs.indexOf(target.closest(".thumb"));
    const n = at(x);
    held = on;
    off = on < 0 ? 0 : n - now[on];
    if (on < 0) {
      // The closest one. If they're on top of each other, the one that can go
      // that way.
      held = now.reduce((best, v, i) => {
        const d = Math.abs(v - n) - Math.abs(now[best] - n);
        return d < 0 || (d === 0 && n > v) ? i : best;
      }, 0);
      set(held, n);
    }
    thumbs[held].focus({ preventScroll: true });
  }
  let pressed = null;
  let stacked = false; // both handles in one spot when the drag began
  let before = null; // to go back to if it's cancelled
  track.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    before = [...now];
    pressed = { x: e.clientX, target: e.target };
    if (e.pointerType === "touch") return; // might be scrolling the page
    take(e.clientX, e.target);
    pressed = null;
    e.preventDefault(); // keeps the focus, and doesn't select the page
  });
  // A tap, or the end of a press with the mouse.
  track.addEventListener("click", () => {
    if (pressed) take(pressed.x, pressed.target);
    pressed = null;
    if (before?.some((n, i) => n !== now[i])) done([...now]);
  });
  drag(track, {
    axis: "x",
    start() {
      if (pressed) take(pressed.x, pressed.target);
      pressed = null;
      stacked = now.length > 1 && now[0] === now[1];
      track.toggleAttribute("data-dragging", true);
    },
    move({ event }) {
      const n = at(event.clientX) - off;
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
  draw();
  return {
    values: () => [...now],
    set(next) {
      next.forEach((n, i) => (now[i] = snap(n)));
      draw();
    },
  };
}
