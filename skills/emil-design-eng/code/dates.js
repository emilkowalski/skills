/**
 * A calendar to pick a day, or a first and a last one: stays, trips, reports.
 * Needs dates.css.
 *
 *   const d = dates(el, {
 *     nights: true,                        // a stay: the last day is checkout
 *     off: (date) => date.getDay() === 1,  // can't be picked, like a sold out night
 *     note: (date) => "€90",               // small text under the number, a price
 *     changed: ({ start, end, count }) => …,   // Dates or null. count: nights, or days
 *   });
 *   d.set(start, end); d.clear();
 *
 *   <div id="el"></div>
 *
 * - `range: false` picks one day. `min` is today unless you say otherwise, also `max`.
 * - Two months next to each other when there's room (`months`), one on a phone.
 * - The first click is the start, the second the end, and the days in between show
 *   while you point. A click before the start begins again. A mouse can drag too.
 * - A stay never runs over a night that's off, but can end on that day. A day after it
 *   says which night is in the way, and offers to start there instead.
 * - Keys: arrows, Home and End for the week, Page Up and Down for the month, Enter.
 *
 * Next to it, write the dates and the total from `changed`, and what's still missing:
 * "Now pick your checkout". Keep that line's height, so nothing jumps.
 */
function dates(
  el,
  {
    range = true,
    nights = false,
    months = 2,
    min = new Date(),
    max = null,
    start = null,
    end = null,
    off = () => false,
    note = () => "",
    changed = () => {},
  } = {},
) {
  const plus = (d, n) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const flat = (d) => d && plus(new Date(d), 0);
  const between = (a, b) => Math.round((b - a) / 864e5);
  const words = (options) => {
    const f = new Intl.DateTimeFormat([], options);
    return (d) => f.format(d);
  };
  const long = words({
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const title = words({ month: "long", year: "numeric" });
  const language = new Intl.Locale(navigator.language || "en");
  const monday = (language.getWeekInfo?.() ?? language.weekInfo)?.firstDay ?? 1;
  const column = (d) => (d.getDay() - monday + 7) % 7;
  min = flat(min);
  max = flat(max);
  start = flat(start);
  end = flat(end);
  let point = null; // the day under the mouse
  let at = start ?? min; // the one with the keyboard on it
  let first = new Date(at.getFullYear(), at.getMonth(), 1);
  let shown = 1;
  const cells = new Map(); // time → button

  el.classList.add("dates");
  const arrow = (d) =>
    `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  el.innerHTML = `<button type="button" class="dates-back" aria-label="Previous month">${arrow("m12 5-5 5 5 5")}</button><button type="button" class="dates-on" aria-label="Next month">${arrow("m8 5 5 5-5 5")}</button><div class="dates-months"></div><div class="dates-status" role="status"></div>`;
  const [back, on, box, status] = el.children;

  /* Why it can't end on that day, right above it. */
  const why = document.createElement("div");
  why.className = "dates-why";
  why.popover = "manual";
  why.setAttribute("role", "status");
  why.innerHTML = '<span></span><button type="button"></button>';
  el.append(why);
  const short = words({ month: "short", day: "numeric" });
  const hush = () => why.matches(":popover-open") && why.hidePopover();
  function explain(d, stop) {
    const what = nights ? "is taken" : "isn’t free";
    why.firstChild.textContent = `${short(stop)} ${what}, so it can’t go on to ${short(d)}.`;
    const again = why.lastChild;
    again.hidden = off(d);
    again.textContent = `Start on ${short(d)}`;
    again.onclick = () => {
      hush();
      start = null;
      pick(d);
      cells.get(+d)?.focus({ preventScroll: true });
    };
    why.showPopover();
    const r = cells.get(+d).getBoundingClientRect();
    const w = why.offsetWidth;
    const h = why.offsetHeight;
    const above = r.top - h - 6;
    why.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    why.style.top = `${above < 8 ? r.bottom + 6 : above}px`;
  }
  addEventListener(
    "pointerdown",
    (e) => !why.contains(e.target) && hush(),
    true,
  );
  addEventListener("scroll", hush, true);
  addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape" || !why.matches(":popover-open")) return;
      e.stopPropagation();
      e.preventDefault();
      hush();
    },
    true,
  );

  const picking = () => range && start && !end;
  /** The last day a stay from `start` can end on: the first night that's gone. */
  function limit() {
    for (let i = 0; i < 400; i++)
      if (off(plus(start, i + (nights ? 0 : 1))))
        return plus(start, i + (nights ? 0 : 1));
    return null;
  }
  function free(d, stop) {
    if (d < min || (max && d > max)) return false;
    if (!off(d)) return true;
    return !!(nights && picking() && stop && +d === +stop && d > start);
  }

  function build() {
    const had = el.contains(document.activeElement);
    cells.clear();
    box.replaceChildren(
      ...Array.from({ length: shown }, (_, i) => {
        const month = new Date(first.getFullYear(), first.getMonth() + i, 1);
        const part = document.createElement("div");
        part.className = "dates-month";
        part.setAttribute("role", "group");
        part.setAttribute("aria-label", title(month));
        const week = Array.from({ length: 7 }, (_, k) => {
          const d = new Date(2024, 0, 1 + ((monday + 6 + k) % 7)); // a Monday
          return `<span aria-hidden="true">${words({ weekday: "short" })(d).slice(0, 2)}</span>`;
        }).join("");
        part.innerHTML = `<h3>${title(month)}</h3><div class="dates-week">${week}</div><div class="dates-days"></div>`;
        const days = part.lastChild;
        for (let d = month; d.getMonth() === month.getMonth(); d = plus(d, 1)) {
          const b = document.createElement("button");
          b.type = "button";
          b.dataset.day = +d;
          b.style.gridColumnStart = d === month ? column(d) + 1 : "";
          const more = note(d);
          b.innerHTML = `<b>${d.getDate()}</b>`;
          if (more) {
            const small = document.createElement("small");
            small.textContent = more;
            b.append(small);
          }
          b.setAttribute("aria-label", `${long(d)}${more ? `, ${more}` : ""}`);
          cells.set(+d, b);
          days.append(b);
        }
        return part;
      }),
    );
    back.disabled = first <= new Date(min.getFullYear(), min.getMonth(), 1);
    on.disabled =
      !!max &&
      plus(first, 0) >=
        new Date(max.getFullYear(), max.getMonth() - shown + 1, 1);
    paint();
    if (had && !el.contains(document.activeElement))
      cells.get(+at)?.focus({ preventScroll: true });
  }

  function paint() {
    const stop = picking() ? limit() : null;
    // What it would be if they clicked now.
    const until =
      end ??
      (picking() && point > start && (!stop || point <= stop) ? point : null);
    if (!cells.has(+at) || !free(at, stop))
      at =
        [...cells.keys()].map((t) => new Date(t)).find((d) => free(d, stop)) ??
        at;
    for (const [time, b] of cells) {
      const d = new Date(time);
      const ok = free(d, stop);
      b.setAttribute("aria-disabled", !ok);
      b.tabIndex = time === +at ? 0 : -1;
      b.toggleAttribute("data-off", !ok);
      b.toggleAttribute("data-far", ok && !!stop && d > stop);
      b.toggleAttribute("data-start", !!start && time === +start);
      b.toggleAttribute("data-end", !!until && time === +until);
      b.toggleAttribute("data-in", !!until && d > start && d < until);
      b.toggleAttribute("data-maybe", !end && !!until);
      b.toggleAttribute("data-open", !!until && +until !== +start);
      b.setAttribute(
        "aria-pressed",
        (!!start && time === +start) || (!!end && time === +end),
      );
    }
  }
  const count = () =>
    start && end ? between(start, end) + (nights ? 0 : 1) : 0;
  function tell() {
    paint();
    status.textContent = !start
      ? ""
      : !range
        ? long(start)
        : end
          ? `${long(start)} to ${long(end)}`
          : `From ${long(start)}. Now pick the last day.`;
    changed({ start, end, count: count() });
  }
  function pick(d) {
    const stop = picking() ? limit() : null;
    if (stop && d > stop && d >= min && !(max && d > max))
      return explain(d, stop);
    if (!free(d, stop)) return;
    at = d;
    if (!range) start = d;
    else if (
      picking() &&
      (d > start || (!nights && +d === +start)) &&
      (!stop || d <= stop)
    )
      end = d;
    else if (off(d)) return;
    else {
      start = d;
      end = null;
    }
    point = null;
    tell();
  }
  function go(by) {
    first = new Date(first.getFullYear(), first.getMonth() + by, 1);
    build();
  }
  back.onclick = () => go(-1);
  on.onclick = () => go(1);

  const dayAt = (e) => {
    const b = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest?.("[data-day]");
    return b && el.contains(b) ? new Date(Number(b.dataset.day)) : null;
  };
  let from = null; // where a mouse went down
  box.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button === 0) from = dayAt(e);
  });
  box.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const d = dayAt(e);
    if (+d === +point) return;
    // Pressed on one day and on to another: that's the start, and now the end.
    if (from && range && d && +d !== +from && free(from, null) && !off(from)) {
      start = from;
      end = null;
      from = null;
      dragged = true;
      tell();
    }
    point = d;
    if (picking()) paint();
  });
  let dragged = false;
  addEventListener("pointerup", (e) => {
    from = null;
    if (!dragged) return;
    const d = dayAt(e);
    if (d && d > start) pick(d);
    setTimeout(() => (dragged = false));
  });
  box.addEventListener("pointerleave", () => {
    point = null;
    paint();
  });
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-day]");
    if (b && !dragged) pick(new Date(Number(b.dataset.day)));
  });
  box.addEventListener("keydown", (e) => {
    const b = e.target.closest("[data-day]");
    if (!b) return;
    const d = new Date(Number(b.dataset.day));
    const month = (n) => {
      const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
      return new Date(
        d.getFullYear(),
        d.getMonth() + n,
        Math.min(d.getDate(), last),
      );
    };
    let to = {
      ArrowLeft: () => plus(d, -1),
      ArrowRight: () => plus(d, 1),
      ArrowUp: () => plus(d, -7),
      ArrowDown: () => plus(d, 7),
      Home: () => plus(d, -column(d)),
      End: () => plus(d, 6 - column(d)),
      PageUp: () => month(-1),
      PageDown: () => month(1),
    }[e.key]?.();
    if (!to) return;
    e.preventDefault();
    if (to < min) to = min;
    if (max && to > max) to = max;
    // Over the ones that are off, in the same direction.
    const way = Math.sign(to - d);
    const stop = picking() ? limit() : null;
    for (let i = 0; i < 60 && !free(to, stop); i++) to = plus(to, way || 1);
    if (!free(to, stop)) return;
    at = to;
    const far =
      (to.getFullYear() - first.getFullYear()) * 12 +
      to.getMonth() -
      first.getMonth();
    if (far < 0) go(far);
    else if (far >= shown) go(far - shown + 1);
    point = to;
    paint();
    cells.get(+to)?.focus({ preventScroll: true });
  });

  new ResizeObserver(() => {
    const next = el.clientWidth >= 560 ? months : 1;
    if (next === shown) return;
    shown = next;
    build();
  }).observe(el);
  shown = el.clientWidth >= 560 ? months : 1;
  build();
  return {
    set(a, b = null) {
      start = flat(a);
      end = flat(b);
      if (start && !cells.has(+start))
        first = new Date(start.getFullYear(), start.getMonth(), 1);
      if (start) at = start;
      build();
      tell();
    },
    clear() {
      start = end = point = null;
      tell();
    },
    value: () => ({ start, end, count: count() }),
  };
}
