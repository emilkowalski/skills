/**
 * Hold the microphone to record a voice message, like in WhatsApp: let go to send, slide
 * up to lock it and take the finger off, slide left to throw it away. Needs record.css.
 *
 *   record(button, {
 *     bar: composer,                         // what it covers while recording: the message field
 *     send: ({ seconds, audio, levels }) => addMessage(…),
 *   });
 *
 *   <div class="composer"> <input …> <button id="button" type="button" aria-label="Voice message">🎤</button> </div>
 *   .composer { position: relative; }
 *
 * - `audio` is a Blob to play with `URL.createObjectURL`, and `levels` are 40 numbers from 0
 *   to 1, to draw the message as a wave.
 * - The time starts when the microphone does. Without one it stops and says so: nobody
 *   should talk to a phone that isn't listening, so don't add a silent message for it.
 * - A tap or Enter starts it locked, with buttons to stop, delete and send: that's the way
 *   for a mouse, a keyboard and whoever can't hold. Escape throws it away.
 * - Holding Space records as long as it's down, the same as a finger.
 * - A short "yes" counts. Only under 0.3 seconds nothing is sent, and it says how it works.
 */
function record(
  button,
  { bar = button.parentElement, send = () => {}, max = 300 } = {},
) {
  const icon = (d) =>
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const box = document.createElement("div");
  box.className = "record";
  box.hidden = true;
  box.innerHTML = `<i class="record-dot"></i><span class="record-time">0:00</span>
    <span class="record-cancel">${icon("M14 6l-6 6 6 6")}<span>Slide to cancel</span></span>
    <span class="record-wave" aria-hidden="true">${"<i></i>".repeat(24)}</span>
    <button type="button" class="record-delete" aria-label="Delete recording">${icon("M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7")}</button>
    <button type="button" class="record-send" aria-label="Send voice message">${icon("M12 19V5M6 11l6-6 6 6")}</button>`;
  bar.append(box);
  const lock = document.createElement("div");
  lock.className = "record-lock";
  lock.hidden = true;
  lock.setAttribute("aria-hidden", "true");
  lock.innerHTML = `${icon("M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z")}${icon("M7 14l5-5 5 5")}`;
  bar.append(lock);
  const status = document.createElement("div");
  status.className = "record-status";
  status.setAttribute("role", "status");
  bar.append(status);
  const [time, cancel] = box.querySelectorAll(".record-time, .record-cancel");
  const bars = [...box.querySelectorAll(".record-wave i")];
  const UP = 72; // px to lock
  const LEFT = 110; // px to throw it away

  let mode = null; // "held", "locked" or null
  let since = 0;
  let levels = [];
  let frame = 0;
  let sound = null; // { stream, recorder, chunks, meter, context }
  let run = 0; // so a microphone that comes late knows it's too late
  const seconds = () => (sound ? (performance.now() - since) / 1000 : 0);
  const clock = (n) =>
    `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
  let quiet;
  const say = (text, shown = false) => {
    status.textContent = text;
    status.toggleAttribute("data-shown", shown);
    clearTimeout(quiet);
    if (shown)
      quiet = setTimeout(
        () => status.removeAttribute("data-shown"),
        1200 + text.length * 60,
      );
  };

  async function listen(mine) {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (mine !== run || !mode) return;
      from = null;
      finish(false, "Can’t hear you. Allow the microphone and try again");
      return;
    }
    if (mine !== run || !mode)
      return stream.getTracks().forEach((t) => t.stop());
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.start();
    const context = new AudioContext();
    const meter = context.createAnalyser();
    meter.fftSize = 512;
    context.createMediaStreamSource(stream).connect(meter);
    sound = { stream, recorder, chunks, meter, context };
    since = performance.now();
  }
  function loud() {
    if (!sound) return 0.08;
    const data = new Uint8Array(sound.meter.fftSize);
    sound.meter.getByteTimeDomainData(data);
    const n = Math.sqrt(
      data.reduce((t, v) => t + ((v - 128) / 128) ** 2, 0) / data.length,
    );
    return Math.min(1, Math.max(0.08, n * 4));
  }
  function hush() {
    const s = sound;
    sound = null;
    if (!s) return Promise.resolve(null);
    return new Promise((done) => {
      s.recorder.onstop = () => {
        s.stream.getTracks().forEach((t) => t.stop());
        s.context.close();
        done(new Blob(s.chunks, { type: s.recorder.mimeType }));
      };
      s.recorder.stop();
    });
  }
  function tick() {
    frame = requestAnimationFrame(tick);
    const n = seconds();
    time.textContent = clock(n);
    if (levels.length < n * 12) {
      levels.push(loud());
      bars.forEach((b, i) => {
        const v = levels.at(i - bars.length) ?? 0.08;
        b.style.transform = `scaleY(${levels.length + i < bars.length ? 0.08 : v})`;
      });
    }
    if (n >= max) finish(true);
  }
  /** What it lies over can't be reached with Tab meanwhile. */
  const cover = (on) => {
    for (const el of bar.children)
      if (![box, lock, status].includes(el) && !el.contains(button))
        el.inert = on;
  };
  function start(how) {
    mode = how;
    cover(true);
    levels = [];
    time.textContent = "0:00";
    box.hidden = false;
    box.dataset.mode = how;
    lock.hidden = how !== "held";
    pull(0, 0);
    button.toggleAttribute("data-recording", true);
    navigator.vibrate?.(10);
    say("Recording");
    listen(++run);
    frame = requestAnimationFrame(tick);
    if (how === "locked") box.querySelector(".record-send").focus();
  }
  function secure() {
    mode = "locked";
    box.dataset.mode = "locked";
    lock.hidden = true;
    button.style.translate = "";
    button.removeAttribute("data-recording");
    navigator.vibrate?.(10);
    say("Locked. Recording goes on");
  }
  async function finish(keep, why = "Voice message deleted") {
    if (!mode) return;
    const focus = box.contains(document.activeElement);
    const n = seconds();
    const wave = levels;
    mode = null;
    cover(false);
    cancelAnimationFrame(frame);
    box.hidden = lock.hidden = true;
    button.style.translate = "";
    button.removeAttribute("data-recording");
    if (focus) button.focus({ preventScroll: true });
    const audio = await hush();
    if (!keep) return say(why, true);
    if (n < 0.3)
      return say("Hold to record, or tap to record hands-free", true);
    say("Voice message sent");
    // The same number of bars, however long it is.
    const even = Array.from(
      { length: 40 },
      (_, i) => wave[Math.floor((i / 40) * wave.length)] ?? 0.08,
    );
    send({ seconds: Math.max(1, Math.round(n)), audio, levels: even });
  }
  /** The button goes along with the finger, one way at a time. */
  function pull(x, y) {
    button.style.translate = x || y ? `${x}px ${y}px` : "";
    cancel.style.translate = `${x * 0.6}px 0`;
    cancel.style.opacity = 1 - Math.min(1, -x / LEFT);
    lock.style.setProperty("--near", Math.min(1, -y / UP));
  }

  let from = null;
  let held;
  let used = false; // this press has recorded something
  button.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || mode || !e.isPrimary) return;
    button.setPointerCapture(e.pointerId);
    from = { x: e.clientX, y: e.clientY };
    used = false;
    held = setTimeout(() => {
      used = true;
      start("held");
    }, 180);
  });
  button.addEventListener("pointermove", (e) => {
    if (!from || mode !== "held") return;
    const x = Math.min(0, e.clientX - from.x);
    const y = Math.min(0, e.clientY - from.y);
    if (-y > -x) {
      pull(0, Math.max(-UP, y));
      if (-y >= UP) secure();
    } else {
      pull(Math.max(-LEFT, x), 0);
      if (-x >= LEFT) finish(false);
    }
  });
  const up = (e) => {
    if (!from) return;
    from = null;
    clearTimeout(held);
    if (mode === "held") finish(e.type === "pointerup");
  };
  button.addEventListener("pointerup", up);
  button.addEventListener("pointercancel", up);
  // A tap, and Enter. After holding there's a click as well, and that isn't one.
  button.addEventListener("click", (e) => {
    const after = e.detail > 0 && used;
    used = false;
    if (!mode && !after) start("locked");
  });
  // Space is a finger too. A quick press starts it hands-free, like a tap.
  let space = false;
  button.addEventListener("keydown", (e) => {
    if (e.key !== " ") return;
    e.preventDefault();
    if (e.repeat || mode || space) return;
    space = true;
    used = false;
    held = setTimeout(() => {
      used = true;
      start("held");
    }, 180);
  });
  button.addEventListener("keyup", (e) => {
    if (e.key !== " ") return;
    e.preventDefault(); // no click
    if (!space) return;
    space = false;
    clearTimeout(held);
    if (mode === "held") finish(true);
    else if (!used) start("locked");
    used = false;
  });
  button.addEventListener("blur", () => {
    if (!space) return;
    space = false;
    clearTimeout(held);
    if (mode === "held") secure();
  });
  button.style.touchAction = "none";
  button.addEventListener("contextmenu", (e) => e.preventDefault());
  box.querySelector(".record-delete").onclick = () => finish(false);
  box.querySelector(".record-send").onclick = () => finish(true);
  addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape" || !mode) return;
      e.preventDefault();
      e.stopPropagation();
      from = null;
      finish(false);
    },
    true,
  );
  return { cancel: () => finish(false) };
}
