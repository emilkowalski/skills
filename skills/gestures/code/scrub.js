/**
 * Drag on the label of a number to change it, like in Figma. Needs drag.js.
 *
 *   scrub(label, input, { step: 1, min: 0, max: 400, changed: (n) => … });
 *
 *   <label class="scrub" for="w">W</label> <input id="w" inputmode="decimal" value="240">
 *   .scrub { cursor: ew-resize; user-select: none; }
 *
 * Shift goes ten times as fast, Alt ten times as fine. Escape puts it back. In the
 * field, up and down change it too, and typing something like 240/3 works it out.
 */
function scrub(
  label,
  input,
  { step = 1, min = -Infinity, max = Infinity, changed = () => {} } = {},
) {
  const digits = (String(step).split(".")[1] ?? "").length;
  const keep = (n) =>
    Number(Math.max(min, Math.min(max, n)).toFixed(digits + 1));
  const read = () => {
    const text = input.value.replace(",", ".").replace(/[^\d.+\-*/() ]/g, "");
    const parts = text.match(
      /^\s*(-?[\d.]+)\s*(?:([+\-*/])\s*(-?[\d.]+))?\s*$/,
    );
    if (!parts) return NaN;
    const [a, b] = [Number(parts[1]), Number(parts[3])];
    return { "+": a + b, "-": a - b, "*": a * b, "/": a / b }[parts[2]] ?? a;
  };
  let now = keep(read() || 0);
  const set = (n, tell = true) => {
    const next = keep(n);
    input.value = next;
    if (next === now) return;
    now = next;
    if (tell) changed(now);
  };
  let raw = 0;
  let last = 0;
  let before = 0;
  drag(label, {
    axis: "x",
    any: () => true,
    start(e) {
      before = raw = now;
      last = e.clientX;
      document.documentElement.style.cursor = "ew-resize";
    },
    move({ event }) {
      const k = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
      raw += (event.clientX - last) * step * k;
      last = event.clientX;
      raw = Math.max(min, Math.min(max, raw));
      const grid = step * (event.altKey ? 0.1 : event.shiftKey ? 10 : 1);
      set(Math.round(raw / grid) * grid);
    },
    end({ cancelled }) {
      document.documentElement.style.cursor = "";
      if (cancelled) set(before);
    },
  });
  label.style.touchAction = "none";
  const done = () => {
    const n = read();
    set(Number.isFinite(n) ? n : now);
  };
  input.addEventListener("blur", done);
  input.addEventListener("focus", () => input.select());
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      done();
      input.select();
    }
    if (e.key === "Escape") input.value = now;
    const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    done();
    set(now + by * step * (e.shiftKey ? 10 : 1));
    input.select();
  });
  return { set: (n) => set(n, false), value: () => now };
}
