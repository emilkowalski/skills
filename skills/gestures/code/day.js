/**
 * A day you plan by dragging: drag on a free spot to make an event, drag an event
 * to move it, drag its bottom edge to make it longer. Needs day.css.
 *
 *   const d = day(el, {
 *     events: [{ title: "Lunch with Sam", start: 12 * 60, end: 13 * 60 }],   // minutes
 *     changed: (events) => localStorage.setItem("day", JSON.stringify(events)),
 *   });
 *   addButton.onclick = () => d.add();        // makes one at the next free hour
 *   hint.textContent = d.hint;                // how to use it, right for mouse or finger
 *
 *   <div id="el" aria-label="Friday, June 12"></div>      // give it a height, it scrolls
 *
 * It draws the hours, the events next to each other when they overlap, and a small
 * dialog for the title, the times and deleting. An event can have a `color`.
 * - Everything snaps to `step` minutes, and the block shows its time meanwhile.
 * - With a finger: a tap makes an event of an hour, holding for a moment and then
 *   dragging makes one as long as you drag. The same moves an event. So the day
 *   still scrolls. The grip at the bottom of an event drags right away.
 * - Keys, on an event: up and down move it, with Shift they change its end,
 *   Enter opens it, Delete removes it, ⌘Z or Ctrl+Z undoes the last change.
 */
function day(
  el,
  {
    events = [],
    from = 0,
    to = 24,
    step = 15,
    hour = 64, // px
    open = 8, // the hour it's scrolled to
    changed = () => {},
  } = {},
) {
  let list = events.map((e) => ({ ...e }));
  const past = [];
  const px = hour / 60;
  const low = from * 60;
  const high = to * 60;
  const time = (m) =>
    new Date(2024, 0, 1, 0, m).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  // "10:30 – 11:45 AM", with the AM only once if it's the same.
  const range = new Intl.DateTimeFormat([], {
    hour: "numeric",
    minute: "2-digit",
  });
  const span = (e) =>
    range.formatRange(
      new Date(2024, 0, 1, 0, e.start),
      new Date(2024, 0, 1, 0, e.end),
    );
  const snap = (m) => Math.round(m / step) * step;
  const keep = (m) => Math.max(low, Math.min(high, m));

  el.classList.add("day");
  el.innerHTML = `<div class="day-grid" style="height:${(high - low) * px}px"></div><span class="day-status" role="status"></span>`;
  const grid = el.firstChild;
  const status = el.lastChild;
  for (let h = from; h <= to; h++)
    grid.insertAdjacentHTML(
      "beforeend",
      `<div class="day-hour" style="top:${(h - from) * hour}px"><span>${h > from && h < to ? new Date(2024, 0, 1, h).toLocaleTimeString([], { hour: "numeric" }) : ""}</span></div>`,
    );
  const area = document.createElement("div");
  area.className = "day-area";
  grid.append(area);

  const blocks = new Map(); // event → element
  function draw() {
    // Lanes: everything that touches shares the width.
    const sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end);
    let group = [];
    let until = -1;
    const place = () => {
      const lanes = [];
      for (const e of group) {
        let i = lanes.findIndex((end) => end <= e.start);
        if (i < 0) i = lanes.length;
        lanes[i] = e.end;
        e.__lane = i;
      }
      for (const e of group) e.__lanes = lanes.length;
      group = [];
    };
    for (const e of sorted) {
      if (e.start >= until) place();
      group.push(e);
      until = Math.max(until, e.end);
    }
    place();
    for (const [e, b] of blocks)
      if (!list.includes(e)) {
        b.remove();
        blocks.delete(e);
      }
    for (const e of sorted) {
      const b = blocks.get(e) ?? make(e);
      b.style.top = `${(e.start - low) * px}px`;
      b.style.height = `${(e.end - e.start) * px - 2}px`;
      b.style.left = `${(e.__lane / e.__lanes) * 100}%`;
      b.style.width = `calc(${100 / e.__lanes}% - 3px)`;
      if (e.color) b.style.setProperty("--event", e.color);
      b.toggleAttribute("data-short", e.end - e.start < 45);
      b.toggleAttribute("data-tall", (e.end - e.start) * px >= 64);
      b.querySelector("b").textContent = e.title || "New event";
      b.querySelector("span").textContent = span(e);
      b.querySelector("span + span").textContent = time(e.start);
      b.setAttribute("aria-label", `${e.title || "New event"}, ${span(e)}`);
      area.append(b); // so Tab goes through the day in order
    }
  }
  const plain = () => list.map(({ __lane, __lanes, ...e }) => ({ ...e })); // without our own notes
  function save(before, say) {
    past.push(before);
    draw();
    if (say) status.textContent = say;
    changed(plain());
  }
  function undo() {
    if (!past.length) return;
    list = past.pop();
    draw();
    status.textContent = "Undone";
    changed(plain());
  }

  const minute = (y) => (y - area.getBoundingClientRect().top) / px + low;

  /**
   * One pointer from press to release. `grab` says what's dragged and gets every
   * minute it goes over. A finger has to hold first, unless `now` is set.
   */
  let busy = false;
  function follow(e, { now, begin, move, end, tap }) {
    if (e.button !== 0 || busy) return;
    const id = e.pointerId;
    const finger = e.pointerType !== "mouse" && !now;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let on = false;
    let y = y0;
    let frame = 0;
    busy = true;
    const go = () => {
      on = true;
      el.toggleAttribute("data-dragging", true);
      begin();
      frame = requestAnimationFrame(crawl);
    };
    // Close to the top or the bottom, the day scrolls along.
    const crawl = () => {
      frame = requestAnimationFrame(crawl);
      const r = el.getBoundingClientRect();
      const a = Math.max(0, r.top) + 40;
      const b = Math.min(innerHeight, r.bottom) - 40;
      const by = y < a ? (y - a) / 4 : y > b ? (y - b) / 4 : 0;
      const was = el.scrollTop;
      el.scrollTop += Math.max(-12, Math.min(12, by));
      if (el.scrollTop !== was) move(minute(y));
    };
    const timer =
      finger && setTimeout(() => (navigator.vibrate?.(10), go()), 300);
    const moved = (m) => {
      if (m.pointerId !== id) return;
      y = m.clientY;
      if (!on) {
        if (Math.hypot(m.clientX - x0, y - y0) < 5) return;
        if (finger) return done(); // it's scrolling
        go();
      }
      move(minute(y));
    };
    const block = (t) => (on || now) && t.preventDefault();
    const up = (u) => {
      if (u.pointerId !== id) return;
      const was = on;
      done();
      if (was) end(u.type === "pointercancel");
      else if (u.type === "pointerup" && tap) {
        // On the click that follows, or that one closes the dialog again.
        const m = minute(y0);
        const click = () => tap(m);
        e.target.addEventListener("click", click, { once: true });
        setTimeout(() => e.target.removeEventListener("click", click), 400);
      }
    };
    const key = (k) => {
      if (k.key !== "Escape" || !on) return;
      k.stopPropagation();
      done();
      end(true);
    };
    function done() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      busy = on = false;
      el.removeAttribute("data-dragging");
      removeEventListener("pointermove", moved);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("keydown", key, true);
      e.target.removeEventListener("touchmove", block);
    }
    addEventListener("pointermove", moved);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("keydown", key, true);
    e.target.addEventListener("touchmove", block, { passive: false });
  }

  area.addEventListener("pointerdown", (e) => {
    if (e.target !== area) return;
    const first = Math.floor(minute(e.clientY) / step + 0.25) * step;
    let event;
    const before = list;
    follow(e, {
      begin() {
        event = { title: "", start: keep(first), end: keep(first) + step };
        list = [...list, event];
        draw();
        blocks.get(event).toggleAttribute("data-lifted", true);
      },
      move(m) {
        // Up works as well as down.
        const at = keep(snap(m));
        event.start = Math.min(first, at);
        event.end = Math.max(first, at, event.start + step);
        draw();
      },
      end(cancelled) {
        blocks.get(event)?.removeAttribute("data-lifted");
        if (cancelled) {
          list = before;
          return draw();
        }
        save(before);
        edit(event, before);
      },
      tap(m) {
        const start = Math.min(high - 60, Math.floor(m / 30) * 30);
        event = { title: "", start, end: start + 60 };
        list = [...list, event];
        save(before);
        edit(event, before);
      },
    });
  });

  function make(e) {
    const b = document.createElement("div");
    b.className = "day-event";
    b.tabIndex = 0;
    b.setAttribute("role", "button");
    b.setAttribute(
      "aria-description",
      "Up and down move it, with Shift they change its end",
    );
    b.innerHTML = "<b></b> <span></span><span></span><i class='day-grip'></i>";
    blocks.set(e, b);
    const copy = () => list.map((o) => ({ ...o }));
    let before;
    const start = () => {
      before = copy();
      b.toggleAttribute("data-lifted", true);
    };
    const end = (cancelled) => {
      b.removeAttribute("data-lifted");
      const old = before[list.indexOf(e)];
      if (cancelled) Object.assign(e, { start: old.start, end: old.end });
      if (cancelled || (old.start === e.start && old.end === e.end))
        return draw();
      save(before, `${e.title}, ${span(e)}`);
    };
    b.addEventListener("pointerdown", (p) => {
      p.stopPropagation();
      const grip = p.target.classList.contains("day-grip");
      const off = minute(p.clientY) - (grip ? e.end : e.start);
      const long = e.end - e.start;
      follow(p, {
        now: grip,
        begin: start,
        move(m) {
          if (grip) e.end = Math.max(e.start + step, keep(snap(m - off)));
          else {
            e.start = Math.max(low, Math.min(high - long, snap(m - off)));
            e.end = e.start + long;
          }
          draw();
        },
        end,
        tap: () => edit(e),
      });
    });
    b.addEventListener("contextmenu", (c) => c.preventDefault());
    b.addEventListener("keydown", (k) => {
      const by = { ArrowUp: -step, ArrowDown: step }[k.key];
      if (k.key === "Enter" || k.key === " ") {
        k.preventDefault();
        edit(e);
      } else if (k.key === "Delete" || k.key === "Backspace") {
        k.preventDefault();
        remove(e);
      } else if (by) {
        k.preventDefault();
        before = copy();
        if (k.shiftKey) e.end = Math.max(e.start + step, keep(e.end + by));
        else if (e.start + by >= low && e.end + by <= high) {
          e.start += by;
          e.end += by;
        }
        end(false);
        b.focus({ preventScroll: true });
        b.scrollIntoView({ block: "nearest" });
      }
    });
    return b;
  }
  el.addEventListener("keydown", (k) => {
    if (k.key.toLowerCase() !== "z" || !(k.metaKey || k.ctrlKey)) return;
    k.preventDefault();
    undo();
  });

  function remove(e) {
    const before = list;
    const next = blocks.get(e)?.nextElementSibling;
    list = list.filter((o) => o !== e);
    save(before, `${e.title || "Event"} deleted. Control Z undoes it.`);
    (next?.isConnected ? next : (area.lastElementChild ?? el)).focus?.({
      preventScroll: true,
    });
  }

  /* The dialog for the title and the times. */
  const dialog = document.createElement("dialog");
  dialog.className = "day-dialog";
  dialog.setAttribute("aria-label", "Event");
  dialog.innerHTML = `<form method="dialog">
    <label>Title<input name="title" autocomplete="off" placeholder="New event"></label>
    <div class="day-times"><label>From<select name="start"></select></label><label>To<select name="end"></select></label></div>
    <div class="day-buttons"><button type="button" value="delete">Delete</button><button value="save">Save</button></div></form>`;
  document.body.append(dialog);
  const form = dialog.firstChild;
  const { title, start: startField, end: endField } = form.elements;
  let editing = null;
  let created = null; // the list before it was made, if it's new
  const fill = (select, a, b, value) => {
    select.replaceChildren();
    for (let m = a; m <= b; m += step)
      select.add(new Option(time(m), m, false, m === value));
  };
  function edit(e, fresh = null) {
    editing = e;
    created = fresh;
    title.value = e.title;
    fill(startField, low, high - step, e.start);
    fill(endField, e.start + step, high, e.end);
    dialog.returnValue = "";
    dialog.showModal();
    title.select();
  }
  startField.onchange = () => {
    const long = Number(endField.value) - editing.start;
    const a = Number(startField.value);
    fill(endField, a + step, high, Math.min(high, a + Math.max(step, long)));
  };
  dialog.addEventListener("click", (c) => {
    if (c.target.value === "delete") dialog.close("delete");
    if (c.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    const e = editing;
    editing = null;
    if (!e) return;
    if (dialog.returnValue === "delete") return remove(e);
    if (dialog.returnValue === "save") {
      const next = {
        title: title.value.trim() || "New event",
        start: Number(startField.value),
        end: Number(endField.value),
      };
      const before = created ?? list.map((o) => ({ ...o }));
      if (created) past.pop(); // making it and naming it is one step
      Object.assign(e, next);
      save(before, `${e.title}, ${span(e)}`);
    } else if (created) {
      // Escape on a new one means they didn't want it.
      past.pop();
      list = created;
      draw();
      changed(plain());
      return el.focus?.({ preventScroll: true });
    }
    blocks.get(e)?.focus({ preventScroll: true });
  });

  function add() {
    const now = new Date();
    let start = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 60) * 60;
    if (start < low || start > high - 60) start = Math.max(low, open * 60);
    const free = (s) => list.every((o) => o.end <= s || o.start >= s + 60);
    for (let i = 0; i < to - from && !free(start); i++)
      start = start + 60 > high - 60 ? Math.max(low, open * 60) : start + 60;
    const before = list;
    const e = { title: "", start, end: start + 60 };
    list = [...list, e];
    save(before);
    blocks.get(e).scrollIntoView({ block: "center" });
    edit(e, before);
  }
  el.tabIndex = -1;
  draw();
  el.scrollTop = (open - from) * hour - 12;
  const hint = matchMedia("(pointer: coarse)").matches
    ? "Tap a free spot to add an event, or hold it and drag. Pull its bottom edge to make it longer."
    : "Drag on a free spot to add an event. Pull its bottom edge to make it longer.";
  return { add, undo, events: plain, hint };
}
