/**
 * Draw or sign with a finger, a pen or a mouse. The line is smooth, gets thinner
 * when it's fast, and stays sharp on every screen. Needs sign.css.
 *
 *   const s = sign(box, { color: "#111", changed: (empty) => (save.disabled = empty) });
 *   s.undo(); s.clear(); s.redo(); s.set({ color, width });
 *   const blob = await s.image();             // a PNG, cut to the drawing
 *
 *   <div class="sign" aria-label="Your signature"></div>
 *
 * The drawing is kept as lines, so it survives turning the phone. ⌘Z and Ctrl+Z
 * undo. Someone who can't draw needs another way: for a signature, a field where
 * they type their name and `s.write("Ada Lovelace")`.
 */
function sign(
  box,
  { color = "#111", width = 3, taper = true, changed = () => {} } = {},
) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  box.classList.add("sign");
  box.append(canvas);
  box.tabIndex = 0;
  box.setAttribute("role", "img");
  const pen = canvas.getContext("2d");
  let lines = [];
  let past = []; // what Undo goes back to
  let future = [];
  let line = null;
  let id = null;
  let pencil = { color, width };

  function stroke(l, from = 1) {
    pen.strokeStyle = pen.fillStyle = l.color;
    pen.lineCap = pen.lineJoin = "round";
    const p = l.points;
    if (l.text) {
      pen.font = `italic 44px "Snell Roundhand", "Segoe Script", cursive`;
      pen.textBaseline = "middle";
      pen.fillText(l.text, p[0].x, p[0].y, box.clientWidth - 40);
      return;
    }
    if (p.length < 3) {
      pen.beginPath();
      pen.arc(p[0].x, p[0].y, l.width / 2 + 0.3, 0, 7);
      pen.fill();
    }
    // From middle to middle, with the points as handles: no corners.
    for (let i = Math.max(1, from); i < p.length; i++) {
      const a = p[i - 1];
      const b = p[i];
      const m =
        i > 1 ? { x: (p[i - 2].x + a.x) / 2, y: (p[i - 2].y + a.y) / 2 } : a;
      pen.lineWidth = b.w;
      pen.beginPath();
      pen.moveTo(m.x, m.y);
      pen.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
      if (i === p.length - 1 && l.done) pen.lineTo(b.x, b.y);
      pen.stroke();
    }
  }
  function redraw() {
    pen.clearRect(0, 0, box.clientWidth, box.clientHeight);
    for (const l of lines) stroke(l);
    box.toggleAttribute("data-empty", !lines.length);
  }
  function tell() {
    redraw();
    changed(!lines.length);
  }
  function change(next) {
    past.push(lines);
    future = [];
    lines = next;
    tell();
  }
  new ResizeObserver(() => {
    const k = devicePixelRatio || 1;
    canvas.width = Math.round(box.clientWidth * k);
    canvas.height = Math.round(box.clientHeight * k);
    pen.setTransform(k, 0, 0, k, 0, 0);
    redraw();
  }).observe(box);

  const place = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp };
  };
  function add(e) {
    const p = place(e);
    const q = line.points.at(-1);
    const far = Math.hypot(p.x - q.x, p.y - q.y);
    if (far < 1) return;
    const fast = far / Math.max(1, p.t - q.t);
    const wanted = taper
      ? line.width * Math.max(0.45, 1.25 - fast * 0.3)
      : line.width;
    p.w = q.w + (wanted - q.w) * 0.25;
    line.points.push(p);
    stroke(line, line.points.length - 1);
  }
  box.addEventListener("pointerdown", (e) => {
    if (id !== null || e.button !== 0) return;
    id = e.pointerId;
    box.setPointerCapture(id);
    line = { ...pencil, points: [{ ...place(e), w: pencil.width }] };
    stroke(line);
    box.removeAttribute("data-empty");
  });
  box.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    // Everything the pen did since the last frame, not only the last spot.
    const all = e.getCoalescedEvents?.() ?? [];
    for (const c of all.length ? all : [e]) add(c);
  });
  const up = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    line.done = true;
    change([...lines, line]);
    line = null;
  };
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  box.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "z" || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    e.shiftKey ? api.redo() : api.undo();
  });
  const api = {
    undo() {
      if (!past.length) return;
      future.push(lines);
      lines = past.pop();
      tell();
    },
    redo() {
      if (!future.length) return;
      past.push(lines);
      lines = future.pop();
      tell();
    },
    /** Undo brings it back. */
    clear: () => lines.length && change([]),
    write(text) {
      change(
        text
          ? [{ ...pencil, text, points: [{ x: 20, y: box.clientHeight / 2 }] }]
          : [],
      );
    },
    set: (next) => (pencil = { ...pencil, ...next }),
    empty: () => !lines.length,
    image() {
      const k = canvas.width / box.clientWidth;
      const all = lines.flatMap((l) => l.points);
      if (!all.length) return Promise.resolve(null);
      let [x, y, w, h] = [0, 0, canvas.width, canvas.height];
      if (!lines.some((l) => l.text)) {
        const edge = 12;
        const xs = all.map((p) => p.x);
        const ys = all.map((p) => p.y);
        x = Math.max(0, (Math.min(...xs) - edge) * k);
        y = Math.max(0, (Math.min(...ys) - edge) * k);
        w = Math.min(canvas.width - x, (Math.max(...xs) + edge) * k - x);
        h = Math.min(canvas.height - y, (Math.max(...ys) + edge) * k - y);
      }
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      out.getContext("2d").drawImage(canvas, x, y, w, h, 0, 0, w, h);
      return new Promise((done) => out.toBlob(done));
    },
  };
  tell();
  return api;
}
