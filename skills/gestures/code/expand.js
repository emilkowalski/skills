/**
 * A card that grows into its full view, and goes back into its place. You can
 * close it while it's still opening. Needs spring.js.
 *
 *   const view = expand(dialog, { fill: (card) => render(card.dataset.id) });
 *   card.onclick = () => view.open(card);
 *   closeButton.onclick = () => view.close();
 *
 * `dialog` is a <dialog>. Its picture is at the top, over the full width, with
 * the same shape as the card's: that's what makes it look like one thing that
 * grows. Nothing gets stretched: it scales evenly, and the text under the
 * picture is uncovered as it gets taller. The width follows the window's height
 * too, so on a low screen you see the title under the picture, and know there's
 * more.
 *
 *   dialog.expand { padding: 0; border: 0; overflow: auto; overscroll-behavior: contain;
 *                   width: min(640px, 100vw - 32px, 90dvh); max-height: calc(100dvh - 32px); }
 *   html:has(dialog:modal) { overflow: hidden; }   // the page behind it stays put
 *   dialog.expand::backdrop { background: rgb(0 0 0 / calc(var(--shade, 0) * 0.5)); }
 */
function expand(dialog, { fill = () => {} } = {}) {
  let card = null;
  let closing = false;
  let since = 0; // when it opened
  const radius = (el) => parseFloat(getComputedStyle(el).borderRadius) || 0;
  let rest = null; // the dialog's own box and corners, when nothing's applied

  const t = spring(
    0,
    (n) => {
      dialog.style.setProperty("--shade", Math.max(0, Math.min(1, n)));
      if (!card || !rest) return;
      if (n === 1) {
        dialog.style.transform = dialog.style.clipPath = "";
        return;
      }
      // Measured every time: the page may have scrolled or changed under it.
      const c = card.getBoundingClientRect();
      const mix = (a, b) => a + (b - a) * n;
      const scale = mix(c.width / rest.width, 1);
      const height = Math.min(rest.height, mix(c.height, rest.height) / scale);
      dialog.style.transformOrigin = "0 0";
      dialog.style.transform = `translate(${mix(c.left - rest.left, 0)}px, ${mix(c.top - rest.top, 0)}px) scale(${scale})`;
      dialog.style.clipPath = `inset(0 0 ${Math.max(0, rest.height - height)}px 0 round ${mix(rest.cardRadius, rest.radius) / scale}px)`;
    },
    { duration: 0.4 },
  );

  function measure() {
    dialog.style.transform = dialog.style.clipPath = "none";
    const r = dialog.getBoundingClientRect();
    rest = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      radius: radius(dialog),
      cardRadius: radius(card),
    };
  }

  async function open(from) {
    if (dialog.open && card !== from) return;
    closing = false;
    if (!dialog.open) {
      card = from;
      fill(card);
      dialog.showModal();
      since = performance.now();
      dialog.scrollTop = 0;
      const now = t.get();
      measure();
      t.set(now);
      card.style.visibility = "hidden"; // it's in the dialog now
    }
    await t.to(1);
  }

  async function close() {
    if (!dialog.open || closing) return;
    closing = true;
    const now = t.get();
    if (now === 1) measure();
    dialog.scrollTo({ top: 0, behavior: "instant" });
    // If the page scrolled its place away, bring that back into view first.
    card.scrollIntoView({ block: "nearest", behavior: "instant" });
    t.set(now === 1 ? 0.9999 : now);
    t.to(0);
    // The last few pixels take a spring long. They can press the next thing now.
    await new Promise((done) => {
      const check = () =>
        !closing || t.get() < 0.003 ? done() : requestAnimationFrame(check);
      check();
    });
    if (!closing) return; // opened again meanwhile
    t.set(0);
    closing = false;
    card.style.visibility = "";
    dialog.close();
    dialog.style.transform = dialog.style.clipPath = "";
    const back = card;
    card = null;
    (back.matches("a, button, [tabindex]")
      ? back
      : back.querySelector("a, button")
    )?.focus({
      preventScroll: true,
    });
  }

  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("click", (e) => {
    // The second half of a double click on the card isn't a click outside.
    if (e.target === dialog && performance.now() - since > 400) close();
  });
  addEventListener("resize", () => {
    if (dialog.open && t.get() === 1) (measure(), t.set(1));
  });
  return { open, close };
}
