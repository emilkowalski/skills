/**
 * A command menu: ⌘K or Ctrl+K, type a part of a name, Enter. For jumping between
 * things, and for actions. Needs command.css.
 *
 *   const c = command(
 *     [{ label: "Harbor rebrand", hint: "Lund & Co", group: "Projects", run: () => open("harbor") }, …],
 *     { button, placeholder: "Search projects" },
 *   );
 *   c.items(next); c.show();
 *
 *   <button id="button">Search <kbd data-keys></kbd></button>
 *
 * - Always give it a visible button too: a phone has no ⌘K. A <kbd data-keys> in it gets
 *   the keys this computer has, and nothing on a phone.
 * - It finds "hr" in "Harbor Rebrand" and "lund" in the hint, best match first, and
 *   shows what matched, so give a client or a place as the `hint`. Without a search the
 *   last ones used are on top.
 * - An item can also have an `icon` (SVG as text), `keys` ("G H") to show, `words` to
 *   find it by, and `now: true` for the one you're in.
 * - It opens at once, without an animation: people do this a hundred times a day.
 */
function command(
  list,
  {
    button,
    placeholder = "Search",
    empty = "Nothing found for",
    remember = "command-recent",
  } = {},
) {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const dialog = document.createElement("dialog");
  dialog.className = "command";
  dialog.setAttribute("aria-label", placeholder);
  dialog.innerHTML = `<div class="command-top"><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.3 3.3"/></svg><input type="text" role="combobox" aria-expanded="true" aria-controls="command-list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button type="button" class="command-close">Close</button></div><div class="command-list" id="command-list" role="listbox"></div><p class="command-none" role="status"></p>`;
  document.body.append(dialog);
  const input = dialog.querySelector("input");
  const box = dialog.querySelector(".command-list");
  const none = dialog.querySelector(".command-none");
  input.placeholder = placeholder;
  input.setAttribute("aria-label", placeholder);
  box.setAttribute("aria-label", placeholder);
  box.tabIndex = -1; // a list that scrolls would be a stop for Tab
  let rows = []; // [item, element]
  let at = 0;

  let recent = [];
  try {
    recent = JSON.parse(localStorage.getItem(remember)) ?? [];
  } catch {}

  const plain = (text) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  /** How good it is, higher is better, and which letters matched. */
  function match(text, search) {
    const t = plain(text);
    if (t.length !== text.length && !t.includes(search)) return null;
    const i = t.indexOf(search);
    const run = (from) => Array.from(search, (_, k) => from + k);
    if (i === 0) return { score: 100 - t.length / 100, hits: run(0) };
    const word = t.search(
      new RegExp(`(?<=[\\s\\-_/.])${search.replace(/[^\w\s]/g, "\\$&")}`),
    );
    if (word > 0) return { score: 80 - word / 100, hits: run(word) };
    if (i > 0) return { score: 60 - i / 100, hits: run(i) };
    // The first letters of its words, then letters in order.
    const hits = [];
    let from = 0;
    let gaps = 0;
    for (const letter of search.replace(/\s/g, "")) {
      const start = t
        .slice(from)
        .search(
          new RegExp(`(?<![a-z0-9])\\${letter}`.replace(/\\([a-z0-9])$/, "$1")),
        );
      let next = start >= 0 ? from + start : t.indexOf(letter, from);
      if (next < 0) return null;
      if (hits.length && next !== hits.at(-1) + 1) gaps++;
      hits.push(next);
      from = next + 1;
    }
    // Letters from all over the place are no match.
    const starts = hits.filter((n) => !n || /[^a-z0-9]/.test(t[n - 1])).length;
    if (gaps > 1 && starts < hits.length - 1) return null;
    return { score: 30 + starts - gaps, hits };
  }
  function find(item, search) {
    if (!search) return { score: 0, hits: [] };
    const own = match(item.label, search);
    // What's written next to it counts as much as its name, and more than letters
    // that happen to be in there.
    const hint = item.hint && match(item.hint, search);
    if (hint?.score > 50 && hint.score - 5 > (own?.score ?? 0))
      return { score: hint.score - 5, hits: [], marks: hint.hits };
    if (own) return own;
    // By something they can't see: only a word that starts with it, and it says which.
    const word =
      search.length > 1 &&
      [item.group, ...(item.words ?? [])]
        .filter(Boolean)
        .find((w) => plain(w).startsWith(search));
    if (word) return { score: 5, hits: [], word };
    // "lund harbor": every word somewhere.
    const all = plain(
      [item.label, item.hint, item.group, ...(item.words ?? [])].join(" "),
    );
    return search.includes(" ") &&
      search.split(/\s+/).every((w) => all.includes(w))
      ? { score: 10, hits: [] }
      : null;
  }

  /** The text, with the letters that matched in a <mark>. */
  function write(el, text, hits) {
    [...text].forEach((letter, k) => {
      const hit = hits.includes(k);
      const prev = el.lastChild;
      if (hit && prev?.localName === "mark") prev.textContent += letter;
      else if (hit) {
        const m = document.createElement("mark");
        m.textContent = letter;
        el.append(m);
      } else if (prev?.nodeType === 3) prev.data += letter;
      else el.append(letter);
    });
  }

  function draw() {
    const search = plain(input.value.trim());
    let found = list
      .map((item, i) => ({ item, i, ...find(item, search) }))
      .filter((f) => f.score !== undefined);
    if (search) found.sort((a, b) => b.score - a.score || a.i - b.i);
    else {
      const last = recent
        .map((label) => found.find((f) => f.item.label === label))
        .filter((f) => f && !f.item.now)
        .slice(0, 3);
      found = [
        ...last.map((f) => ({ ...f, group: "Recent" })),
        ...found.filter((f) => !last.includes(f)),
      ];
    }
    rows = [];
    box.replaceChildren();
    let group = null;
    for (const f of found.slice(0, 50)) {
      const g = search ? "" : (f.group ?? f.item.group ?? "");
      if (g !== group && g) {
        const h = document.createElement("div");
        h.className = "command-group";
        h.setAttribute("role", "presentation");
        h.textContent = g;
        box.append(h);
      }
      group = g;
      const row = document.createElement("div");
      row.className = "command-item";
      row.id = `command-${rows.length}`;
      row.setAttribute("role", "option");
      if (f.item.icon) {
        const i = document.createElement("span");
        i.className = "command-icon";
        i.setAttribute("aria-hidden", "true");
        i.innerHTML = f.item.icon;
        row.append(i);
      }
      const text = document.createElement("span");
      text.className = "command-label";
      write(text, f.item.label, f.hits);
      row.append(text);
      for (const [name, value] of [
        [
          "command-hint",
          f.word ?? (f.item.now && !f.marks ? "You’re here" : f.item.hint),
        ],
        ["command-keys", f.item.keys],
      ])
        if (value) {
          const s = document.createElement("span");
          s.className = name;
          const marks = f.word ? [...Array(search.length).keys()] : f.marks;
          write(s, value, (name === "command-hint" && marks) || []);
          row.append(s);
        }
      const n = rows.length;
      // A mouse that really moved. The list sliding under it doesn't count.
      row.addEventListener("pointermove", (e) => {
        if (
          e.pointerType === "mouse" &&
          (e.movementX || e.movementY) &&
          at !== n
        )
          light(n, false);
      });
      row.addEventListener("click", () => run(f.item));
      rows.push([f.item, row]);
      box.append(row);
    }
    none.textContent = rows.length ? "" : `${empty} “${input.value.trim()}”`;
    box.hidden = !rows.length;
    light(0);
    box.scrollTop = 0;
  }
  function light(n, scroll = true) {
    at = n;
    rows.forEach(([, el], i) => el.setAttribute("aria-selected", i === n));
    const el = rows[n]?.[1];
    if (el) input.setAttribute("aria-activedescendant", el.id);
    else input.removeAttribute("aria-activedescendant");
    if (scroll) el?.scrollIntoView({ block: "nearest" });
  }
  // Scrolled away with the wheel, Enter would open something nobody sees.
  box.addEventListener("scroll", () => {
    const see = box.getBoundingClientRect();
    const inside = ([, el]) => {
      const r = el.getBoundingClientRect();
      return r.top >= see.top - 4 && r.bottom <= see.bottom + 4;
    };
    if (!rows[at] || inside(rows[at])) return;
    const seen = rows.map((r, i) => (inside(r) ? i : -1)).filter((i) => i >= 0);
    if (seen.length) light(at < seen[0] ? seen[0] : seen.at(-1), false);
  });
  let chosen = -Infinity;
  function run(item) {
    chosen = performance.now();
    dialog.close();
    recent = [item.label, ...recent.filter((l) => l !== item.label)].slice(
      0,
      8,
    );
    try {
      localStorage.setItem(remember, JSON.stringify(recent));
    } catch {}
    item.run?.();
  }
  function show() {
    if (dialog.open) return;
    input.value = "";
    draw();
    dialog.showModal();
    // A list keeps its place while it's closed, so only now it can go to the top.
    box.scrollTop = 0;
    light(0);
    input.focus();
  }

  input.addEventListener("input", draw);
  dialog.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const last = rows.length - 1;
    const to = {
      ArrowDown: at >= last ? 0 : at + 1,
      ArrowUp: at <= 0 ? last : at - 1,
      PageDown: Math.min(last, at + 8),
      PageUp: Math.max(0, at - 8),
    }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      light(to);
    } else if (e.key === "Tab") {
      // Between the field and Close, or the keys would end up nowhere.
      e.preventDefault();
      const close = dialog.querySelector(".command-close");
      const there = e.target === input && close.checkVisibility();
      (there ? close : input).focus();
    } else if (e.key === "Enter" && !e.target.closest("button")) {
      e.preventDefault();
      if (rows[at]) run(rows[at][0]);
    }
  });
  dialog.querySelector(".command-close").onclick = () => dialog.close();
  // Beside it closes it.
  dialog.addEventListener("pointerdown", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    const beside =
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom;
    if (beside) {
      e.preventDefault();
      dialog.close();
    }
  });
  addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "k" || e.shiftKey || e.altKey) return;
    // On a Mac Ctrl K also works, except in a field, where it deletes the rest of the line.
    const field = e.target.closest?.("input, textarea, [contenteditable]");
    if (!(mac ? e.metaKey || (e.ctrlKey && !field) : e.ctrlKey)) return;
    e.preventDefault();
    if (dialog.open) dialog.close();
    else if (!document.querySelector("dialog:modal")) show();
  });
  if (button) {
    button.setAttribute("aria-haspopup", "dialog");
    // Enter pressed twice chooses once. The second one would open it again.
    button.addEventListener("click", (e) => {
      if (e.detail || performance.now() - chosen > 400) show();
    });
    const keys = button.querySelector("[data-keys]");
    if (keys)
      matchMedia("(hover: none)").matches
        ? keys.remove()
        : (keys.textContent = mac ? "⌘K" : "Ctrl K");
  }
  return {
    show,
    items(next) {
      list = next;
      if (dialog.open) draw();
    },
  };
}
