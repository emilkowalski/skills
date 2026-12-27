---
name: gestures
description: Tested code and rules for anything people drag, swipe, throw, hold, reorder, resize, scrub or expand. Use it before writing pointer, touch or drag code of any kind, for building it and for fixing it — bottom sheets, drawers, swipe cards, swipe actions on rows, carousels, sliders, range filters, before/after pictures, reorderable lists, boards, pull to refresh, hold to confirm, stacked toasts, cards that open into a full view, photo viewers, pinch zoom, crops, color pickers, knobs, wheel pickers, swipeable tabs, stories, things on a canvas or a calendar, resizable panels — and when a gesture feels laggy, jumps on release, or can't be caught mid-animation.
---

# Gestures

## Initial Response

If the user runs this skill on its own, with no request attached, reply only with:

> I'm ready to help you build gestures that feel native, my knowledge comes from Emil Kowalski's design engineering philosophy.

Otherwise, start on the request.

## Start from the tested code

Gestures look easy and are full of things you only notice with a finger on the glass. The files in [code/](code/) already handle them, and every one was tested in a browser with real touch, mouse and keyboard input. So:

1. **Find what you're building in the table and read those files, all of them.** Do this before you write any code, also for something small.
2. **Paste them in unchanged**, comments included, and write your own markup, styles and calls around them. Don't rewrite them from memory, shorten them, or write a second version of something they already do. Style through the variables and classes they name.
3. **Nothing fits?** Build it on `drag.js` and `spring.js`. Never write your own pointer handlers.

| Building | Read | The call |
| --- | --- | --- |
| Swipe cards | `drag.js` `spring.js` `deck.js` `deck.css` | `deck(box, { items, card, left, right, buttons, changed })` |
| Rows with swipe actions | `drag.js` `spring.js` `toasts.js` `toasts.css` `rows.js` `rows.css` | `rows(ul, { left, right, undo })` |
| Bottom sheet, drawer | `drag.js` `spring.js` `sheet.js` `sheet.css` | `sheet(el, { stops: [".peek", 0.95] })` |
| Carousel, gallery, onboarding steps | `drag.js` `carousel.js` | `carousel(strip, { previous, next, dots })` |
| Range filter, slider, before/after picture, scrubber | `drag.js` `slider.js` `slider.css` | `slider(track, { min, max, values })` |
| Reorder a list | `drag.js` `spring.js` `reorder.js` | `reorder(ul, { handle: ".grip", changed })` |
| Board with columns | `drag.js` `spring.js` `board.js` `board.css` | `board(el, { changed })` |
| Pull to refresh | `drag.js` `spring.js` `pull.js` `pull.css` | `pull(list, { refresh })` |
| Hold to confirm | `hold.js` `hold.css` | `hold(button, { time: 1500, run })` |
| Stacked toasts | `drag.js` `spring.js` `toasts.js` `toasts.css` | `toast("Saved", { action })` |
| Card that opens into its full view | `spring.js` `expand.js` | `expand(dialog, { fill })` |
| Resizable panels | `drag.js` `split.js` | `split(line, { size, min, max })` |
| Photos that open full screen, with zoom | `drag.js` `spring.js` `zoom.js` `viewer.js` `viewer.css` | `viewer(grid)` |
| Pinch zoom, crop, a map or canvas you move around | `drag.js` `spring.js` `zoom.js` | `zoom(frame, picture, { max: 4 })` |
| Color square, equalizer, focus point | `drag.js` `pad.js`, and `slider.js` `slider.css` for the strips | `pad(square, { x, y, changed })` |
| Round knob, dial | `drag.js` `knob.js` | `knob(el, { min, max, value })` |
| Wheel picker for a time, date or amount | `drag.js` `wheel.js` `wheel.css` | `wheel(el, { values, value, label })` |
| Tabs you swipe between | `drag.js` `carousel.js` `tabs.js` `tabs.css` | `tabs(el)` |
| Stories | `drag.js` `spring.js` `stories.js` `stories.css` | `stories(dialog, { time: 5000 })` |
| Notes, pictures or widgets you put anywhere | `drag.js` `spring.js` `free.js` | `free(canvas, { items: ".note", changed })` |
| Blocks on a calendar or timeline | `drag.js` | see [On a grid of time](#on-a-grid-of-time) |

A new page also starts with `../emil-design-eng/code/base.css`, before the other CSS. Menus, popovers, dialogs and tooltips aren't gestures: their tested code is in `../emil-design-eng/code/` too.

**In plain HTML**, put the CSS in your `<style>` and the scripts at the end of the body in the order of the table. **In React**, keep the files as modules, export the functions, and call them in an effect with a ref: `useEffect(() => drag(ref.current, { … }), [])`. `drag` returns its own cleanup. Position lives in the spring and is written to `style`, never in state: a render per move drops frames. If the project already has Sonner, Vaul, Base UI or dnd-kit, use that for its component instead.

## What the code can't decide for you

- **Everything a gesture does also has a button.** Swiping is a shortcut. Archive, skip, next, move up and close need something to click, for a mouse, a keyboard and a screen reader. The parts above bring theirs or take yours. For something of your own, make them.
- **Undo instead of asking.** A swipe that removes something puts up a toast with Undo, and Undo puts it back where it was.
- **It leaves the way it was thrown**, past the edge of the window, and at the speed it left the finger. It enters and exits on the same side.
- **On the way back means they changed their mind.** `end` gets `back` for that. For anything that swipes away, back means it stays, however far or fast it went.
- **What's behind shows what's coming.** A color and an icon appear as you drag, and change at the point where letting go will do it. That's the only way to know how far is far enough.
- **Derive the rest from the position.** Backdrop, badge, a price or a percentage next to it: all calculated from the same number, while it's dragged and not after, so they can't get out of step.
- **It starts the way they described it.** "A sheet that peeks over the map" is peeking when the page opens, not after a tap on something.
- **Reserve the space.** Dragging, dropping and refreshing never make the rest of the page jump. Something that flies out sideways needs `html { overflow-x: clip }`, or a phone zooms out to fit it in.
- **Keep the controls clear.** Toasts sit at the bottom right, and at the bottom on a phone, so the buttons people need next go at the top or in the middle of the page, never there.
- **`bounce` stays 0**, up to 0.2 after a throw. A click has no force behind it, so nothing that was clicked bounces.

## On a grid of time

A calendar, a timeline or a video trimmer is `drag` on the y or x axis, and every position is rounded to the step before it's drawn, so what you see is what you get.

- **Creating**: on the empty grid, `start` remembers the time under the finger and makes the block at one step. `move` stretches it to the time under the finger, up as well as down. A press that isn't dragged makes a block of the usual length. On touch, a drag on the empty grid has to scroll, so there a tap makes the block and its handles change it.
- **Moving and resizing** are two `drag`s: one on the block with `handle: block`, one on a strip of 12px at its edge with `handle: edge` and `data-no-drag` on the strip, so the first one leaves it alone. A block never gets shorter than one step or longer than the day.
- The block shows its time while it changes: "10:15 – 11:00".
- Blocks at the same time sit next to each other, each with its share of the width. Work it out again after every change.
- Keyboard: a block is a button. Up and down move it by a step, with Shift they change its end, Enter opens it, Delete removes it with Undo.
- Escape during a drag puts everything back.

## Pictures

A gallery of gradients can't be judged by anyone, and neither can the gesture on it. If the request is about photos and there are none:

- Draw each one as an inline SVG scene that shows what its caption says, from a dozen shapes or more. A bedroom has a bed with pillows, a lamp and a window. A lake has water, a far shore, trees and a jetty. Someone who can't read the caption should still be able to name it.
- **Every picture is a different scene**, not one drawing in other colors, and with its own light: morning, night, inside, outside.
- A before and an after are the same drawing twice, drawn from one function or `<symbol>`. The after is clean and in full color. The before has what the service repairs: faded, stained, scratched, torn.
- Leave a comment where the real photos go.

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
- [ ] Nothing covers the controls on a 375px phone, nothing scrolls sideways, and what's in a grid sits in `minmax(0, 1fr)`.
- [ ] Images can't be dragged out or selected: `draggable="false"` and `user-select: none` on what moves.
- [ ] Buttons are at least 44px high on touch, and hover styles sit in `@media (hover: hover)`.
- [ ] What changed is announced in a `role="status"` element, and the focus isn't lost when something is removed.
- [ ] Empty, one, first and last: no more cards, "1 bike matches", the last slide.
- [ ] Text next to a gesture, like a count, a price or a percentage, is right while it's dragged.
- [ ] Every picture shows what its caption says.

If you can't try it on a phone, say so, and say what to try first.

---

Before/after examples and docs for this skill: https://aiforui.dev/skills/gestures
