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
    const bar = document.createElement("div");
    bar.className = "row-actions";
    for (const side of ["right", "left"]) {
      const action = actions[side];
      if (!action) continue;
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
    const x = spring(0, (n) => {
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
      move: ({ x: n }) =>
        x.set(rubber(n, left ? -Infinity : 0, right ? Infinity : 0, 40)),
      end({ x: n, vx, back, cancelled }) {
        const stops = [0];
        if (left) stops.push(-far());
        if (right) stops.push(far());
        // On the way back means they changed their mind.
        const to = cancelled || back ? 0 : aim(n, vx, stops);
        if (to) go(to < 0 ? "left" : "right", vx);
        else x.to(0, vx);
      },
    });

    function go(side, velocity = 0, byKey = false) {
      if (li.dataset.gone) return;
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
      actions[side].run?.(li);
      changed(here().length);
      x.to((side === "left" ? -1 : 1) * width(), velocity);
      // The gap closes while it's still leaving, so the next row is under the
      // finger in time for the next swipe.
      setTimeout(
        () => li.dataset.gone && li.toggleAttribute("data-closed", true),
        100,
      );
      setTimeout(() => (li.hidden = !!li.dataset.gone), 320);
      const done = actions[side].done ?? actions[side].label;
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
