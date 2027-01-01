/**
 * Drop files on the page, choose them, or paste them. Shows each one with a
 * preview, its size, and a way to take it out. Needs files.css.
 *
 *   files(el, {
 *     accept: "image/*,.pdf", max: 10,            // max in MB
 *     upload: (file, progress) => send(file, progress),   // a promise; progress(0…1)
 *     changed: (list) => …,                       // the File objects
 *   });
 *
 *   <div id="el" class="files">PNG, JPG or PDF, up to 10 MB each</div>
 *
 * The whole window takes a drop, so missing the box doesn't open the file in the tab.
 * Without `upload` it only collects them. A file that isn't allowed says why.
 */
function files(
  el,
  { accept = "", max = 25, multiple = true, upload, changed = () => {} } = {},
) {
  const hint = el.innerHTML;
  el.innerHTML = `
    <button type="button" class="files-drop"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>
      <b>${multiple ? "Drop files here, or choose them" : "Drop a file here, or choose one"}</b><span class="files-hint">${hint}</span></button>
    <input type="file" hidden><p class="files-say" role="status"></p><ul class="files-list"></ul>`;
  const part = (s) => el.querySelector(s);
  const input = part("input");
  const drop = part(".files-drop");
  const list = part(".files-list");
  const say = part(".files-say");
  input.accept = accept;
  input.multiple = multiple;
  let all = []; // { file, row }

  const size = (n) =>
    n < 1e6
      ? `${Math.max(1, Math.round(n / 1e3))} KB`
      : `${(n / 1e6).toFixed(1)} MB`;
  const allowed = (f) =>
    !accept ||
    accept.split(",").some((rule) => {
      const r = rule.trim().toLowerCase();
      return r.startsWith(".")
        ? f.name.toLowerCase().endsWith(r)
        : r.endsWith("/*")
          ? f.type.startsWith(r.slice(0, -1))
          : f.type === r;
    });
  const tell = () => changed(all.map((a) => a.file));

  function add(many) {
    const wrong = [];
    for (const file of multiple ? many : [...many].slice(0, 1)) {
      if (!allowed(file))
        wrong.push(`${file.name} is a kind of file we can’t use.`);
      else if (file.size > max * 1e6)
        wrong.push(
          `${file.name} is ${size(file.size)}. The most is ${max} MB.`,
        );
      else if (
        all.some((a) => a.file.name === file.name && a.file.size === file.size)
      )
        wrong.push(`${file.name} is already in the list.`);
      else {
        if (!multiple) all.forEach(remove);
        row(file);
      }
    }
    say.textContent = wrong.join(" ");
    tell();
  }
  function remove(a) {
    const next = a.row.nextElementSibling ?? a.row.previousElementSibling;
    const inside = a.row.contains(document.activeElement);
    all = all.filter((o) => o !== a);
    a.row.remove();
    if (a.url) URL.revokeObjectURL(a.url);
    if (inside) (next?.querySelector(".files-remove") ?? drop).focus();
    tell();
  }
  function row(file) {
    const li = document.createElement("li");
    const a = { file, row: li };
    li.innerHTML = `<span class="files-icon"></span><span class="files-name"><b></b><span></span></span>
      <button type="button" class="files-again" hidden>Try again</button>
      <button type="button" class="files-remove"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
      <i class="files-bar"></i>`;
    li.querySelector("b").textContent = file.name;
    const about = li.querySelector(".files-name span");
    about.textContent = size(file.size);
    const icon = li.querySelector(".files-icon");
    if (file.type.startsWith("image/")) {
      a.url = URL.createObjectURL(file);
      icon.innerHTML = `<img alt="" src="${a.url}">`;
    } else
      icon.textContent = (file.name.split(".").pop() ?? "")
        .slice(0, 4)
        .toUpperCase();
    const x = li.querySelector(".files-remove");
    x.setAttribute("aria-label", `Remove ${file.name}`);
    x.onclick = () => remove(a);
    list.append(li);
    all.push(a);
    if (!upload) return;
    const bar = li.querySelector(".files-bar");
    const again = li.querySelector(".files-again");
    again.setAttribute("aria-label", `Try ${file.name} again`);
    const send = async () => {
      again.hidden = true;
      li.dataset.state = "sending";
      about.textContent = `${size(file.size)}, uploading`;
      try {
        await upload(file, (n) => (bar.style.transform = `scaleX(${n})`));
        li.dataset.state = "done";
        about.textContent = `${size(file.size)}, uploaded`;
      } catch {
        li.dataset.state = "failed";
        about.textContent = "Didn’t upload";
        again.hidden = false;
      }
    };
    again.onclick = send;
    send();
  }

  drop.onclick = () => input.click();
  input.onchange = () => {
    add(input.files);
    input.value = "";
  };
  // Entering a child fires a leave on the parent, so count them.
  let deep = 0;
  const mine = (e) => [...(e.dataTransfer?.types ?? [])].includes("Files");
  const light = () => el.toggleAttribute("data-over", deep > 0);
  addEventListener("dragenter", (e) => mine(e) && (deep++, light()));
  addEventListener(
    "dragleave",
    (e) => mine(e) && ((deep = Math.max(0, deep - 1)), light()),
  );
  addEventListener("dragover", (e) => mine(e) && e.preventDefault());
  addEventListener("drop", (e) => {
    if (!mine(e)) return;
    e.preventDefault();
    deep = 0;
    light();
    add(e.dataTransfer.files);
  });
  addEventListener(
    "paste",
    (e) => e.clipboardData?.files.length && add(e.clipboardData.files),
  );
  return {
    add,
    files: () => all.map((a) => a.file),
    clear: () => [...all].forEach(remove),
  };
}
