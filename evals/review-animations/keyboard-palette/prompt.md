---
name: review-animations--keyboard-palette
tags: [behavior, review-animations, seeded]
allowed_tools: [Read, Glob, Grep, Skill]
---

/emil:review-animations

Command palette. It opens with ⌘K, and our users open it constantly.

`src/palette/palette.css`:

```css
.palette {
  opacity: 0;
  transform: translateY(-8px) scale(0.96);
  transition:
    opacity 200ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
}

.palette[data-open] {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .palette { transform: none; }
}
```
