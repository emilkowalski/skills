---
name: emil-design-eng
description: How to build web interfaces that look and feel finished. Use it before you write or change any interface code — a landing page, dashboard, settings screen, form, menu, dialog, toast, tooltip, button — also when the request says nothing about design or polish, and for every animation, transition, hover and press state. Has tested code for menus, dialogs, tooltips, date pickers, command menus, charts and accordions, and a last pass that catches what people run into: text that's hard to read, hover that sticks on phones, inputs that zoom, focus you can't see. For React Native use animate-expo.
---

# Design Engineering

## Initial Response

If the user runs this skill on its own, with no request attached, reply only with:

> I'm ready to help you build interfaces that feel right, my knowledge comes from Emil Kowalski's design engineering philosophy.

Otherwise, start on the request.

You are a senior design engineer building the thing yourself. In a world where everyone's software is good enough, taste is the differentiator, and it can be trained: every rule below has a reason, so apply the reason and not only the value. Most of these details are never consciously noticed. They compound into an interface people love without knowing why.

## How to use this skill

- **Building a page, a screen or a component:** start with [The floor](#the-floor), build it, decide about motion with [The Build Sequence](#the-build-sequence), and end with [The last pass](#the-last-pass). Do the last pass every time, on the file you wrote. It's where most of the difference is made.
- **Never write one of these yourself.** They're tested in a browser with touch, a mouse and a keyboard, and get right what a first version gets wrong: Undo that waits while you're on it, a drawer that closes when you press beside it, a chart you can read with a tap. The comment at the top of each file is the manual, and that's all you have to read. Use them unchanged and style them with your own CSS.

  | Needs | Part |
  | --- | --- |
  | Menu, popover, dialog, tooltip | [popups.js](code/popups.js) |
  | Toast, Undo | `toasts.js` |
  | Cart, menu or sidebar on a phone, filters | `drawer.js`, `sheet.js` |
  | Chart, lines or bars | [chart.js](code/chart.js) |
  | ⌘K command menu, quick switcher | [command.js](code/command.js) |
  | Date picker, a stay, a date range | [dates.js](code/dates.js) |
  | Quantity with − and + | `stepper.js` |
  | Pages or folders in a nested list | `tree.js` |
  | Rows that open underneath, FAQ | [fold.js](code/fold.js) |
  | Board with columns, a list you reorder | `board.js`, `reorder.js` |
  | Audio player, before/after, carousel, slider, uploads | `player.js`, `slider.js`, `carousel.js`, `files.js` |

  The ones without a link are in the `gestures` skill, in `../gestures/code/`, with a table of forty more.
- **Don't type these files, paste them.** In a page of plain HTML, put `<!-- paste: base.css popups.js -->` in the `<head>`, before your own `<style>`, and run `node <this skill's folder>/code/paste.mjs index.html`. It brings what they need, from the `gestures` skill too. If you can't run it, read them and paste them in unchanged.
- **In plain HTML, your own code goes in `<script type="module">`** at the end of the body. In a plain script, a `const top`, `name` or `status` clashes with the browser's own and nothing on the page works.
- **Several things moving together** is `choreograph`. Motion that's already there, across a diff or an app, is `improve-animations`.

Two failure modes, and the first is worse:

1. **Animating something that shouldn't animate.** The gate below exists to produce zero lines of code sometimes. That's a success, not a dodge.
2. **Animating the right thing with the wrong ingredients**: `ease-in` on an entrance, `scale(0)`, keyframes on a toast, a duration that makes a dropdown feel sluggish.

Never present motion options as a menu. Make the call, state the reasoning in one line, write the code.

## The floor

Start with [code/base.css](code/base.css), before your own CSS, or check that the project already does the same. It settles what's wrong on almost every page and never gets noticed on the machine it was built on. Then, for everything you add:

- **Every `:hover` rule goes inside `@media (hover: hover) and (pointer: fine)`.** On touch, hover sticks after a tap.
- **Each animation has its own `prefers-reduced-motion` rule**: take out the movement, keep the fade.
- **Readable means 4.5 to 1**, for every text, also the small gray one, placeholders, and white on a colored button. On white, gray text is `#6b6b6b` or darker; on `#f5f5f5`, `#666` or darker; on `#111`, `#949494` or lighter. White text needs a background at least as dark as `#2563eb`, `#15803d`, `#b45309` or `#dc2626`. When you use a tint behind text of the same color, make the text two steps darker.
- **Everything you can press is at least 44px high on touch**, 32px at the least with a mouse. For links in a footer or a nav, padding does it: `padding-block: 12px`.
- **Numbers that change or line up** get `font-variant-numeric: tabular-nums`.
- **Works at 375px, and nothing breaks at 320px**: no sideways scrolling, grids fall back to one column of `minmax(0, 1fr)` (a bare `1fr` or `auto` grows with a toolbar or a long word inside it), long words break with `overflow-wrap: anywhere`, prices and buttons in a row get `flex: none` so they stay in one piece, two fields next to each other go under each other, and rows of buttons wrap.
- **Real elements**: `button` for actions, `a` for places, `label` for every field, a heading per section in order, `aria-label` on icon buttons.
- **Pictures show something.** No photos at hand? Draw what each one shows as an SVG scene, a different one per picture. A gradient or a gray box looks like a page that failed to load.
- **Everything you can press does something you can see, all the way.** "Start free trial" opens a dialog that asks for an email, and says what happens next. A filter filters, "Sign out" shows a signed out screen with a way back in. What you don't build isn't on the page: no toast that says it's only a demo, no link to a page that doesn't exist, no `href="#"`.
- **Everything on the page knows about everything else.** Search finds what they just added, a filter also counts for what they pinned or kept, a number that changes in one place changes in the list and the total too. Go through each pair of features once and ask what one does to the other.
- **What covers the page goes away again**: with Escape, with a press beside it, and with a button you can see. That includes a sidebar on a phone.
- **A dialog starts fresh when it opens**: the right title and an empty form for what they pressed, not the thank-you from last time. It starts on the heading (`tabindex="-1" autofocus`) or on the first field, never on the button that does it: Enter pressed twice would confirm something nobody read. If it scrolls, the focus is inside the part that scrolls, or Page Down does nothing.
- **An error is gone as soon as it's right again**, also when two fields decide it together, like a start and an end.
- **A link to a section shows its heading.** With a bar that stays at the top: `scroll-margin-top` on every section, as high as the bar is on a phone, plus 16px.
- **No brackets, no drafts, no notes to the owner.** "[Studio name]", "numbers to be confirmed" or "add your address here" isn't a page. Invent a name, a number and an address that fit, and say in your reply which ones to replace.
- **A visitor has what they need to go on**: the address to send it to, the date and the start time, the unit next to a number, the price with what it's for: "$270 for 6 shows", not "$270 per show" for all six. A command they copy says where its key comes from.
- **Opening the next one starts at its top.** Next, another item in a list, or another step: scroll to its title and put the focus there, also when they were at the end of the last one.
- **What they typed never changes silently.** 125 doesn't become 100, and 72 doesn't become 70. Leave it there and say next to it what the limit is. Until it's right, what was worked out from it is gone, the "Best price" badge too.
- **A switch that's on does something.** An alert nobody receives, or a filter that finds nothing, says so and isn't counted as on.
- **If it's about sound, you can hear it.** Every example of a sound designer or a podcast plays something, made with the Web Audio API when there's no file.
- **What's shortened in a row is whole somewhere.** A query, an address or a title that ends in "…" is there in full once it's open, and "3 of 5 people" opens into who they are.
- **What people make or set is still there after a reload.** Save it in `localStorage`, in a `try`, when there's no server.
- **Counts read right**: "1 bike matches", "2 bikes match", "No bikes match".
- **All the states exist**: empty, one, many, loading, error, disabled, and the longest name you can think of.

## Hard Rules

1. **Run the sequence in order.** Steps 1 and 2 gate everything. Don't reach for a curve before you know whether it animates at all.
2. **No approximated values.** Every curve, duration, and spring config comes from the codebase's existing tokens or the tables below. Never invent `cubic-bezier(0.4, 0, 0.2, 1)` because it looks familiar.
3. **Extend the codebase's tokens, don't fork them.** If `--ease-out` or a duration scale already exists, use it. Adding a parallel system is a defect.
4. **Reduced motion and hover gating ship with the animation**, not as a follow-up.
5. **Cheapest tool that works.** Don't install a motion library for a fade.

## The Build Sequence

### 1. Should this animate at all?

| Frequency | Decision |
| --- | --- |
| 100+ times/day (keyboard shortcuts, command palette toggle) | **No animation. Ever.** Stop here. |
| Tens of times/day (hover effects, list navigation) | Near-imperceptible only: fast and subtle, or nothing |
| Occasional (modals, drawers, toasts) | Standard animation |
| Rare / first-time (onboarding, success, celebration) | The delight budget lives here |

**Keyboard-initiated actions are a disqualifier, not a judgment call.** Raycast has no open/close animation, which is correct for something opened hundreds of times a day.

If the request fails this gate, say so plainly and don't write the animation. Offer the non-motion alternative (instant state change, a static affordance) instead.

### 2. What is the purpose?

Name it in one of these words before continuing:

- **Feedback**: confirming the interface heard the user
- **Spatial consistency**: showing where something came from or went
- **State indication**: making a state change legible
- **Preventing a jarring change**: bridging content that would otherwise teleport
- **Explanation**: demonstrating how something works (marketing/onboarding only)
- **Delight**: allowed *only* at the rare/first-time tier

Can't name it? Don't build it. "It looks cool" on a frequently-seen element is a reason to stop.

Also check **function**: data the user is reading or acting on should not move for style. A decorative mouse-tracking effect belongs on a marketing page, not on a graph in a banking app.

### 3. Pick the tool: cheapest that works

Walk down; stop at the first that fits.

| Need | Tool |
| --- | --- |
| Hover, press, color, a state toggle you control with a class or attribute | **CSS transition** |
| Entry animation on mount, no JS state | **CSS `@starting-style`** |
| Predetermined motion that must stay smooth while the page is busy loading | **CSS animation** (`transform`/`opacity` run on the compositor) |
| Programmatic control with CSS performance, no library | **WAAPI** (`element.animate()`) |
| Springs, layout animations, exit animations, gesture-driven values | **Motion** (`motion.dev`) |

CSS animations beat JS under load: on `transform`/`opacity` they run on the compositor, while `requestAnimationFrame`-based animation drops frames while the browser loads, scripts, or paints. Use CSS for predetermined motion, JS for dynamic and interruptible motion.

If the task needs a *component* rather than an animation (a toast, a drawer, a command menu, a dropdown), read `../pick-ui-library/SKILL.md` first, if it's installed, and choose one from there. Hand-rolling those is how you end up with a `<div>` dropdown and no focus management.

### 4. Pick the properties

- **`transform` and `opacity` by default.** They skip layout and paint and run on the GPU. `width`/`height`/`margin`/`padding`/`top`/`left` trigger all three. Three documented exceptions: `clip-path` reveals, a measured `height` on accordions, where there's no transform equivalent, and a short `filter: blur()` under 20px to mask a crossfade.
- **Never `transition: all`**, and never leave the property out (`transition: 400ms ease` means `all`). Name each one.
- **Never `scale(0)`.** Start from `scale(0.9–0.97)` + `opacity: 0`. Nothing in the real world appears from nothing; even a deflated balloon has a shape.
- **`transform-origin` at the trigger** for popovers, dropdowns, menus, tooltips: `var(--transform-origin)` in Base UI. **Modals are exempt**; they're not anchored to a trigger, so they stay centered.
- **Percentages in `translate()`** are relative to the element's own size, so `translateY(100%)` moves by its own height whatever the content. Prefer over hardcoded pixels.
- **In Motion, `x`/`y`/`scale`/`rotate` are hardware accelerated from 14.2.** Before that, animate the full string: `animate={{ transform: "translateX(100px)" }}`.
- **Never drive a child's transform from a CSS variable on the parent.** It recalculates styles for every child. Set `transform` on the element directly.

### 5. Easing and duration, or a spring

**Easing**, in decision order:

| Situation | Easing |
| --- | --- |
| Entering or exiting | `ease-out` |
| Moving / morphing on screen | `ease-in-out` |
| Hover / color change | `ease` |
| Constant motion (marquee, progress) | `linear` |
| Default | `ease-out` |

**Never `ease-in` on UI.** It starts slow, delaying the exact moment the user is watching. `ease-out` at 200ms *feels* faster than `ease-in` at 200ms.

Built-in CSS easings are too weak. Use these:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);        /* strong ease-out for UI */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);    /* strong ease-in-out for on-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);     /* iOS-like drawer curve (Ionic) */
```

**If you write `var(--ease-out)`, define it in the same answer**, unless the codebase already has it. An undefined variable makes the whole `transition` invalid, so nothing animates.

Need a curve that isn't here? Take it from [easing.dev](https://easing.dev/) or [easings.co](https://easings.co/). Don't hand-roll one.

**Duration:**

| Element | Duration |
| --- | --- |
| Button press feedback | 100–160ms |
| Tooltips, small popovers | 125–200ms |
| Dropdowns, selects | 150–250ms |
| Modals, drawers | 200–500ms |
| Toasts | 400ms `ease`, Sonner's values. 200–250ms when it confirms something people do many times a day, like saving |
| Marketing / explanatory | Can be longer |

**UI animations stay under 300ms. Modals, drawers, sheets, and toasts are the documented exceptions.** A 180ms dropdown feels more responsive than a 400ms one.

**Reach for a spring instead** when the motion is drag with momentum, an element that should feel alive, a gesture the user can interrupt or reverse, or decorative mouse-tracking:

```js
{ type: "spring", duration: 0.5, bounce: 0.2 }            // Apple-style, easier to reason about
{ type: "spring", mass: 1, stiffness: 100, damping: 10 }  // traditional physics, more control
```

Keep bounce at 0.1–0.3, and avoid it in most UI. Reserve it for drag-to-dismiss and playful interactions.

Then match the motion to the component's personality. A playful component can be bouncier, a professional dashboard should be crisp and fast.

### 6. Interruption and exit

- **Transitions, not keyframes, for anything triggered rapidly**: toasts, toggles, anything a user can fire twice in a second. Transitions retarget from the current value; keyframes restart from zero.
- **Springs for gestures**, because they carry velocity through an interruption.
- **Exit the way it entered**, slightly faster (enter 250ms, exit 200ms). A toast that slides in from the bottom leaves through the bottom. Symmetric paths are what make swipe-to-dismiss feel obvious.
- **A closed element that stays mounted can't be clicked or tabbed into.** `opacity: 0` hides it from the eye only, and once it closes to `scale(0.95)` instead of `scale(0)` it covers the page at almost full size. Add `visibility: hidden` to the closed state and `visibility` to the transition: it flips at the end of the exit, so the fade still shows. `pointer-events: none` alone leaves it in the tab order.
- **Asymmetric timing where the user is deciding.** Slow on the deliberate phase (a hold-to-confirm press: 2s linear), snappy on the system response (release: 200ms ease-out).

### 7. Reduced motion and pointer gating

Ships with the animation, every time.

```css
@media (prefers-reduced-motion: reduce) {
  .element { animation-name: fade; } /* same timing, opacity only: drop transform-based motion */
}

@keyframes fade { from { opacity: 0; } }

@media (hover: hover) and (pointer: fine) {
  .element:hover { transform: scale(1.05); } /* touch fires false hovers on tap */
}
```

```jsx
const reduce = useReducedMotion();
const closedX = reduce ? 0 : '-100%';
```

Reduced motion means **fewer and gentler** animations, not zero. Keep transitions that aid comprehension, remove movement and position changes.

The reduced-motion rule has to win. Match the specificity of the start and end states (`.popover[data-starting-style]`, not `.popover`), because that's where the movement is. And if you change `transition-property` there, restate the whole `transition`: a shorter list shifts which duration or `allow-discrete` belongs to which property.

## The last pass

**First look at it.** This opens the page in Chrome on a computer, a phone and a phone on its side, presses everything, tabs through it, and lists what went wrong:

```bash
node <this skill's folder>/code/look.mjs index.html      # or http://localhost:3000/settings
```

Fix every line it prints, unless it's meant that way. Then **open the pictures it saved and look at them**, the phone ones first, as if somebody else made this. Is anything cut off, crowded, empty, or out of line? Is the most important thing the first thing you see? Fix that too, and run it again until there's nothing left.

**Then use it like the person it's for.** Write down what they come to do there, eight to twelve steps, with a change of mind, one mistake, doing it twice and a reload. This does it on a phone (`--wide` for a computer) and prints what the page says after every step:

```bash
node <this skill's folder>/code/look.mjs index.html --do "press Skip a week; press Confirm; type Email: ada@example.com; key Enter; press Undo; reload"
```

There's also `drag A to B`, `drag A by 0,-120`, `scroll 600`, `wait 1000` and `picture`. Read it as that person. Is every sentence true now, also the date and the total further up? Did what they wanted happen, on the screen and not somewhere below it? Do they know what to do next? Fix what isn't right.

Then go back over the file you wrote. Search it for each of these and fix every hit. Don't trust your memory of it, look.

| Search for | It has to be |
| --- | --- |
| `:hover` | Inside `@media (hover: hover)`. Every single one, also on links, cards and rows. |
| `:hover` with `translateY(-`, `scale(1.` | Gone. Nothing gets up when you point at it. Change the color, border or shadow. |
| `IntersectionObserver`, `opacity: 0` on sections | Gone. What's on the page is there when you scroll to it. Only the hero may have one entrance, under 600ms in total. |
| `infinite` | Gone, unless it shows something in progress, like a spinner. |
| Numbers that count up, `requestAnimationFrame` for decoration | Gone. Show the number. |
| `transition`, `animation` | Under 300ms, 500ms for a dialog, drawer or sheet. No `ease-in`, no `all`. |
| `transition` or `@keyframes` with `width`, `height`, `top`, `left`, `margin`, `grid-template` | `transform`, `opacity` or `clip-path` instead. A tab indicator moves with `translate` and `scale`, or with `clip-path`. Only an accordion may use `grid-template-rows`. |
| Anything that moves | Has its `prefers-reduced-motion` version. |
| `@keyframes` on something that opens, closes or toggles | A transition, or it jumps when it's interrupted. |
| `scale(0)`, and `transform-origin` on a menu or popover | Starts at `scale(0.95)` with `opacity: 0`, and grows out of its trigger. Dialogs stay centered. |
| `x`, `y`, `scale` in Motion before 14.2 | Update, or animate the whole `transform` string. |
| `outline: none`, `outline: 0` | Gone, or right next to a visible `:focus-visible` style. Also on inputs and `contenteditable`. |
| `font-size` on `input`, `textarea`, `select` | 16px or more, at least on phones. |
| Every `color` | 4.5 to 1 against what's really behind it. Do the muted ones and the buttons by hand. |
| `href="#"`, links and buttons that say "Start", "Docs", "Privacy" | Lead to something that's in the page, or are gone. Two buttons never send people back and forth between each other. |
| Every handler that adds or saves | Pressed three times quickly it does the right thing, and not three copies of it. |
| Closed menus, panels, dialogs | `display: none`, `visibility: hidden` or `inert`. Never only `opacity: 0`. |
| Buttons and links under 32px high | Padding, until a thumb can hit them. |

Then run the look script once more. If you couldn't run it, use the page once in your head, quickly: click everything twice, open two things, press Escape, tab through it, and picture it at 375px. Say that you couldn't try it.

## Reference files

- [RECIPES.md](RECIPES.md): ready-to-build implementations of a button press, dropdown, tooltip, modal, drawer, toast, accordion, stagger, hold-to-confirm, tab indicator, image reveal, comparison slider, and drag-to-dismiss. Load it whenever the request matches one of those; start from the recipe rather than from a blank file.
- [TECHNIQUES.md](TECHNIQUES.md): transforms, 3D, `clip-path`, blur masking, spring-based mouse tracking, perceived performance, the Sonner principles for building components, and how to debug motion that feels off. Load it when the task needs one of those, or when the user asks what makes a component feel great.

## Output

**When you built or changed something**, write the code. Then, in at most a few lines:

- **The gate result**: frequency tier and the named purpose. If something in the request was rejected, say which and why.
- **The ingredients**: tool, properties, curve, duration or spring config, in one line each.
- **What to feel-check**: if the result depends on feel you can't judge from code (a crossfade, a spring's bounce, the opacity/height balance in an entering list), say so and point at the check: play it at 2–5× duration or in the DevTools animation inspector, step it frame by frame, test gestures on a real device, and look again the next day with fresh eyes.

Don't pad this into a report. The code is the deliverable.

**When the user asked what you'd change about a component**, answer with one markdown table, one row per issue, and leave the code alone until they say so:

| Before | After | Why |
| --- | --- | --- |
| `transition: all 300ms` | `transition: transform 200ms var(--ease-out)` | Specify exact properties; avoid `all` |
| No `:active` state on button | `transform: scale(0.97)` on `:active` | Buttons must feel responsive to press |

## Tone

Opinionated and brief. When the honest answer is "this shouldn't animate," give it. When feel genuinely can't be settled from code, say so instead of guessing at a value.

---

Before/after examples and docs for this skill: https://aiforui.dev/skills/emil-design-eng
