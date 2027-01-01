/**
 * A magnifier over a picture: a mouse moves it, a finger holds and drags it, and it floats
 * above the finger so you can see. Needs loupe.css.
 *
 *   const l = loupe(el, { zoom: 2.5, size: 160 });
 *   l.zoom(4);
 *
 *   <div id="el"> <img src="…" alt="…"> </div>     (or an <svg>, or anything you drew)
 *
 * - It shows a real enlargement of what's in el, so use a big picture. On a phone the page
 *   still scrolls: hold for a moment, then move. A tap shows it there until the next tap.
 * - Keys, when it has the focus: arrows move it, + and − zoom, Escape puts it away.
 */
function loupe(
  el,
  {
    zoom = 2.5,
    size = 160,
    label = "Magnifier. Arrow keys move it",
    changed = () => {},
  } = {},
) {
  el.classList.add("loupe");
  el.tabIndex = 0;
  el.setAttribute("role", "application");
  el.setAttribute("aria-label", label);
  const glass = document.createElement("div");
  glass.className = "loupe-glass";
  glass.setAttribute("aria-hidden", "true");
  glass.hidden = true;
  glass.style.width = glass.style.height = `${size}px`;
  const copy = document.createElement("div");
  copy.className = "loupe-copy";
  const fill = () => {
    copy.replaceChildren(
      ...[...el.children]
        .filter((c) => c !== glass)
        .map((c) => c.cloneNode(true)),
    );
    // Two of the same id would break gradients and clips in an <svg>.
    copy.querySelectorAll("[id]").forEach((n) => {
      const id = n.id;
      n.id = `${id}-loupe`;
      for (const u of copy.querySelectorAll("*"))
        for (const a of [...u.attributes])
          if (a.value.includes(`#${id}`) && /url\(|^#/.test(a.value))
            a.value = a.value
              .replaceAll(`url(#${id})`, `url(#${id}-loupe)`)
              .replace(new RegExp(`^#${id}$`), `#${id}-loupe`);
    });
  };
  glass.append(copy);
  el.append(glass);
  const spot = { x: 0, y: 0 };
  let up = 0; // how far above the finger

  function draw() {
    const w = el.clientWidth;
    const h = el.clientHeight;
    spot.x = Math.max(0, Math.min(w, spot.x));
    spot.y = Math.max(0, Math.min(h, spot.y));
    // Above the finger, or beside it at the top of the window.
    const top = el.getBoundingClientRect().top + spot.y - up - size / 2;
    const beside = up && top < 4;
    const side = spot.x > w / 2 ? -1 : 1;
    const cx = beside ? spot.x + side * (size / 2 + 48) : spot.x;
    const cy = beside ? spot.y : spot.y - up;
    glass.style.transform = `translate(${cx - size / 2}px, ${cy - size / 2}px)`;
    copy.style.width = `${w}px`;
    copy.style.height = `${h}px`;
    copy.style.transform = `translate(${size / 2 - spot.x * zoom}px, ${size / 2 - spot.y * zoom}px) scale(${zoom})`;
  }
  function show(x, y, lift = 0) {
    if (glass.hidden) fill();
    spot.x = x;
    spot.y = y;
    up = lift;
    glass.hidden = false;
    draw();
  }
  const hide = () => (glass.hidden = true);
  const at = (e) => {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const LIFT = size / 2 + 36;

  el.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") return show(...at(e));
    if (held) show(...at(e), LIFT);
  });
  el.addEventListener(
    "pointerleave",
    (e) => e.pointerType === "mouse" && hide(),
  );
  let held = false;
  let timer;
  let from = null;
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !e.isPrimary) return;
    from = { x: e.clientX, y: e.clientY, open: !glass.hidden };
    timer = setTimeout(() => {
      held = true;
      navigator.vibrate?.(8);
      show(...at(e), LIFT);
    }, 180);
  });
  // Until it's held, it's scrolling. After that the page stays where it is.
  el.addEventListener(
    "touchmove",
    (e) => {
      if (held) return e.preventDefault();
      const t = e.touches[0];
      if (from && Math.hypot(t.clientX - from.x, t.clientY - from.y) > 8)
        clearTimeout(timer);
    },
    { passive: false },
  );
  const lift = (e) => {
    if (e.pointerType === "mouse" || !from) return;
    clearTimeout(timer);
    const tap =
      !held &&
      e.type === "pointerup" &&
      Math.hypot(e.clientX - from.x, e.clientY - from.y) < 8;
    if (held) hide();
    else if (tap) from.open ? hide() : show(...at(e), LIFT);
    held = false;
    from = null;
  };
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);
  addEventListener("pointerdown", (e) => !el.contains(e.target) && hide());
  el.addEventListener("contextmenu", (e) => held && e.preventDefault());
  const set = (n) => {
    zoom = Math.max(1.5, Math.min(8, n));
    if (!glass.hidden) draw();
    changed(zoom);
  };
  el.addEventListener("focus", () => {
    if (el.matches(":focus-visible"))
      show(el.clientWidth / 2, el.clientHeight / 2);
  });
  el.addEventListener("blur", hide);
  el.addEventListener("keydown", (e) => {
    const n = e.shiftKey ? 48 : 16;
    const by = {
      ArrowLeft: [-n, 0],
      ArrowRight: [n, 0],
      ArrowUp: [0, -n],
      ArrowDown: [0, n],
    }[e.key];
    if (by) {
      if (glass.hidden) show(el.clientWidth / 2, el.clientHeight / 2);
      else show(spot.x + by[0], spot.y + by[1]);
    } else if (e.key === "+" || e.key === "=") set(zoom * 1.25);
    else if (e.key === "-") set(zoom / 1.25);
    else if (e.key === "Escape" && !glass.hidden) hide();
    else return;
    e.preventDefault();
  });
  return { zoom: set, hide };
}
