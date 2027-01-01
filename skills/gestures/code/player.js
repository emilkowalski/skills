/**
 * An audio player: play, a timeline you scrub, skip buttons, speed, and the keys
 * people expect. It plays for real. Needs drag.js, slider.js, slider.css and
 * player.css.
 *
 *   player(el, { src: "episode-12.mp3", title: "Episode 12: Slow software", artist: "The Workshop" });
 *   player(el, { title: "…", artist: "…" });     // no file yet: it makes three minutes of calm music
 *
 *   <section id="el" class="player" aria-label="Player"> cover, title, show… </section>
 *
 * It adds the controls at the end of the element. Style them with --player-accent.
 * `changed({ time, duration, playing })` runs as it plays, for chapters or a
 * transcript, and it returns { audio, play, pause, seek }.
 *
 * While you scrub, it shows where you'd land and goes on playing. It jumps when you
 * let go. Where you were and the speed are remembered. Keys: Space or K plays,
 * the arrows or J and L skip, unless you're typing.
 */
function player(
  el,
  {
    src,
    title = "",
    artist = "",
    back = 15,
    ahead = 30,
    speeds = [1, 1.25, 1.5, 2, 0.75],
    changed = () => {},
  } = {},
) {
  const audio = new Audio();
  audio.preload = "metadata";
  audio.src = src ?? URL.createObjectURL(music(180));
  const icon = (d, extra = "") =>
    `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${extra}</svg>`;
  const number = (n) =>
    `<text x="12" y="16" text-anchor="middle" font-size="7.5" font-weight="600" fill="currentColor" stroke="none">${n}</text>`;
  const PLAY = `<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z"/></svg>`;
  const PAUSE = `<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1"/><rect x="13.8" y="5" width="4.2" height="14" rx="1"/></svg>`;
  const box = document.createElement("div");
  box.className = "player-controls";
  box.innerHTML = `
    <div class="track player-track"><div class="fill"></div><div class="thumb"></div></div>
    <div class="player-times"><span data-now>0:00</span><span data-left></span></div>
    <div class="player-buttons">
      <button type="button" class="player-speed" data-speed></button>
      <button type="button" data-back aria-label="Back ${back} seconds">${icon("M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5", number(back))}</button>
      <button type="button" class="player-play" data-play></button>
      <button type="button" data-ahead aria-label="Ahead ${ahead} seconds">${icon("M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5", number(ahead))}</button>
      <span class="player-speed"></span>
    </div><p class="player-problem" role="alert" hidden></p>`;
  el.append(box);
  const part = (n) => box.querySelector(`[data-${n}]`);
  const problem = box.querySelector(".player-problem");
  const show = (s) => {
    const t = Math.max(0, Math.floor(s));
    const h = Math.floor(t / 3600);
    const m = Math.floor(t / 60) % 60;
    return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(t % 60).padStart(2, "0")}`;
  };
  const said = (s) =>
    `${Math.floor(s / 60)} minutes ${Math.floor(s % 60)} seconds`;

  const key = `player:${title}`;
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? {};
    } catch {
      return {};
    }
  })();
  const keep = () => {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ time: audio.currentTime, speed: audio.playbackRate }),
      );
    } catch {
      // Private windows may not let us.
    }
  };

  let line; // the timeline, once we know how long it is
  let scrubbing = false;
  let going = false; // if it was playing when that began
  const times = (at) => {
    part("now").textContent = show(at);
    part("left").textContent = `−${show(audio.duration - at)}`;
  };
  function draw() {
    if (!line || scrubbing) return;
    line.set([audio.currentTime]);
    times(audio.currentTime);
  }
  audio.addEventListener("loadedmetadata", () => {
    if (line) return;
    if (saved.time && saved.time < audio.duration - 5)
      audio.currentTime = saved.time;
    line = slider(box.querySelector(".track"), {
      min: 0,
      max: audio.duration,
      step: 1,
      values: [saved.time ?? 0],
      labels: ["Position"],
      format: said,
      changed: ([n]) => {
        if (!scrubbing) going = !audio.paused;
        scrubbing = true;
        times(n);
      },
      done: ([n]) => {
        scrubbing = false;
        seek(n);
        // It may have come to the end in the meantime.
        if (going && audio.paused) play();
        going = false;
      },
    });
    draw();
  });

  function seek(n) {
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, n));
    draw();
    keep();
    changed(state());
  }
  const state = () => ({
    time: audio.currentTime,
    duration: audio.duration,
    playing: !audio.paused,
  });
  const play = () =>
    audio.play().catch(() => {
      problem.textContent = "This can’t be played right now. Try again.";
      problem.hidden = false;
    });
  const toggle = () => (audio.paused ? play() : audio.pause());
  function button() {
    part("play").innerHTML = audio.paused ? PLAY : PAUSE;
    part("play").setAttribute("aria-label", audio.paused ? "Play" : "Pause");
    el.toggleAttribute("data-playing", !audio.paused);
  }
  function speed(n) {
    audio.playbackRate = audio.defaultPlaybackRate = n;
    part("speed").textContent = `${n}×`;
    part("speed").setAttribute("aria-label", `Speed ${n}×`);
  }
  part("play").onclick = toggle;
  part("back").onclick = () => seek(audio.currentTime - back);
  part("ahead").onclick = () => seek(audio.currentTime + ahead);
  part("speed").onclick = () => {
    speed(speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length]);
    keep();
  };
  for (const type of ["play", "pause", "ended"])
    audio.addEventListener(type, () => {
      problem.hidden = true;
      button();
      keep();
      changed(state());
      cancelAnimationFrame(frame);
      if (!audio.paused) run();
    });
  audio.addEventListener("error", () => {
    problem.textContent = "The audio didn’t load. Check the file and reload.";
    problem.hidden = false;
  });
  let frame;
  function run() {
    draw();
    frame = requestAnimationFrame(run);
  }
  audio.addEventListener("timeupdate", () => {
    changed(state());
    if (Math.round(audio.currentTime) % 5 === 0) keep();
  });
  addEventListener("pagehide", keep);

  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const on = e.target;
    if (on.closest?.("input, textarea, select, [contenteditable], dialog"))
      return;
    const own = on.closest?.("button, a, [role=slider]");
    const act = {
      " ": !own && toggle,
      k: toggle,
      j: part("back").onclick,
      l: part("ahead").onclick,
      ArrowLeft: !own && part("back").onclick,
      ArrowRight: !own && part("ahead").onclick,
    }[e.key];
    if (!act) return;
    e.preventDefault();
    act();
  });
  // The buttons on headphones and on the lock screen.
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist });
    for (const [name, run_] of [
      ["play", play],
      ["pause", () => audio.pause()],
      ["seekbackward", part("back").onclick],
      ["seekforward", part("ahead").onclick],
    ])
      navigator.mediaSession.setActionHandler(name, run_);
  }
  speed(speeds.includes(saved.speed) ? saved.speed : 1);
  button();
  return { audio, play, pause: () => audio.pause(), seek };
}

/** Something quiet to listen to until there's a real file: slow chords, as a WAV. */
function music(seconds, rate = 11025) {
  const size = seconds * rate;
  const file = new DataView(new ArrayBuffer(44 + size * 2));
  const word = (at, text) =>
    [...text].forEach((c, i) => file.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF");
  file.setUint32(4, 36 + size * 2, true);
  word(8, "WAVEfmt ");
  file.setUint32(16, 16, true);
  file.setUint16(20, 1, true);
  file.setUint16(22, 1, true);
  file.setUint32(24, rate, true);
  file.setUint32(28, rate * 2, true);
  file.setUint16(32, 2, true);
  file.setUint16(34, 16, true);
  word(36, "data");
  file.setUint32(40, size * 2, true);
  const chords = [
    [220, 261.6, 329.6, 392],
    [174.6, 220, 261.6, 329.6],
    [130.8, 196, 246.9, 329.6],
    [196, 246.9, 293.7, 349.2],
  ];
  for (let i = 0; i < size; i++) {
    const t = i / rate;
    const beat = t % 4;
    let sum = 0;
    chords[Math.floor(t / 4) % 4].forEach((f, n) => {
      const at = beat - n * 0.5; // one note after the other
      if (at > 0)
        sum +=
          Math.sin(6.2832 * f * t) * Math.min(1, at * 40) * Math.exp(-at * 0.9);
    });
    const ends = Math.min(1, (4 - beat) * 20, (seconds - t) / 2);
    file.setInt16(44 + i * 2, sum * ends * 6000, true);
  }
  return new Blob([file.buffer], { type: "audio/wav" });
}
