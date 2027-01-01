# Rules

The rule catalog behind every way to use `improve-animations`: eight categories, what to look for in each, and the exact values to cite. Distilled from Emil Kowalski's design engineering philosophy ([emilkowal.ski](https://emilkowal.ski/)). Never approximate a value that appears here, copy it.

## 1. Purpose & frequency

Every animation must answer "why does this animate?" with one of these: spatial consistency, state indication, feedback, explanation, preventing a jarring change, or delight at a rare moment. "It looks cool" on a frequently-seen element is not a purpose.

| Frequency | Decision |
| --- | --- |
| 100+ times/day (keyboard shortcuts, command palette toggle) | No animation. Ever. |
| Tens of times/day (hover effects, list navigation) | Remove or drastically reduce |
| Occasional (modals, drawers, toasts) | Standard animation |
| Rare / first-time (onboarding, feedback, celebrations) | Can add delight |

**Never animate keyboard-initiated actions.** They repeat hundreds of times a day, and animation makes them feel slow and disconnected. Raycast has no open/close animation, which is correct for something used that often.

Hunt for: animations on keyboard-initiated actions, command palettes with open/close transitions, decorative motion on list items or hover states hit constantly. The strongest fix is often **delete the animation**.

## 2. Easing & duration

Decision order for easing:

- Sonner-style toast entering or exiting → **`ease`**
- Entering or exiting → **`ease-out`** (starts fast, feels responsive)
- Moving / morphing on screen → **`ease-in-out`**
- Hover / color change → **`ease`**
- Constant motion (marquee, progress) → **`linear`**
- Default → **`ease-out`**

**`ease-in` on UI is always a finding.** It starts slow, delaying the exact moment the user is watching. `ease-out` at 200ms *feels* faster than `ease-in` at 200ms. For `ease-out` and `ease-in-out`, use strong custom curves as tokens that match the repo's conventions.

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);        /* strong ease-out for UI */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);    /* strong ease-in-out for on-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);     /* iOS-like drawer curve (Ionic) */
```

Find other curves at [easing.dev](https://easing.dev/) or [easings.co](https://easings.co/). Don't hand-roll one.

**UI animations stay under 300ms. Modals, drawers, sheets, and toasts are the documented exceptions:**

| Element | Duration |
| --- | --- |
| Button press feedback | 100–160ms |
| Tooltips, small popovers | 125–200ms |
| Dropdowns, selects | 150–250ms |
| Modals, drawers | 200–500ms |
| Toasts | 400ms `ease`, Sonner's values. 200–250ms when it confirms something people do many times a day, like saving |
| Marketing / explanatory | Can be longer |

A 180ms dropdown feels more responsive than a 400ms one. Exits run slightly faster than entrances (enter 250ms, exit 200ms).

Hunt for: `ease-in` anywhere, bare `ease`/`linear` on entrances (Sonner-style toasts excepted), durations over 300ms outside the exceptions, tooltip delay and animation on every tooltip in a toolbar (after the first, they should be instant).

## 3. Physicality & origin

- **Never `scale(0)`.** Nothing in the real world appears from nothing. Start from `scale(0.9–0.97)` + `opacity: 0`.
- **Popovers, dropdowns, and tooltips scale from their trigger**, not center:
  ```css
  .popover { transform-origin: var(--transform-origin); } /* Base UI */
  ```
  **Modals are exempt.** They appear centered, so `transform-origin: center` is correct there. Do not report it.
- **Press feedback**: `transform: scale(0.97)` on `:active` with `transition: transform 160ms var(--ease-out)`. Keep it subtle (0.95–0.98). It applies to any pressable element.
- **`translate` percentages** are relative to the element's own size: `translateY(100%)` moves by its own height. Prefer over hardcoded pixels.
- **`scale()` scales children too** (font, icons, content), which is a feature for press feedback.
- **Check fixed descendants after an entrance.** Scroll the page. If a viewport-fixed button moves, check for a transform left on its wrapper by `forwards` or `both`. Use a `from` keyframe with `backwards` for delayed entrances, and keep the button outside the wrapper if it must stay fixed during the animation too.

Hunt for: `scale(0)`, pure-fade entrances with no initial transform, `transform-origin: center` (or none) on trigger-anchored elements, pressable elements with no press feedback.

## 4. Interruptibility

CSS **transitions** retarget from the current state mid-animation; **keyframes** restart from zero. Anything triggered rapidly or reversible mid-motion (toasts stacking, toggles, drags, expand/collapse) must use transitions or springs.

```css
/* Interruptible: good for dynamic UI */
.toast { transition: transform 400ms ease; }

/* Not interruptible: avoid for dynamic UI */
@keyframes slideIn { from { transform: translateY(100%); } to { transform: translateY(0); } }
```

**Name the element that gets interrupted before you report this.** The same element has to change target while it's still moving: a menu toggled twice, a toast dismissed or swiped before it settles, older toasts moving up to make room for a new one. A new toast is a new element, so a burst doesn't restart the ones already on screen, and a one-shot keyframe entrance on something that never changes course is fine. When the problem is too many arriving at once, the fix is less travel, less time, or grouping them.

- **Entry without JS**: `@starting-style`, with a `data-mounted` attribute set in `useEffect` as the legacy fallback.
- **Springs for gestures**, because they carry velocity when interrupted: `{ type: "spring", duration: 0.5, bounce: 0.2 }` (Apple-style, recommended) or `{ type: "spring", mass: 1, stiffness: 100, damping: 10 }` (more control). Keep bounce at 0.1–0.3; reserve visible bounce for drag-to-dismiss and playful moments.
- **Asymmetric timing**: slow where the user is deciding, fast where the system responds. Symmetric timing on a press-and-release or a hold is a finding.
  ```css
  .overlay { transition: clip-path 200ms var(--ease-out); }     /* release: fast */
  .button[data-holding] .overlay { transition: clip-path 2s linear; }  /* press: slow, deliberate */
  ```
- **Drags**: dismiss on velocity as well as distance (the last move faster than `~0.11px/ms` toward the way out; a flick back cancels), damp past boundaries with rising friction instead of a hard stop, capture the pointer once the drag starts, and ignore extra touch points (`if (isDragging) return`).

Hunt for: `@keyframes` on toasts/toggles/rapidly-triggered UI, gesture handlers that tween with fixed-duration keyframes, drags that only dismiss past a distance threshold, hard stops at drag boundaries.

## 5. Performance

- **Prefer `transform` and `opacity`.** `width`/`height`/`margin`/`padding`/`top`/`left` trigger layout, paint, and composite. The documented exceptions are `clip-path`, measured height on accordions, and a crossfade's `filter: blur()` under 20px (heavy blur is expensive, especially in Safari).
- **`transition: all` is always a finding**, and so is a transition with no property named (`transition: 400ms ease`), because it means `all`.
- **Motion's `x`/`y`/`scale` shorthands are hardware-accelerated from `motion` 14.2.** Before that they run on the main thread and drop frames under load: upgrade, or animate the full string, `animate={{ transform: "translateX(100px)" }}`. Layout animations (`layout`, `layoutId`) run on the main thread in every version.
- **Don't drive child transforms via a CSS variable on the parent.** It recalculates styles for every child. Set `transform` directly on the element.
  ```js
  element.style.setProperty('--swipe-amount', `${d}px`); // bad: recalc on all children
  element.style.transform = `translateY(${d}px)`;        // good: only this element
  ```
- **CSS and WAAPI beat rAF-based JS under load.** Use CSS for predetermined motion, `element.animate()` when you need JS control without a library, and JS or springs for dynamic, gesture-driven motion.

Hunt for: `transition: all`, animated layout properties, Motion shorthand props on busy pages (on versions before 14.2), layout animations on busy pages, `setProperty('--x', …)` driving child transforms, rAF loops doing what CSS could.

## 6. Accessibility

```css
@media (prefers-reduced-motion: reduce) {
  .element { animation: fade 0.2s ease; } /* keep opacity/color, drop movement */
}
@keyframes fade { from { opacity: 0; } }
@media (hover: hover) and (pointer: fine) {
  .element:hover { transform: scale(1.05); } /* touch fires false hovers on tap */
}
```

Keep opacity or color feedback when it communicates state. Drop position changes and stop decorative loops like marquees and pulsing accents. Shortening an infinite animation only makes it run faster. In JS, use `useReducedMotion()` to choose the reduced variant.

The reduced-motion rule has to win. Match the specificity of the start and end states (`.popover[data-starting-style]`, not `.popover`), because that's where the movement is. And if you change `transition-property` there, restate the whole `transition`: a shorter list shifts which duration or `allow-discrete` belongs to which property.

- **A closed element that stays mounted can't be clicked or tabbed into.** `opacity: 0` hides it from the eye only, and once it closes to `scale(0.95)` instead of `scale(0)` it covers the page at almost full size. Add `visibility: hidden` to the closed state and `visibility` to the transition: it flips at the end of the exit, so the fade still shows. `pointer-events: none` alone leaves it in the tab order.

Hunt for: movement with no `prefers-reduced-motion` handling, ungated `:hover` motion, reduced-motion implementations that remove all feedback.

## 7. Cohesion & tokens

- Motion should match the product's personality. Playful can be bouncier, a dashboard stays crisp. Sonner feels right partly because its slower `ease` fits its design and even its name.
- Curves and durations should live as shared tokens. Five hand-typed cubic-beziers that almost match is a consolidation finding.
- Everything-at-once group entrances where a **30–80ms stagger** belongs. Stagger is decorative, so it must never block interaction. Use non-uniform delays and one entrance per container (the `choreograph` skill has the details).
- A jarring crossfade that shows two overlapping states can be masked with a subtle `filter: blur(2px)` during the transition.
- Opacity and height in entering and exiting lists have to work together. There's no formula, so call for a feel check.

Hunt for: duplicated near-identical easings/durations, one bouncy component in a crisp app, list/grid entrances with no stagger, crossfades that visibly double-expose.

## 8. Missed opportunities

The additive category: places that don't animate but should.

- State changes that teleport (content swaps, layout jumps) where a brief transition would prevent a jarring change.
- Spatially-connected UI (a panel that appears from a trigger) with no motion explaining where it came from.
- Rare, high-emotion moments (first-run, success, celebration) rendered with none of the delight budget they're allowed.
- Tools for these: `translateY(100%)`, and `clip-path: inset()` for reveals, hold-to-delete overlays, tab color transitions (duplicate the list and clip the active copy), and comparison sliders.

Report at most 4, grounded in actual UX seams you observed, not a wishlist. [FIND.md](FIND.md) is the full version of this category.

## When feel is uncertain

Recommend one of these instead of guessing:

- **Slow motion**: raise the duration 2–5× or use the DevTools animation inspector. Check that colors crossfade cleanly, easing doesn't stop abruptly, `transform-origin` is right, and coordinated properties stay in sync.
- **Frame by frame**: Chrome's Animations panel shows timing drift between coordinated properties.
- **A real device** for drawers and swipes: connect a phone, open the dev server by IP, use Safari's remote devtools.
- **Fresh eyes the next day.** Imperfections you can't see during development surface later.
