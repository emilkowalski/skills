---
name: animate--toast
tags: [behavior, animate, taste]
allowed_tools: [Read, Glob, Grep, Skill]
---

We show a "Saved" toast every time the user saves, and people save a lot, sometimes several times in a row. Right now it just appears. Make it slide in from the bottom and leave nicely. The save button toggles a `data-open` attribute on `.toast`.

```html
<button class="trigger" data-toggle=".toast">Save</button>
<div class="toast" role="status">Saved</div>
```

```css
.toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  translate: -50% 0;
  display: none;
  padding: 12px 16px;
  background: #111;
  color: white;
  border-radius: 8px;
}
.toast[data-open] { display: block; }
```

Reply with the complete updated CSS in a single css code block.
