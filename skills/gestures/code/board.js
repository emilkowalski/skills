/**
 * A board: drag cards up, down and between columns, with a mouse, a finger or
 * the keyboard. Needs drag.js, spring.js and board.css.
 *
 *   board(el, {
 *     changed: ({ card, from, to, index }) => …,   // from and to are the columns' lists
 *     open: (card) => …,               // a click anywhere on a card. Shows its details
 *   });
 *
 *   <div class="board" id="el">
 *     <section class="board-column" aria-labelledby="todo">
 *       <h2 id="todo">To do</h2>
 *       <ul class="board-cards" data-name="To do">
 *         <li class="board-card" data-name="Fix the header">
 *           <button class="board-grip" type="button">⠿</button>
 *           <button type="button" data-open>Fix the header</button> …   // for the keyboard
 *
 * - An element with data-count in a column shows how many cards it has. It's kept
 *   right, also while one is in the air. Don't count them yourself.
 * - A mouse drags the whole card. A finger uses the grip, so the board and the
 *   columns still scroll everywhere else. Cards added later work too.
 * - Keyboard, on the grip: Space picks it up, arrows move it, also to the next
 *   column, Space drops it, Escape puts it back.
 * - The code moves the <li>. In `changed`, update your data and the counts.
 *   Don't draw the board again.
 */
function board(el, { changed = () => {}, open } = {}) {
  if (open)
    el.addEventListener("click", (e) => {
      const card = e.target.closest(".board-card");
      const own = e.target.closest("a, button, input, select, textarea, label");
      if (!card || own?.closest(".board-grip")) return;
      // Its title may be a button, for the keyboard. Other buttons do their own thing.
      if (own && own !== card.querySelector("[data-open]")) return;
      open(card);
    });
  const lists = () => [...el.querySelectorAll(".board-cards")];
  const cards = (list) => [...list.querySelectorAll(":scope > .board-card")];
  const name = (n) => n.dataset.name ?? n.textContent.trim();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const ready = new WeakSet();
  const slides = new WeakMap();

  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.className = "board-status";
  el.after(status);
  const say = (text) => (status.textContent = text);

  function count() {
    for (const list of lists()) {
      const at = list.parentElement.querySelector("[data-count]");
      const n = [...list.children].filter(
        (c) =>
          c.matches(".board-card, .board-gap") && c.style.position !== "fixed",
      ).length;
      if (at && at.textContent !== String(n)) at.textContent = n;
    }
  }

  /** Runs `change`, and slides every card that moved from where it was. */
  function shuffle(change, except) {
    const all = [...el.querySelectorAll(".board-card")].filter(
      (c) => c !== except,
    );
    const before = all.map((c) => c.getBoundingClientRect());
    change();
    count();
    all.forEach((c, i) => {
      slides.get(c)?.cancel();
      const now = c.getBoundingClientRect();
      const x = before[i].left - now.left;
      const y = before[i].top - now.top;
      if (calm.matches || Math.abs(x) + Math.abs(y) < 1) return;
      slides.set(
        c,
        c.animate(
          { translate: [`${x}px ${y}px`, "0 0"] },
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
        ),
      );
    });
  }

  /** Where a card belongs, without the slide it may still be in. */
  const rest = (c) => {
    const r = c.getBoundingClientRect();
    const slide = getComputedStyle(c).translate.split(" ");
    const top = r.top - (parseFloat(slide[1]) || 0);
    return { top, height: r.height, bottom: top + r.height };
  };

  function attach(card) {
    if (ready.has(card)) return;
    ready.add(card);
    const grip = card.querySelector(".board-grip");
    if (grip && !grip.getAttribute("aria-label"))
      grip.setAttribute("aria-label", `Move ${name(card)}`);

    let home; // { list, next } to put it back
    let gap = null; // holds its place while it's in the air
    let size;
    let start;
    let mouse = { x: 0, y: 0 };
    let frame = 0;
    const place = { x: 0, y: 0 };
    const at = (x, y) => {
      place.x = x;
      place.y = y;
      card.style.transform = x || y ? `translate(${x}px, ${y}px)` : "";
    };

    const index = () => cards(card.parentElement).indexOf(card);
    const remember = () =>
      (home = {
        list: card.parentElement,
        next: card.nextElementSibling,
        index: index(),
      });
    const tell = () => {
      const to = card.parentElement;
      if (to !== home.list || index() !== home.index)
        changed({ card, from: home.list, to, index: index() });
    };

    /** Moves the gap to where the card would land. */
    function find() {
      const top = start.top + place.y;
      const off = (l) => {
        const r = l.getBoundingClientRect();
        return Math.max(r.left - mouse.x, mouse.x - r.right, 0);
      };
      // Under a short column still counts. Far away from the board doesn't: then
      // it goes back to where it was.
      const all = el.getBoundingClientRect();
      const away =
        mouse.y > all.bottom + 80 ||
        mouse.y < all.top - 16 ||
        mouse.x < all.left - 40 ||
        mouse.x > all.right + 40;
      const list = away
        ? home.list
        : lists().reduce((a, b) => (off(b) < off(a) ? b : a));
      const others = cards(list).filter((c) => c !== card);
      const gapTop =
        gap.parentElement === list
          ? gap.getBoundingClientRect().top
          : -Infinity;
      const center = top + size.height / 2;
      // Past a third of a neighbor is enough, so dropping it on one works.
      const next = others.find((c) => {
        const r = rest(c);
        const m = Math.max(r.height * 0.3, (r.height - size.height) / 2);
        const line =
          gapTop === -Infinity
            ? r.top + r.height / 2
            : r.top > gapTop
              ? r.top + m
              : r.bottom - m;
        return center < line;
      });
      const target = away ? (others[home.index] ?? null) : (next ?? null);
      const now =
        gap.nextElementSibling === card
          ? card.nextElementSibling
          : gap.nextElementSibling;
      if (gap.parentElement === list && now === target) return;
      shuffle(() => list.insertBefore(gap, target), card);
      el.querySelectorAll("[data-over]").forEach((l) =>
        l.removeAttribute("data-over"),
      );
      list.toggleAttribute("data-over", true);
    }

    /** Near an edge the board or the column under it scrolls along. */
    function crawl() {
      frame = requestAnimationFrame(crawl);
      const push = (n, a, b) =>
        n < a + 48 ? (n - a - 48) / 4 : n > b - 48 ? (n - b + 48) / 4 : 0;
      const limit = (n) => Math.max(-14, Math.min(14, n));
      const across = el.getBoundingClientRect();
      const before = [el.scrollLeft, scrollY, gap.parentElement.scrollTop];
      el.scrollLeft += limit(
        push(
          mouse.x,
          Math.max(0, across.left),
          Math.min(innerWidth, across.right),
        ),
      );
      const column = gap.parentElement;
      if (
        column.scrollHeight > column.clientHeight &&
        /auto|scroll/.test(getComputedStyle(column).overflowY)
      ) {
        const r = column.getBoundingClientRect();
        column.scrollTop += limit(push(mouse.y, r.top, r.bottom));
      } else scrollBy(0, limit(push(mouse.y, 0, innerHeight)));
      if (
        before[0] !== el.scrollLeft ||
        before[1] !== scrollY ||
        before[2] !== column.scrollTop
      )
        find();
    }

    const options = {
      axis: "both",
      start(e) {
        finishDrop();
        remember();
        const r = card.getBoundingClientRect();
        size = { width: r.width, height: r.height };
        start = { left: r.left, top: r.top };
        gap = document.createElement("li");
        gap.className = "board-gap";
        gap.setAttribute("aria-hidden", "true");
        gap.style.height = `${r.height}px`;
        card.before(gap);
        Object.assign(card.style, {
          position: "fixed",
          left: `${r.left}px`,
          top: `${r.top}px`,
          width: `${r.width}px`,
          height: `${r.height}px`,
          margin: 0,
          zIndex: 1000,
        });
        card.toggleAttribute("data-lifted", true);
        mouse = { x: e.clientX, y: e.clientY };
        frame = requestAnimationFrame(crawl);
        return { x: 0, y: 0 };
      },
      move({ x, y, event }) {
        mouse = { x: event.clientX, y: event.clientY };
        at(x, y);
        find();
      },
      end({ vx, vy, cancelled }) {
        cancelAnimationFrame(frame);
        el.querySelectorAll("[data-over]").forEach((l) =>
          l.removeAttribute("data-over"),
        );
        if (cancelled)
          shuffle(() => {
            const next = home.next === gap ? card : home.next;
            home.list.insertBefore(gap, next?.isConnected ? next : null);
          }, card);
        // It's in its new place right away, and flies there on screen.
        const from = card.getBoundingClientRect();
        gap.replaceWith(card);
        gap = null;
        card.removeAttribute("data-lifted");
        for (const k of [
          "position",
          "left",
          "top",
          "width",
          "height",
          "margin",
        ])
          card.style[k] = "";
        card.style.transform = "";
        const to = card.getBoundingClientRect();
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        const speed = Math.hypot(dx, dy)
          ? -(vx * dx + vy * dy) / Math.hypot(dx, dy) ** 2
          : 0;
        landing = spring(1, (n) => at(dx * n, dy * n), { duration: 0.3 });
        // Straight to its place, however it was thrown.
        landing
          .to(0, Math.max(-12, Math.min(0, -Math.abs(speed))))
          .then((arrived) => arrived && finishDrop());
        if (!cancelled) {
          tell();
          say(
            `Dropped ${name(card)} in ${name(card.parentElement)}, ${index() + 1} of ${cards(card.parentElement).length}.`,
          );
        }
      },
    };
    let landing = null;
    function finishDrop() {
      landing?.grab();
      landing = null;
      at(0, 0);
      card.style.zIndex = "";
    }

    if (grip) {
      drag(card, { ...options, handle: grip });
      grip.style.touchAction = "none";
    }
    drag(card, {
      ...options,
      when: ({ type, target }) =>
        type === "mouse" &&
        !grip?.contains(target) &&
        !target.closest("a, button:not([data-open])"),
    });
    card.style.touchAction = ""; // fingers scroll from here

    let held = false;
    grip?.addEventListener("keydown", (e) => {
      const list = card.parentElement;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (e.repeat) return;
        held = !held;
        card.toggleAttribute("data-lifted", held);
        if (held) {
          remember();
          say(
            `Picked up ${name(card)} in ${name(list)}, ${index() + 1} of ${cards(list).length}. Arrow keys move it, Space drops it, Escape cancels.`,
          );
        } else {
          tell();
          say(`Dropped ${name(card)} in ${name(list)}.`);
        }
        return;
      }
      if (!held) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        held = false;
        card.removeAttribute("data-lifted");
        shuffle(() => home.list.insertBefore(card, home.next));
        grip.focus({ preventScroll: true });
        return void say(`Put ${name(card)} back.`);
      }
      const all = lists();
      const others = cards(list).filter((c) => c !== card);
      const i = index();
      let to = list;
      let spot;
      if (e.key === "ArrowUp" && i > 0) spot = others[i - 1];
      else if (e.key === "ArrowDown" && i < others.length)
        spot = others[i + 1] ?? null;
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        to = all[all.indexOf(list) + (e.key === "ArrowLeft" ? -1 : 1)];
        spot = to && (cards(to)[i] ?? null);
      }
      if (!/^Arrow/.test(e.key)) return;
      e.preventDefault();
      if (!to || spot === undefined) return;
      moving = true;
      shuffle(() => to.insertBefore(card, spot));
      grip.focus({ preventScroll: true });
      moving = false;
      card.scrollIntoView({ block: "nearest", inline: "nearest" });
      say(`${name(to)}, ${index() + 1} of ${cards(to).length}`);
    });
    let moving = false;
    grip?.addEventListener("blur", () => {
      if (!held || moving) return;
      held = false;
      card.removeAttribute("data-lifted");
      tell();
    });
  }

  const all = () => {
    el.querySelectorAll(".board-card").forEach(attach);
    count();
  };
  all();
  new MutationObserver(all).observe(el, { childList: true, subtree: true });
}
