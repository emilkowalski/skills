/**
 * Something that opens underneath: rows with details, questions and answers, a
 * "Show more". The height moves along, it can turn around halfway, and what's closed
 * can't be tabbed into. Needs fold.css.
 *
 *   fold(list, { one: false, row: "li", changed: (button, open) => … });
 *
 *   <li>
 *     <button data-fold type="button">March 2025 <svg class="fold-mark">…</svg></button>
 *     <div class="fold"><div> … </div></div>
 *   </li>
 *
 * - The .fold belongs to the button before it. In a table, put it in a row of its own:
 *   <tr><td colspan="4"><div class="fold"><div> … </div></div></td></tr>, with no padding on
 *   that cell. Padding goes on what's inside the inner div.
 * - Add aria-expanded="true" to the button to start open.
 * - `one` closes the others. `row` lets a click anywhere on the row do it, except on
 *   links, buttons and selected text.
 * - .fold-mark turns around: draw an arrow that points down.
 */
function fold(root, { one = false, row, changed = () => {} } = {}) {
  let count = 0;
  const buttons = () => [...root.querySelectorAll("[data-fold]")];
  const body = (button) => {
    const all = [...root.querySelectorAll("[data-fold], .fold")];
    return all.slice(all.indexOf(button)).find((n) => n.matches(".fold"));
  };
  const isOpen = (button) => button.getAttribute("aria-expanded") === "true";

  function set(button, open) {
    if (isOpen(button) === open) return;
    const b = body(button);
    // What you pressed stays under your finger when something above it closes.
    const before = button.getBoundingClientRect().top;
    button.setAttribute("aria-expanded", open);
    b.inert = !open;
    b.toggleAttribute("data-open", open);
    if (one && open)
      for (const other of buttons())
        if (other !== button && isOpen(other)) set(other, false);
    if (one && open) hold(button, before);
    changed(button, open);
  }
  function hold(button, top) {
    const end = performance.now() + 320;
    let stop = false;
    for (const type of ["wheel", "touchmove", "keydown"])
      addEventListener(type, () => (stop = true), {
        once: true,
        passive: true,
      });
    const step = (now) => {
      const by = button.getBoundingClientRect().top - top;
      if (Math.abs(by) >= 1) scrollBy({ top: by, behavior: "instant" });
      if (now < end && !stop) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function setup() {
    for (const button of buttons()) {
      const b = body(button);
      if (!b || button.hasAttribute("aria-controls")) continue;
      b.id ||= `fold-${Math.random().toString(36).slice(2, 7)}-${++count}`;
      button.setAttribute("aria-controls", b.id);
      const open = isOpen(button);
      button.setAttribute("aria-expanded", open);
      b.inert = !open;
      b.toggleAttribute("data-open", open);
    }
  }
  setup();
  root.addEventListener("click", (e) => {
    let button = e.target.closest("[data-fold]");
    if (!button && row && !e.target.closest("a, button, input, label, .fold")) {
      if (String(getSelection())) return; // they're copying something
      button = e.target.closest(row)?.querySelector("[data-fold]");
    }
    if (button && root.contains(button)) set(button, !isOpen(button));
  });
  new MutationObserver(setup).observe(root, { childList: true, subtree: true });
  return {
    open: (button) => set(button, true),
    close: (button) => set(button, false),
  };
}
