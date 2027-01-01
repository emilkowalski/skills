/**
 * A line or bar chart you can read on any screen: values on hover, on a tap and with the
 * arrow keys, round numbers on the side, dates that never run into each other. Needs
 * chart.css.
 *
 *   const c = chart(el, {
 *     label: "Revenue per day",
 *     points: [{ label: "Dec 1", value: 1240 }, …],
 *     kind: "line",                         // or "bars"
 *     format: (n) => `€${n.toLocaleString()}`,
 *     compare: [{ label: "Nov 1", value: 980 }, …],   // the period before, as a dashed line
 *     names: ["This month", "Last month"],
 *   });
 *   c.set(points, compare);                 // another period, or another number
 *
 *   <div id="el"></div>
 *
 * - Fills the width it gets. The height is --chart-height, 260px.
 * - `short: (n) => …` writes the numbers on the side, if `format` is too long for that.
 *   `full: (point) => "Tuesday, December 1"` is what the box says, if a label is short.
 * - A tap shows a day and leaves it there. Another tap beside the chart puts it away.
 * - The scale starts at 0, so twice as high is twice as much. `from` sets another start.
 * - `range: ({ from, to }) => …` lets people drag over a part of it, with a mouse or a
 *   finger, or Shift and the arrow keys: from and to are points, and null when it's put
 *   away again. Show what happened in between next to the chart.
 * - Colors: --chart, and --chart-before for the period before.
 */
function chart(
  el,
  {
    label = "Chart",
    points,
    kind = "line",
    format = (n) => n.toLocaleString(),
    short = format,
    full = (p) => p.label,
    compare = null,
    names = ["Now", "Before"],
    from = 0,
    range = null,
  },
) {
  const NS = "http://www.w3.org/2000/svg";
  const make = (name, attributes = {}, text) => {
    const n = document.createElementNS(NS, name);
    for (const k in attributes) n.setAttribute(k, attributes[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  el.classList.add("chart");
  el.innerHTML = "";
  const svg = make("svg", { "aria-hidden": "true" });
  const hit = document.createElement("div");
  hit.className = "chart-hit";
  hit.tabIndex = 0;
  // Arrows go from day to day, and each one is read out.
  hit.setAttribute("role", "slider");
  hit.setAttribute("aria-label", label);
  const tip = document.createElement("div");
  tip.className = "chart-tip";
  tip.hidden = true;
  const cross = make("line", { class: "chart-cross" });
  const dots = [
    make("circle", { class: "chart-dot chart-was", r: 4 }),
    make("circle", { class: "chart-dot", r: 5 }),
  ];
  const legend = document.createElement("p");
  legend.className = "chart-legend";
  el.append(legend, svg, hit, tip);
  let at = -1;
  let box = { left: 0, top: 12, width: 0, height: 0 };
  let top = 1;

  /** 0, 250, 500: steps of 1, 2, 2.5 or 5, about four of them. */
  function scale() {
    const values = [...points, ...(compare ?? [])].map((p) => p.value);
    const most = Math.max(...values, from + 1e-9);
    const rough = (most - from) / 4;
    const ten = 10 ** Math.floor(Math.log10(rough));
    const step =
      [1, 2, 2.5, 5, 10].map((n) => n * ten).find((n) => n >= rough) ?? rough;
    const list = [from];
    while (list.at(-1) < most - 1e-9)
      list.push(Number((list.at(-1) + step).toPrecision(12)));
    return list;
  }
  const slot = () => box.width / points.length;
  const x = (i) =>
    kind === "bars"
      ? box.left + slot() * (i + 0.5)
      : box.left +
        (points.length > 1
          ? (box.width * i) / (points.length - 1)
          : box.width / 2);
  const y = (n) =>
    box.top + box.height - ((n - from) / (top - from || 1)) * box.height;

  function draw() {
    const w = svg.clientWidth;
    const h = svg.clientHeight;
    if (!w || !h) return;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    legend.hidden = !compare;
    legend.innerHTML = "<span></span><span></span>";
    [...legend.children].forEach((s, i) => (s.textContent = names[i]));
    if (!points.length) return;
    const ticks = scale();
    top = ticks.at(-1);
    /* The numbers decide how much room they get. */
    const numbers = ticks.map((n) => {
      const t = make(
        "text",
        { class: "chart-text", "text-anchor": "end" },
        short(n),
      );
      svg.append(t);
      return t;
    });
    const side = Math.max(...numbers.map((t) => t.getBBox().width));
    box = { left: side + 12, top: 12, width: w - side - 24, height: h - 44 };
    numbers.forEach((t, i) => {
      t.setAttribute("x", side);
      t.setAttribute("y", y(ticks[i]) + 4);
      svg.prepend(
        make("line", {
          class: "chart-line",
          x1: box.left,
          x2: w - 12,
          y1: y(ticks[i]),
          y2: y(ticks[i]),
        }),
      );
    });
    /* As many labels as fit, evenly, counted from the last one. */
    const names_ = points.map((p) => {
      const t = make(
        "text",
        { class: "chart-text", "text-anchor": "middle" },
        p.label,
      );
      svg.append(t);
      return t;
    });
    const widths = names_.map((t) => t.getBBox().width);
    const gap = points.length > 1 ? x(1) - x(0) : box.width;
    const every = Math.max(1, Math.ceil((Math.max(...widths) + 16) / gap));
    names_.forEach((t, i) => {
      if ((points.length - 1 - i) % every) return t.remove();
      const half = widths[i] / 2;
      t.setAttribute("x", Math.max(half, Math.min(w - half, x(i))));
      t.setAttribute("y", h - 8);
    });
    const path = (list) =>
      list.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.value)}`).join("");
    if (kind === "bars") {
      const wide = Math.min(48, Math.max(2, slot() * 0.64));
      points.forEach((p, i) => {
        const tall = Math.max(p.value > from ? 2 : 0, y(from) - y(p.value));
        svg.append(
          make("rect", {
            class: "chart-bar",
            "data-i": i,
            x: x(i) - wide / 2,
            y: y(from) - tall,
            width: wide,
            height: tall,
            rx: Math.min(4, wide / 4),
          }),
        );
      });
    } else {
      const last = x(points.length - 1);
      svg.append(
        make("path", {
          class: "chart-area",
          d: `${path(points)}L${last} ${y(from)}L${x(0)} ${y(from)}Z`,
        }),
        make("path", { class: "chart-path", d: path(points) }),
      );
    }
    if (compare)
      svg.append(
        make("path", {
          class: "chart-path chart-was",
          d: path(compare.slice(0, points.length)),
        }),
      );
    svg.append(cross, ...dots);
    mark(at);
    shade();
  }

  function mark(i) {
    at = i;
    const p = points[i];
    tip.hidden = cross.style.display = "";
    for (const bar of svg.querySelectorAll(".chart-bar"))
      bar.toggleAttribute("data-dim", !!p && Number(bar.dataset.i) !== i);
    const before = compare?.[i];
    dots[0].style.display = p && before ? "" : "none";
    dots[1].style.display = p && kind !== "bars" ? "" : "none";
    cross.style.display = p && kind !== "bars" ? "" : "none";
    tip.hidden = !p;
    const now = p ?? points.at(-1);
    hit.setAttribute("aria-valuemin", 0);
    hit.setAttribute("aria-valuemax", Math.max(0, points.length - 1));
    hit.setAttribute("aria-valuenow", p ? i : Math.max(0, points.length - 1));
    if (now)
      hit.setAttribute("aria-valuetext", `${full(now)}: ${format(now.value)}`);
    if (!p) return;
    cross.setAttribute("x1", x(i));
    cross.setAttribute("x2", x(i));
    cross.setAttribute("y1", box.top);
    cross.setAttribute("y2", box.top + box.height);
    dots[1].setAttribute("cx", x(i));
    dots[1].setAttribute("cy", y(p.value));
    if (before) {
      dots[0].setAttribute("cx", x(i));
      dots[0].setAttribute("cy", y(before.value));
    }
    tip.replaceChildren();
    const line = (name, value, className = "") => {
      const row = document.createElement("div");
      row.className = className;
      const a = document.createElement("span");
      const b = document.createElement("strong");
      a.textContent = name;
      b.textContent = value;
      row.append(a, b);
      tip.append(row);
    };
    line(full(p), format(p.value));
    if (before) line(full(before), format(before.value), "chart-was");
    // Beside the point, on the side with room, and never off the chart.
    const w = tip.offsetWidth;
    const wide = svg.clientWidth;
    const right = x(i) + 14 + w <= wide;
    const left = right ? x(i) + 14 : x(i) - 14 - w;
    const high = y(p.value) - tip.offsetHeight / 2;
    const up = svg.getBoundingClientRect().top - el.getBoundingClientRect().top;
    const h = tip.offsetHeight;
    if (right || left >= 0) {
      tip.style.left = `${left}px`;
      tip.style.top = `${up + Math.max(0, Math.min(box.top + box.height - h, high))}px`;
      return;
    }
    // On a phone there's no room beside it. Above it then, or under it, never on it.
    const above = y(p.value) - 16 - h;
    tip.style.left = `${Math.max(0, Math.min(wide - w, x(i) - w / 2))}px`;
    tip.style.top = `${up + (above > -h / 2 ? above : y(p.value) + 16)}px`;
  }
  /* A part of it, from one point to another. */
  let part = null; // [start, end], in the order it was dragged
  const area = make("rect", { class: "chart-range", rx: 4 });
  function shade() {
    if (!part) return area.remove();
    const [a, b] = [...part].sort((m, n) => m - n);
    const half = kind === "bars" ? slot() / 2 : 0;
    area.setAttribute("x", x(a) - half);
    area.setAttribute("width", Math.max(2, x(b) - x(a) + half * 2));
    area.setAttribute("y", box.top);
    area.setAttribute("height", box.height);
    svg.prepend(area);
  }
  function select(next) {
    if (String(next) === String(part)) return;
    part = next;
    shade();
    if (!next) return range({ from: null, to: null });
    const [a, b] = [...next].sort((m, n) => m - n);
    range({ from: points[a], to: points[b] });
  }
  function closest(e) {
    const px = e.clientX - svg.getBoundingClientRect().left;
    const i =
      kind === "bars"
        ? Math.floor((px - box.left) / slot())
        : Math.round(((px - box.left) / box.width) * (points.length - 1));
    return Math.max(0, Math.min(points.length - 1, i));
  }
  // A finger goes along it sideways, and scrolls the page the other way.
  for (const type of ["pointerdown", "pointermove"])
    hit.addEventListener(type, (e) => {
      if (!points.length) return;
      if (type === "pointermove" && e.pointerType !== "mouse" && !e.buttons)
        return;
      const i = closest(e);
      if (i !== at) mark(i);
      if (!range || e.button > 0) return;
      if (type === "pointerdown") {
        if (e.pointerType === "mouse") hit.setPointerCapture(e.pointerId);
        first = e.shiftKey && part ? part[0] : i;
        fresh = true;
      } else if (e.buttons && first !== null && (i !== first || !fresh)) {
        fresh = false;
        select([first, i]);
      }
    });
  let first = null;
  let fresh = false; // pressed, and not dragged yet
  hit.addEventListener("click", () => range && fresh && select(null));
  hit.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse" && document.activeElement !== hit) mark(-1);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!el.contains(e.target) && at >= 0) mark(-1);
  });
  hit.addEventListener("focus", () => {
    if (at < 0 && hit.matches(":focus-visible")) mark(points.length - 1);
  });
  hit.addEventListener("blur", () => mark(-1));
  hit.addEventListener("keydown", (e) => {
    const last = points.length - 1;
    const now = at < 0 ? last : at;
    const to = {
      ArrowLeft: now - 1,
      ArrowDown: now - 1,
      ArrowRight: now + 1,
      ArrowUp: now + 1,
      PageUp: now + 7,
      PageDown: now - 7,
      Home: 0,
      End: last,
    }[e.key];
    if (e.key === "Escape" && (at >= 0 || part)) {
      if (part) select(null);
      return mark(-1);
    }
    if (to === undefined) return;
    e.preventDefault();
    const i = Math.max(0, Math.min(last, to));
    if (range) select(e.shiftKey ? [part?.[0] ?? now, i] : null);
    mark(i);
  });

  new ResizeObserver(draw).observe(svg);
  draw();
  return {
    set(next, before = null) {
      points = next;
      compare = before;
      at = -1;
      if (part) select(null);
      draw();
    },
  };
}
