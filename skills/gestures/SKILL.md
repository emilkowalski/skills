---
name: gestures
description: Tested code and rules for anything people drag, swipe, throw, hold, reorder, resize, scrub or expand. Use it before writing pointer, touch or drag code of any kind, for building it and for fixing it — bottom sheets, drawers, swipe cards, swipe actions on rows, carousels, sliders, range filters, before/after pictures, reorderable lists, boards, pull to refresh, hold to confirm, stacked toasts, cards that open into a full view, photo viewers, pinch zoom, crops, color pickers, knobs, wheel pickers, swipeable tabs, stories, things on a canvas or a calendar, resizable panels, audio players, day calendars, side drawers, long press menus, signatures, star ratings, file drops, stickers you turn and resize, timelines, emoji reactions, painting over a grid, trimming audio, version history, dragging into groups, connecting nodes, nested lists, 360° views, magnifiers, voice messages, ticking rows in one swipe — and when a gesture feels laggy, jumps on release, or can't be caught mid-animation.
---

# Gestures

## Initial Response

If the user runs this skill on its own, with no request attached, reply only with:

> I'm ready to help you build gestures that feel native, my knowledge comes from Emil Kowalski's design engineering philosophy.

Otherwise, start on the request.

## Start from the tested code

Gestures look easy and are full of things you only notice with a finger on the glass. The files in [code/](code/) already handle them, and every one was tested in a browser with touch, mouse and keyboard input. So:

1. **Find what you're building in the table.** Read the comment at the top of that file, the first 45 lines: it's the manual, with the markup and the options. You don't need the rest, or the files it needs.
2. **Write your page around it**: the content, the looks, the calls. Style through the variables and classes it names. Never write a second version of something a part already does, like counting, undo, buttons or keys.
3. **Paste the parts in, don't type them.** Put one line in the `<head>`, before your own `<style>`, with `base.css` and the parts you call. What they need comes along.

   ```html
   <!-- paste: base.css deck.js popups.js -->
   ```

   Then run `node <this skill's folder>/../emil-design-eng/code/paste.mjs index.html`. If you can't run it, read the files and paste them in unchanged.

4. **Your own code goes in `<script type="module">`** at the end of the body. In a plain script, a `const top`, `name` or `status` clashes with the browser's own and nothing on the page works.
5. **Look at it**: see [Before you're done](#before-youre-done).

**Nothing fits?** Build it on `drag.js` and `spring.js`. Never write your own pointer handlers.

| Building | Part | The call |
| --- | --- | --- |
| Swipe cards | `deck.js` | `deck(box, { items, card, left, right, buttons, piles, changed })` |
| Rows with swipe actions, or that open to show two or three choices | `rows.js` | `rows(ul, { left, right, undo })` |
| Bottom sheet | `sheet.js` | `sheet(el, { stops: [".peek", 0.95] })` |
| Drawer from the side, mobile menu, cart | `drawer.js` | `drawer(dialog, { side: "left" })` |
| Carousel, gallery, onboarding steps | `carousel.js` | `carousel(strip, { previous, next, dots })` |
| Photos that open full screen, with zoom | `viewer.js` | `viewer(grid)` |
| Range filter, slider | `slider.js` | `slider(track, { min, max, values, fields })` |
| Before/after picture | `slider.js` | `compare(el, { label, changed })` |
| Trim a sound or video, pick a clip | `trim.js` | `trim(el, { length, start, end, src, changed })` |
| Go back through versions of a text, a history | `versions.js` | `versions(el, { list, changed, restore })` |
| Audio or podcast player, a voice note | `player.js` | `player(el, { src, title, artist })` |
| Reorder a list | `reorder.js` | `reorder(ul, { handle: ".grip", changed })` |
| Reorder a grid of photos, icons, widgets | `tiles.js` | `tiles(grid, { changed })` |
| Board with columns | `board.js` | `board(el, { changed })` |
| Day calendar you drag on, a room where bookings can't overlap | `day.js` | `day(el, { events, solo, changed })` |
| Notes, pictures or widgets you put anywhere, throw in a bin, or fling across a table | `free.js` | `free(canvas, { items: ".note", changed, bin, slides })` |
| Stickers or pictures you move, turn and resize, from a tray too | `handles.js` | `handles(card, { items: ".sticker", changed })` |
| Resizable panels, table columns | `split.js` | `split(line, { size, min, max, vertical })` |
| Select several things with a box | `lasso.js` | `lasso(area, { items, changed })` |
| Tick a lot of rows in one swipe, like in a mail app | `sweep.js` | `sweep(list, { items, changed })` |
| Paint over a grid: free hours, pixels, opening times | `cells.js` | `cells(grid, { changed })` |
| Pull to refresh | `pull.js` | `pull(list, { refresh })` |
| Hold to confirm | `hold.js` | `hold(button, { time: 1500, run, done })` |
| Slide to confirm, unlock or pay | `commit.js` | `commit(el, { run })` |
| Long press or right click for a menu | `press.js` | `press(el, actions, { button })` |
| Reactions on a message, slide to one and let go | `press.js` | `press(el, reactions, { row: true, button })` |
| Stacked toasts | `toasts.js` | `toast("Archived", { id: "undo", action })` |
| Card that opens into its full view | `expand.js` | `expand(dialog, { fill })` |
| Tabs you swipe between | `tabs.js` | `tabs(el)` |
| Stories | `stories.js` | `stories(dialog, { time: 5000 })` |
| Color picker | `picker.js` | `picker(el, { value, changed })` |
| Crop a picture | `crop.js` | `crop(el, { round: true, save })` |
| Pinch zoom, a map or canvas you move around | `zoom.js` | `zoom(frame, picture, { max: 4, fit })` |
| Equalizer, focus point, anything in two directions | `pad.js` | `pad(square, { x, y, changed })` |
| Round knob, dial | `knob.js` | `knob(el, { min, max, value })` |
| Wheel picker for a time, date or amount | `wheel.js` | `wheel(el, { values, value, label, loop })` |
| Divide a budget or a day: the lines of a pie or a bar | `shares.js` | `shares(el, { parts, kind, format, changed })` |
| Hold to record a voice message, slide up to lock | `record.js` | `record(button, { bar, send })` |
| Number with − and +, hold to go faster: guests, quantity | `stepper.js` | `stepper(el, { label, value, min, max, changed })` |
| Drag on a label to change a number | `scrub.js` | `scrub(label, input, { step })` |
| Signature, drawing | `sign.js` | `sign(box, { color, changed })` |
| Star rating | `stars.js` | `stars(el, { value, changed })` |
| Upload by dropping files | `files.js` | `files(el, { accept, max, upload })` |
| Blocks in rows on a timeline: clips, bookings, a plan | `timeline.js` | `timeline(el, { rows, items, to, unit, changed })` |
| Drag things into groups: seats, teams, a week, a basket | `drop.js` | `drop(el, { items, zones, accepts, changed })` |
| Boxes connected by lines: a flow, an automation | `nodes.js` | `nodes(el, { nodes, links, changed })` |
| Nested list: pages, folders, an outline | `tree.js` | `tree(ul, { items, changed, open })` |
| Something small that floats and snaps to a corner | `corners.js` | `corners(el, { at, keep, changed })` |
| Turn a product around, 360° | `spin.js` | `spin(el, { draw, frames, label })` |
| Magnifier over a picture | `loupe.js` | `loupe(el)` |
| Videos or clips you swipe through, full height | `feed.js` | `feed(el, { previous, next, changed })` |
| Scratch card, steam or frost you wipe away | `scratch.js` | `scratch(el, { button, done, back })` |
| Swatches or cards that spread out like a fan | `fan.js` | `fan(el, { label, changed })` |

These aren't gestures and live in `../emil-design-eng/code/`. Same rules, and the paste script knows them too:

| Building | Part | The call |
| --- | --- | --- |
| Menus, popovers, dialogs, tooltips | `popups.js` | `popup(button, panel, { menu: true })`, `tooltips()` |
| Date picker, a stay with prices, a date range | `dates.js` | `dates(el, { nights, off, note, changed })` |
| Command menu, ⌘K, quick switcher | `command.js` | `command(items, { button, placeholder })` |
| Charts, lines or bars, with values on hover and tap, or a part you select by dragging | `chart.js` | `chart(el, { label, points, kind, format, range })` |
| Rows that open underneath, questions and answers | `fold.js` | `fold(list, { one, row, changed })` |

**In React**, copy the files as modules, export the functions, and call them in an effect with a ref: `useEffect(() => drag(ref.current, { … }), [])`. `drag` returns its own cleanup. Position lives in the spring and is written to `style`, never in state: a render per move drops frames. If the project already has Sonner, Vaul, Base UI or dnd-kit, use that for its component instead.

## What the code can't decide for you

- **Everything a gesture does also has a button.** Swiping is a shortcut. Archive, skip, next, move up and close need something to click, for a mouse, a keyboard and a screen reader. The parts above bring theirs or take yours. For something of your own, make them.
- **Close enough counts.** People can't hit an edge or a line to the pixel. Within about 16px of the end, the middle or a wall it goes all the way there, and a fold, a match or a level is done.
- **It stays the same thing.** What was a striped shirt in the tray is a striped shirt in the suitcase, with its name. Only its size may change.
- **Undo instead of asking.** A swipe that removes something puts up a toast with Undo, and Undo puts it back where it was.
- **A value stays where they let go.** A blind at 50%, a volume or a split isn't thrown, however fast the finger was. Only use `vx` and `aim` for things that have stops, or that leave.
- **On a track it goes to where they press**, and stays under the finger: a slider, a waveform, a timeline, a ring. Don't move it by the distance from wherever it was.
- **What's drawn around a control belongs to it.** People put their finger on the ticks around a dial and the numbers under a slider. They work like the control itself.
- **Dropped where it can't go, it goes back** to where it was, and says why. Only a drop on nothing, or a bin, takes something away.
- **Held at the edge of the screen, it scrolls along.** Otherwise nobody can drag further than what they see.
- **A finger on it stops it.** Something that moves by itself, like a record, a marquee or a slideshow, stands still from `pointerdown` on, not from the first move, and goes on when they let go. With `prefers-reduced-motion` it doesn't start by itself at all.
- **On a grid, it's the cell under the finger.** Inside a row means that row, also in its upper half. Don't round to the nearest line.
- **Everything along the way counts.** Painting, wiping, or picking up what the finger crosses: give `drag` the option `every: 6`, or a quick finger skips the start and half of the rest.
- **It leaves the way it was thrown**, past the edge of the window, and at the speed it left the finger. It enters and exits on the same side.
- **On the way back means they changed their mind.** `end` gets `back` for that. For anything that swipes away, back means it stays, however far or fast it went.
- **What's behind shows what's coming.** A color and an icon appear as you drag, and change at the point where letting go will do it. That's the only way to know how far is far enough.
- **Derive the rest from the position.** Backdrop, badge, a price or a percentage next to it: all calculated from the same number, while it's dragged and not after, so they can't get out of step.
- **Say what happens to it.** "Snoozed until tomorrow, 9:00" and not "Snoozed". If something moves to another place, like an archive, that place is on the page and shows it.
- **The words come from the same state as the picture.** "Playing" while it's held still, or "same length" next to +170 m, is worse than no text. Write one function that draws both, and call it after every change.
- **A number that changes has room for its longest value**: `font-variant-numeric: tabular-nums` and its own line or a fixed width, so nothing next to it moves or wraps.
- **What people make is still there after a reload.** Order, cards, notes, events, settings: save them in `localStorage` in `changed`, in a `try`, and read them back at the start.
- **"Tomorrow at 9" happens tomorrow at 9.** Something that's snoozed, scheduled or runs out is saved with its time, stays away after a reload, and comes back by itself while the page is open: check every few seconds and on `visibilitychange`, not with one long timer.
- **What people type stays whole.** A long name wraps with `overflow-wrap: anywhere`. No `maxlength`: it cuts off the end of what they paste without saying so.
- **What it says is true on this screen.** Some parts give you their hint, like `d.hint`: always use that one, and write your own only when there is none. "Drag the divider" isn't, on a phone that shows one panel at a time. Neither is "press Space" for someone with only a finger, or "in 1 min" when it's already time: work a countdown out again every second, all of it from one clock. How to start a drag stands above what they drag, not under it.
- **There's something to try right away.** Start with believable content: six to ten items in a list, a board with cards in every column. An empty state is for later, not for the first look.
- **It starts the way they described it.** "A sheet that peeks over the map" is peeking when the page opens, not after a tap on something.
- **Reserve the space.** Dragging, dropping and refreshing never make the rest of the page jump. A hint or a message above it gets a `min-height` for its longest text on a phone, usually two lines. Something that flies out sideways needs `html { overflow-x: clip }`, or a phone zooms out to fit it in.
- **It stays under the finger.** If a control changes what's above it, like a timeline under a text, that part gets a fixed height and scrolls by itself. Otherwise the control runs away while they drag it.
- **The focus never lands on Undo by itself.** If the button they pressed is gone, focus the text that says what happened, with `tabindex="-1"`. On Undo, a second quick Enter takes it all back.
- **One Undo, for everything they just did.** Give those toasts the same `id` and `many: (n) => `${n} archived``: two quick ones become "2 archived", and Undo brings back both. Close it when they take it back another way. After an Undo, no text on the page still says that it happened, also not the one for screen readers.
- **What was moved last lies on top**, also after they let go, and also when it was several.
- **What they're choosing for stays in view.** When a swiped row shows choices, its name is still there: `choices` in `rows.js` does that.
- **Keep the controls clear.** Toasts sit at the bottom right, and at the bottom on a phone, so the buttons people need next go at the top or in the middle of the page, never there.
- **A phone screen on a computer is still narrow.** A list, a board of departures or a chat gets a `max-width` of about 480 to 640px and sits in the middle, or what belongs together ends up at both ends of the screen.
- **What it changes is on the screen while they drag it.** On a phone, a timeline or a slider sticks to the bottom under the picture it plays, and the part that changes scrolls into view. Out of sight, dragging feels like nothing happens.
- **Doing it again on something that's done does nothing.** A second swipe on "Nudged" says it's already sent, and doesn't send another one.
- **With reduced motion, a flick goes one further**, not five. Without seeing it travel, a jump over several looks like a mistake.
- **`bounce` stays 0**, up to 0.2 after a throw. A click has no force behind it, so nothing that was clicked bounces.

## On a grid of time

A day calendar is `day.js`, and a trimmer is `trim.js`. Clips, bookings and plans in rows are `timeline.js`. For something else, like a week with columns, use `drag` along the axis of time and round every position to the step before you draw it, so what you see is what you get.

- **Moving and resizing** are two `drag`s: one on the block, one on a strip of 12px at its edge with `handle: edge` and `data-no-drag` on the strip, so the first one leaves it alone. A block never gets shorter than one step or longer than the axis.
- On touch, a drag on the empty grid has to scroll. A tap makes a block, or holding for a moment and then dragging.
- The block shows its time while it changes, all of it, also in a narrow column on a phone: "10:15 – 11:00" goes on two lines before it ends in "…". Blocks at the same time sit next to each other, each with its share of the room.
- Keyboard: a block is a button. Arrows move it by a step, with Shift they change its end, Enter opens it, Delete removes it with Undo. Escape during a drag puts everything back.

## Pictures

A gallery of gradients can't be judged by anyone, and neither can the gesture on it. If the request is about photos and there are none:

- Draw each one as an inline SVG scene that shows what its caption says, from a dozen shapes or more. A bedroom has a bed with pillows, a lamp and a window. A lake has water, a far shore, trees and a jetty. Someone who can't read the caption should still be able to name it.
- **Every picture is a different scene**, not one drawing in other colors, and with its own light: morning, night, inside, outside.
- **Something people point at**, like a body, a car or a floor plan, is one clear outline with every part at its real proportions: two whole legs with feet, not two strips. Only what's inside counts: test with `isPointInFill`.
- A before and an after are the same drawing twice, drawn from one function or `<symbol>`, so everything lines up. The after is clean and in full color. The before has what the service repairs: faded, stained, scratched, torn. Two half pictures don't work: each one is complete, and the difference shows everywhere.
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

**Look at it.** This opens your page in Chrome on a computer, a phone and a phone on its side, presses and drags everything, and lists what went wrong:

```bash
node <this skill's folder>/../emil-design-eng/code/look.mjs index.html
```

Fix every line it prints, unless it's meant that way. Then **open the pictures it saved and look at them**, the phone ones first, as if somebody else made this. Is anything cut off, crowded, empty, off center, or hard to read on a picture? Can you tell what each drawing shows? Fix that too, and run it again until there's nothing left. A page nobody looked at is where the embarrassing mistakes are.

**Then use it like the person it's for.** Write down what they come to do, eight to twelve steps, with a change of mind, one mistake, doing it twice and a reload. This does it on a phone and prints what the page says after every step:

```bash
node <this skill's folder>/../emil-design-eng/code/look.mjs index.html --do "drag Water the basil by -200,0; press Tomorrow; press Undo; reload"
```

Read it as that person. Is every sentence true now? Did what they wanted happen, on the screen and not somewhere below it? Do they know what to do next? Fix what isn't right.

Then go through what a script can't see:

- [ ] Read the request again and do it on your page, word by word. If they want to pull a thread through beads of their choice, putting eight beads in another order isn't it.
- [ ] Every gesture also has a button, and the keyboard reaches it.
- [ ] Fast and twice in a row works: five quick clicks, a swipe while the last one is still leaving, Undo and swipe again.
- [ ] Nothing covers the controls on a phone. What you change, its result and the button that finishes it, like Pay or Save, are on one screen of 390×780, and the first two also on its side (780×390).
- [ ] Images can't be dragged out or selected: `draggable="false"` and `user-select: none` on what moves.
- [ ] What changed is announced in a `role="status"` element, and the focus isn't lost when something is removed.
- [ ] Empty, one, first and last: no more cards, "1 bike matches", the last slide.
- [ ] No `MutationObserver` or `ResizeObserver` changes what it watches. That's an endless loop, and the page freezes.
- [ ] Text next to a gesture, like a count, a price or a percentage, is right while it's dragged.

If you couldn't run it, say so. Say what to try on a real phone first.

---

Before/after examples and docs for this skill: https://aiforui.dev/skills/gestures
