/**
 * Blocks on a timeline, in rows: clips in an editor, bookings per room, a project plan.
 * Drag one to move it, also to another row, or its ends to make it longer or shorter.
 * Needs drag.js and timeline.css.
 *
 *   const t = timeline(el, {
 *     rows: ["Voice", "Music"],
 *     items: [{ id: "a", label: "Intro", row: 0, start: 0, end: 12, color: "#2563eb" }],
 *     to: 90, step: 1, unit: 12,              // one step snaps, a unit is px for 1
 *     mark: 10, format: (n) => `0:${String(n).padStart(2, "0")}`,   // the ruler
 *     changed: (items) => save(items),
 *   });
 *   t.add({ label: "Outro", row: 1, end: 8 });   // at the first free place
 *
 *   <div id="el" aria-label="Episode 12"></div>
 *
 * - For days use numbers too: 0 is the first day, and `format` turns it into a date.
 * - Blocks in one row never overlap. While you drag, a mark shows where it will land:
 *   the closest place where it fits.
 * - With a finger, tap a block first. Then it drags, and everything else scrolls.
 * - Keys, on a block: left and right move it, with Shift they change its end, up and
 *   down change the row, Delete removes it, ⌘Z or Ctrl+Z undoes. `t.hint` says how to
 *   use it, for a mouse or a finger. `t.selected()` and `selected: (item) => …` too.
 */
function timeline(
  el,
  {
    rows,
    items = [],
    from = 0,
    to = 60,
    step = 1,
    unit = 12,
    mark = 10,
    format = String,
    changed = () => {},
    selected = () => {},
  },
) {
  let list = items.map((i) => ({ ...i }));
  const past = [];
  const blocks = new Map(); // item → element
  let picked = null;
  const snap = (n) =>
    Number((from + Math.round((n - from) / step) * step).toFixed(6));
  const px = (n) => (n - from) * unit;

  el.classList.add("timeline");
  el.setAttribute("role", "group");
  el.innerHTML = `<div class="timeline-scroll"><div class="timeline-wide" style="--wide:${px(to)}px"><div class="timeline-ruler"></div></div></div><span class="timeline-status" role="status"></span>`;
  const scroll = el.firstChild;
  const wide = scroll.firstChild;
  const status = el.lastChild;
  for (let n = from; n <= to; n += mark)
    wide.firstChild.insertAdjacentHTML(
      "beforeend",
      `<span style="left:${px(n)}px">${format(n)}</span>`,
    );
  const tracks = rows.map((name) => {
    const row = document.createElement("div");
    row.className = "timeline-row";
    row.innerHTML = `<div class="timeline-name"></div><div class="timeline-track" style="--mark:${mark * unit}px"></div>`;
    row.firstChild.textContent = name;
    wide.append(row);
    return row.lastChild;
  });
  const ghost = document.createElement("div");
  ghost.className = "timeline-ghost";

  const words = (i) =>
    `${i.label}, ${rows[i.row]}, ${format(i.start)} to ${format(i.end)}`;
  /** The closest start where it fits in that row, or null. */
  function fit(row, length, want, except) {
    const others = list
      .filter((o) => o.row === row && o !== except)
      .sort((a, b) => a.start - b.start);
    let best = null;
    let edge = from;
    for (const next of [...others, { start: to, end: to }]) {
      if (next.start - edge >= length - 1e-6) {
        const s = Math.max(edge, Math.min(next.start - length, want));
        if (best === null || Math.abs(s - want) < Math.abs(best - want))
          best = s;
      }
      edge = Math.max(edge, next.end);
    }
    return best;
  }

  function draw() {
    for (const [item, b] of blocks)
      if (!list.includes(item)) {
        b.remove();
        blocks.delete(item);
      }
    for (const item of [...list].sort((a, b) => a.start - b.start)) {
      const b = blocks.get(item) ?? make(item);
      b.style.left = `${px(item.start)}px`;
      b.style.width = `${(item.end - item.start) * unit}px`;
      if (item.color) b.style.setProperty("--block", item.color);
      b.querySelector("b").textContent = item.label;
      b.querySelector("small").textContent =
        `${format(item.start)} – ${format(item.end)}`;
      b.setAttribute("aria-label", words(item));
      // Only when it's a new one: moving an element drops its focus.
      if (b.parentElement !== tracks[item.row]) tracks[item.row].append(b);
    }
  }
  const plain = () => list.map((i) => ({ ...i }));
  function save(before) {
    past.push(before);
    draw();
    changed(plain());
  }
  function undo() {
    const last = past.pop();
    if (!last) return;
    const id = picked?.id;
    list = last;
    draw();
    pick(list.find((i) => i.id !== undefined && i.id === id) ?? null);
    status.textContent = "Undone";
    changed(plain());
  }
  function pick(item) {
    if (picked === item) return;
    blocks.get(picked)?.removeAttribute("data-picked");
    if (blocks.has(picked)) blocks.get(picked).style.touchAction = "";
    picked = item;
    const b = blocks.get(item);
    b?.toggleAttribute("data-picked", true);
    // Now a finger drags it instead of scrolling.
    if (b) b.style.touchAction = "none";
    selected(item ? { ...item } : null);
  }

  /* Near an edge the timeline scrolls along. */
  let frame = 0;
  function along(again) {
    let mouse = null;
    const crawl = () => {
      frame = requestAnimationFrame(crawl);
      if (!mouse) return;
      const r = scroll.getBoundingClientRect();
      const a = r.left + 140;
      const b = r.right - 48;
      const by =
        mouse.x < a ? (mouse.x - a) / 5 : mouse.x > b ? (mouse.x - b) / 5 : 0;
      const was = scroll.scrollLeft;
      scroll.scrollLeft += Math.max(-12, Math.min(12, by));
      if (was !== scroll.scrollLeft) again(mouse);
    };
    frame = requestAnimationFrame(crawl);
    return (e) => (mouse = { x: e.clientX, y: e.clientY });
  }

  function make(item) {
    const b = document.createElement("div");
    b.className = "timeline-block";
    b.tabIndex = 0;
    b.setAttribute("role", "button");
    b.setAttribute(
      "aria-description",
      "Left and right move it, with Shift they change its end",
    );
    b.innerHTML =
      '<i class="timeline-grip" data-end="start"></i><span><b></b><small></small></span><i class="timeline-grip" data-end="end"></i>';
    blocks.set(item, b);
    b.addEventListener("click", () => pick(item));
    b.addEventListener(
      "focus",
      () => b.matches(":focus-visible") && pick(item),
    );

    const time = (x) =>
      from + (x - tracks[0].getBoundingClientRect().left) / unit;
    let before;
    let off; // between the finger and the start of the block
    let land;
    let follow;
    const length = () => item.end - item.start;
    function place(mouse) {
      const start = time(mouse.x) - off.x;
      const row = tracks.reduce((best, t, i) => {
        const away = (k) => {
          const r = tracks[k].getBoundingClientRect();
          return Math.abs(mouse.y - (r.top + r.bottom) / 2);
        };
        return away(i) < away(best) ? i : best;
      }, item.row);
      const own = tracks[item.row].getBoundingClientRect();
      b.style.left = `${px(Math.max(from, Math.min(to - length(), start)))}px`;
      b.style.translate = `0 ${mouse.y - off.y - own.top}px`;
      const at = fit(row, length(), snap(start), item);
      if (at !== null) land = { row, start: at };
      ghost.style.left = `${px(land.start)}px`;
      ghost.style.width = `${length() * unit}px`;
      tracks[land.row].append(ghost);
      b.querySelector("small").textContent =
        `${format(land.start)} – ${format(land.start + length())}`;
    }
    drag(b, {
      axis: "both",
      when: ({ type }) => type === "mouse" || picked === item,
      start() {
        before = plain();
        pick(item);
        off = null;
        land = { row: item.row, start: item.start };
        b.toggleAttribute("data-lifted", true);
        follow = along(place);
      },
      move({ event, dx, dy }) {
        // Where the press was, so a fast start doesn't leave it behind.
        off ??= {
          x: time(event.clientX - dx) - item.start,
          y: event.clientY - dy - tracks[item.row].getBoundingClientRect().top,
        };
        follow(event);
        place({ x: event.clientX, y: event.clientY });
      },
      end({ cancelled }) {
        cancelAnimationFrame(frame);
        ghost.remove();
        const was = b.getBoundingClientRect();
        b.removeAttribute("data-lifted");
        b.style.translate = "";
        const same =
          cancelled || (land.row === item.row && land.start === item.start);
        if (!same) {
          item.end = land.start + length();
          item.start = land.start;
          item.row = land.row;
          save(before);
          status.textContent = words(item);
        } else draw();
        // It slides into its place.
        const now = b.getBoundingClientRect();
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          b.animate(
            {
              translate: [
                `${was.left - now.left}px ${was.top - now.top}px`,
                "0 0",
              ],
            },
            { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
          );
      },
    });
    b.style.touchAction = "";

    for (const grip of b.querySelectorAll(".timeline-grip")) {
      const end = grip.dataset.end;
      let edge;
      let start;
      const pull = (mouse) => {
        const n = snap(time(mouse.x) - edge);
        const others = list.filter((o) => o !== item && o.row === item.row);
        if (end === "end") {
          const stop = Math.min(
            to,
            ...others
              .filter((o) => o.start >= start.end - 1e-6)
              .map((o) => o.start),
          );
          item.end = Math.max(item.start + step, Math.min(stop, n));
        } else {
          const stop = Math.max(
            from,
            ...others
              .filter((o) => o.end <= start.start + 1e-6)
              .map((o) => o.end),
          );
          item.start = Math.min(item.end - step, Math.max(stop, n));
        }
        draw();
      };
      drag(grip, {
        axis: "both",
        start() {
          pick(item);
          before = plain();
          start = { ...item };
          edge = null;
          b.toggleAttribute("data-pulled", true);
          follow = along(pull);
        },
        move({ event, dx }) {
          edge ??= time(event.clientX - dx) - item[end];
          follow(event);
          pull({ x: event.clientX });
        },
        end({ cancelled }) {
          cancelAnimationFrame(frame);
          b.removeAttribute("data-pulled");
          if (cancelled) Object.assign(item, start);
          if (item.start === start.start && item.end === start.end)
            return draw();
          save(before);
          status.textContent = words(item);
        },
      });
      grip.addEventListener("pointerdown", (e) => e.stopPropagation());
    }

    b.addEventListener("keydown", (e) => {
      const way = { ArrowLeft: -step, ArrowRight: step }[e.key];
      const up = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      const old = plain();
      if (way) {
        e.preventDefault();
        const others = list.filter((o) => o !== item && o.row === item.row);
        const taken = (a, z) =>
          a < from || z > to || others.some((o) => o.start < z && o.end > a);
        if (e.shiftKey) {
          const z = snap(item.end + way);
          if (z <= item.start || taken(item.start, z)) return;
          item.end = z;
        } else {
          // Over a neighbor, if there's room behind it.
          let a = snap(item.start + way);
          const long = length();
          while (a >= from && a + long <= to && taken(a, a + long)) a += way;
          if (taken(a, a + long)) return;
          item.start = a;
          item.end = a + long;
        }
      } else if (up && tracks[item.row + up]) {
        e.preventDefault();
        const long = length();
        const a = fit(item.row + up, long, item.start, item);
        if (a === null) return;
        Object.assign(item, { row: item.row + up, start: a, end: a + long });
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        return remove(item);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        return pick(item);
      } else return;
      save(old);
      b.focus({ preventScroll: true });
      b.scrollIntoView({ block: "nearest", inline: "nearest" });
      status.textContent = words(item);
    });
    return b;
  }
  function remove(item = picked) {
    if (!list.includes(item)) return;
    const before = plain();
    list = list.filter((o) => o !== item);
    if (picked === item) pick(null);
    save(before);
    status.textContent = `${item.label} deleted. Control Z undoes it.`;
    (el.querySelector(".timeline-block") ?? el).focus?.({
      preventScroll: true,
    });
  }
  el.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "z" || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    undo();
  });
  scroll.addEventListener("click", (e) => {
    if (!e.target.closest(".timeline-block")) pick(null);
  });
  draw();
  return {
    undo,
    items: plain,
    selected: () => (picked ? { ...picked } : null),
    remove: () => remove(),
    add(item) {
      const long = (item.end ?? step) - (item.start ?? 0);
      const row = item.row ?? 0;
      const start = fit(row, long, item.start ?? from, null);
      if (start === null) return false;
      const before = plain();
      const next = { ...item, row, start, end: start + long };
      list = [...list, next];
      save(before);
      pick(next);
      blocks.get(next).scrollIntoView({ block: "nearest", inline: "center" });
      return true;
    },
    hint: matchMedia("(pointer: coarse)").matches
      ? "Tap a block, then drag it or pull its ends."
      : "Drag a block to move it, or pull its ends.",
  };
}
