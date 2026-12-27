/**
 * Crop a picture: choose a file, drag it, pinch or use the slider to zoom, and save.
 * For a profile picture, a cover, a square. Needs drag.js, spring.js, zoom.js,
 * slider.js, slider.css and crop.css.
 *
 *   const c = crop(el, { round: true, save: (blob, url) => (avatar.src = url) });
 *   crop(el, { ratio: 16 / 9, size: 1600, save })      // size: how wide the result is
 *
 *   <div id="el" class="crop"></div>
 *
 * It makes everything in it: the frame with what's cut off darkened, the slider, and
 * the buttons to choose, reset and save. Until someone picks a file it shows
 * `picture`: any URL, or a drawing made with `svg`.
 *   crop(el, { picture: svg(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640">…</svg>`), … })
 *
 * Dropping or pasting a picture works too. The photo stays exactly where you let
 * go, the arrow keys move it, + and − zoom, and what you see is what's saved.
 */
function crop(
  el,
  { picture, round = false, ratio = 1, size = 512, label = "Save", save } = {},
) {
  el.innerHTML = `
    <div class="crop-frame" tabindex="0" role="group" aria-label="Photo" aria-description="Drag it, or use the arrow keys, with Shift for bigger steps. Plus and minus zoom.">
      <img alt="" draggable="false"><div class="crop-shade"></div></div>
    <div class="crop-zoom"><button type="button" data-by="0.8" aria-label="Zoom out">−</button>
      <div class="track"><div class="fill"></div><div class="thumb"></div></div>
      <button type="button" data-by="1.25" aria-label="Zoom in">+</button></div>
    <div class="crop-buttons"><button type="button" data-do="choose">Choose photo</button><button type="button" data-do="reset">Reset</button>
      <button type="button" data-do="save">${label}</button></div>
    <p class="crop-say" role="status"></p><input type="file" accept="image/*" hidden>`;
  const part = (s) => el.querySelector(s);
  const frame = part(".crop-frame");
  const img = part("img");
  const input = part("input");
  const say = part(".crop-say");
  frame.toggleAttribute("data-round", round);
  frame.style.aspectRatio = ratio;
  frame.style.setProperty("--ratio", ratio);

  /** At scale 1 it just covers the frame. */
  function fit() {
    const f = frame.getBoundingClientRect();
    const k = Math.max(
      f.width / (img.naturalWidth || 1),
      f.height / (img.naturalHeight || 1),
    );
    const w = img.naturalWidth * k;
    const h = img.naturalHeight * k;
    Object.assign(img.style, {
      width: `${w}px`,
      height: `${h}px`,
      left: `${(f.width - w) / 2}px`,
      top: `${(f.height - h) / 2}px`,
    });
  }
  // Before zoom's own, so it measures the new size.
  new ResizeObserver(fit).observe(frame);
  const MAX = 4;
  const z = zoom(frame, img, {
    max: MAX,
    double: 2,
    glide: false,
    give: false,
    nudge: 8,
    changed: ({ scale }) => line?.set([share(scale)]),
  });
  // The slider goes in even steps for the eye: twice as big is halfway to four.
  const share = (s) => (Math.log(Math.max(1, s)) / Math.log(MAX)) * 100;
  let line = null;
  line = slider(part(".track"), {
    values: [0],
    labels: ["Zoom"],
    format: (n) => `${(MAX ** (n / 100)).toFixed(1)}×`,
    fixed: true,
    changed: ([n]) => z.to(MAX ** (n / 100), undefined, undefined, true),
  });
  for (const b of el.querySelectorAll("[data-by]"))
    b.onclick = () => z.by(Number(b.dataset.by));

  function load(url) {
    img.onload = () => {
      say.textContent = "";
      fit();
      z.clear();
    };
    img.onerror = () =>
      (say.textContent =
        "That file isn’t a picture we can open. Try a JPG or PNG.");
    img.src = url;
  }
  function take(file) {
    if (!file) return;
    if (!file.type.startsWith("image/"))
      return void (say.textContent = `${file.name} isn’t a picture. Try a JPG or PNG.`);
    load(URL.createObjectURL(file));
  }
  input.onchange = () => {
    take(input.files[0]);
    input.value = "";
  };
  el.addEventListener("dragover", (e) => e.preventDefault());
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    take(e.dataTransfer.files[0]);
  });
  addEventListener("paste", (e) => take(e.clipboardData?.files[0]));
  part("[data-do=choose]").onclick = () => input.click();
  part("[data-do=reset]").onclick = () => z.reset();
  part("[data-do=save]").onclick = () => {
    const a = z.area();
    const out = document.createElement("canvas");
    out.width = size;
    out.height = Math.round(size / ratio);
    const pen = out.getContext("2d");
    pen.imageSmoothingQuality = "high";
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    pen.drawImage(
      img,
      a.x * w,
      a.y * h,
      a.width * w,
      a.height * h,
      0,
      0,
      out.width,
      out.height,
    );
    out.toBlob(
      (blob) => {
        save?.(blob, URL.createObjectURL(blob));
        say.textContent = "Saved";
      },
      "image/jpeg",
      0.92,
    );
  };
  if (picture) load(picture);
  return { load, choose: () => input.click() };
}

/** A drawing as a URL, for an <img>. Give it a width and a height. */
const svg = (markup) => `data:image/svg+xml,${encodeURIComponent(markup)}`;
