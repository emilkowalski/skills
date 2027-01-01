/**
 * Boxes on a canvas with lines between them: an automation, a flow, a mind map. Drag a box to
 * move it, drag from its dot to another box to connect them. Needs drag.js and nodes.css.
 *
 *   const n = nodes(el, {
 *     nodes: [{ id: "form", x: 40, y: 40, html: "<strong>Form sent</strong>", name: "Form sent" }, …],
 *     links: [["form", "mail"], …],
 *     allow: (from, to) => true,                 // or a text that says why not
 *     changed: ({ nodes, links }) => save(),
 *     picked: (node) => …,                       // or null. Show its settings somewhere
 *   });
 *   n.add({ id: "wait", name: "Wait a day", html: … });   // at a free place in view
 *   n.remove("wait"); n.undo(); n.fit();
 *
 *   <div id="el" aria-label="Welcome flow"></div>       .nodes { --nodes-height: 480px }
 *
 * - The canvas moves with a drag beside the boxes. `fit` shows all of them, and it starts
 *   that way. Pinching, ⌘ or Ctrl with the wheel, and your + and − buttons (`n.zoom(1.25)`) zoom.
 * - Press a line to pick it: a × comes up in its middle. Without dragging: press the dot of one
 *   box, and then another box.
 * - Keys on a box: arrows move it, C or its dot starts a line and Tab and Enter finish it, Delete
 *   removes it. ⌘Z or Ctrl+Z undoes everything here. `n.hint` says how, for this device.
 * - A line never goes to its own box, and never twice between the same two.
 */
function nodes(
  el,
  {
    nodes: given = [],
    links: joined = [],
    allow = () => true,
    changed = () => {},
    picked: tell = () => {},
  } = {},
) {
  let list = given.map((n) => ({ ...n }));
  let links = joined.map((l) => [...l]);
  const past = [];
  const boxes = new Map(); // id → element
  const view = { x: 0, y: 0, s: 1 };
  let current = null; // a node's id
  let line = null; // the link that's picked
  let from = null; // the box a new line starts at
  const NS = "http://www.w3.org/2000/svg";
  el.classList.add("nodes");
  el.setAttribute("role", "group");
  el.innerHTML =
    '<div class="nodes-world"><svg class="nodes-lines" aria-hidden="true"></svg><svg class="nodes-lines nodes-over" aria-hidden="true"></svg><button type="button" class="nodes-cut" aria-label="Remove this line" hidden><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div><div class="nodes-status" role="status"></div>';
  const world = el.firstChild;
  const svg = world.firstChild;
  const over = svg.nextSibling; // the same lines, faint, on top of boxes in their way
  const cut = world.lastChild;
  const status = el.lastChild;
  const say = (text) => (status.textContent = text);
  const node = (id) => list.find((n) => n.id === id);
  const plain = () => ({
    nodes: list.map((n) => ({ ...n })),
    links: links.map((l) => [...l]),
  });

  function look() {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
    el.style.backgroundSize = `${20 * view.s}px ${20 * view.s}px`;
    el.style.backgroundPosition = `${view.x}px ${view.y}px`;
  }
  const spot = (e) => {
    const r = el.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - view.x) / view.s,
      y: (e.clientY - r.top - view.y) / view.s,
    };
  };
  const size = (id) => {
    const b = boxes.get(id);
    return { w: b.offsetWidth, h: b.offsetHeight };
  };
  const out = (n) => ({ x: n.x + size(n.id).w, y: n.y + size(n.id).h / 2 });
  const into = (n) => ({ x: n.x, y: n.y + size(n.id).h / 2 });
  function curve(a, b) {
    const pull = Math.max(
      36,
      Math.min(140, Math.abs(b.x - a.x) / 2 + Math.abs(b.y - a.y) / 6),
    );
    return `M${a.x} ${a.y}C${a.x + pull} ${a.y} ${b.x - pull} ${b.y} ${b.x} ${b.y}`;
  }
  const path = (d, className, svg_ = svg) => {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("class", className);
    svg_.append(p);
    return p;
  };
  let loose = null; // the end of a line that's being drawn
  function lines() {
    svg.replaceChildren();
    over.replaceChildren();
    cut.hidden = true;
    for (const link of links) {
      const [a, b] = link.map(node);
      if (!a || !b) continue;
      const [p, q] = [out(a), into(b)];
      const d = curve(p, q);
      const on = link === line;
      path(d, `nodes-line${on ? " nodes-on" : ""}`);
      path(d, `nodes-line${on ? " nodes-on" : ""}`, over);
      const tip = path(
        `M${q.x - 9} ${q.y - 5}L${q.x - 1} ${q.y}L${q.x - 9} ${q.y + 5}`,
        `nodes-tip${on ? " nodes-on" : ""}`,
      );
      tip.setAttribute("fill", "none");
      const hit = path(d, "nodes-hit"); // wide, so a finger can hit it
      hit.addEventListener("click", (e) => {
        e.stopPropagation();
        pick(null);
        line = link;
        lines();
      });
      if (on) {
        cut.hidden = false;
        cut.style.left = `${(p.x + q.x) / 2}px`;
        cut.style.top = `${(p.y + q.y) / 2}px`;
      }
    }
    if (from && loose)
      path(curve(out(node(from)), loose), "nodes-line nodes-new");
  }
  function draw() {
    for (const [id, b] of boxes)
      if (!node(id)) {
        b.remove();
        boxes.delete(id);
      }
    for (const n of list) {
      const b = boxes.get(n.id) ?? make(n.id);
      b.style.left = `${n.x}px`;
      b.style.top = `${n.y}px`;
      const to = links
        .filter((l) => l[0] === n.id)
        .map((l) => node(l[1])?.name);
      b.setAttribute(
        "aria-label",
        `${n.name}${to.length ? `, goes to ${to.join(" and ")}` : ""}`,
      );
      b.toggleAttribute("data-picked", n.id === current);
      b.toggleAttribute("data-from", n.id === from);
      // While a line looks for its end, Tab only goes to boxes.
      b.querySelector(".nodes-dot").tabIndex = from ? -1 : 0;
    }
    el.toggleAttribute("data-joining", !!from);
    lines();
  }
  function save(before) {
    past.push(before);
    draw();
    changed(plain());
  }
  function pick(id) {
    line = null;
    if (current === id) return draw();
    current = id;
    draw();
    tell(id ? { ...node(id) } : null);
  }
  function undo() {
    const last = past.pop();
    if (!last) return;
    ({ nodes: list, links } = last);
    line = from = null;
    if (!node(current)) current = null;
    draw();
    say("Undone");
    changed(plain());
  }
  function join(a, b) {
    from = loose = null;
    if (!a || !b || a === b || links.some((l) => l[0] === a && l[1] === b))
      return draw();
    const ok = allow({ ...node(a) }, { ...node(b) });
    if (ok !== true) {
      say(typeof ok === "string" ? ok : "These can’t be connected");
      status.toggleAttribute("data-show", true);
      setTimeout(() => status.removeAttribute("data-show"), 2400);
      return draw();
    }
    const before = plain();
    links.push([a, b]);
    save(before);
    say(`${node(a).name} goes to ${node(b).name}`);
  }
  function remove(id) {
    if (!node(id)) return;
    const before = plain();
    const gone = node(id).name;
    list = list.filter((n) => n.id !== id);
    links = links.filter((l) => !l.includes(id));
    if (current === id) {
      current = null;
      tell(null);
    }
    save(before);
    say(`${gone} removed`);
  }
  cut.addEventListener("click", (e) => {
    e.stopPropagation();
    const before = plain();
    links = links.filter((l) => l !== line);
    line = null;
    save(before);
    say("Line removed");
  });

  function make(id) {
    const n = node(id);
    const b = document.createElement("div");
    b.className = "nodes-box";
    b.tabIndex = 0;
    b.setAttribute("role", "button");
    b.setAttribute(
      "aria-description",
      "Arrows move it, C starts a line to another one, Delete removes it",
    );
    b.innerHTML = `<div class="nodes-in">${n.html ?? ""}</div><button type="button" class="nodes-dot" aria-label="Connect ${n.name.replaceAll('"', "")} to another one"></button>`;
    if (!n.html) b.firstChild.textContent = n.name;
    boxes.set(id, b);
    world.insertBefore(b, cut);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (e.target.closest(".nodes-dot")) {
        from = from === id ? null : id;
        loose = null;
        say(from ? "Now press where it goes" : "");
        return draw();
      }
      if (from) join(from, id);
      else pick(id);
    });
    let before;
    drag(b, {
      axis: "both",
      when: ({ target }) => !target.closest(".nodes-dot"),
      start() {
        before = plain();
        pick(id);
        b.toggleAttribute("data-lifted", true);
        const at = node(id);
        // On top of the others from now on.
        world.insertBefore(b, cut);
        return { x: at.x * view.s, y: at.y * view.s };
      },
      move({ x, y }) {
        const at = node(id);
        at.x = Math.round(x / view.s);
        at.y = Math.round(y / view.s);
        b.style.left = `${at.x}px`;
        b.style.top = `${at.y}px`;
        lines();
      },
      end({ cancelled }) {
        b.removeAttribute("data-lifted");
        if (cancelled) {
          ({ nodes: list, links } = before);
          return draw();
        }
        const at = node(id);
        at.x = Math.round(at.x / 10) * 10;
        at.y = Math.round(at.y / 10) * 10;
        save(before);
      },
    });
    const dot = b.querySelector(".nodes-dot");
    const under = (e) =>
      document
        .elementsFromPoint(e.clientX, e.clientY)
        .map((o) => o.closest?.(".nodes-box"))
        .find((o) => o && o !== b && el.contains(o));
    let over = null;
    const light = (o) => {
      if (o === over) return;
      over?.removeAttribute("data-over");
      over = o;
      over?.toggleAttribute("data-over", true);
    };
    drag(dot, {
      axis: "both",
      start() {
        line = null;
        from = id;
        loose = out(node(id));
        draw();
      },
      move({ event }) {
        loose = spot(event);
        light(under(event));
        // It clicks onto the box it's over.
        if (over) loose = into(node([...boxes].find(([, o]) => o === over)[0]));
        lines();
      },
      end({ cancelled }) {
        const to = over && [...boxes].find(([, o]) => o === over)[0];
        light(null);
        join(cancelled ? null : from, to);
      },
    });
    b.addEventListener("keydown", (e) => {
      if (e.target !== b) return;
      const step = e.shiftKey ? 50 : 10;
      const by = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }[e.key];
      if (by) {
        const old = plain();
        const at = node(id);
        at.x += by[0];
        at.y += by[1];
        save(old);
        show(id);
      } else if (e.key === "Enter" || e.key === " ")
        from ? join(from, id) : pick(id);
      else if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
        from = id;
        say("Now go to the other one and press Enter");
        draw();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        remove(id);
        [...boxes.values()].at(-1)?.focus({ preventScroll: true });
      } else return;
      e.preventDefault();
    });
    b.addEventListener("focus", () => {
      if (!b.matches(":focus-visible")) return;
      el.scrollTo(0, 0); // the browser scrolls it into view, but we do that
      show(id);
    });
    return b;
  }
  /** Moves the canvas until that box is on it. */
  function show(id) {
    const n = node(id);
    const { w, h } = size(id);
    const left = n.x * view.s + view.x;
    const top = n.y * view.s + view.y;
    view.x +=
      Math.max(0, 16 - left) -
      Math.max(0, left + w * view.s + 24 - el.clientWidth);
    view.y +=
      Math.max(0, 16 - top) -
      Math.max(0, top + h * view.s + 16 - el.clientHeight);
    look();
  }

  /* The canvas itself. */
  drag(el, {
    axis: "both",
    when: ({ target }) =>
      !target.closest(".nodes-box, .nodes-cut") && fingers.size < 2,
    start() {
      el.toggleAttribute("data-dragging", true);
      return { x: view.x, y: view.y };
    },
    move({ x, y }) {
      if (fingers.size > 1) return;
      view.x = x;
      view.y = y;
      look();
    },
    end: () => el.removeAttribute("data-dragging"),
  });
  el.addEventListener("click", (e) => {
    if (e.target.closest(".nodes-box, .nodes-cut")) return;
    from = loose = null;
    pick(null);
  });
  function zoom(k, px = el.clientWidth / 2, py = el.clientHeight / 2) {
    const s = Math.max(0.3, Math.min(2, view.s * k));
    view.x = px - ((px - view.x) * s) / view.s;
    view.y = py - ((py - view.y) * s) / view.s;
    view.s = s;
    look();
  }
  el.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // the page scrolls
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );
  const fingers = new Map();
  let pinch = null;
  const span = () => {
    const [a, b] = [...fingers.values()];
    const r = el.getBoundingClientRect();
    return {
      far: Math.hypot(a.x - b.x, a.y - b.y),
      x: (a.x + b.x) / 2 - r.left,
      y: (a.y + b.y) / 2 - r.top,
    };
  };
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch = fingers.size === 2 ? span() : null;
  });
  addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pinch) return;
    const now = span();
    view.x += now.x - pinch.x;
    view.y += now.y - pinch.y;
    zoom(now.far / pinch.far, now.x, now.y);
    pinch = now;
  });
  for (const type of ["pointerup", "pointercancel"])
    addEventListener(type, (e) => {
      fingers.delete(e.pointerId);
      if (fingers.size < 2) pinch = null;
    });
  el.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      undo();
    } else if (e.key === "Escape" && (from || line)) {
      e.stopPropagation();
      from = loose = line = null;
      draw();
    }
  });
  function fit() {
    if (!list.length || !el.clientWidth) return;
    const left = Math.min(...list.map((n) => n.x));
    const top = Math.min(...list.map((n) => n.y));
    const right = Math.max(...list.map((n) => n.x + size(n.id).w)) + 14;
    const bottom = Math.max(...list.map((n) => n.y + size(n.id).h));
    const w = right - left;
    const h = bottom - top;
    // Never so small that you can't read it: then it starts at the first one.
    const s = Math.max(
      0.55,
      Math.min(1, (el.clientWidth - 40) / w, (el.clientHeight - 40) / h),
    );
    view.s = s;
    view.x =
      w * s > el.clientWidth - 32
        ? 20 - left * s
        : (el.clientWidth - w * s) / 2 - left * s;
    view.y =
      h * s > el.clientHeight - 32
        ? 20 - top * s
        : (el.clientHeight - h * s) / 2 - top * s;
    look();
  }
  draw();
  fit();
  let width = el.clientWidth;
  new ResizeObserver(() => {
    if (el.clientWidth === width) return;
    width = el.clientWidth;
    fit();
  }).observe(el);
  return {
    hint: matchMedia("(hover: none)").matches
      ? "Drag a box to move it. Tap its dot and then another box to connect them"
      : "Drag a box to move it, or drag from its dot to another box to connect them",
    add(n) {
      const before = plain();
      const w = 180;
      const h = 64;
      const at = spot({
        clientX: el.getBoundingClientRect().left + el.clientWidth / 2,
        clientY: el.getBoundingClientRect().top + el.clientHeight / 2,
      });
      let x = n.x ?? at.x - w / 2;
      let y = n.y ?? at.y - h / 2;
      // Down until nothing's there.
      while (
        n.x === undefined &&
        list.some((o) => Math.abs(o.x - x) < w && Math.abs(o.y - y) < h + 16)
      )
        y += 20;
      list.push({
        ...n,
        x: Math.round(x / 10) * 10,
        y: Math.round(y / 10) * 10,
      });
      current = n.id;
      save(before);
      show(n.id);
      tell({ ...node(n.id) });
      boxes.get(n.id).focus({ preventScroll: true });
    },
    /** New words in a box, like after its settings changed. */
    update(id, next) {
      Object.assign(node(id), next);
      if (next.html) boxes.get(id).firstChild.innerHTML = next.html;
      draw();
      changed(plain());
    },
    remove,
    undo,
    fit,
    zoom,
    value: plain,
  };
}
