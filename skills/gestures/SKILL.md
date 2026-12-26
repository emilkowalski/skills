---
name: gestures
description: Build drag, swipe, and sheet interactions that track the finger 1:1 and stay interruptible. Use when building or fixing anything the user drags, swipes, flings, holds, or dismisses with a gesture — drawers, sheets, swipe-to-dismiss toasts and cards, drag-to-reorder, pull-to-refresh, hold-to-confirm — or when a gesture feels laggy, disconnected from the finger, jumps on release, or can't be caught mid-animation. Triggers on — gesture, drag, swipe, fling, sheet, snap points, Base UI Drawer, Vaul, Motion drag props, rubber-band, pull to refresh, hold to delete, touch-action, "doesn't follow my finger", "jumps when I let go", "can't grab it mid-animation".
---

# Gesture-Driven UI

How to build gestures that feel physical. A gesture is direct manipulation: while the finger is down, the UI is the finger; the moment it lifts, physics takes over. Every rule below follows from that split.

## First decision: build it, or use a solution that exists?

Doing a drawer gesture *right* means momentum-based dragging, overlay opacity matched to drag progress, velocity-aware dismissal, focus trapping, and Escape-to-close. That is weeks of edge cases, not an afternoon. **For a bottom sheet / drawer, default to [Base UI's Drawer](https://base-ui.com/react/components/drawer)** (`@base-ui/react/drawer`): swipe-to-dismiss, snap points, and focus trapping, because this is hard to hand-roll. If the project already uses another drawer library, such as Vaul, keep it. Build the gesture yourself only when no library covers the interaction (custom swipe cards, bespoke drag interactions). When unsure, read `../pick-ui-library/SKILL.md`.

## The two phases of every gesture

Walk this split for any gesture you build. Mixing the phases up is the #1 cause of gestures that feel wrong.

```
Is the pointer currently down?
├── Yes → TRACK phase: position maps 1:1 to the pointer.
│         No easing. No duration. No spring. The element IS the finger.
└── No  → RELEASE phase: physics finishes the motion.
          A spring seeded with the release velocity, or a CSS transition
          when the component is CSS-only (Base UI Drawer, hold-to-confirm). Never a keyframe.
```

### Track phase rules

- **1:1 means 1:1.** Drive position from a `useMotionValue` (or direct `transform` writes), never a spring or a transition — a spring during tracking makes the element trail the finger and feel disconnected, like dragging something through syrup.
- **Write `transform` directly on the dragged element.** Never update a CSS variable on a parent to move children: CSS variables are inheritable, so every change recalculates styles for all descendants. This exact bug made Vaul's drag laggy past ~20 list items; setting `transform` on the element fixed it.
- **No React state per move event.** A re-render every pointermove drops frames. Motion values and direct style writes bypass the render cycle.
- **Rubber-band at the edges.** Dragging past a boundary should move the element a fraction of the distance (Motion: `dragElastic` ≈ 0.2), not stop dead — hard stops feel like hitting a wall; resistance communicates "there's nothing further" physically.

### Release phase rules

- **Custom drags finish with a spring, seeded with the gesture's velocity.** The element should leave the finger at the speed it was moving. A fixed-duration ease here makes every fling land identically, which reads as fake.
- **Dismiss on distance OR velocity.** Passing a distance threshold (~40–50% of travel) dismisses, but so does a fast flick over a short distance. In Motion, read the distance from `onDragEnd`'s `info.offset` and track the speed yourself (see below). Distance-only thresholds make flicks feel ignored. The flick has to point the way the element is going (`Math.sign(velocity) === Math.sign(offset)`), or a quick flick back to cancel dismisses it. A flick back also wins over distance: past the threshold and moving home again still means cancel. If the finger rests before lifting, its speed is zero. Use the speed of the last move, or zero if that was more than ~50ms before the release: a finger that stopped sends no more moves, so the last one still looks fast. Averaging over a longer window hides a quick change of direction.
- **Bounce belongs only at the end of a drag.** A drag applies force — like throwing a ball at a wall — so a slight bounce on release feels physical. The same element closed by a button press gets **zero** bounce: no force was applied. Keep bounce at 0.1–0.3, and remember bounce scales inversely with element size (smaller elements need more bounce to read the same).
- **A cancelled gesture isn't a release.** `pointercancel` fires when the browser takes over, usually to scroll. Always return to rest and skip both tests. Motion calls `onDragEnd` for it too, so check `event.type === "pointercancel"`.
- **Leave the screen, not the box.** Animate a dismissed element past the edge of the viewport. One card width isn't enough on a wide screen, and it pops out of view while still visible.
- **Snap-back is fast.** If the gesture doesn't pass the threshold, return quickly with the spring — a slow snap-back feels like the UI is disagreeing with the user in slow motion.

## Interruptibility is non-negotiable

The user must be able to catch a sheet mid-close and drag it back. Springs allow this: when retargeted mid-flight they keep their current velocity, so the redirect is seamless. CSS `@keyframes` restart from zero and cannot be caught — this is why Sonner's early CSS enter animation made toasts jump when a second toast arrived. **Never use a keyframe animation on anything a gesture can touch.** CSS transitions and springs only. When you track the position yourself, read where the element is on screen right now (`getComputedStyle(el).transform`) on pointer down. Your state already holds the target, so starting from that makes it jump.

## Linked values

The dragged element is rarely alone — an overlay fades, the page behind scales. Derive these from drag progress, don't animate them separately:

```jsx
const y = useMotionValue(0);
const overlayOpacity = useTransform(y, [0, drawerHeight], [1, 0]);
```

One source of truth means the overlay is always exactly as faded as the drawer is dismissed — including mid-gesture, including when the user reverses. Two separate animations drift apart the moment a gesture is interrupted.

## Motion drag props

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

Don't use `info.velocity` for the decision: Motion averages it over 100ms, so a quick flick back can still read as moving forward.

`dragMomentum` is on by default — right for a flung card, wrong for a simple reposition; disable it when the element should stop where the finger stops. The example above disables it because `onDragEnd` hands the release to its own spring. `dragConstraints` takes a ref or bounds object.

## Sheets without springs: the iOS sheet curve

Base UI's Drawer is unstyled, so its motion is yours to write. Use the curve Vaul uses to mimic the iOS sheet with pure CSS: `cubic-bezier(0.32, 0.72, 0, 1)` over **500ms**. The curve is extremely steep at the start — that's what lets a 500ms duration still feel snappy while landing with a spring-like gentle settle. Three rules for it:

- A **small floating drawer** (not touching the screen edge) should override to ~200ms — the 500ms iOS timing only reads right on a full-width edge-attached sheet:
  ```css
  .DrawerPopup    { transition: transform 0.2s cubic-bezier(0.165, 0.84, 0.44, 1); }
  .DrawerBackdrop { transition: opacity  0.2s cubic-bezier(0.165, 0.84, 0.44, 1); }
  ```
- **The component must feel like a single entity.** If the drawer opens in 200ms, its height changes and content crossfades must live in the same timing family — one slow sub-animation makes the whole thing feel broken.
- **No transition while the finger is down.** The popup has `data-swiping` during a drag, so turn the transition off there (`.DrawerPopup[data-swiping] { transition: none; }`), or the drawer trails the finger.

Mark interactive children with `data-base-ui-swipe-ignore` so pressing a button inside the drawer doesn't start a drag. On a widget that scrolls along one axis, like a horizontal row of chips, set it to `x` so vertical drags still move the drawer. With Vaul, the attribute is `data-vaul-no-drag`.

## Spatial consistency

**An element dismisses in the direction it entered.** Sonner's toast slides up from the bottom, so swipe-down dismisses it — enter and exit share one axis, which is what makes the gesture feel discoverable and intuitive without instruction. A gesture that dismisses along an axis the element never moved on has to be learned; one that reverses the entrance is *felt*.

## Hold gestures are asymmetric

Hold-to-delete and similar press-and-hold interactions use **`linear`** during the hold — the animation visualizes time passing, and time passes linearly; any other curve lies about how long is left. On release before completion, snap back fast with `ease-out`. The deliberate phase is slow and honest; the cancel is instant. Symmetric timing here is a bug.

Fire the action from a timer you start on press, not from `transitionend`. A second press while the fill drains reverses the transition, and browsers shorten a reversed transition, so the action can fire early. Start the fill from empty on every press, so it always shows the time that's left.

Sliding off the button cancels. On touch, `pointerleave` won't tell you: the browser captures the pointer for the element you pressed. Check on `pointermove` that the finger is still inside the button's box.

## Touch checklist

Run through this for every gesture you ship:

- **Test on a real phone** — hit the dev server by local IP. Trackpad simulation lies about touch, and a 60Hz desktop monitor hides opacity-transition roughness that a 120Hz phone shows.
- **Hit targets ≥ 44×44px.** Enlarge small visual targets with an invisible `::before` hitbox instead of growing the layout.
- **`touch-action`** on the drag axis (`touch-action: pan-x` for a vertical drag, etc.) so the browser doesn't fight the gesture with native scrolling.
- **Gate hover effects** behind `@media (hover: hover) and (pointer: fine)` — touch fires phantom hovers on tap.

## Reduced motion

Tracking is direct manipulation — the user is producing the motion — so it stays. What reduces: momentum flings, bounce, and any decorative motion around the gesture. On release under `prefers-reduced-motion`, settle with a short opacity/position change instead of a bouncy spring.

## When it still feels wrong

A "weird" spring is usually fixed by increasing `damping`. A gesture that stutters is a performance problem — check the track-phase rules above first, then use `/improve-animations performance`. To diagnose a feeling you can't name, record the gesture and scrub it frame by frame.

---

Before/after examples and docs for this skill: https://aiforui.dev/skills/gestures
