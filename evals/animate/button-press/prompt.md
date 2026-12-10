---
name: animate--button-press
tags: [behavior, animate, taste]
allowed_tools: [Read, Glob, Grep, Skill]
---

Our primary button feels dead when you click it. Make it feel responsive.

```html
<button class="button">Create invoice</button>
```

```css
.button {
  padding: 10px 16px;
  border: 0;
  border-radius: 8px;
  background: #2563eb;
  color: white;
  font: 500 14px/1 system-ui;
  cursor: pointer;
}
.button:hover { background: #1d4ed8; }
```

Reply with the complete updated CSS in a single css code block.
