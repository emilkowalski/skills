/**
 * Rows you swipe left or right to do something with, like in Mail. It also
 * gives each row the same actions as buttons, closes the gap, moves the focus
 * on, and shows a toast with Undo that puts the row back where it was. Needs
 * drag.js, spring.js, toasts.js, toasts.css and rows.css.
 *
 *   rows(ul, {
 *     left:  { label: "Archive", done: "Archived", icon: archiveSvg, color: "#15803d", run: (li) => … },
 *     right: { label: "Snooze",  done: "Snoozed",  icon: clockSvg,   color: "#b45309", run: (li) => … },
 *     undo: (li, side) => …,       // your data, back to how it was
 *     name: (li) => li.dataset.name,
 *     changed: (count) => (empty.hidden = count > 0),
 *   });
 *
 *   <ul class="rows"> <li data-name="Mila: Lunch on Friday?"> …your row… </li> </ul>
 *
 * When they pick something after the swipe, like a time to snooze until, give a side
 * `choices`. The swipe opens them and stays open, and the row's name stays in view:
 *   left: { label: "Snooze", icon, color: "#b45309", choices: [
 *     { label: "Tonight", done: "Snoozed until 6 PM", run: (li) => … },
 *     { label: "Tomorrow", done: "Snoozed until tomorrow, 9 AM", run: (li) => … } ] }
 *
 * Ctrl+Z and ⌘Z undo as well.
 *
 * `left` is what swiping to the left does. One of the two is fine too. Leave
 * the <li> alone in `run`: it's hidden, not removed, so Undo can bring it back.
 * Don't make buttons, backs or a toast for these actions yourself.
 */
function rows(
  list,
  {
    left,
    right,
    undo = () => {},
    name = (li) => li.dataset.name ?? li.textContent.trim(),
    changed = () => {},
  },
) {
  const actions = { left, right };
  const ready = new WeakSet();
  const past = [];
  const closers = new Set();
  // A press beside open choices closes them.
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest?.(".row-choices, .row-actions"))
      closers.forEach((close) => close());
  });
  // Ctrl+Z and ⌘Z too, one after the other.
  addEventListener("keydown", (e) => {
    if (e.key !== "z" || !(e.metaKey || e.ctrlKey) || e.shiftKey) return;
    if (e.target.closest?.("input, textarea, [contenteditable]")) return;
    while (past.length && !past.pop()());
    e.preventDefault();
  });
  const here = () => [...list.children].filter((li) => !li.dataset.gone);

  function attach(li) {
    if (ready.has(li)) return;
    ready.add(li);
    const title = name(li);

    const clip = document.createElement("div");
    clip.className = "row-clip";
    const front = document.createElement("div");
    front.className = "row-front";
    front.append(...li.childNodes);
    front.querySelectorAll("img").forEach((img) => (img.draggable = false));
    clip.append(front);
    li.append(clip);

    const backs = {};
    const panels = {}; // the choices of a side
    const bar = document.createElement("div");
    bar.className = "row-actions";
    for (const side of ["right", "left"]) {
      const action = actions[side];
      if (!action) continue;
      if (action.choices) {
        const panel = document.createElement("div");
        panel.className = "row-choices";
        panel.dataset.side = side;
        panel.style.background = action.color;
        panel.inert = true;
        for (const choice of action.choices) {
          const b = document.createElement("button");
          b.type = "button";
          b.style.background = choice.color ?? action.color;
          b.textContent = choice.label;
          b.onclick = (e) => go(side, 0, !e.detail, choice);
          panel.append(b);
        }
        clip.append(panel);
        panels[side] = panel;
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", `${action.label} ${title}`);
        button.setAttribute("aria-expanded", false);
        button.title = action.label;
        button.innerHTML = action.icon ?? action.label;
        button.onclick = () => show(side, true);
        bar.append(button);
        panel.button = button;
        continue;
      }
      const back = document.createElement("div");
      back.className = "row-back";
      back.dataset.side = side;
      back.setAttribute("aria-hidden", "true");
      back.style.background = action.color;
      back.innerHTML = `<span>${action.icon ?? ""}<b>${action.label}</b></span>`;
      clip.prepend(back);
      backs[side] = back;

      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", `${action.label} ${title}`);
      button.title = action.label;
      button.innerHTML = action.icon ?? action.label;
      button.onclick = (e) => go(side, 0, !e.detail);
      bar.append(button);
    }
    front.append(bar);

    const width = () => li.offsetWidth || 320;
    const far = () => Math.min(width() * 0.7, 360); // letting go halfway does it
    let open = null; // the side whose choices are there
    const room = (side) => panels[side].offsetWidth;
    /** Opens the choices, or closes them with null. */
    function show(side, focus = false, velocity = 0) {
      const had = open && panels[open].contains(document.activeElement);
      const was = open;
      open = side;
      for (const s in panels) {
        panels[s].inert = s !== side;
        panels[s].button.setAttribute("aria-expanded", s === side);
      }
      if (side) {
        closers.forEach((close) => close !== shut && close());
        x.to(side === "left" ? -room(side) : room(side), velocity);
        panels[side].style.visibility = "visible"; // or it can't get the focus yet
        if (focus) panels[side].firstChild.focus({ preventScroll: true });
      } else {
        if (was) x.to(0, velocity);
        if (had) panels[was].button.focus({ preventScroll: true });
      }
    }
    const shut = () => open && show(null);
    closers.add(shut);
    li.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !open) return;
      e.stopPropagation();
      show(null);
    });

    const x = spring(0, (n) => {
      const panel = panels[n < 0 ? "left" : "right"];
      for (const s in panels) {
        const part = panels[s] === panel ? Math.abs(n) : 0;
        const off = Math.max(-20, room(s) - part); // pulled further it gives a little
        panels[s].style.transform =
          `translateX(${s === "left" ? off : -off}px)`;
        panels[s].style.visibility = part ? "visible" : "hidden";
      }
      if (panel) {
        front.style.transform = "";
        return;
      }
      front.style.transform = n ? `translateX(${n}px)` : "";
      li.toggleAttribute("data-moved", n !== 0);
      const share = Math.abs(n) / (far() / 2);
      for (const side in backs) {
        const on = side === "left" ? n < 0 : n > 0;
        backs[side].style.visibility = on ? "visible" : "hidden";
        backs[side].style.setProperty("--show", Math.min(1, share * 1.5));
        backs[side].toggleAttribute("data-enough", on && share >= 1);
      }
    });

    drag(front, {
      axis: "x",
      when: ({ dx }) => !li.dataset.gone && (dx < 0 ? left : right),
      start: () => ({ x: x.grab() }),
      // The side without an action only gives a little.
      move: ({ x: n }) => {
        const end = (side) =>
          panels[side] ? room(side) : actions[side] ? Infinity : 0;
        x.set(rubber(n, -end("left"), end("right"), 40));
      },
      end({ x: n, vx, back, cancelled }) {
        const stops = [0];
        if (left) stops.push(-(panels.left ? room("left") : far()));
        if (right) stops.push(panels.right ? room("right") : far());
        // On the way back means they changed their mind.
        const to = cancelled || back ? 0 : aim(n, vx, stops);
        const side = to < 0 ? "left" : "right";
        if (to && panels[side]) show(side, false, vx);
        else if (!to && open) show(null, false, vx);
        else if (to) go(to < 0 ? "left" : "right", vx);
        else x.to(0, vx);
      },
    });

    function go(side, velocity = 0, byKey = false, choice = null) {
      if (li.dataset.gone) return;
      const action = choice ?? actions[side];
      const all = here();
      const at = all.indexOf(li);
      const had = li.contains(document.activeElement);
      li.dataset.gone = side;
      li.inert = true;
      // The next row, on the same button.
      if (had) {
        const other = all[at + 1] ?? all[at - 1];
        const i = side === "left" && right ? 1 : 0;
        const next = other?.querySelectorAll(".row-actions button")[i];
        if (next) next.focus({ preventScroll: true });
        else {
          list.tabIndex = -1;
          list.focus({ preventScroll: true });
        }
      }
      open = null;
      action.run?.(li);
      changed(here().length);
      if (choice) li.toggleAttribute("data-chosen", true);
      else x.to((side === "left" ? -1 : 1) * width(), velocity);
      // The gap closes while it's still leaving, so the next row is under the
      // finger in time for the next swipe.
      setTimeout(
        () => li.dataset.gone && li.toggleAttribute("data-closed", true),
        100,
      );
      setTimeout(() => (li.hidden = !!li.dataset.gone), 320);
      const done = action.done ?? action.label;
      const note = toast(`${done}: ${title}`, {
        // It takes a while to get to with Tab.
        time: byKey ? 20_000 : 6000,
        action: { label: "Undo", run: () => back(side) },
      });
      past.push(() => {
        if (!li.dataset.gone) return false;
        note.close();
        back(side);
        return true;
      });
    }

    function back(side) {
      if (!li.dataset.gone) return;
      delete li.dataset.gone;
      li.removeAttribute("data-chosen");
      for (const s in panels) {
        panels[s].inert = true;
        panels[s].button.setAttribute("aria-expanded", false);
      }
      li.hidden = false;
      li.inert = false;
      li.offsetHeight; // so the gap opens instead of being there
      li.removeAttribute("data-closed");
      undo(li, side);
      changed(here().length);
      x.to(0);
      const buttons = li.querySelectorAll(".row-actions button");
      buttons[side === "left" && right ? 1 : 0].focus({ preventScroll: true });
    }
  }

  [...list.children].forEach(attach);
  // Rows added later work too.
  new MutationObserver(() => [...list.children].forEach(attach)).observe(list, {
    childList: true,
  });
}
