---
name: review-animations--seeded-dropdown
tags: [behavior, review-animations, seeded]
allowed_tools: [Read, Glob, Grep, Skill]
---

/emil:review-animations

Here's the dropdown from our account menu. It opens on click.

`src/components/Dropdown.css`:

```css
.dropdown {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  transform: scale(0);
  opacity: 0;
  transform-origin: center;
  transition: all 400ms ease-in;
}

.dropdown[data-open] {
  transform: scale(1);
  opacity: 1;
}
```
