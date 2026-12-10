---
name: animate--modal
tags: [behavior, animate, taste]
allowed_tools: [Read, Glob, Grep, Skill]
---

Our confirm dialog appears instantly, which feels abrupt. Animate it in and out. The button toggles a `data-open` attribute on `.backdrop`.

```html
<button class="trigger" data-toggle=".backdrop">Delete project</button>
<div class="backdrop">
  <div class="dialog" role="dialog" aria-modal="true">
    <h2>Delete project?</h2>
    <p>This removes all 24 files. You can't undo it.</p>
    <div class="actions">
      <button data-toggle=".backdrop">Cancel</button>
      <button class="danger" data-toggle=".backdrop">Delete</button>
    </div>
  </div>
</div>
```

```css
.backdrop {
  position: fixed;
  inset: 0;
  display: none;
  place-items: center;
  background: rgb(0 0 0 / 0.4);
}
.backdrop[data-open] { display: grid; }
.dialog {
  width: min(400px, calc(100vw - 32px));
  padding: 24px;
  background: white;
  border-radius: 12px;
}
.actions { display: flex; justify-content: flex-end; gap: 8px; }
```

Reply with the complete updated CSS in a single css code block.
