---
name: review-animations--clean-popover
tags: [behavior, review-animations, clean]
allowed_tools: [Read, Glob, Grep, Skill]
---

/emil:review-animations

The share popover in our document header. People open it by clicking the Share button, a few times a day. It's built on Base UI, which sets `--transform-origin` to the trigger's position and sets `data-starting-style` / `data-ending-style` during enter and exit.

`src/share/share-popover.css`:

```css
.popover {
  transform-origin: var(--transform-origin);
  transition:
    opacity 180ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

.popover[data-starting-style],
.popover[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}

.popover[data-ending-style] {
  transition-duration: 120ms;
}

@media (prefers-reduced-motion: reduce) {
  .popover[data-starting-style],
  .popover[data-ending-style] {
    transform: none;
  }
}
```
