/**
 * Go back through the versions of a text by dragging along a line, and see what it said
 * then and what changed. Needs drag.js, slider.js, slider.css and versions.css.
 *
 *   const v = versions(el, {
 *     list: [{ name: "First notes", when: "Mar 3, 9:12", html: "<h1>…</h1><p>…</p>" }, …],
 *     changed: (version, i) => …,
 *     restore: (version, i) => …,        // adds a button, for every version but the last
 *   });
 *   v.show(2); v.add(version);
 *
 *   <div id="el" aria-label="Versions of this post"></div>
 *
 * - The oldest is first, and it opens on the last. Five to eight make a good example, and
 *   every one is a real step: a new paragraph, a better title, a sentence that's gone.
 * - The text scrolls in a box of its own, so the line stays under the finger however long
 *   or short a version is. The box is as high as --versions-height, 640px at most.
 * - New words are marked, compared with the version before it. People can turn that off.
 * - Keys on the line: arrows, Home, End. There are buttons for one back and one on.
 * - Style the text with `.versions-page h1` and so on. The color: --versions.
 */
function versions(
  el,
  { list, at = list.length - 1, changed = () => {}, restore } = {},
) {
  list = [...list]; // yours may grow on its own
  const arrow = (d) =>
    `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  el.classList.add("versions");
  el.setAttribute("role", "group");
  el.innerHTML = `<div class="versions-page" tabindex="0" role="region" aria-label="The text"></div>
    <div class="versions-bar">
      <div class="versions-now">
        <button type="button" aria-label="The version before">${arrow("m12 5-5 5 5 5")}</button>
        <div role="status"><strong></strong><span></span></div>
        <button type="button" aria-label="The next version">${arrow("m8 5 5 5-5 5")}</button>
      </div>
      <div class="versions-line"></div>
      <div class="versions-more"><label><input type="checkbox" checked> Show what changed</label><button type="button" hidden>Restore this version</button></div>
    </div>`;
  const page = el.firstElementChild;
  const [back, on, again] = el.querySelectorAll("button");
  const [name, when] = el.querySelector("[role=status]").children;
  const box = el.querySelector(".versions-line");
  const marks = el.querySelector("input");
  let line;

  /** Which words of `b` aren't in `a`, in order. */
  function added(a, b) {
    const n = b.length;
    const same = Array.from(
      { length: a.length + 1 },
      () => new Uint16Array(n + 1),
    );
    for (let i = a.length - 1; i >= 0; i--)
      for (let k = n - 1; k >= 0; k--)
        same[i][k] =
          a[i] === b[k]
            ? same[i + 1][k + 1] + 1
            : Math.max(same[i + 1][k], same[i][k + 1]);
    const out = new Array(n).fill(true);
    for (let i = 0, k = 0; i < a.length && k < n;)
      if (a[i] === b[k]) {
        out[k++] = false;
        i++;
      } else if (same[i + 1][k] >= same[i][k + 1]) i++;
      else k++;
    return out;
  }
  const words = (text) => text.match(/\S+/g) ?? [];
  function mark() {
    const old = document.createElement("div");
    old.innerHTML = list[at - 1].html;
    const now = [];
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    while (walk.nextNode())
      if (walk.currentNode.data.trim()) now.push(walk.currentNode);
    const spaced = (root) => {
      const parts = [];
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) parts.push(w.currentNode.data);
      return words(parts.join(" "));
    };
    const fresh = added(
      spaced(old),
      now.flatMap((t) => words(t.data)),
    );
    let k = 0;
    for (const text of now) {
      const out = document.createDocumentFragment();
      let run = null; // words next to each other share one mark
      for (const part of text.data.split(/(\s+)/)) {
        const word = part.trim();
        const isNew = word && fresh[k];
        if (word) k++;
        if (isNew) {
          if (!run) out.append((run = document.createElement("ins")));
          run.append(part);
        } else if (!word && run && fresh[k]) run.append(part);
        else {
          run = null;
          out.append(part);
        }
      }
      text.replaceWith(out);
    }
  }

  function draw() {
    const v = list[at];
    page.innerHTML = v.html;
    if (marks.checked && at > 0) mark();
    name.textContent = v.name;
    when.textContent = `${v.when ? `${v.when} · ` : ""}${at + 1} of ${list.length}`;
    back.disabled = at === 0;
    on.disabled = at === list.length - 1;
    again.hidden = !restore;
    again.disabled = at === list.length - 1;
  }
  function show(i, tell = true) {
    const next = Math.max(0, Math.min(list.length - 1, i));
    if (next === at && page.firstChild) return;
    at = next;
    draw();
    if (line.values()[0] !== at) line.set([at]);
    if (tell) changed(list[at], at);
  }
  function build() {
    box.innerHTML = `<div class="track">${list
      .map(
        (_, i) =>
          `<i style="left:${(i / Math.max(1, list.length - 1)) * 100}%"></i>`,
      )
      .join("")}<div class="fill"></div><div class="thumb"></div></div>`;
    line = slider(box.firstChild, {
      min: 0,
      max: Math.max(1, list.length - 1),
      values: [at],
      fixed: true,
      labels: ["Version"],
      format: (i) =>
        list[i]
          ? `${list[i].name}${list[i].when ? `, ${list[i].when}` : ""}`
          : "",
      changed: ([i]) => show(i),
    });
  }
  // The focus goes to the other one when this one can't go further.
  const go = (by) => {
    show(at + by);
    const [b, other] = by < 0 ? [back, on] : [on, back];
    if (b.disabled) other.focus({ preventScroll: true });
  };
  back.onclick = () => go(-1);
  on.onclick = () => go(1);
  marks.onchange = draw;
  again.onclick = () => restore(list[at], at);
  build();
  draw();
  return {
    show,
    at: () => at,
    /** Puts a new one at the end and shows it, like after a restore. */
    add(version) {
      list = [...list, version];
      at = list.length - 1;
      build();
      draw();
      changed(version, at);
    },
  };
}
