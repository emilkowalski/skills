/**
 * A list with levels, like pages in a sidebar, an outline or tasks with subtasks. Drag a row
 * up or down, and to the right to put it inside the one above. Needs drag.js and tree.css.
 *
 *   const t = tree(ul, {
 *     changed: (items) => save(items),       // [{ id, name, open, children: [ … ] }]
 *     open: (id) => show(id),                // a click on a name
 *     depth: 4,                              // how many levels there can be
 *   });
 *   t.set(items); t.add({ id, name }, parentId); t.remove(id); t.undo();
 *
 *   tree(el, { items: [{ id: "a", name: "Handbook", children: [{ id: "b", name: "Holidays" }] }, …] })
 *
 * - What's inside a row moves along with it, and is folded away while you drag. Hold it over a
 *   closed row for a moment and that opens. A line shows where it lands, and how deep.
 * - A mouse drags the whole row, a finger its grip, so the page still scrolls.
 * - Keys on a row: up and down go through them, right opens and left closes. With Alt they
 *   move it: up, down, in and out. ⌘Z or Ctrl+Z undoes.
 */
function tree(
  el,
  {
    items = [],
    changed = () => {},
    open = () => {},
    depth = 5,
    label = "Pages",
  } = {},
) {
  const INDENT = 24;
  const copyOf = (list) => structuredClone(list);
  let data = copyOf(items);
  const past = [];
  let current = null;
  el.classList.add("tree");
  el.setAttribute("role", "tree");
  el.setAttribute("aria-label", label);
  const status = document.createElement("div");
  status.className = "tree-status";
  status.setAttribute("role", "status");
  const mark = document.createElement("li");
  mark.className = "tree-mark";
  mark.setAttribute("role", "presentation");
  el.after(status);

  /** Every row you can see, with its level. */
  function flat(list = data, level = 0, parent = null, out = []) {
    for (const item of list) {
      out.push({ item, level, parent, list });
      if (item.open !== false && item.children?.length)
        flat(item.children, level + 1, item, out);
    }
    return out;
  }
  function find(id, list = data, parent = null, level = 0) {
    for (const item of list) {
      if (item.id === id) return { item, list, parent, level };
      const inside = find(id, item.children ?? [], item, level + 1);
      if (inside) return inside;
    }
    return null;
  }
  const tall = (item) =>
    1 + Math.max(0, ...(item.children ?? []).map((c) => tall(c)));

  const rows = new Map(); // id → <li>, so the focus and the drag survive
  function draw(lifted = null) {
    const list = flat();
    if (!list.some((r) => r.item.id === current)) current = list[0]?.item.id;
    const keep = new Set(list.map((r) => r.item.id));
    for (const [id, li] of rows)
      if (!keep.has(id)) {
        li.remove();
        rows.delete(id);
      }
    list.forEach(({ item, level, list: own }, i) => {
      const li = rows.get(item.id) ?? make(item.id);
      const has = !!item.children?.length;
      li.style.setProperty("--level", level);
      li.querySelector(".tree-name").textContent = item.name;
      li.setAttribute("aria-label", item.name);
      li.setAttribute("aria-level", level + 1);
      li.setAttribute("aria-posinset", own.indexOf(item) + 1);
      li.setAttribute("aria-setsize", own.length);
      if (has) li.setAttribute("aria-expanded", item.open !== false);
      else li.removeAttribute("aria-expanded");
      li.tabIndex = item.id === current ? 0 : -1;
      li.toggleAttribute("data-lifted", item.id === lifted);
      if (el.children[i] !== li) el.insertBefore(li, el.children[i] ?? null);
    });
  }
  function save(before) {
    past.push(before);
    draw();
    changed(copyOf(data));
  }
  function undo() {
    if (!past.length) return;
    data = past.pop();
    draw();
    status.textContent = "Undone";
    changed(copyOf(data));
  }
  const fold = (item, to = item.open === false) => {
    item.open = to;
    draw();
    changed(copyOf(data));
  };
  /** Puts it into a parent, or the top, before the one at that index. */
  function put(id, parentId, index) {
    const from = find(id);
    if (!from) return false;
    const parent = parentId === null ? null : find(parentId)?.item;
    if (parentId !== null && (!parent || find(parentId, [from.item])))
      return false;
    from.list.splice(from.list.indexOf(from.item), 1);
    const list = parent ? (parent.children ??= []) : data;
    list.splice(index, 0, from.item);
    if (parent) parent.open = true;
    return true;
  }
  const where = (id) => {
    const at = find(id);
    status.textContent = `${at.item.name}, ${at.parent ? `in ${at.parent.name}, ` : ""}${at.list.indexOf(at.item) + 1} of ${at.list.length}`;
  };
  function focus(id) {
    current = id;
    draw();
    rows.get(id)?.focus({ preventScroll: true });
    rows.get(id)?.scrollIntoView({ block: "nearest" });
  }

  function make(id) {
    const li = document.createElement("li");
    li.className = "tree-row";
    li.setAttribute("role", "treeitem");
    li.innerHTML =
      '<button type="button" class="tree-fold" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m6 4 4 4-4 4"/></svg></button><span class="tree-name"></span><span class="tree-grip" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><circle cx="6" cy="4" r="1.2"/><circle cx="10" cy="4" r="1.2"/><circle cx="6" cy="8" r="1.2"/><circle cx="10" cy="8" r="1.2"/><circle cx="6" cy="12" r="1.2"/><circle cx="10" cy="12" r="1.2"/></svg></span>';
    rows.set(id, li);
    li.querySelector(".tree-fold").addEventListener("click", (e) => {
      e.stopPropagation();
      fold(find(id).item);
    });
    li.addEventListener("click", () => {
      current = id;
      draw();
      li.focus({ preventScroll: true });
      open(id);
    });
    const grip = li.querySelector(".tree-grip");
    let before;
    let was; // open before it was lifted
    let copy;
    let base;
    let land = null;
    let mouse;
    let frame = 0;
    let over = null;
    let timer;
    function place(dx) {
      const own = find(id);
      const height = tall(own.item);
      const list = flat().filter((r) => r.item.id !== id);
      let i = list.findIndex((r) => {
        const b = rows.get(r.item.id).getBoundingClientRect();
        return mouse.y < b.top + b.height / 2;
      });
      if (i < 0) i = list.length;
      const above = list[i - 1];
      const below = list[i];
      // As deep as one below the row above, at least as deep as the one after it.
      const most = above ? Math.min(above.level + 1, depth - height) : 0;
      const least = Math.min(below?.level ?? 0, most);
      const level = Math.max(
        least,
        Math.min(most, base + Math.round(dx / INDENT)),
      );
      // Who that makes its parent.
      let parent = null;
      let index = 0;
      if (above) {
        if (level > above.level) {
          parent = above.item;
        } else {
          let at = above;
          while (at.level > level) at = list.find((r) => r.item === at.parent);
          parent = at.parent;
          const siblings = (parent?.children ?? data).filter(
            (c) => c.id !== id,
          );
          index = siblings.indexOf(at.item) + 1;
        }
      }
      land = { parent: parent?.id ?? null, index };
      mark.style.setProperty("--level", level);
      const next = below ? rows.get(below.item.id) : null;
      if (mark.parentElement !== el || mark.nextElementSibling !== next)
        el.insertBefore(mark, next);
      for (const r of rows.values()) r.removeAttribute("data-into");
      if (parent) rows.get(parent.id)?.toggleAttribute("data-into", true);
      /* A closed one opens when it's held over it. */
      const on = list.find((r) => {
        const b = rows.get(r.item.id).getBoundingClientRect();
        return mouse.y > b.top && mouse.y < b.bottom;
      })?.item;
      if (on === over) return;
      clearTimeout(timer);
      over = on;
      if (on?.children?.length && on.open === false)
        timer = setTimeout(() => {
          on.open = true;
          draw(id);
          el.append(mark);
          place(dx);
        }, 600);
    }
    drag(li, {
      axis: "both",
      when: ({ target, type }) => type === "mouse" || grip.contains(target),
      start() {
        before = copyOf(data);
        const { item, level } = find(id);
        was = item.open;
        base = level;
        const r = li.getBoundingClientRect();
        copy = li.cloneNode(true);
        copy.className += " tree-copy";
        const inside =
          JSON.stringify(item.children ?? []).split('"id"').length - 1;
        if (inside) copy.dataset.more = inside + 1;
        Object.assign(copy.style, {
          left: `${r.left}px`,
          top: `${r.top}px`,
          width: `${r.width}px`,
        });
        document.body.append(copy);
        item.open = false;
        current = id;
        draw(id);
        el.toggleAttribute("data-dragging", true);
        let last = 0;
        const crawl = () => {
          frame = requestAnimationFrame(crawl);
          if (!mouse) return;
          const by =
            mouse.y < 48
              ? mouse.y - 48
              : mouse.y > innerHeight - 48
                ? mouse.y - innerHeight + 48
                : 0;
          if (by) scrollBy({ top: by / 4, behavior: "instant" });
          if (by && scrollY !== last) place(mouse.dx);
          last = scrollY;
        };
        crawl();
      },
      move({ x, y, dx, event }) {
        mouse = { x: event.clientX, y: event.clientY, dx };
        copy.style.translate = `${x}px ${y}px`;
        place(dx);
      },
      end({ cancelled }) {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        over = null;
        const box = copy.getBoundingClientRect();
        copy.remove();
        mark.remove();
        el.removeAttribute("data-dragging");
        for (const r of rows.values()) r.removeAttribute("data-into");
        if (cancelled || !land) {
          data = before;
          draw();
        } else {
          const old = JSON.stringify(before);
          put(id, land.parent, land.index);
          const { item } = find(id);
          was === undefined ? delete item.open : (item.open = was);
          if (JSON.stringify(data) === old) draw();
          else save(before);
          where(id);
        }
        const now = li.getBoundingClientRect();
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          li.animate(
            [
              { translate: `${box.left - now.left}px ${box.top - now.top}px` },
              { translate: "0 0" },
            ],
            { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
          );
        li.focus({ preventScroll: true });
      },
    });
    li.style.touchAction = "";
    grip.style.touchAction = "none";
    return li;
  }

  el.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return undo();
    }
    const list = flat();
    const i = list.findIndex((r) => r.item.id === current);
    const row = list[i];
    if (!row || !e.target.closest(".tree-row")) return;
    const { item, parent, list: own, level } = row;
    const at = own.indexOf(item);
    const go = (id) => (focus(id), true);
    let done = false;
    if (e.altKey) {
      const before = copyOf(data);
      let moved = false;
      if (e.key === "ArrowUp" && at > 0)
        moved = put(item.id, parent?.id ?? null, at - 1);
      if (e.key === "ArrowDown" && at < own.length - 1)
        moved = put(item.id, parent?.id ?? null, at + 1);
      if (e.key === "ArrowRight" && at > 0 && level + 1 + tall(item) <= depth)
        moved = put(
          item.id,
          own[at - 1].id,
          (own[at - 1].children ?? []).length,
        );
      if (e.key === "ArrowLeft" && parent) {
        const up = find(parent.id);
        moved = put(
          item.id,
          up.parent?.id ?? null,
          up.list.indexOf(parent) + 1,
        );
      }
      if (moved) {
        save(before);
        focus(item.id);
        where(item.id);
      }
      done = /^Arrow/.test(e.key);
    } else if (e.key === "ArrowDown")
      done = list[i + 1] ? go(list[i + 1].item.id) : true;
    else if (e.key === "ArrowUp")
      done = list[i - 1] ? go(list[i - 1].item.id) : true;
    else if (e.key === "ArrowRight") {
      done = true;
      if (item.children?.length)
        item.open === false
          ? (fold(item, true), focus(item.id))
          : go(item.children[0].id);
    } else if (e.key === "ArrowLeft") {
      done = true;
      if (item.children?.length && item.open !== false) {
        fold(item, false);
        focus(item.id);
      } else if (parent) go(parent.id);
    } else if (e.key === "Home") done = go(list[0].item.id);
    else if (e.key === "End") done = go(list.at(-1).item.id);
    else if (e.key === "Enter" || e.key === " ") {
      open(item.id);
      done = true;
    }
    if (done) e.preventDefault();
  });
  draw();
  return {
    set(next) {
      data = copyOf(next);
      draw();
    },
    add(item, parentId = null) {
      const before = copyOf(data);
      const parent = parentId === null ? null : find(parentId)?.item;
      (parent ? (parent.children ??= []) : data).push({ ...item });
      if (parent) parent.open = true;
      save(before);
      focus(item.id);
    },
    remove(id) {
      const at = find(id);
      if (!at) return;
      const before = copyOf(data);
      at.list.splice(at.list.indexOf(at.item), 1);
      save(before);
    },
    rename(id, name) {
      const before = copyOf(data);
      find(id).item.name = name;
      save(before);
    },
    undo,
    value: () => copyOf(data),
  };
}
