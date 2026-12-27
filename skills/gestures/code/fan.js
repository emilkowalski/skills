/**
 * Cards or swatches in a pile that spread out like a fan when you tap it, and from
 * which you pick one. Needs spring.js and fan.css.
 *
 *   const f = fan(el, { label: "Colors", spread: 110, changed: (button, i) => paint(button.dataset.color) });
 *   f.open(); f.close();
 *
 *   <div id="el"> <button data-name="Sea Glass" style="--c: #9cc5b4">Sea Glass</button> … </div>
 *
 * - `spread` is the angle from the first to the last, in degrees. It gets smaller by
 *   itself when there's no room. Give el a height of a card and a bit more.
 * - Tap the pile and it opens. Tap a card and it's chosen, and moves out a bit. Slide a
 *   finger or the mouse over the fan and the card under it comes forward.
 * - Keys: Enter opens it, arrows go through them, Escape closes it.
 */
function fan(
  el,
  { label = "Choices", spread = 110, start = 0, changed = () => {} } = {},
) {
  const cards = [...el.children];
  let chosen = start;
  let near = -1; // the one under the finger
  let isOpen = false;
  el.classList.add("fan");
  el.setAttribute("role", "radiogroup");
  el.setAttribute("aria-label", label);
  const lifts = cards.map(() => 0);
  let share = 0;

  function draw() {
    const n = cards.length;
    const h = cards[0].offsetHeight;
    // The outer ones may not leave the screen.
    const half = el.clientWidth / 2;
    const widest = Math.asin(
      Math.min(1, Math.max(0.2, (half - cards[0].offsetWidth * 0.35) / h)),
    );
    const angle = Math.min(spread, (widest * 360) / Math.PI);
    cards.forEach((card, i) => {
      const middle = i - (n - 1) / 2;
      const open = n > 1 ? (middle / (n - 1)) * angle : 0;
      const shut = middle * 1.2;
      card.style.rotate = `${shut + (open - shut) * share}deg`;
      card.style.setProperty("--lift", `${lifts[i] * -18 * share}px`);
      card.style.zIndex = !share && i === chosen ? n : i;
    });
  }
  const move = spring(
    0,
    (n) => {
      share = n;
      draw();
    },
    { duration: 0.4 },
  );
  const raise = cards.map((_, i) =>
    spring(
      0,
      (n) => {
        lifts[i] = n;
        draw();
      },
      { duration: 0.2 },
    ),
  );
  function light() {
    cards.forEach((card, i) => {
      raise[i].to(i === near ? 1 : i === chosen ? 0.7 : 0);
      card.setAttribute("aria-checked", i === chosen);
      card.tabIndex = (isOpen ? i === (near < 0 ? chosen : near) : i === chosen)
        ? 0
        : -1;
      card.toggleAttribute("data-near", i === near);
    });
  }
  function set(open) {
    if (open === isOpen) return;
    isOpen = open;
    near = -1;
    el.toggleAttribute("data-open", open);
    el.setAttribute("aria-expanded", open);
    move.to(open ? 1 : 0);
    light();
  }
  function choose(i) {
    chosen = i;
    light();
    draw();
    changed(cards[i], i);
  }
  cards.forEach((card, i) => {
    card.setAttribute("role", "radio");
    if (card.dataset.name && !card.textContent.trim())
      card.setAttribute("aria-label", card.dataset.name);
    card.addEventListener("click", (e) => {
      e.stopPropagation();
      if (slid) return;
      if (isOpen) choose(i);
      else set(true);
    });
  });
  /* Sliding over it. Which card that is follows from the angle, seen from where they
     all turn. */
  const under = (e) => {
    // The one they see there. Beside and above them it's the closest one.
    const seen = document.elementFromPoint(e.clientX, e.clientY);
    const on = cards.findIndex((c) => c.contains(seen));
    if (on >= 0) return on;
    const r = el.getBoundingClientRect();
    const h = cards[0].offsetHeight;
    const x = e.clientX - (r.left + r.width / 2);
    const y =
      r.bottom - parseFloat(getComputedStyle(el).paddingBottom) - e.clientY;
    const far = Math.hypot(x, y);
    if (far < h * 0.25 || far > h * 1.25) return -1;
    const angle = (Math.atan2(x, y) * 180) / Math.PI;
    const all = cards.map((c) => parseFloat(c.style.rotate));
    const best = all.reduce(
      (b, a, i) => (Math.abs(a - angle) < Math.abs(all[b] - angle) ? i : b),
      0,
    );
    return Math.abs(all[best] - angle) < 14 ? best : -1;
  };
  let down = null;
  let slid = false;
  el.addEventListener("pointerdown", (e) => {
    down = { x: e.clientX, y: e.clientY };
    slid = false;
  });
  el.addEventListener("pointermove", (e) => {
    if (!isOpen || (e.pointerType !== "mouse" && !down)) return;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8)
      slid = true;
    const i = under(e);
    if (i === near) return;
    near = i;
    light();
  });
  addEventListener("pointerup", (e) => {
    if (down && slid && isOpen && near >= 0) choose(near);
    down = null;
    if (e.pointerType !== "mouse" && near >= 0) {
      near = -1;
      light();
    }
    setTimeout(() => (slid = false));
  });
  addEventListener("pointercancel", () => (down = null));
  el.addEventListener("pointerleave", () => {
    if (down || near < 0) return;
    near = -1;
    light();
  });
  document.addEventListener(
    "click",
    (e) =>
      !el.contains(e.target) && !el.closest("[data-keep-open]") && set(false),
  );
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen) {
      e.stopPropagation();
      set(false);
      return cards[chosen].focus({ preventScroll: true });
    }
    const at = cards.indexOf(document.activeElement);
    const to = {
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      Home: 0,
      End: cards.length - 1,
    }[e.key];
    if (to === undefined || at < 0) return;
    e.preventDefault();
    if (!isOpen) set(true);
    const i = (to + cards.length) % cards.length;
    choose(i);
    cards[i].focus({ preventScroll: true });
  });
  el.setAttribute("aria-expanded", false);
  light();
  draw();
  new ResizeObserver(draw).observe(el);
  return { open: () => set(true), close: () => set(false), choose };
}
