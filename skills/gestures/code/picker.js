/**
 * A color picker: a square for how strong and how bright, a strip for the hue, and
 * a field for the hex. Needs drag.js, pad.js, slider.js, slider.css and picker.css.
 *
 *   const p = picker(el, { value: "#2f6fed", changed: (hex) => …, swatches: ["#ef4444", …] });
 *   p.set("#ffcc00");
 *
 *   <div id="el" class="picker"></div>
 *
 * It makes everything in it, a copy button too. It fits next to something in a low
 * window as well as on a phone. Black and gray keep the hue you had.
 */
function picker(
  el,
  { value = "#2f6fed", swatches = [], changed = () => {} } = {},
) {
  el.innerHTML = `
    <div class="pad picker-square"><div class="pad-dot"></div></div>
    <div class="picker-side">
      <div class="track picker-hue"><div class="thumb"></div></div>
      <div class="picker-row"><span class="picker-now"></span>
        <label class="picker-hex"><span>Hex</span><input spellcheck="false" autocomplete="off" autocapitalize="off" maxlength="9"></label>
        <button type="button" class="picker-copy">Copy</button></div>
      <div class="picker-swatches" role="group" aria-label="Saved colors"></div>
      <p class="picker-say" role="status"></p>
    </div>`;
  const part = (s) => el.querySelector(s);
  const field = part("input");
  const say = part(".picker-say");
  let [h, s, v] = fromHex(value) ?? [0, 0, 0];
  let hex = "";

  const square = pad(part(".picker-square"), {
    x: s,
    y: 1 - v,
    label: "Color",
    format: (x, y) =>
      `Saturation ${Math.round(x * 100)}%, brightness ${Math.round((1 - y) * 100)}%`,
    changed(x, y) {
      s = x;
      v = 1 - y;
      draw(true);
    },
  });
  const strip = slider(part(".picker-hue"), {
    min: 0,
    max: 360,
    values: [Math.round(h)],
    labels: ["Hue"],
    format: (n) => `${n}°`,
    fixed: true,
    changed([n]) {
      h = n;
      draw(true);
    },
  });

  function draw(tell) {
    hex = toHex(h, s, v);
    el.style.setProperty("--picked", hex);
    el.style.setProperty("--hue", `hsl(${h} 100% 50%)`);
    if (document.activeElement !== field) field.value = hex;
    if (tell) changed(hex);
  }
  function set(next, tell = false) {
    const c = fromHex(next);
    if (!c) return false;
    s = c[1];
    v = c[2];
    if (s && v) h = c[0]; // gray has no hue, so it keeps the one it had
    square.set(s, 1 - v);
    strip.set([Math.round(h)]);
    draw(tell);
    return true;
  }
  // It follows while you type, as soon as it's a color.
  // Three digits only count when they're done, or typing #12345 shows #112233.
  let was = "";
  let typed = false; // or a press on the square would put the old color back
  field.addEventListener("input", () => {
    typed = true;
    say.textContent = "";
    if (/^#?[\da-f]{6}$/i.test(field.value.trim()))
      set(field.value.trim(), true);
  });
  field.addEventListener("focus", () => {
    was = hex;
    typed = false;
    field.select();
  });
  const read = () => {
    const text = field.value.trim();
    if (typed && !fromHex(text)) {
      set(was, hex !== was);
      say.textContent = `“${text}” isn’t a hex color, so it’s still ${was}.`;
    } else if (typed && text.toLowerCase().replace("#", "") !== hex.slice(1))
      set(text, true);
    typed = false;
    field.value = hex;
  };
  field.addEventListener("blur", read);
  // Before the square or the strip takes it over.
  el.addEventListener("pointerdown", (e) => e.target !== field && read(), true);
  field.addEventListener("keydown", (e) => e.key === "Enter" && field.blur());
  let timer;
  part(".picker-copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      field.focus();
      document.execCommand("copy");
    }
    part(".picker-copy").textContent = "Copied";
    clearTimeout(timer);
    timer = setTimeout(() => (part(".picker-copy").textContent = "Copy"), 1500);
  };
  for (const c of swatches) {
    const b = document.createElement("button");
    b.type = "button";
    b.style.setProperty("--c", c);
    b.setAttribute("aria-label", c);
    b.onclick = () => set(c, true);
    part(".picker-swatches").append(b);
  }
  draw();
  return { set, value: () => hex };

  function toHex(h_, s_, v_) {
    const f = (n) => {
      const k = (n + h_ / 60) % 6;
      return Math.round(
        255 * (v_ - v_ * s_ * Math.max(0, Math.min(k, 4 - k, 1))),
      );
    };
    return `#${[f(5), f(3), f(1)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  }
  function fromHex(text) {
    let t = text.replace("#", "");
    if (t.length === 3) t = [...t].map((c) => c + c).join("");
    if (!/^[\da-f]{6}$/i.test(t)) return null;
    const [r, g, b] = [0, 2, 4].map(
      (i) => parseInt(t.slice(i, i + 2), 16) / 255,
    );
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    const hue = !d
      ? 0
      : max === r
        ? ((g - b) / d + 6) % 6
        : max === g
          ? (b - r) / d + 2
          : (r - g) / d + 4;
    return [hue * 60, max ? d / max : 0, max];
  }
}
