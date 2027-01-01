/**
 * A rating in stars: click one, drag along them, or use the keys. Needs stars.css.
 *
 *   const s = stars(el, { value: 0, label: "Your rating", changed: (n) => … });
 *   s.set(4);
 *
 *   <div id="el"></div>
 *
 * They're real radio buttons, so forms, keyboards and screen readers know them. The
 * name of the rating is next to it, and clicking the same star again takes it away.
 */
function stars(
  el,
  {
    count = 5,
    value = 0,
    label = "Rating",
    names = ["Terrible", "Poor", "Okay", "Good", "Excellent"],
    changed = () => {},
  } = {},
) {
  const group = `stars-${Math.random().toString(36).slice(2, 7)}`;
  el.classList.add("stars");
  el.setAttribute("role", "radiogroup");
  el.setAttribute("aria-label", label);
  el.innerHTML = `<span class="stars-row">${Array.from(
    { length: count },
    (_, i) =>
      `<label><input type="radio" name="${group}" value="${i + 1}" aria-label="${i + 1} of ${count}${names[i] ? `, ${names[i]}` : ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z"/></svg></label>`,
  ).join("")}</span><span class="stars-name" aria-hidden="true"></span>`;
  const row = el.firstChild;
  const labels = [...row.children];
  const inputs = labels.map((l) => l.firstChild);
  let now = value;
  function draw(n = now) {
    labels.forEach((l, i) => l.toggleAttribute("data-on", i < n));
    inputs.forEach((r, i) => (r.checked = i + 1 === now));
    el.lastChild.textContent = names[n - 1] ?? "";
  }
  function set(n, tell = true) {
    const next = n === now && tell ? 0 : n;
    if (next === now) return;
    now = next;
    draw();
    if (tell) changed(now);
  }
  const under = (x) => {
    const n = labels.filter((l) => l.getBoundingClientRect().left <= x).length;
    return Math.max(0, Math.min(count, n));
  };
  let from = null; // where a press began, and if it went anywhere
  row.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    row.toggleAttribute("data-pointer", true); // no outline, that's for keys
    from = { x: e.clientX, id: e.pointerId, far: false };
  });
  row.addEventListener("pointermove", (e) => {
    if (from && Math.abs(e.clientX - from.x) > 6) {
      if (!from.far) row.setPointerCapture(e.pointerId);
      from.far = true;
    }
    if (from?.far || (!from && e.pointerType === "mouse"))
      draw(under(e.clientX));
  });
  row.addEventListener("pointerup", (e) => {
    if (from?.far) {
      const n = under(e.clientX);
      if (n !== now) set(n);
      draw();
    }
    setTimeout(() => (from = null));
  });
  row.addEventListener("pointercancel", () => {
    from = null;
    draw();
  });
  row.addEventListener("pointerleave", () => from?.far || draw());
  // The click on a label becomes one on its radio. Only that one counts.
  row.addEventListener("click", (e) => {
    if (from?.far) return e.preventDefault();
    if (e.target.localName === "input" && e.detail === 0 && e.clientX === 0)
      return;
    if (e.target.localName !== "input") {
      e.preventDefault();
      const i = labels.indexOf(e.target.closest("label"));
      if (i < 0) return;
      set(i + 1);
      inputs[i].focus({ preventScroll: true });
      draw();
    }
  });
  row.addEventListener("change", (e) => {
    const n = Number(e.target.value);
    if (n !== now) set(n);
  });
  row.addEventListener("keydown", (e) => {
    row.removeAttribute("data-pointer");
    if (e.key !== "Backspace" && e.key !== "Delete" && e.key !== "0") return;
    e.preventDefault();
    if (now) set(now);
  });
  draw();
  return { set: (n) => set(n, false), value: () => now };
}
