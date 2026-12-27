/**
 * Cut a piece out of a sound or a video: a waveform with a handle at both ends, the
 * times, and a zoom for long ones. Needs drag.js and trim.css.
 *
 *   const t = trim(el, {
 *     length: 84,                    // seconds, of all of it
 *     start: 12, end: 41.5, min: 1,  // the piece, and the shortest it can be
 *     peaks: [0.2, 0.8, …],          // how loud, 0 to 1, any number of them. Or leave it out
 *     src: "episode.mp3",            // adds a play button for the piece
 *     changed: ({ start, end }) => …, done: ({ start, end }) => save(),
 *   });
 *   await t.open(file);              // from an <input type="file" accept="audio/*">
 *
 *   <div id="el" aria-label="Episode 12"></div>
 *
 * - It writes the start, the length and the end itself, in fields people can type in too.
 * - The handles sit outside the piece, so they're easy to grab when it's short. Between
 *   them it moves as a whole.
 * - A short piece of something long starts zoomed in, with a bar under it that shows
 *   where you are. Buttons, pinching on a trackpad and dragging beside the piece work.
 * - For your own button, like "Make it 30 s": `t.set(start, end)`. That calls `done` as well.
 * - Keys, on a handle: arrows 0.1 seconds, with Shift a second, Home and End.
 * - Colors: --trim (the handles) and --trim-text (on them). The height: --trim-height.
 * - Without `peaks` it draws made up ones. Without a sound there's no play button, so
 *   there's nothing on the page that doesn't work.
 */
function trim(
  el,
  {
    length = 60,
    start = 0,
    end = length,
    min = 0.5,
    peaks = null,
    src = "",
    changed = () => {},
    done = () => {},
  } = {},
) {
  let a = start;
  let b = end;
  let view = { from: 0, to: length };
  let levels = peaks ?? madeUp(length);
  const icon = (d) =>
    `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  el.classList.add("trim");
  el.setAttribute("role", "group");
  el.innerHTML = `<div class="trim-times">
      <label>Start<input type="text" inputmode="decimal" autocomplete="off"></label>
      <div class="trim-length">Length<output></output></div>
      <label>End<input type="text" inputmode="decimal" autocomplete="off"></label>
    </div>
    <div class="trim-box"><canvas aria-hidden="true"></canvas>
      <div class="trim-piece"></div>
      <div class="trim-handle" role="slider" tabindex="0" aria-label="Start"></div>
      <div class="trim-handle" role="slider" tabindex="0" aria-label="End"></div>
      <div class="trim-head" hidden></div>
    </div>
    <div class="trim-ruler" aria-hidden="true"></div>
    <div class="trim-map" aria-hidden="true"><i></i><b></b></div>
    <div class="trim-tools">
      <button type="button" class="trim-play" hidden></button>
      <span></span>
      <button type="button" aria-label="Zoom out">${icon('<path d="M4.5 10h11"/>')}</button>
      <button type="button" aria-label="Zoom in">${icon('<path d="M4.5 10h11M10 4.5v11"/>')}</button>
      <button type="button" class="trim-all">Show all</button>
    </div>`;
  const $ = (s) => el.querySelector(s);
  const box = $(".trim-box");
  const canvas = $("canvas");
  const piece = $(".trim-piece");
  const head = $(".trim-head");
  const ruler = $(".trim-ruler");
  const map = $(".trim-map");
  const [play, less, more, everything] = el.querySelectorAll("button");
  const handles = [...el.querySelectorAll(".trim-handle")];
  const fields = [...el.querySelectorAll("input")];
  const SIDE = 28; // room for a handle at both ends, the same as in trim.css

  /** 1:02.5, and with hours 1:02:03.5. */
  function clock(seconds, tenths = true) {
    const all = Math.round(seconds * 10);
    const h = Math.floor(all / 36000);
    const m = Math.floor((all % 36000) / 600);
    const s = (all % 600) / 10;
    const text = tenths ? s.toFixed(1) : String(Math.round(s));
    return `${h ? `${h}:` : ""}${h ? String(m).padStart(2, "0") : m}:${text.padStart(tenths ? 4 : 2, "0")}`;
  }
  /** "1:02.5", "62.5" and "1.02,5" are all fine. */
  function read(text) {
    const parts = text.trim().replace(",", ".").split(":").map(Number);
    if (!text.trim() || parts.some(Number.isNaN)) return NaN;
    return parts.reduce((sum, n) => sum * 60 + n, 0);
  }
  /** Talking, with pauses, the same every time. */
  function madeUp(seconds) {
    let seed = 11;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let loud = 0.6;
    let left = 0;
    return Array.from({ length: Math.ceil(seconds * 10) }, () => {
      if (left-- <= 0) {
        loud = next() < 0.22 ? 0.06 : 0.35 + next() * 0.65;
        left = loud < 0.1 ? 3 + next() * 5 : 4 + next() * 16;
      }
      return loud * (0.45 + next() * 0.55);
    });
  }

  const size = () =>
    el.style.setProperty("--trim-chars", clock(length).length + 1);
  size();
  const wide = () => box.clientWidth - SIDE * 2;
  const x = (t) => SIDE + ((t - view.from) / (view.to - view.from)) * wide();
  const time = (px) =>
    view.from + ((px - SIDE) / wide()) * (view.to - view.from);
  const round = (t) => Math.round(t * 10) / 10;

  function draw() {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w) return;
    const l = x(a);
    const r = x(b);
    piece.style.left = `${l}px`;
    piece.style.width = `${Math.max(0, r - l)}px`;
    handles[0].style.left = `${l}px`;
    handles[1].style.left = `${r}px`;
    handles.forEach((handle, i) => {
      const at = i ? r : l;
      handle.style.visibility =
        at < SIDE - 1 || at > w - SIDE + 1 ? "hidden" : "";
      handle.setAttribute("aria-valuemin", i ? round(a + min) : 0);
      handle.setAttribute("aria-valuemax", i ? length : round(b - min));
      handle.setAttribute("aria-valuenow", round(i ? b : a));
      handle.setAttribute("aria-valuetext", clock(i ? b : a));
      if (fields[i] !== document.activeElement)
        fields[i].value = clock(i ? b : a);
    });
    $("output").textContent = clock(b - a);

    const dpr = devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr))
      canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr))
      canvas.height = Math.round(h * dpr);
    const pen = canvas.getContext("2d");
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = getComputedStyle(el).color;
    const per = levels.length / length;
    for (let px = SIDE; px < w - SIDE; px += 4) {
      const from = Math.floor(time(px) * per);
      const to = Math.max(from + 1, Math.floor(time(px + 4) * per));
      let top = 0;
      const skip = Math.max(1, Math.floor((to - from) / 40));
      for (let i = from; i < to; i += skip) top = Math.max(top, levels[i] ?? 0);
      const tall = Math.max(3, top * (h - 24));
      pen.globalAlpha = px + 1 >= l && px + 1 <= r ? 0.9 : 0.25;
      pen.beginPath();
      pen.roundRect(px, (h - tall) / 2, 2.5, tall, 1.25);
      pen.fill();
    }
    /* The ruler, with round times and room between them. */
    const span = view.to - view.from;
    const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
    const step = steps.find((s) => (s / span) * wide() > 64) ?? steps.at(-1);
    ruler.replaceChildren();
    for (let t = Math.ceil(view.from / step) * step; t <= view.to; t += step) {
      const s = document.createElement("span");
      s.textContent = clock(t, false);
      s.style.left = `${x(t)}px`;
      ruler.append(s);
    }
    const all = span >= length - 0.01;
    map.style.visibility = all ? "hidden" : "";
    less.disabled = everything.disabled = all;
    more.disabled = span <= Math.min(length, 5) + 0.01;
    const share = (t) => `${(t / length) * 100}%`;
    map.firstChild.style.left = share(a);
    map.firstChild.style.width = share(b - a);
    map.lastChild.style.left = share(view.from);
    map.lastChild.style.width = share(span);
  }
  const value = () => ({
    start: round(a),
    end: round(b),
    length: round(b - a),
  });
  function set(from, to) {
    if (from === a && to === b) return;
    a = from;
    b = to;
    draw();
    changed(value());
  }
  const within = (n, low, high) => Math.max(low, Math.min(high, n));
  const moveStart = (t) => set(within(t, 0, Math.max(0, b - min)), b);
  const moveEnd = (t) => set(a, within(t, Math.min(length, a + min), length));

  /** Shows `span` seconds, with `t` staying where it is. */
  function look(span, t = (view.from + view.to) / 2) {
    span = within(span, Math.min(length, 5), length);
    const part = (t - view.from) / (view.to - view.from);
    const from = within(t - span * part, 0, length - span);
    view = { from, to: from + span };
    draw();
  }
  function shift(by) {
    const span = view.to - view.from;
    const from = within(view.from + by, 0, length - span);
    view = { from, to: from + span };
    draw();
  }
  /** Zoomed in when it would be too small to work with. */
  function begin() {
    view = { from: 0, to: length };
    const span = Math.max((b - a) * 1.8, 5);
    if ((b - a) / length < 0.12) {
      const from = within((a + b) / 2 - span / 2, 0, length - span);
      view = { from, to: from + span };
    }
    draw();
  }
  const zoomTo = (k) => {
    const middle = (a + b) / 2;
    const near = middle > view.from && middle < view.to;
    look((view.to - view.from) * k, near ? middle : undefined);
  };
  less.onclick = () => zoomTo(2);
  more.onclick = () => zoomTo(0.5);
  everything.onclick = () => look(length);
  box.addEventListener(
    "wheel",
    (e) => {
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!e.ctrlKey && !sideways) return; // the page scrolls
      e.preventDefault();
      const span = view.to - view.from;
      if (e.ctrlKey)
        look(
          span * Math.exp(e.deltaY * 0.01),
          time(e.clientX - box.getBoundingClientRect().left),
        );
      else shift((e.deltaX / wide()) * span);
    },
    { passive: false },
  );

  /* One drag for all of it. What it does follows from where it began. */
  let what = null;
  let before;
  let off = 0;
  let frame = 0;
  let mouse = 0;
  const inside = (e) => e.clientX - box.getBoundingClientRect().left;
  let pressed = null;
  let pressX = 0;
  box.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const px = (pressX = inside(e));
    const l = x(a);
    const r = x(b);
    // Their own side of the edge, and a bit more. A short piece leaves its middle free.
    const into = Math.min(14, (r - l) / 3);
    pressed =
      px >= l - 40 && px <= l + into
        ? "start"
        : px >= r - into && px <= r + 40
          ? "end"
          : px > l && px < r
            ? "piece"
            : "view";
    if (pressed === "start" && px > r) pressed = "end";
    const handle = { start: handles[0], end: handles[1] }[pressed];
    if (handle) {
      handle.toggleAttribute("data-pointer", true);
      handle.focus({ preventScroll: true });
    }
    if (e.pointerType === "mouse") e.preventDefault();
  });
  function follow() {
    const t = time(mouse);
    if (what === "start") moveStart(round(t - off));
    if (what === "end") moveEnd(round(t - off));
    if (what === "piece") {
      const long = before.b - before.a;
      const from = within(round(t - off), 0, length - long);
      set(from, from + long);
    }
  }
  drag(box, {
    axis: "x",
    start(e) {
      what = pressed;
      before = { a, b, view };
      mouse = inside(e);
      off = time(pressX) - (what === "end" ? b : a);
      box.dataset.moving = what;
      // Near the edge of what's shown it goes along.
      const crawl = () => {
        frame = requestAnimationFrame(crawl);
        if (what === "view") return;
        const over =
          mouse < SIDE + 12
            ? mouse - SIDE - 12
            : mouse > box.clientWidth - SIDE - 12
              ? mouse - box.clientWidth + SIDE + 12
              : 0;
        if (!over) return;
        const was = view.from;
        shift((within(over, -40, 40) / 40) * (view.to - view.from) * 0.015);
        if (view.from !== was) follow();
      };
      crawl();
    },
    move({ dx, event }) {
      mouse = inside(event);
      if (what !== "view") return follow();
      const span = before.view.to - before.view.from;
      view = before.view;
      shift((-dx / wide()) * span);
    },
    end({ cancelled }) {
      cancelAnimationFrame(frame);
      delete box.dataset.moving;
      if (cancelled) {
        view = before.view;
        set(before.a, before.b);
        draw();
        return;
      }
      if (what === "view") return;
      // Moved out of what's shown: it comes back into view.
      if (what === "piece") {
        const fits = b - a <= view.to - view.from;
        if (fits || a > view.to) show(b);
        if (fits || b < view.from) show(a);
      }
      done(value());
    },
  });
  handles.forEach((handle, i) => {
    const plain = () => handle.removeAttribute("data-pointer");
    handle.addEventListener("blur", plain);
    handle.addEventListener("keydown", (e) => {
      plain();
      const by = {
        ArrowLeft: -0.1,
        ArrowDown: -0.1,
        ArrowRight: 0.1,
        ArrowUp: 0.1,
        PageDown: -5,
        PageUp: 5,
      }[e.key];
      const now = i ? b : a;
      const to =
        { Home: i ? a + min : 0, End: i ? length : b - min }[e.key] ??
        (by && now + by * (e.shiftKey ? 10 : 1));
      if (to === undefined) return;
      e.preventDefault();
      (i ? moveEnd : moveStart)(round(to));
      show(i ? b : a);
      done(value());
    });
  });
  /** Brings that moment into view. */
  function show(t) {
    if (t < view.from) shift(t - view.from);
    if (t > view.to) shift(t - view.to);
  }
  fields.forEach((field, i) => {
    const take = () => {
      const n = read(field.value);
      if (!Number.isNaN(n) && field.value !== clock(i ? b : a)) {
        (i ? moveEnd : moveStart)(round(n));
        show(i ? b : a);
        done(value());
      }
      field.value = clock(i ? b : a);
    };
    field.addEventListener("focus", () => field.select());
    field.addEventListener("blur", take);
    field.addEventListener("keydown", (e) => {
      if (e.key === "Escape") field.value = clock(i ? b : a);
      if (e.key !== "Enter") return;
      e.preventDefault();
      take();
      field.select();
    });
  });

  /* Playing the piece, and only that. */
  const sound = new Audio();
  sound.preload = "metadata";
  const label = () =>
    (play.innerHTML = sound.paused
      ? `${icon('<path d="M6.5 4.5v11l9-5.5z" fill="currentColor"/>')}Play`
      : `${icon('<path d="M7 5v10M13 5v10"/>')}Pause`);
  function tick() {
    // The start moved past it: it goes on from there, never outside the piece.
    if (!sound.paused && !sound.seeking && sound.currentTime < a - 0.05)
      sound.currentTime = a;
    if (sound.currentTime >= b) {
      sound.pause();
      sound.currentTime = a;
    }
    const at = x(sound.currentTime);
    head.hidden = sound.paused || at < SIDE || at > box.clientWidth - SIDE;
    head.style.left = `${at}px`;
    if (!sound.paused) requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (!sound.paused) return sound.pause();
    if (sound.currentTime < a || sound.currentTime >= b - 0.05)
      sound.currentTime = a;
    sound.play();
  };
  sound.addEventListener("play", () => (label(), tick()));
  sound.addEventListener("pause", () => (label(), tick()));
  sound.addEventListener("loadedmetadata", () => {
    play.hidden = false;
    label();
  });
  if (src) sound.src = src;

  new ResizeObserver(draw).observe(box);
  begin();
  return {
    value,
    set(from, to) {
      const was = [a, b];
      set(from, to);
      begin();
      if (was[0] !== a || was[1] !== b) done(value());
    },
    /** Shows and plays another one. Throws if it isn't a sound. */
    async open(file) {
      const context = new AudioContext();
      try {
        const data = await context.decodeAudioData(await file.arrayBuffer());
        const one = data.getChannelData(0);
        const part = Math.max(1, Math.floor(data.sampleRate / 50));
        levels = [];
        for (let i = 0; i < one.length; i += part) {
          let top = 0;
          for (let k = i; k < Math.min(i + part, one.length); k += 4)
            top = Math.max(top, Math.abs(one[k]));
          levels.push(top);
        }
        const loudest = levels.reduce((m, n) => Math.max(m, n), 0.01);
        levels = levels.map((n) => n / loudest);
        length = data.duration;
        size();
        a = 0;
        b = length;
        sound.pause();
        URL.revokeObjectURL(sound.src);
        sound.src = URL.createObjectURL(file);
        begin();
        changed(value());
      } finally {
        context.close();
      }
    },
  };
}
