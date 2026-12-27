/**
 * A round knob you turn: grab it near its edge and go around, or in the middle
 * and drag up and down. Also scroll wheel and keys. Needs drag.js.
 *
 *   knob(el, { min: 0, max: 100, value: 40, label: "Volume",
 *     format: (n) => `${n}%`, changed: (n) => … });
 *
 *   <div class="knob"><div class="knob-mark"></div></div>
 *   .knob { position: relative; width: 120px; aspect-ratio: 1; border-radius: 50%; cursor: grab; }
 *   .knob-mark { position: absolute; inset: 0; rotate: var(--turn); }   // put the line at its top
 *   // an arc around it: conic-gradient(from 225deg, orange calc(var(--share) * 270deg), #333 0 270deg, transparent 0)
 *
 * Ticks or numbers around it belong to it: people put their finger there too. Let the knob
 * reach that far: .knob::after { content: ""; position: absolute; inset: -32px; border-radius: 50%; }
 *
 * Keep the mark at the edge, in the outer fifth, so it never runs through a number in the
 * middle.
 *
 * It sets --turn, from -135deg to 135deg, and --share, from 0 to 1. Double click
 * goes back to the first value.
 */
function knob(
  el,
  {
    min = 0,
    max = 100,
    step = 1,
    value = min,
    label,
    format = String,
    changed = () => {},
  } = {},
) {
  const SWEEP = 270;
  const first = value;
  let now = value;
  const snap = (n) =>
    Number(
      Math.max(
        min,
        Math.min(max, min + Math.round((n - min) / step) * step),
      ).toFixed(6),
    );
  function draw() {
    const share = (now - min) / (max - min);
    el.style.setProperty("--share", share);
    el.style.setProperty("--turn", `${(share - 0.5) * SWEEP}deg`);
    el.setAttribute("aria-valuenow", now);
    el.setAttribute("aria-valuetext", format(now));
  }
  function set(n) {
    const next = snap(n);
    if (next === now) return;
    now = next;
    draw();
    changed(now);
  }
  el.tabIndex = 0;
  el.setAttribute("role", "slider");
  el.setAttribute("aria-valuemin", min);
  el.setAttribute("aria-valuemax", max);
  if (label) el.setAttribute("aria-label", label);

  let last; // where the finger was, seen from the middle
  let raw = 0; // not rounded, so slow turns add up
  let before = 0;
  let upright = false;
  let turned = -Infinity; // when it was last dragged
  const seen = (e) => {
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2;
    const y = e.clientY - r.top - r.height / 2;
    // The middle, where an angle means nothing. On a big dial that's a small part.
    const core = Math.min(r.width * 0.2, 28);
    return { x, y, far: Math.hypot(x, y), core };
  };
  // From where they pressed, so there and back again changes nothing.
  let press;
  el.addEventListener("pointerdown", (e) => (press = seen(e)));
  drag(el, {
    axis: "both",
    start() {
      last = press;
      // From near the middle an angle means nothing, so that's up and down, all
      // the way until they let go.
      upright = last.far < last.core;
      raw = before = now;
      el.toggleAttribute("data-dragging", true);
    },
    move({ event }) {
      const p = seen(event);
      let turn;
      if (upright) turn = (last.y - p.y) * 1.5;
      else {
        // Only going around counts. Straight through the middle, where the
        // angle flips from one side to the other, turns nothing.
        const far = Math.max(p.core, last.far, p.far);
        const around = last.x * p.y - last.y * p.x;
        const way = last.x * p.x + last.y * p.y;
        turn =
          last.far > p.core && p.far > p.core && way > 0
            ? (Math.atan2(around, way) * 180) / Math.PI
            : ((around / far ** 2) * 180) / Math.PI;
      }
      last = p;
      raw += (turn / SWEEP) * (max - min);
      // A little slack at the ends, so it turns back right away.
      raw = Math.max(min, Math.min(max, raw));
      set(raw);
    },
    end({ cancelled }) {
      el.removeAttribute("data-dragging");
      turned = performance.now();
      if (cancelled) set(before);
    },
  });
  let wound = 0;
  el.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      wound -= e.deltaY;
      const steps = Math.trunc(wound / 20);
      wound -= steps * 20;
      if (steps) set(now + steps * Math.max(step, (max - min) / 100));
    },
    { passive: false },
  );
  // Two quick turns are no double click.
  el.addEventListener("dblclick", () => {
    if (performance.now() - turned > 700) set(first);
  });
  el.addEventListener("keydown", (e) => {
    const big = (max - min) / 10;
    const to = {
      ArrowUp: now + step,
      ArrowRight: now + step,
      ArrowDown: now - step,
      ArrowLeft: now - step,
      PageUp: now + big,
      PageDown: now - big,
      Home: min,
      End: max,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    set(to);
  });
  draw();
  return { value: () => now, set };
}
