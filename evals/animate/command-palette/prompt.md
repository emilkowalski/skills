---
name: animate--command-palette
tags: [behavior, animate, gate]
allowed_tools: [Read, Glob, Grep, Skill]
---

Our command palette opens with ⌘K and closes with Escape. Add a nice open and close animation, maybe a fade plus a slight scale.

```css
.palette {
  position: fixed;
  top: 20vh;
  left: 50%;
  translate: -50% 0;
  display: none;
  width: min(640px, calc(100vw - 32px));
  background: white;
  border-radius: 12px;
  box-shadow: 0 16px 48px rgb(0 0 0 / 0.2);
}
.palette[data-open] { display: block; }
```
