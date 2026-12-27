/**
 * A pile of cards you swipe left or right, with buttons, arrow keys and Undo.
 * Needs drag.js, spring.js and deck.css.
 *
 *   const pile = deck(box, {
 *     items: names,
 *     card: (item) => `<h2>${item.name}</h2><p>${item.meaning}</p>`,  // HTML or an element
 *     name: (item) => item.name,                  // how it's read out
 *     left: "Skip", right: "Keep",                // what each side means
 *     buttons: { left: skip, right: keep, undo }, // your buttons, wired up for you
 *     changed: ({ kept, skipped, left }) => …,    // after every decision and every Undo
 *   });
 *
 *   <div class="deck" id="box"></div>   .deck { width: min(340px, 100%); height: 420px; }
 *
 * `kept` and `skipped` are the items so far, `left` is how many are still to
 * come. When it reaches 0, show your "that's everyone" text where the pile was.
 * Text in `card` that people typed has to be escaped by you.
 */
function deck(
  box,
  {
    items,
    card,
    name = String,
    left = "Skip",
    right = "Keep",
    buttons = {},
    changed = () => {},
  },
) {
  const DEEP = 3; // how many are on the table
  const queue = [...items];
  const past = []; // { item, side }, the last one at the end
  let pile = []; // the top one first
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.className = "deck-status";
  box.after(status);

  function make(item) {
    const el = document.createElement("article");
    el.className = "deck-card";
    const inside = card(item);
    if (typeof inside === "string") el.innerHTML = inside;
    else el.append(inside);
    el.querySelectorAll("img").forEach((img) => (img.draggable = false));
    const badge = (side, text) => {
      const b = document.createElement("span");
      b.className = "deck-badge";
      b.dataset.side = side;
      b.setAttribute("aria-hidden", "true");
      b.textContent = text;
      el.append(b);
      return b;
    };
    const no = badge("left", left);
    const yes = badge("right", right);
    // How far is far enough: a third of the card.
    const reach = () => (el.offsetWidth || 320) * 0.7;
    const x = spring(0, (n) => {
      el.style.transform = n
        ? `translateX(${n}px) rotate(${Math.max(-18, Math.min(18, n / 22))}deg)`
        : "";
      const share = n / (reach() / 2);
      for (const [b, s] of [
        [yes, share],
        [no, -share],
      ]) {
        b.style.opacity = Math.max(0, Math.min(1, s));
        b.toggleAttribute("data-enough", s >= 1);
      }
    });
    const one = { item, el, x, top: false };
    drag(el, {
      axis: "x",
      when: () => one.top,
      start: () => ({ x: x.grab() }),
      move: ({ x: n }) => x.set(n),
      end({ x: n, vx, back, cancelled }) {
        // On the way back means they changed their mind.
        const to = cancelled || back ? 0 : aim(n, vx, [-reach(), 0, reach()]);
        if (to) decide(Math.sign(to), vx);
        else x.to(0, vx);
      },
    });
    return one;
  }

  /** The first one can be used, the ones behind it are only to look at. */
  function lay() {
    while (pile.length < DEEP && queue.length > pile.length) {
      const one = make(queue[pile.length]);
      pile.push(one);
      box.append(one.el);
    }
    // More than fit, after an Undo.
    for (const extra of pile.splice(DEEP)) extra.el.remove();
    pile.forEach((one, i) => {
      one.top = i === 0;
      one.el.dataset.at = i;
      one.el.style.zIndex = DEEP - i;
      one.el.inert = i > 0;
      one.el.setAttribute("aria-hidden", i > 0);
    });
    const none = !pile.length;
    for (const [b, off] of [
      [buttons.left, none],
      [buttons.right, none],
      [buttons.undo, !past.length],
    ])
      // Not `disabled`: a button that turns itself off drops the focus.
      b?.setAttribute("aria-disabled", off);
    const of = (side) => past.filter((p) => p.side === side).map((p) => p.item);
    changed({ kept: of(1), skipped: of(-1), left: queue.length });
  }

  const next = () =>
    queue.length ? `Next: ${name(queue[0])}.` : "That was the last one.";

  function decide(side, velocity = 0) {
    const one = pile.shift();
    if (!one) return;
    queue.shift();
    past.push({ item: one.item, side });
    one.top = false;
    one.el.inert = true;
    one.el.setAttribute("aria-hidden", true);
    one.el.dataset.at = "gone";
    one.el.style.zIndex = DEEP + 1;
    lay(); // the next one can be decided on right away
    status.textContent = `${side > 0 ? right : left}: ${name(one.item)}. ${next()}`;
    const out = side * (innerWidth / 2 + one.el.offsetWidth);
    const gone = calm()
      ? one.el.animate({ opacity: [1, 0] }, 150).finished
      : one.x.to(out, Math.abs(velocity) > 900 ? velocity : side * 900);
    gone.then(() => one.el.remove());
  }

  /** Brings the last one back, from the side it left on. */
  function undo() {
    const last = past.pop();
    if (!last) return;
    queue.unshift(last.item);
    const one = make(last.item);
    pile.unshift(one);
    box.prepend(one.el); // first in line for a screen reader too
    if (!calm()) one.x.set(last.side * (innerWidth / 2 + one.el.offsetWidth));
    lay();
    one.x.to(0);
    status.textContent = `${name(last.item)} is back.`;
  }

  buttons.left?.addEventListener("click", () => decide(-1));
  buttons.right?.addEventListener("click", () => decide(1));
  buttons.undo?.addEventListener("click", undo);
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    if (
      e.target.closest?.(
        "input, textarea, select, dialog, [contenteditable], [role=slider], [role=tab]",
      )
    )
      return;
    if (e.key === "ArrowLeft") decide(-1);
    else if (e.key === "ArrowRight") decide(1);
    else return;
    e.preventDefault();
  });

  lay();
  return { left: () => decide(-1), right: () => decide(1), undo };
}
