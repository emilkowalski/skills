---
name: animate--dropdown
tags: [behavior, animate, taste]
allowed_tools: [Read, Glob, Grep, Skill]
---

This dropdown just pops in and out. Make it animate open and closed properly. Clicking the button toggles a `data-open` attribute on `.menu`.

```html
<div class="wrap">
  <button class="trigger" data-toggle=".menu">Options</button>
  <div class="menu" role="menu">
    <button role="menuitem">Rename</button>
    <button role="menuitem">Duplicate</button>
    <button role="menuitem">Delete</button>
  </div>
</div>
```

```css
.wrap { position: relative; display: inline-block; }
.menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  display: none;
  flex-direction: column;
  min-width: 160px;
  padding: 4px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
}
.menu[data-open] { display: flex; }
```

Reply with the complete updated CSS in a single css code block.
