/**
 * A scratch card: rub the cover off with a finger or a mouse, and see what's under it. Needs
 * scratch.css.
 *
 *   const s = scratch(el, { done: () => …, button, cover: "#b8bcc4", text: "Scratch here" });
 *   s.reset();
 *
 *   <div id="el"> <p>You won a free coffee</p> </div>  <button id="button">Reveal it</button>
 *
 * - `button` shows it at once, for a keyboard and for whoever can't scratch. Always give it.
 * - After half of it is gone, the rest fades away and `done` is called, once.
 * - What's under it isn't read out before that. Then it is.
 */
function scratch(
  el,
  {
    done = () => {},
    button,
    cover = "#b4b8c0",
    text = "Scratch here",
    ink = "#3f4450",
    size = 44,
    enough = 0.5,
  } = {},
) {
  el.classList.add("scratch");
  const inside = document.createElement("div");
  inside.className = "scratch-prize";
  inside.append(...el.childNodes);
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const status = document.createElement("div");
  status.className = "scratch-status";
  status.setAttribute("role", "status");
  el.append(inside, canvas, status);
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  let over = false;
  let lines = []; // to draw it again when the size changes, from 0 to 1
  function paint() {
    const w = el.clientWidth;
    const h = el.clientHeight;
    const dpr = devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.fillStyle = cover;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = "rgb(255 255 255 / 0.18)";
    for (let i = -h; i < w; i += 22) {
      pen.beginPath();
      pen.moveTo(i, h);
      pen.lineTo(i + h, 0);
      pen.lineTo(i + h + 8, 0);
      pen.lineTo(i + 8, h);
      pen.fill();
    }
    pen.fillStyle = ink;
    pen.font = `600 16px ${getComputedStyle(el).fontFamily}`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(text, w / 2, h / 2);
    lines.forEach(([a, b]) => rub(a, b));
  }
  function rub(a, b) {
    const w = el.clientWidth;
    const h = el.clientHeight;
    pen.save();
    pen.globalCompositeOperation = "destination-out";
    pen.lineWidth = size;
    pen.lineCap = "round";
    pen.beginPath();
    pen.moveTo(a.x * w, a.y * h);
    pen.lineTo(b.x * w + 0.01, b.y * h);
    pen.stroke();
    pen.restore();
  }
  function gone() {
    const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
    let clear = 0;
    let all = 0;
    for (let i = 3; i < data.length; i += 4 * 97) {
      all++;
      if (data[i] < 40) clear++;
    }
    return clear / all;
  }
  function show() {
    if (over) return;
    over = true;
    el.toggleAttribute("data-done", true);
    inside.inert = false;
    inside.removeAttribute("aria-hidden");
    status.textContent = inside.textContent.trim().replace(/\s+/g, " ");
    if (button) button.disabled = true;
    done();
  }
  let last = null;
  const at = (e) => {
    const r = el.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
    };
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (over || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    last = at(e);
    lines.push([last, last]);
    rub(last, last);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!last || !e.isPrimary) return;
    // All the points in between, so a fast finger leaves one line and not dots.
    for (const p of e.getCoalescedEvents?.() ?? [e]) {
      const now = at(p);
      lines.push([last, now]);
      rub(last, now);
      last = now;
    }
  });
  const up = () => {
    if (!last) return;
    last = null;
    if (gone() >= enough) show();
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  button?.addEventListener("click", show);
  function reset() {
    over = false;
    lines = [];
    el.removeAttribute("data-done");
    inside.inert = true;
    inside.setAttribute("aria-hidden", "true");
    status.textContent = "";
    if (button) button.disabled = false;
    paint();
  }
  reset();
  new ResizeObserver(() => !over && paint()).observe(el);
  return { reset, show };
}
