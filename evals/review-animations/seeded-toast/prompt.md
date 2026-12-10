---
name: review-animations--seeded-toast
tags: [behavior, review-animations, seeded]
allowed_tools: [Read, Glob, Grep, Skill]
---

/emil:review-animations

Our toasts. A new one is added every time a background job finishes, sometimes several per second.

`src/toast/toast.css`:

```css
.toast {
  animation: toast-in 400ms ease;
}

@keyframes toast-in {
  from { transform: translateY(100%); opacity: 0; }
  to   { transform: translateY(0); opacity: 1; }
}

.toast:hover {
  transform: scale(1.03);
  transition: transform 200ms ease;
}

.toast-progress {
  height: 2px;
  background: currentColor;
  transition: width 5s linear;
}
```
