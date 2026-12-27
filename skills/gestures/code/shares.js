/**
 * Divide something: drag the line between two parts of a pie or a bar, and one gets what
 * the other gives. The total never changes. For budgets, time, a split bill. Needs
 * shares.css.
 *
 *   const s = shares(el, {
 *     label: "Food budget",
 *     parts: [{ name: "Groceries", value: 420, color: "#2f7d4f" }, …],
 *     step: 5, min: 0,
 *     kind: "pie",                          // or "bar"
 *     format: (n) => `€${n}`,
 *     changed: (parts) => save(parts),
 *   });
 *   s.undo(); s.parts(); s.set(parts);
 *
 *   <div id="el"></div>
 *
 * - It draws the pie or the bar, a grip on every line, and a list with every name, amount
 *   and percentage. Everything follows while you drag, so don't write those yourself.
 * - `fixed: true` on a part, like the rent: the lines next to it don't move.
 * - Keys, on a grip: arrows by a step, with Shift ten, Escape puts it back while dragging.
 * - Two to seven parts. Smaller ones than that go together in "Other".
 */
function shares(
  el,
  {
    label = "Parts",
    parts,
    step = 1,
    min = 0,
    kind = "pie",
    format = (n) => String(n),
    changed = () => {},
  } = {},
) {
  const NS = "http://www.w3.org/2000/svg";
  const COLORS = [
    "#2563eb",
    "#0f8a5f",
    "#c2410c",
    "#7c3aed",
    "#b4257a",
    "#0e7490",
    "#6b7280",
  ];
  const copy = (l) => l.map((p) => ({ ...p }));
  let list = copy(parts);
  let past = [];
  const pie = kind === "pie";
  el.classList.add("shares");
  el.dataset.kind = kind;
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", label);
  el.innerHTML = `<div class="shares-shape">${pie ? '<svg viewBox="-100 -100 200 200" aria-hidden="true"></svg>' : '<div class="shares-bar" aria-hidden="true"></div>'}</div><ul class="shares-list"></ul>`;
  const shape = el.firstElementChild;
  const face = shape.firstElementChild;
  const names = el.lastElementChild;
  const total = () => list.reduce((n, p) => n + p.value, 0);
  const color = (p, i) => p.color ?? COLORS[i % COLORS.length];
  const point = (share, r) => {
    const a = share * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  /** In a pie the last one also has a line, with the first. */
  const count = () => (pie && list.length > 2 ? list.length : list.length - 1);
  const pair = (i) => [list[i], list[(i + 1) % list.length]];
  let turn = 0; // so the first line moves too, and not the whole pie
  let grips = [];

  function build() {
    grips.forEach((g) => g.remove());
    face.replaceChildren();
    names.replaceChildren();
    for (const [i, p] of list.entries()) {
      const piece = pie
        ? document.createElementNS(NS, "path")
        : document.createElement("i");
      if (pie) piece.setAttribute("fill", color(p, i));
      else piece.style.background = color(p, i);
      face.append(piece);
      const row = document.createElement("li");
      row.innerHTML = "<i></i><span></span><strong></strong><small></small>";
      row.firstChild.style.background = color(p, i);
      row.children[1].textContent = p.name;
      names.append(row);
    }
    grips = Array.from({ length: count() }, (_, i) => {
      const g = document.createElement("div");
      g.className = "shares-grip";
      const [a, b] = pair(i);
      if (a.fixed || b.fixed) g.hidden = true;
      g.tabIndex = 0;
      g.setAttribute("role", "slider");
      g.setAttribute("aria-label", `Between ${a.name} and ${b.name}`);
      shape.append(g);
      attach(g, i);
      return g;
    });
    draw();
  }
  function draw() {
    const all = total() || 1;
    let at = turn;
    for (const [i, p] of list.entries()) {
      const share = p.value / all;
      const piece = face.children[i];
      if (pie) {
        const [x1, y1] = point(at, 100);
        const [x2, y2] = point(at + share, 100);
        piece.setAttribute(
          "d",
          share >= 0.9999
            ? "M0 -100A100 100 0 1 1 -0.01 -100Z"
            : share
              ? `M0 0L${x1} ${y1}A100 100 0 ${share > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`
              : "",
        );
      } else piece.style.flexGrow = p.value;
      at += share;
      const row = names.children[i];
      row.children[2].textContent = format(p.value);
      row.children[3].textContent = `${Math.round(share * 100)}%`;
      const g = grips[i];
      if (!g) continue;
      const [a, b] = pair(i);
      if (pie) {
        const [x, y] = point(at, 41);
        g.style.left = `${50 + x}%`;
        g.style.top = `${50 + y}%`;
        g.style.rotate = `${at * 360}deg`;
      } else g.style.left = `${at * 100}%`;
      g.setAttribute("aria-valuemin", min);
      g.setAttribute("aria-valuemax", a.value + b.value - min);
      g.setAttribute("aria-valuenow", a.value);
      g.setAttribute(
        "aria-valuetext",
        `${a.name} ${format(a.value)}, ${b.name} ${format(b.value)}`,
      );
    }
  }
  /** Gives `value` to the part before the line, and the rest of the two to the next. */
  function give(i, value) {
    const [a, b] = pair(i);
    const both = a.value + b.value;
    const digits = (String(step).split(".")[1] ?? "").length;
    const next = Number(
      Math.max(
        min,
        Math.min(both - min, Math.round(value / step) * step),
      ).toFixed(digits),
    );
    // The last line is also where the first part starts.
    if (i === list.length - 1) turn += (next - a.value) / (total() || 1);
    a.value = next;
    b.value = Number((both - next).toFixed(digits));
    draw();
  }
  function attach(g, i) {
    let from;
    let was;
    let last;
    let moved;
    const where = (e) => {
      const r = face.getBoundingClientRect();
      if (!pie) return ((e.clientX - r.left) / r.width) * total();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      // Close to the middle a pixel is half a turn, so nothing happens there.
      if (Math.hypot(x, y) < r.width * 0.08) return null;
      return (Math.atan2(y, x) / (Math.PI * 2)) * total();
    };
    const move = (e) => {
      const now = where(e);
      if (now === null || last === null) return;
      let by = now - last;
      const all = total();
      if (pie) by = ((((by + all / 2) % all) + all) % all) - all / 2; // the short way
      last = now;
      moved += by;
      give(i, from[i].value + moved);
    };
    const done = (e) => {
      if (e.type === "keydown" && e.key !== "Escape") return;
      removeEventListener("keydown", done, true);
      g.removeEventListener("pointermove", move);
      g.removeEventListener("pointerup", done);
      g.removeEventListener("pointercancel", done);
      el.removeAttribute("data-dragging");
      if (e.type !== "pointerup") {
        list = from;
        turn = was;
        return draw();
      }
      if (from.some((p, k) => p.value !== list[k].value)) {
        past.push(from);
        changed(copy(list));
      }
    };
    g.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      g.focus({ preventScroll: true, focusVisible: false });
      g.setPointerCapture(e.pointerId);
      from = copy(list);
      was = turn;
      last = where(e);
      moved = 0;
      el.toggleAttribute("data-dragging", true);
      g.addEventListener("pointermove", move);
      g.addEventListener("pointerup", done);
      g.addEventListener("pointercancel", done);
      addEventListener("keydown", done, true);
    });
    g.addEventListener("keydown", (e) => {
      const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[
        e.key
      ];
      if (!way) return;
      e.preventDefault();
      past.push(copy(list));
      give(i, list[i].value + way * step * (e.shiftKey ? 10 : 1));
      changed(copy(list));
    });
  }
  el.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "z" || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    undo();
  });
  function undo() {
    if (!past.length) return;
    list = past.pop();
    turn = 0;
    draw();
    changed(copy(list));
  }
  build();
  return {
    undo,
    parts: () => copy(list),
    set(next) {
      list = copy(next);
      past = [];
      turn = 0;
      build();
    },
  };
}
