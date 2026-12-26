---
name: gestures
description: Tested code and rules for anything people drag, swipe, throw, hold, reorder, resize, scrub or expand. Use it before writing pointer, touch or drag code of any kind, for building it and for fixing it — bottom sheets, drawers, swipe cards, swipe actions on rows, carousels, sliders, range filters, before/after pictures, reorderable lists, boards, pull to refresh, hold to confirm, stacked toasts, cards that open into a full view, resizable panels — and when a gesture feels laggy, jumps on release, or can't be caught mid-animation.
---

# Gestures

## Initial Response

If the user runs this skill on its own, with no request attached, reply only with:

> I'm ready to help you build gestures that feel native, my knowledge comes from Emil Kowalski's design engineering philosophy.

Otherwise, start on the request.

## Start from the tested code

Gestures look easy and are full of things you only notice with a finger on the glass. The files in [code/](code/) already handle them, and every one was tested in a browser with real touch, mouse and keyboard input. So:

1. **Find what you're building in the table and read those files.** Do this before you write any code, also for something small.
2. **Paste them in unchanged**, comments included, and write your own markup, styles and calls around them. Don't rewrite them from memory, shorten them, or write a second version of something they already do.
3. **Nothing fits?** Build it on `drag.js` and `spring.js`. Never write your own pointer handlers.

| Building | Read | The call |
| --- | --- | --- |
| Swipe cards, swipe to dismiss | `drag.js` `spring.js` | see [A card you swipe away](#a-card-you-swipe-away) |
| Row with swipe actions | `drag.js` `spring.js` | see [A row with actions behind it](#a-row-with-actions-behind-it) |
| Bottom sheet, drawer | `drag.js` `spring.js` `sheet.js` `sheet.css` | `sheet(el, { stops: [0.3, 0.95] })` |
| Carousel, gallery, onboarding steps | `drag.js` `carousel.js` | `carousel(strip, { previous, next, dots })` |
| Range filter, slider, before/after picture, scrubber | `drag.js` `slider.js` | `slider(track, { min, max, values })` |
| Reorder a list | `drag.js` `spring.js` `reorder.js` | `reorder(ul, { handle: ".grip", changed })` |
| Board with columns | `drag.js` `spring.js` | see [Between columns](#between-columns) |
| Pull to refresh | `drag.js` `spring.js` `pull.js` `pull.css` | `pull(list, { refresh })` |
| Hold to confirm | `hold.js` | `hold(button, { time: 1500, run })` |
| Stacked toasts | `drag.js` `spring.js` `toasts.js` `toasts.css` | `toast("Saved", { action })` |
| Card that opens into its full view | `spring.js` `expand.js` | `expand(dialog, { fill })` |
| Resizable panel | `drag.js` | `move: ({ x }) => setWidth(x)`, plus arrow keys on the handle |

Menus, popovers, dialogs and tooltips aren't gestures. Their tested code is in `../emil-design-eng/code/`.

**In plain HTML**, put the CSS in your `<style>` and the scripts at the end of the body in the order of the table. **In React**, keep the files as modules, export the functions, and call them in an effect with a ref: `useEffect(() => drag(ref.current, { … }), [])`. `drag` returns its own cleanup. Position lives in the spring and is written to `style`, never in state: a render per move drops frames. If the project already has Sonner, Vaul, Base UI or dnd-kit, use that for its component instead.

## What the code can't decide for you

- **Everything a gesture does also has a button.** Swiping is a shortcut. Archive, skip, next, move up and close need something to click, for a mouse, a keyboard and a screen reader. Keep it visible, or show it on hover and focus.
- **Undo instead of asking.** A swipe that removes something puts up a toast with Undo, and Undo puts it back where it was.
- **It leaves the way it was thrown**, past the edge of the window, and at the speed it left the finger. It enters and exits on the same side.
- **What's behind shows what's coming.** A color and an icon appear as you drag, and change at the point where letting go will do it. That's the only way to know how far is far enough.
- **Derive the rest from the position.** Backdrop, badge, scale of the card behind: all calculated from the same number in the same place, so they can't get out of step.
- **One entrance at a time.** The next card is already there, in its place and at rest, when the one on top leaves.
- **Reserve the space.** Dragging, dropping and refreshing never make the rest of the page jump.
- **`bounce` stays 0**, up to 0.2 after a throw. A click has no force behind it, so nothing that was clicked bounces.

## A card you swipe away

```js
const OUT = () => innerWidth;
function deal(card) {
  let gone = false;
  const x = spring(0, (n) => {
    card.style.transform = `translateX(${n}px) rotate(${n / 24}deg)`;
    card.style.setProperty("--keep", Math.max(0, Math.min(1, n / 100)));
    card.style.setProperty("--skip", Math.max(0, Math.min(1, -n / 100)));
  });
  const throwOut = (side, velocity = 0) => {
    if (gone) return;
    gone = true;
    card.inert = true;
    decide(card, side); // update the data and show the next card right away
    x.to(side * OUT() * 1.2, velocity).then(() => card.remove());
  };
  drag(card, {
    axis: "x",
    when: () => !gone,
    start: () => ({ x: x.grab() }),
    move: ({ x: n }) => x.set(n),
    end({ x: n, vx, cancelled }) {
      const to = cancelled ? 0 : aim(n, vx, [-OUT() / 2, 0, OUT() / 2]);
      if (to) throwOut(Math.sign(to), vx);
      else x.to(0, vx);
    },
  });
  return { left: () => throwOut(-1), right: () => throwOut(1) };
}
```

- The buttons and the arrow keys call the same `left` and `right`. Pressing them fast works, because the next card doesn't wait for the last one to land.
- Only the top card is reachable: the ones behind are `inert`. After a decision, say it in a `role="status"` element: "Kept Mila. Next: Noa."
- Undo deals the card again and brings it in from the side it left.

## A row with actions behind it

The row slides over two colored backs. It's `drag` on the x axis with `aim(x, vx, [-width, 0, width])`, and the page keeps scrolling because `drag` leaves up and down to the browser.

- Fade in the back's icon from 0 to 72px, and give it a small step in scale when letting go would do it.
- When it goes: slide the row out, then collapse the gap. Collapse with `grid-template-rows: 1fr → 0fr` on a wrapper, 200ms, and remove it after.
- The actions are also buttons in the row, shown on `:hover` and `:focus-within`, and always on screens without hover.

## Between columns

`drag` with `axis: "both"` from the card. While it's dragged, the card is `position: fixed` at its size, with a gap of the same height where it would land. Find that place with `document.elementsFromPoint`, not from the event's target. On drop, spring from where it is to the gap, then put it in the list. Near an edge, scroll the board or the column. For the keyboard, give each card a menu with "Move to …" for every column.

## If you write in Motion

Motion's `drag` does the tracking well, but three things need care. The full version for a sheet:

```jsx
const y = useMotionValue(0);
const last = useRef({ t: 0, velocity: 0 });

<motion.div
  drag="y"
  style={{ y }}
  onDrag={(e, info) => {
    if (!info.delta.y) return; // Motion can repeat the last move on the next frame
    const now = performance.now();
    last.current = { velocity: (info.delta.y / Math.max(now - last.current.t, 8)) * 1000, t: now };
  }}
  dragConstraints={{ top: 0 }}
  dragElastic={0.2}
  dragMomentum={false}
  onDragEnd={(e, info) => {
    const cancelled = e.type === 'pointercancel'; // the browser took over
    const rested = performance.now() - last.current.t > 50;
    const velocity = cancelled || rested ? 0 : last.current.velocity;
    const flickedBack = velocity < -200;
    if (!cancelled && !flickedBack && (info.offset.y > threshold || velocity > 500)) dismiss();
    else animate(y, 0, { type: 'spring', duration: 0.5, bounce: 0.2, velocity });
  }}
/>
```

- **Don't use `info.velocity` to decide.** Motion averages it over 100ms, so a quick flick back still reads as moving forward.
- **`dragMomentum` is on by default.** Right for a flung card, wrong for anything that should stop where the finger stops.
- **Write `transform` on the element that moves**, never a CSS variable on a parent: that recalculates the styles of everything inside. This exact bug made Vaul's drag laggy past about 20 list items.

With Base UI's Drawer, use `cubic-bezier(0.32, 0.72, 0, 1)` over 500ms, and turn the transition off with `[data-swiping]` while the finger is down. A small floating drawer takes 200ms. Mark things inside that shouldn't start a drag with `data-base-ui-swipe-ignore`.

## Before you're done

Go through these in your own file. Each one is something people run into in the first minute:

- [ ] The tested files are in there unchanged, and nothing else listens to `pointermove` or `touchmove`.
- [ ] Every gesture also has a button, and the keyboard reaches it. Nothing hidden can be reached.
- [ ] Fast and twice in a row works: five quick clicks, a swipe while the last one is still leaving, Undo and swipe again.
- [ ] Nothing covers the controls on a 375px phone, and nothing scrolls sideways.
- [ ] Images can't be dragged out or selected: `draggable="false"` and `user-select: none` on what moves.
- [ ] Buttons are at least 44px high on touch, and hover styles sit in `@media (hover: hover)`.
- [ ] What changed is announced in a `role="status"` element, and the focus isn't lost when something is removed.
- [ ] Empty, first and last: no more cards, one item, the last slide.

If you can't try it on a phone, say so, and say what to try first.

---

Before/after examples and docs for this skill: https://aiforui.dev/skills/gestures
