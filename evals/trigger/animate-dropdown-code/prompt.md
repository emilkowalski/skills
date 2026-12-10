---
name: trigger-animate--animate-dropdown-code
tags: [trigger, animate]
allowed_tools: [Read, Glob, Grep, Skill]
runs: 3
---

This dropdown menu just pops in. Make it animate open properly. Reply with the updated CSS only.

```css
.menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  display: none;
}
.menu[data-open="true"] {
  display: block;
}
```
