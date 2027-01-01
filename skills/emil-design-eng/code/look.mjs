#!/usr/bin/env node
/**
 * Opens a page in Chrome like a visitor would, on a computer, on a phone and on a
 * phone on its side. Presses everything, drags what can be dragged, tabs through
 * it, and says what went wrong. Saves pictures in .look/, so you can see it for yourself.
 *
 *   node look.mjs index.html          // or http://localhost:3000/settings
 *
 * Or it does what somebody would do there, and tells you after every step what
 * changed on the page. On a phone, or with --wide on a computer:
 *
 *   node look.mjs index.html --do "press Skip a week; press Confirm; type Email: ada@example.com;
 *     key Enter; drag Harbor Road to Old Mill; drag Volume by 80,0; scroll 600; reload; picture"
 *
 * Needs Node 22 and Chrome, and installs nothing. CHROME=<path> if it can't find
 * it. What it lists are things to look at: most are mistakes, some may be meant.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const target = process.argv[2];
if (!target) {
  console.log(
    'node look.mjs <file or URL> [--do "press Save; reload"] [--wide]',
  );
  process.exit(1);
}
const url = /^https?:/.test(target)
  ? target
  : pathToFileURL(resolve(target)).href;
const chrome = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].find((p) => p && existsSync(p));
if (!chrome || typeof WebSocket === "undefined") {
  console.log(
    chrome
      ? "This needs Node 22 or newer."
      : "No Chrome here. Set CHROME=<path>, or go through the checklist by hand.",
  );
  process.exit(0);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Next to where you work, so they can be opened, and out of git.
const pictures = join(process.cwd(), ".look");
mkdirSync(pictures, { recursive: true });
writeFileSync(join(pictures, ".gitignore"), "*\n");
const saved = new Set();

/* ------------------------------- Chrome -------------------------------- */

let child;
/** Its address, or null if it didn't start. */
function start(n) {
  // A few profiles that get used again, so nothing piles up.
  const profile = join(tmpdir(), `look-chrome-${n % 32}`);
  mkdirSync(profile, { recursive: true });
  child = spawn(
    chrome,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--mute-audio",
      "--hide-scrollbars",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  return new Promise((done) => {
    let text = "";
    child.stderr.on("data", (d) => {
      text += d;
      const found = text.match(/ws:\/\/\S+/);
      if (found) done(found[0]);
    });
    child.on("exit", () => done(null));
  });
}
const quit = (code) => {
  child.kill();
  process.exit(code);
};
setTimeout(() => {
  console.log("Stopped after two minutes, so this may not be all.\n");
  report();
  quit(1);
}, 120_000).unref();
let address = null;
// Another one of these may be using the same profile.
for (let i = 0; !address && i < 5; i++)
  address = await start(process.pid + i * 7);
if (!address) {
  console.log("Chrome didn't start. Go through the checklist by hand.");
  process.exit(0);
}
const socket = new WebSocket(address);
await new Promise((r) => (socket.onopen = r));
let count = 0;
const waiting = new Map();
const listeners = new Set();
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) waiting.get(m.id)?.(m);
  else for (const l of listeners) l(m);
};
/** Resolves with null when there's no answer: the page hangs. */
const send = (method, params = {}, sessionId, ms = 8000) =>
  new Promise((done) => {
    const id = ++count;
    const timer = setTimeout(() => done(null), ms);
    waiting.set(id, (m) => {
      clearTimeout(timer);
      waiting.delete(id);
      done(m.result ?? { error: m.error?.message });
    });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

const found = []; // [where, what]
/** Three of the same kind are enough to see what's wrong. */
const kind = (what) =>
  what.replace(/“[^”]*”/g, "").replace(/-?\d+(\.\d+)?/g, "");
const say = (where, what) => {
  if (found.some((f) => f[1] === what)) return;
  if (found.filter((f) => kind(f[1]) === kind(what)).length < 3)
    found.push([where, what]);
};

async function open(name, width, height, phone) {
  const { targetId } = await send("Target.createTarget", {
    url: "about:blank",
  });
  const { sessionId } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  const cdp = (method, params, ms) => send(method, params, sessionId, ms);
  let doing = "loading";
  const listen = (m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === "Runtime.exceptionThrown") {
      const e = m.params.exceptionDetails;
      const text = (e.exception?.description ?? e.text).split("\n")[0];
      say(
        name,
        `JavaScript error while ${doing}: ${text} (line ${e.lineNumber + 1})`,
      );
    }
    if (
      m.method === "Log.entryAdded" &&
      m.params.entry.level === "error" &&
      !m.params.entry.text.includes("navigator.vibrate")
    )
      say(
        name,
        `Error while ${doing}: ${m.params.entry.text} ${m.params.entry.url ?? ""}`,
      );
    if (m.method === "Page.javascriptDialogOpening") {
      say(
        name,
        `A browser dialog while ${doing}: “${m.params.message}”. Use an Undo or a <dialog>.`,
      );
      cdp("Page.handleJavaScriptDialog", { accept: false });
    }
  };
  listeners.add(listen);
  await Promise.all(["Page", "Runtime", "Log"].map((d) => cdp(`${d}.enable`)));
  await cdp("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: phone ? 2 : 1,
    mobile: phone,
  });
  if (phone)
    await cdp("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 5,
    });
  await cdp("Page.setInterceptFileChooserDialog", { enabled: true });
  const load = async () => {
    await cdp("Page.navigate", { url });
    await wait(900);
  };
  await load();
  const page = {
    cdp,
    load,
    doing: (text) => (doing = text),
    async run(fn, ...args) {
      const r = await cdp("Runtime.evaluate", {
        expression: `(${fn})(...${JSON.stringify(args)})`,
        returnByValue: true,
        awaitPromise: true,
      });
      // No answer in eight seconds: it's stuck in a loop.
      if (r === null) throw new Error(`The page hangs while ${doing}`);
      return r.result?.value;
    },
    async picture(file) {
      const r = await cdp("Page.captureScreenshot", { format: "png" });
      if (r?.data)
        writeFileSync(join(pictures, file), Buffer.from(r.data, "base64"));
      if (r?.data) saved.add(file);
    },
    async key(key, code = key, keyCode = 0, modifiers = 0) {
      for (const type of ["rawKeyDown", "keyUp"])
        await cdp("Input.dispatchKeyEvent", {
          type,
          key,
          code,
          windowsVirtualKeyCode: keyCode,
          modifiers,
        });
    },
    async close() {
      listeners.delete(listen);
      await send("Target.closeTarget", { targetId });
    },
  };
  return page;
}

/* ------------------------------ A visit -------------------------------- */

/** Every line of text somebody could see, and if it's on the screen now. */
function reading() {
  const out = [];
  const add = (el, text) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return; // for screen readers
    const x = Math.max(0, Math.min(innerWidth - 1, r.left + r.width / 2));
    const y = r.top + r.height / 2;
    const top = y > 0 && y < innerHeight && document.elementFromPoint(x, y);
    const there =
      !!top && (el.contains(top) || top.contains(el) || !top.closest("dialog"));
    out.push([text.replace(/\s+/g, " ").trim().slice(0, 120), there]);
  };
  const walk = (el) => {
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(el.tagName)) return;
    if (
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      return;
    if (el.matches("input, textarea, select")) {
      const text = /checkbox|radio/.test(el.type)
        ? el.checked && "on"
        : el.selectedOptions?.[0]?.text || el.value;
      const words = [...(el.labels?.[0]?.childNodes ?? [])]
        .filter((n) => !n.contains(el))
        .map((n) => n.textContent)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const label = el.ariaLabel || words || el.placeholder;
      if (text) add(el, `[${(label || "field").trim()}: ${text}]`);
      return;
    }
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3 && n.data.trim())
      .map((n) => n.data);
    if (own.length) add(el, el.children.length ? own.join(" ") : el.innerText);
    for (const c of el.children) walk(c);
  };
  walk(document.body);
  return out;
}
/** The best thing for a name: a label, a text, or a part of one. */
function named(text, field) {
  const want = text.toLowerCase();
  const say = (el) =>
    [
      el.ariaLabel,
      el.labels?.[0]?.textContent,
      el.innerText,
      el.placeholder,
      el.title,
    ]
      .filter(Boolean)
      .map((t) => t.replace(/\s+/g, " ").trim().toLowerCase());
  const inside = document.querySelector("dialog:modal") ?? document;
  const seen = (el) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !el.closest("[inert]");
  const all = [
    ...inside.querySelectorAll(
      field
        ? "input, textarea, select, [contenteditable]"
        : "button, a, input, select, summary, label, [role], [tabindex]",
    ),
    ...(field ? [] : inside.querySelectorAll("*")),
  ].filter(seen);
  const el =
    all.find((e) => say(e).includes(want)) ??
    all.find((e) => say(e).some((t) => t.startsWith(want))) ??
    all
      .filter((e) => say(e).some((t) => t.includes(want)))
      .sort((a, b) => a.textContent.length - b.textContent.length)[0];
  if (!el) return null;
  let r = el.getBoundingClientRect();
  let far = false;
  if (r.top < 0 || r.bottom > innerHeight) {
    far = true;
    el.scrollIntoView({ block: "center", behavior: "instant" });
    r = el.getBoundingClientRect();
  }
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const top = document.elementFromPoint(x, y);
  const over =
    top && !el.contains(top) && !top.contains(el)
      ? top.textContent.trim().replace(/\s+/g, " ").slice(0, 40) || top.tagName
      : null;
  if (field) {
    el.focus();
    el.select?.();
  }
  return { x, y, far, over };
}
/** Does what a visitor would do, and says what they'd see. */
async function act(todo, wide) {
  const page = await open(
    "visit",
    ...(wide ? [1280, 800, false] : [390, 780, true]),
  );
  const finger = (type, x, y) =>
    wide
      ? page.cdp("Input.dispatchMouseEvent", {
          type: {
            down: "mousePressed",
            move: "mouseMoved",
            up: "mouseReleased",
          }[type],
          x,
          y,
          button: "left",
          buttons: type === "up" ? 0 : 1,
          clickCount: 1,
        })
      : page.cdp("Input.dispatchTouchEvent", {
          type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[type],
          touchPoints: type === "up" ? [] : [{ x, y }],
        });
  let shots = 0;
  let before = (await page.run(reading)) ?? [];
  console.log(
    `What they see first${wide ? "" : ", on a phone"}:\n  ${before
      .filter((l) => l[1])
      .map((l) => l[0])
      .join("\n  ")}\n`,
  );
  for (const [i, step] of todo.entries()) {
    const [, verb, rest] = step.match(/^(\w+)\s*(.*)$/s) ?? [];
    const notes = [];
    const from = await page.run(() => scrollY);
    const find = async (text, field) => {
      const at = await page.run(named, text, field);
      if (!at) notes.push(`There's no “${text}” to see`);
      if (at?.far) notes.push(`They had to scroll to “${text}”`);
      if (at?.over) notes.push(`“${at.over}” lies over “${text}”`);
      return at;
    };
    page.doing(step);
    if (verb === "press" || verb === "tap" || verb === "click") {
      const at = await find(rest);
      if (at) {
        await finger("down", at.x, at.y);
        await wait(60);
        await finger("up", at.x, at.y);
      }
    } else if (verb === "type") {
      const [, label, text] = rest.match(/^(.*?):\s*(.*)$/s) ?? [, null, rest];
      if (label === null || (await find(label, true)))
        await page.cdp("Input.insertText", { text });
    } else if (verb === "key") {
      const parts = rest.split("+");
      const key = parts.pop() || "+";
      const mods = { alt: 1, ctrl: 2, control: 2, meta: 4, cmd: 4, shift: 8 };
      const flags = parts.reduce((n, p) => n | (mods[p.toLowerCase()] ?? 0), 0);
      const codes = {
        Enter: 13,
        Tab: 9,
        Escape: 27,
        Space: 32,
        Backspace: 8,
        Delete: 46,
        ArrowLeft: 37,
        ArrowUp: 38,
        ArrowRight: 39,
        ArrowDown: 40,
        Home: 36,
        End: 35,
      };
      const text = { Enter: "\r", Space: " " }[key];
      for (const type of ["keyDown", "keyUp"])
        await page.cdp("Input.dispatchKeyEvent", {
          type,
          key: key === "Space" ? " " : key,
          code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
          windowsVirtualKeyCode: codes[key] ?? key.toUpperCase().charCodeAt(0),
          modifiers: flags,
          ...(type === "keyDown" && !flags
            ? { text: text ?? (key.length === 1 ? key : undefined) }
            : {}),
        });
    } else if (verb === "drag") {
      const [, what, to, dx, dy] =
        rest.match(/^(.*?)\s+(?:to\s+(.+)|by\s+(-?\d+)\s*,\s*(-?\d+))$/) ?? [];
      const at = what && (await find(what));
      const goal =
        at &&
        (to ? await find(to) : { x: at.x + Number(dx), y: at.y + Number(dy) });
      if (goal) {
        await finger("down", at.x, at.y);
        await wait(80);
        for (let k = 1; k <= 16; k++) {
          await finger(
            "move",
            at.x + ((goal.x - at.x) * k) / 16,
            at.y + ((goal.y - at.y) * k) / 16,
          );
          await wait(20);
        }
        await wait(120);
        await finger("up", goal.x, goal.y);
      }
    } else if (verb === "scroll")
      await page.run(
        (n) => scrollBy({ top: n, behavior: "instant" }),
        Number(rest) || 400,
      );
    else if (verb === "reload") await page.load();
    else if (verb === "wait") await wait(Math.min(5000, Number(rest) || 1000));
    else if (verb === "picture") {
      const file = `visit-${++shots}.png`;
      await page.picture(file);
      notes.push(join(pictures, file));
    } else
      notes.push(
        "No such step. There's press, type, key, drag, scroll, reload, wait and picture",
      );
    await wait(600);
    const after = (await page.run(reading)) ?? [];
    const count = (list, text) => list.filter((l) => l[0] === text).length;
    const only = (a, b) =>
      a.filter(
        (l, k) =>
          count(a.slice(0, k + 1), l[0]) > count(b, l[0]) &&
          count(a, l[0]) > count(b, l[0]),
      );
    const fresh = only(after, before);
    const gone = only(before, after);
    const now = await page.run(() => [
      scrollY,
      document.activeElement && document.activeElement !== document.body
        ? (
            document.activeElement.ariaLabel ||
            document.activeElement.labels?.[0]?.textContent ||
            document.activeElement.innerText ||
            document.activeElement.tagName
          )
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 40)
        : "",
    ]);
    console.log(`${i + 1}. ${step}`);
    for (const n of notes) console.log(`   ! ${n}`);
    for (const [text] of gone.slice(0, 12)) console.log(`   - ${text}`);
    for (const [text, there] of fresh.slice(0, 24))
      console.log(`   + ${text}${there ? "" : "   (off the screen)"}`);
    if (!fresh.length && !gone.length && !notes.length)
      console.log("   No text changed");
    if (now && Math.abs(now[0] - from) > 4)
      console.log(`   The page went from ${from} to ${now[0]}px`);
    if (now?.[1]) console.log(`   The focus is on “${now[1]}”`);
    before = after;
  }
  for (const [, what] of found) console.log(`! ${what}`);
  await page.close();
}

/* ----------------------------- In the page ------------------------------ */

function probe(phone) {
  const out = [];
  const name = (el) => {
    const text = (
      el.getAttribute("aria-label") ||
      el.textContent.trim().replace(/\s+/g, " ") ||
      el.getAttribute("placeholder") ||
      ""
    ).slice(0, 40);
    const tag = `${el.localName}${el.id ? `#${el.id}` : typeof el.className === "string" && el.className ? `.${el.className.trim().split(/\s+/)[0]}` : ""}`;
    return text ? `${tag} “${text}”` : tag;
  };
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    return (
      r.width > 1 &&
      r.height > 1 &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      !el.closest("[inert]")
    );
  };
  const all = [...document.querySelectorAll("body *")].filter(seen);

  /* Wider than the screen, which makes a phone zoom out. */
  const wide = document.documentElement.scrollWidth;
  const clipped = (el) => {
    for (
      let n = el.parentElement;
      n && n !== document.body;
      n = n.parentElement
    )
      if (getComputedStyle(n).overflowX !== "visible") return true;
    return false;
  };
  if (Math.max(wide, phone ? innerWidth : 0) > screenWidth() + 1) {
    const who = all
      .filter(
        (el) =>
          el.getBoundingClientRect().right > screenWidth() + 1 && !clipped(el),
      )
      .slice(0, 3)
      .map(name);
    out.push(
      `The page is ${Math.max(wide, innerWidth)}px wide on a ${screenWidth()}px screen${who.length ? `: ${who.join(", ")}` : ""}`,
    );
  }
  function screenWidth() {
    return window.__width;
  }

  /* Text you can't read. */
  const pen = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  pen.canvas.width = pen.canvas.height = 1;
  const rgba = (color) => {
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = color;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const light = ([r, g, b]) => {
    const f = (n) =>
      (n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const over = (top, under) =>
    [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const behind = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== "none") return null; // look at the picture
      if (
        n !== el &&
        ["absolute", "fixed"].includes(s.position) &&
        rgba(s.backgroundColor)[3] === 0
      )
        return null;
      const c = rgba(s.backgroundColor);
      layers.push(c);
      if (c[3] === 1) break;
    }
    return layers
      .reverse()
      .reduce((under, c) => over(c, under), [255, 255, 255, 1]);
  };
  for (const el of all) {
    const own = [...el.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent.trim(),
    );
    if (!own || el.closest("svg, [aria-disabled=true], :disabled")) continue;
    if (
      el.getBoundingClientRect().width < 4 ||
      getComputedStyle(el).clipPath !== "none"
    )
      continue; // for screen readers
    const s = getComputedStyle(el);
    const back = behind(el);
    if (!back) continue;
    const text = over(rgba(s.color), back);
    const [a, b] = [light(text), light(back)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const size = parseFloat(s.fontSize);
    const big = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (big ? 3 : 4.5) - 0.02)
      out.push(`Hard to read, ${ratio.toFixed(1)} to 1: ${name(el)}`);
  }

  /* Text that's cut off. */
  for (const el of all) {
    const s = getComputedStyle(el);
    const own = [...el.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent.trim(),
    );
    if (!own || el.matches("input, textarea, select, .sr-only")) continue;
    // A name can end in dots. A time or a price without its end is a different one.
    if (
      s.textOverflow === "ellipsis" &&
      s.overflowX !== "visible" &&
      el.clientWidth >= 4 &&
      el.scrollWidth > el.clientWidth + 1 &&
      /\d[:.,]\d\d\s*([ap]\.?m\.?)?\s*$/i.test(el.textContent)
    )
      out.push(
        `A time or a price ends in “…”. Let it go on two lines, or show less of it: ${name(el)}`,
      );
    if (
      el.clientWidth < 4 ||
      s.textOverflow === "ellipsis" ||
      s.webkitLineClamp !== "none"
    )
      continue;
    if (/hidden|clip/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1)
      out.push(`Text is cut off at the side: ${name(el)}`);
    else if (
      /hidden|clip/.test(s.overflowY) &&
      el.scrollHeight > el.clientHeight + 3
    )
      out.push(`Text is cut off at the bottom: ${name(el)}`);
  }
  /* Half of it is outside a box that hides the rest, and nothing scrolls there. */
  for (const el of all) {
    const own = [...el.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent.trim(),
    );
    if (!own && !el.matches("button, input, select, textarea")) continue;
    const r = el.getBoundingClientRect();
    for (let n = el.parentElement; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (/auto|scroll/.test(s.overflowX)) break;
      if (!/hidden|clip/.test(s.overflowX)) continue;
      const b = n.getBoundingClientRect();
      if (
        b.width > 40 &&
        r.left < b.right - 4 &&
        r.right > Math.min(b.right, screenWidth()) + 4
      )
        out.push(`Sticks out at the right and is cut off: ${name(el)}`);
      break;
    }
  }
  /* A short word or a price in two pieces: "Rem-ove", "$4 62". */
  for (const el of all) {
    if (el.closest("svg, pre, code") || getComputedStyle(el).hyphens === "auto")
      continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      for (const word of n.textContent.matchAll(/[^\s\-–—/]+/g)) {
        if (word[0].length < 2 || word[0].length > 10) continue;
        const range = document.createRange();
        range.setStart(n, word.index);
        range.setEnd(n, word.index + word[0].length);
        const tops = [...range.getClientRects()].map((r) => Math.round(r.top));
        if (new Set(tops).size > 1) {
          out.push(
            `“${word[0]}” breaks in the middle. Give it white-space: nowrap and flex: none, or put the row on two lines: ${name(el)}`,
          );
          break;
        }
      }
    }
  }
  /* What's in a field doesn't fit in it. */
  for (const el of all) {
    if (
      !el.matches(
        "select, input:not([type])" +
          ["text", "search", "email", "tel", "number", "date", "url"]
            .map((t) => `, input[type=${t}]`)
            .join(""),
      )
    )
      continue;
    const s = getComputedStyle(el);
    const text =
      el.localName === "select"
        ? el.selectedOptions[0]?.textContent.trim()
        : el.type === "date"
          ? ""
          : el.value || el.placeholder;
    const short = el.type === "date" && el.clientWidth < 128;
    if (short)
      out.push(`The date doesn't fit in its field, give it 140px: ${name(el)}`);
    const dots = s.textOverflow === "ellipsis" && !el.value;
    if (!text || el.readOnly || (dots && el.clientWidth > 150)) continue;
    pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const room =
      el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (pen.measureText(text).width > room + 3)
      out.push(
        `“${text.slice(0, 40)}” doesn't fit in its ${el.localName === "select" ? "select" : "field"}: ${name(el)}`,
      );
  }
  /* Links to nowhere. */
  for (const a of all.filter((el) => el.matches("a[href]"))) {
    const href = a.getAttribute("href");
    const brand = a === a.closest("header, nav, footer")?.querySelector("a");
    const words = a.textContent.trim();
    if (/^#(top)?$/.test(href) && !brand && !/\b(top|up|home)\b/i.test(words))
      out.push(`${name(a)} only goes to the top. Build it, or leave it out`);
    else if (
      location.protocol === "file:" &&
      !/^(#|\w[\w+.-]*:|\/\/)/.test(href)
    )
      out.push(
        `${name(a)} goes to “${href}”, and that page isn't there. Build it here, or leave it out`,
      );
  }
  for (const img of all.filter((el) => el.localName === "img"))
    if (img.complete && !img.naturalWidth)
      out.push(`Picture didn't load: ${name(img)}`);

  /* A file field that's hidden, with only its label to click. */
  for (const f of document.querySelectorAll("input[type=file]"))
    if (
      !f.checkVisibility({ visibilityProperty: true }) &&
      [...(f.labels ?? [])].some(
        (n) => seen(n) && n.tabIndex < 0 && !n.querySelector("button"),
      )
    )
      out.push(
        `The keyboard can't reach “${f.labels[0].textContent.trim().slice(0, 40)}”. Hide the field with opacity: 0 and not display: none, or use a button that calls input.click()`,
      );

  /* Things to press. */
  const press =
    "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=slider], [role=tab], [role=menuitem], [role=switch]";
  for (const el of all.filter((n) => n.matches(press))) {
    const r = el.getBoundingClientRect();
    const labelled =
      el.getAttribute("aria-label") ||
      el.getAttribute("aria-labelledby") ||
      el.getAttribute("title") ||
      el.textContent.trim() ||
      el.labels?.length ||
      el.querySelector("img[alt]:not([alt=''])") ||
      (["submit", "button"].includes(el.type) && el.value);
    if (!labelled) out.push(`No name for screen readers: ${name(el)}`);
    if (phone) {
      const inText =
        el.localName === "a" && getComputedStyle(el).display === "inline";
      const small = r.height < 36 || r.width < 28;
      const label = el.closest("label") ?? el.labels?.[0];
      const l = label?.getBoundingClientRect();
      const more =
        getComputedStyle(el, "::after").position === "absolute" ||
        getComputedStyle(el, "::before").position === "absolute";
      if (small && !inText && !more && !(l && l.height >= 36))
        out.push(
          `Small for a finger, ${Math.round(r.width)}×${Math.round(r.height)}: ${name(el)}`,
        );
      if (
        el.matches(
          "input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=color]), select, textarea",
        ) &&
        parseFloat(getComputedStyle(el).fontSize) < 16
      )
        out.push(`An iPhone zooms in on it, text under 16px: ${name(el)}`);
    }
  }
  /* Closed, but still there. */
  for (const el of document.querySelectorAll("[popover], dialog"))
    if (
      !el.matches(":popover-open, [open]") &&
      getComputedStyle(el).display !== "none" &&
      getComputedStyle(el).pointerEvents !== "none"
    )
      out.push(
        `${name(el)} is closed but still catches clicks: your CSS gives it a display. Put that on :popover-open or [open]`,
      );
  /* Something lying over a control. */
  for (const el of all.filter((n) =>
    n.matches("button, a[href], input, select"),
  )) {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (
      x < 0 ||
      y < 0 ||
      x > innerWidth ||
      y > innerHeight ||
      getComputedStyle(el).pointerEvents === "none"
    )
      continue;
    const top = document.elementFromPoint(x, y);
    if (
      top &&
      !el.contains(top) &&
      !top.contains(el) &&
      !top.closest("label")?.contains(el) &&
      !top.closest("dialog, [popover]") &&
      // A pile of cards is meant to be one.
      !(
        getComputedStyle(el).position === "absolute" &&
        el.parentElement.contains(top) &&
        top.closest("button, a")?.parentElement === el.parentElement
      )
    )
      out.push(`${name(el)} is covered by ${name(top)}`);
  }
  if (phone && !document.querySelector('meta[name="viewport"]'))
    out.push(
      'No <meta name="viewport" content="width=device-width, initial-scale=1">: a phone shows it tiny',
    );
  return [...new Set(out)].slice(0, 25);
}

/** Everything to press or drag, with where it is. */
function things(kind) {
  const list = [
    ...document.querySelectorAll(
      kind === "press"
        ? "button, summary, [role=button], [role=tab], [role=switch], a[href^='#']"
        : "body *",
    ),
  ];
  return list
    .filter((el) => {
      if (
        !el.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }) ||
        el.closest("[inert]")
      )
        return false;
      if (kind === "press") return true;
      const s = getComputedStyle(el);
      const on =
        /grab|resize|crosshair/.test(s.cursor) || el.matches("[role=slider]");
      const up =
        el.parentElement &&
        /grab|resize|crosshair/.test(getComputedStyle(el.parentElement).cursor);
      return on && !up;
    })
    .map((el) => {
      el.dataset.look ??= Math.random().toString(36).slice(2);
      return {
        id: el.dataset.look,
        // Goes sideways over all of what it's in.
        slides:
          el.matches("[role=slider]:not([aria-orientation=vertical])") &&
          el.parentElement.offsetWidth > el.parentElement.offsetHeight * 2,
        name: (
          el.getAttribute("aria-label") ||
          el.textContent.trim().replace(/\s+/g, " ") ||
          el.className ||
          el.localName
        )
          .toString()
          .slice(0, 40),
      };
    });
}
function spot(id) {
  const el = document.querySelector(`[data-look="${id}"]`);
  if (!el?.isConnected || !el.checkVisibility({ visibilityProperty: true }))
    return null;
  el.scrollIntoView({ block: "center", behavior: "instant" });
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const top = document.elementFromPoint(x, y);
  return top && (el.contains(top) || top.contains(el)) ? { x, y } : null;
}
function focused() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const s = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const on = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
  // Something around it or inside it may show it instead.
  let near = false;
  for (let n = el.parentElement, i = 0; n && i < 3; n = n.parentElement, i++) {
    near ||=
      n.matches(":focus-within") && getComputedStyle(n).outlineStyle !== "none";
    near ||= getComputedStyle(n, "::before").outlineStyle !== "none";
  }
  const next =
    el.nextElementSibling &&
    getComputedStyle(el.nextElementSibling).outlineStyle !== "none";
  const inside = ["::before", "::after"].some(
    (p) => getComputedStyle(el, p).outlineStyle !== "none",
  );
  el.dataset.tabbed = "";
  // Is something that floats lying over it?
  const over = document.elementFromPoint(
    r.left + r.width / 2,
    r.top + r.height / 2,
  );
  let lid = null;
  for (let n = over; n && !n.contains(el); n = n.parentElement)
    if (/fixed|sticky/.test(getComputedStyle(n).position)) lid = n;
  return {
    name: `${el.localName} “${(el.getAttribute("aria-label") || el.textContent.trim().replace(/\s+/g, " ")).slice(0, 40)}”`,
    under: lid
      ? `${lid.localName}${lid.id ? `#${lid.id}` : lid.classList[0] ? `.${lid.classList[0]}` : ""}`
      : null,
    shows: on || near || next || inside || s.boxShadow !== "none",
    there:
      r.width > 0 &&
      r.height > 0 &&
      el.checkVisibility({ visibilityProperty: true }),
  };
}

/** What can be read on the page, without what's hidden. */
function words() {
  return document.body.innerText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
/** Writes down which texts change from now on, to ask later where they are. */
function listen() {
  window.__texts = new Set();
  new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target.nodeType === 3 ? m.target.parentElement : m.target;
      if (el?.textContent.trim() && !el.closest("[data-look]"))
        window.__texts.add(el);
    }
  }).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
  });
}
/** The text that changed, if all of it is somewhere you can't see. */
function unseen() {
  const all = [...window.__texts].filter((el) => {
    const r = el.getBoundingClientRect();
    return (
      el.isConnected &&
      r.width > 4 &&
      r.height > 4 &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    );
  });
  const there = all.some((el) => {
    const r = el.getBoundingClientRect();
    return r.top < innerHeight - 8 && r.bottom > 8;
  });
  return all.length && !there
    ? all[0].textContent.trim().replace(/\s+/g, " ").slice(0, 50)
    : null;
}
/** The button that already does it, if that's what has the focus in an open dialog. */
function hasty() {
  const el = document.activeElement;
  const dialog = el?.closest("dialog:modal");
  if (!dialog || el.localName !== "button" || el.ariaLabel) return null;
  const text = el.textContent.trim();
  const all = [...dialog.querySelectorAll("button")].filter((b) =>
    b.checkVisibility({ visibilityProperty: true }),
  );
  if (/\b(close|cancel|back|keep|no|not|never|done|ok|okay)\b/i.test(text))
    return null;
  return all.length < 4 && !dialog.querySelector("input, select, textarea")
    ? text.slice(0, 40)
    : null;
}
/** Goes to every section that's linked to, and looks if its heading can be read there. */
async function jumps() {
  const seen = new Set();
  for (const a of document.querySelectorAll('a[href^="#"]')) {
    const id = decodeURIComponent(a.hash.slice(1));
    const target = id && document.getElementById(id);
    if (/^(top|main|content)/i.test(id)) continue;
    if (!target?.checkVisibility() || seen.has(id) || seen.size === 6) continue;
    seen.add(id);
    const head = /^H[1-6]$/.test(target.tagName)
      ? target
      : target.querySelector("h1, h2, h3, h4");
    if (!head?.checkVisibility()) continue;
    target.scrollIntoView({ behavior: "instant" });
    await new Promise((r) => setTimeout(r, 60));
    const r = head.getBoundingClientRect();
    if (r.top > innerHeight) continue;
    const top = document.elementFromPoint(
      r.left + Math.min(12, r.width / 2),
      r.top + 5,
    );
    let lid = null;
    for (let n = top; n; n = n.parentElement)
      if (/fixed|sticky/.test(getComputedStyle(n).position)) lid = n;
    if (r.top < 0 || (lid && !lid.contains(head))) {
      scrollTo({ top: 0, behavior: "instant" });
      return `#${id} ends up with “${head.textContent.trim().slice(0, 40)}” behind the bar at the top. Give the sections a scroll-margin-top as high as that bar`;
    }
  }
  scrollTo({ top: 0, behavior: "instant" });
  return null;
}
/** How far down the page the place of something is. Being dragged doesn't change that. */
function place(id) {
  let el = document.querySelector(`[data-look="${id}"]`)?.parentElement;
  if (!el?.checkVisibility() || el.offsetWidth < 120) return null;
  let top = 0;
  for (; el; el = el.offsetParent) {
    if (getComputedStyle(el).position === "fixed") return null;
    top += el.offsetTop;
  }
  return top;
}
/** Where something is, what it is, and how much of it is on the screen. */
function state(id) {
  const el = document.querySelector(`[data-look="${id}"]`);
  if (!el?.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    return null;
  const r = el.getBoundingClientRect();
  // What's left of it in the window, and in everything around it that cuts it off.
  const box = { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement)
    if (getComputedStyle(n).overflow !== "visible") {
      const b = n.getBoundingClientRect();
      box.top = Math.max(box.top, b.top);
      box.left = Math.max(box.left, b.left);
      box.right = Math.min(box.right, b.right);
      box.bottom = Math.min(box.bottom, b.bottom);
    }
  const w = Math.min(r.right, box.right) - Math.max(r.left, box.left);
  const h = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
  const slider = el.matches("[role=slider]")
    ? el
    : el.querySelector("[role=slider]");
  return {
    small: r.width < innerWidth * 0.6 && r.height < innerHeight * 0.6,
    seen: (Math.max(0, w) * Math.max(0, h)) / (r.width * r.height),
    draws:
      getComputedStyle(el).cursor === "crosshair" ||
      el.matches("canvas") ||
      !!el.querySelector("canvas"),
    track: el.matches("[role=slider]") && Math.max(r.width, r.height) > 90,
    focusable: el.tabIndex >= 0,
    inside: !!el.querySelector("button, input, a[href], [tabindex='0']"),
    slider: slider
      ? [
          "aria-valuenow",
          "aria-valuemin",
          "aria-valuemax",
          "aria-valuetext",
        ].map((a) => slider.getAttribute(a))
      : null,
  };
}

/* ------------------------------ The visit ------------------------------- */

/**
 * What people do with something they can drag, with a finger: take it back to
 * where it was, let go at the edge of the screen, and use the keys.
 */
async function handle(page, name) {
  await page.load();
  const grabs = (await page.run(things, "drag")) ?? [];
  const touch = (type, x, y) =>
    page.cdp("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  const move = async (from, to, steps, ms) => {
    for (let k = 1; k <= steps; k++) {
      await touch(
        "touchMove",
        from.x + ((to.x - from.x) * k) / steps,
        from.y + ((to.y - from.y) * k) / steps,
      );
      await wait(ms / steps);
    }
  };
  const seen = new Set();
  let tried = 0;
  for (const { name: label } of grabs) {
    // Ten rows of the same kind are one thing to try.
    const like = label.replace(/\d+/g, "").slice(0, 12);
    if (seen.has(like) || tried === 4) continue;
    seen.add(like);
    await page.load();
    const again = async () =>
      ((await page.run(things, "drag")) ?? []).find((t) => t.name === label);
    const thing = await again();
    const at = thing && (await page.run(spot, thing.id));
    if (!at) continue;
    tried++;
    page.doing(`dragging “${label}” with a finger`);
    const first = await page.run(state, thing.id);
    if (!first) continue;

    if (first.draws) {
      const clip = {
        x: Math.max(0, at.x - 14),
        y: Math.max(0, at.y - 14),
        width: 28,
        height: 28,
        scale: 1,
      };
      const shot = async () =>
        (await page.cdp("Page.captureScreenshot", { format: "png", clip }))
          ?.data;
      /** Does a stroke leave something where it starts? */
      const stroke = async (steps, ms) => {
        await page.load();
        const blank = await shot();
        await touch("touchStart", at.x, at.y);
        await move(at, { x: at.x + 90, y: at.y - 60 }, steps, ms);
        await touch("touchEnd");
        await wait(500);
        return blank !== (await shot());
      };
      if ((await stroke(30, 900)) && !(await stroke(3, 60)))
        say(
          name,
          `A quick stroke on “${label}” leaves nothing where it began. Draw from the point of pointerdown, and use getCoalescedEvents()`,
        );
      continue;
    }

    // A text above it that gets a second line pushes it away from the finger.
    const stood = await page.run(place, thing.id);
    let jumped = false;
    const jumps = async (when) => {
      const now = await page.run(place, thing.id);
      if (jumped || stood === null || now === null) return;
      const by = Math.round(now - stood);
      if (Math.abs(by) < 5 || Math.abs(by) > 120) return;
      jumped = true;
      say(
        name,
        `“${label}” and what's around it move ${Math.abs(by)}px ${by > 0 ? "down" : "up"} ${when}, because something above got ${by > 0 ? "taller" : "shorter"}. Give that a min-height for its longest text, or put it below`,
      );
    };
    if (stood !== null) {
      await touch("touchStart", at.x, at.y);
      await wait(60);
      await touch("touchEnd");
      await wait(700);
      await jumps("when you tap it");
      await page.load();
      if (!(await again())) continue;
    }

    // There and back, as when you change your mind. A clock changes anyway.
    const before = await page.run(words);
    await wait(700);
    const idle = await page.run(words);
    await page.run(listen);
    const away = thing.slides
      ? { x: at.x + (at.x > 195 ? -110 : 110), y: at.y }
      : {
          x: at.x + (at.x > 195 ? -80 : 80),
          y: at.y + (at.y > 390 ? -90 : 90),
        };
    await touch("touchStart", at.x, at.y);
    await move(at, away, 10, 200);
    await wait(120);
    await jumps("while you drag it");
    const far = await page.run(unseen);
    if (far)
      say(
        name,
        `What changes while you drag “${label}” is off the screen: “${far}”. Put the two where you see them together`,
      );
    await move(away, at, 10, 250);
    await wait(150);
    await touch("touchEnd");
    await wait(900);
    const after = await page.run(words);
    const settled = before && idle && before.join() === idle.join();
    // Pressing a long track goes to that point.
    if (settled && after && !first.track) {
      // The same line with another number in it. A hint may change.
      const like = (line) => line.replace(/[\d.,]+/g, "#");
      const old = before.find(
        (line) =>
          /\d/.test(line) &&
          !after.includes(line) &&
          after.some((l) => like(l) === like(line) && !before.includes(l)),
      );
      if (old)
        say(
          name,
          `Drag “${label}” away and back to where it was, and “${old.slice(0, 40)}” is now “${after.find((l) => like(l) === like(old) && !before.includes(l)).slice(0, 40)}”. Changing your mind should change nothing`,
        );
    }

    // Let go at the edges.
    for (const side of ["left", "right", "top", "bottom", "corner"]) {
      const now = await page.run(state, thing.id);
      const from = now && (await page.run(spot, thing.id));
      if (!from || !now.small || now.seen < 0.98) break;
      const to = {
        left: { x: 2, y: from.y },
        right: { x: 388, y: from.y },
        top: { x: from.x, y: 2 },
        bottom: { x: from.x, y: 778 },
        corner: { x: 2, y: 2 },
      }[side];
      await touch("touchStart", from.x, from.y);
      await move(from, to, 12, 220);
      await wait(80);
      await touch("touchEnd");
      await wait(900);
      const then = await page.run(state, thing.id);
      if (then && then.seen < 0.7) {
        say(
          name,
          `“${label}” ends up partly cut off when you let go at the ${side === "corner" ? side : `${side} edge`}. Keep all of it inside`,
        );
        break;
      }
    }

    // The keys.
    await page.load();
    const same = await again();
    if (!same) continue;
    if (!first.focusable) {
      if (!first.inside)
        say(
          name,
          `Tab doesn't go to “${label}”, which can be dragged. Is there a button or a field that does the same? If not, make it focusable and let the arrow keys move it`,
        );
      continue;
    }
    if (!first.slider) {
      await page.run((id) => {
        document.querySelector(`[data-look="${id}"]`).focus();
        window.__keys = 0;
        new MutationObserver((list) => {
          for (const m of list)
            if (!/^data-(look|focus)/.test(m.attributeName)) window.__keys++;
        }).observe(document, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
      }, same.id);
      await wait(100);
      const idle = await page.run(() => window.__keys);
      if (idle) continue;
      for (const [key, code] of [
        ["ArrowRight", 39],
        ["ArrowDown", 40],
        ["Enter", 13],
        [" ", 32],
      ])
        await page.key(key, key === " " ? "Space" : key, code);
      await wait(400);
      if (!(await page.run(() => window.__keys)))
        say(
          name,
          `Tab goes to “${label}”, but the arrow keys, Enter and Space do nothing there`,
        );
      continue;
    }
    const press = async (key, code) => {
      await page.run((id) => {
        const el = document.querySelector(`[data-look="${id}"]`);
        (el.matches("[role=slider]")
          ? el
          : el.querySelector("[role=slider]")
        ).focus();
      }, same.id);
      await page.key(key, key, code);
      await wait(350);
      return (await page.run(state, same.id))?.slider?.join();
    };
    const low = await press("Home", 36);
    const more = await press("ArrowRight", 39);
    const less = await press("ArrowLeft", 37);
    const high = await press("End", 35);
    if (low === more && more === less)
      say(name, `“${label}” is a slider, but the arrow keys don't move it`);
    else if (low === high)
      say(name, `“${label}” is a slider, but Home and End don't move it`);
  }
}

const views = [
  ["computer", 1280, 800, false],
  ["phone", 390, 780, true],
  ["phone on its side", 780, 390, true],
  ["small phone", 320, 568, true],
];
async function visit([name, width, height, phone]) {
  const page = await open(name, width, height, phone);
  await page.run((w) => (window.__width = w), width);
  for (const what of (await page.run(probe, phone)) ?? []) say(name, what);
  await page.picture(`${name.replaceAll(" ", "-")}.png`);
  if (name !== "phone on its side") {
    const behind = await page.run(jumps);
    if (behind) say(name, behind);
  }
  if (name === "phone") {
    await page.run(() =>
      scrollTo({ top: innerHeight * 0.9, behavior: "instant" }),
    );
    await wait(200);
    if (await page.run(() => scrollY > 100))
      await page.picture("phone-further-down.png");
  }

  if (name === "computer") {
    /* Press everything, twice, and look at what opened. */
    const list = (await page.run(things, "press")) ?? [];
    let shots = 0;
    for (const thing of list.slice(0, 30)) {
      let at = await page.run(spot, thing.id);
      // What was open may still be on its way out.
      if (
        !at &&
        (await page.run(() => !!document.querySelector("dialog[open]")))
      ) {
        await wait(500);
        at = await page.run(spot, thing.id);
      }
      if (at === null || at === undefined) continue;
      page.doing(`pressing “${thing.name}”`);
      const click = async () => {
        for (const type of ["mousePressed", "mouseReleased"])
          await page.cdp("Input.dispatchMouseEvent", {
            type,
            ...at,
            button: "left",
            clickCount: 1,
          });
      };
      const before = await page.run(
        () => document.querySelectorAll("dialog[open], :popover-open").length,
      );
      await page.run((id) => {
        window.__changed = new Set();
        window.__from = scrollY;
        window.__watch?.disconnect();
        window.__watch = new MutationObserver((list) => {
          for (const m of list)
            if (m.attributeName !== "data-look") window.__changed.add(m.type);
        });
        window.__watch.observe(document, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        const el = document.querySelector(`[data-look="${id}"]`);
        // The one that's already on, or that leaves the page, is fine.
        window.__quiet =
          el.matches(
            ":disabled, [aria-disabled=true], [aria-pressed=true], [aria-selected=true], [aria-checked=true], [aria-current]:not([aria-current=false]), [download], [type=submit], label *, [href='#'], [href='#top']",
          ) ||
          /grab|resize/.test(getComputedStyle(el).cursor) || // for dragging
          !!document.querySelector("canvas, audio, video");
      }, thing.id);
      await click();
      await wait(320);
      const still = await page.run(
        () =>
          !window.__quiet &&
          !window.__changed?.size &&
          Math.abs(scrollY - window.__from) < 2,
      );
      if (still) say(name, `Nothing happens when you press “${thing.name}”`);
      const now = await page.run(
        () => document.querySelectorAll("dialog[open], :popover-open").length,
      );
      if (now > before && shots < 3) await page.picture(`open-${++shots}.png`);
      if (now > before) {
        for (const what of (await page.run(probe, false)) ?? [])
          say(`after “${thing.name}”`, what);
        const eager = await page.run(hasty);
        if (eager)
          say(
            `after “${thing.name}”`,
            `The focus starts on “${eager}”, so pressing Enter twice does it before anyone read what it says. Start on the heading: tabindex="-1" autofocus`,
          );
        // The same thing, open on a small phone.
        const size = async (w, h) => {
          await page.cdp("Emulation.setDeviceMetricsOverride", {
            width: w,
            height: h,
            deviceScaleFactor: 1,
            mobile: false,
          });
          await page.run((n) => (window.__width = n), w);
          await wait(250);
        };
        await size(320, 568);
        for (const what of (await page.run(probe, false)) ?? [])
          say(`after “${thing.name}” on a small phone`, what);
        if (shots <= 3) await page.picture(`open-${shots}-small-phone.png`);
        await size(width, height);
      }
      await page.key("Escape", "Escape", 27);
      await wait(120);
      await click();
      await wait(120);
      await page.key("Escape", "Escape", 27);
      await wait(200);
    }
    /* Drag what looks like it can be dragged. */
    await page.load();
    const grabs = (await page.run(things, "drag")) ?? [];
    for (const [i, thing] of grabs.slice(0, 8).entries()) {
      const at = await page.run(spot, thing.id);
      if (!at) continue;
      page.doing(`dragging “${thing.name}”`);
      const mouse = (type, dx, dy) =>
        page.cdp("Input.dispatchMouseEvent", {
          type,
          x: at.x + dx,
          y: at.y + dy,
          button: "left",
          buttons: 1,
          clickCount: 1,
        });
      await mouse("mousePressed", 0, 0);
      for (let k = 1; k <= 8; k++) {
        await mouse("mouseMoved", k * 9, i % 2 ? 0 : k * 9);
        await wait(16);
      }
      if (i === 0) await page.picture("while-dragging.png");
      if (thing.slides) {
        const where = () =>
          page.run((id) => {
            const el = document.querySelector(`[data-look="${id}"]`);
            const r = el.parentElement.getBoundingClientRect();
            return [el.getBoundingClientRect().top, r.left + 4, r.right - 4];
          }, thing.id);
        const start = await where();
        for (const side of [1, 2, 1]) {
          const now = await where();
          const far = Math.round(Math.abs(now[0] - start[0]));
          await mouse("mouseMoved", now[side] - at.x, 0);
          await wait(160);
          const then = await where();
          const by = Math.max(far, Math.round(Math.abs(then[0] - start[0])));
          if (by > 24) {
            say(
              name,
              `“${thing.name}” moves ${by}px up or down while it's dragged, away from the pointer. What's above it changes height: give that a fixed one, with its own scrolling`,
            );
            break;
          }
        }
      }
      await mouse("mouseReleased", 72, i % 2 ? 0 : 72);
      await wait(400);
      await page.run(() => 1);
      await page.key("Escape", "Escape", 27);
    }
    /* With less motion asked for, does it still move by itself? */
    await page.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await page.load();
    await wait(800);
    const look = async () =>
      (await page.cdp("Page.captureScreenshot", { format: "png" }))?.data;
    const read = () => page.run(words);
    const [one, said] = [await look(), await read()];
    await wait(700);
    const [other, says] = [await look(), await read()];
    if (one !== other && `${said}` === `${says}`)
      say(
        name,
        "Something moves by itself, also for people who asked for less motion. Stop it for them with prefers-reduced-motion",
      );
    await page.cdp("Emulation.setEmulatedMedia", { features: [] });
    /* Only the keyboard. */
    await page.load();
    page.doing("tabbing through it");
    for (let i = 0; i < 40; i++) {
      await page.key("Tab", "Tab", 9);
      const on = await page.run(focused);
      if (!on) break;
      if (!on.there)
        say(name, `Tab goes to something you can't see: ${on.name}`);
      else if (!on.shows) say(name, `No focus ring: ${on.name}`);
      else if (on.under)
        say(
          name,
          `Tab goes to ${on.name}, but ${on.under} lies over it. Give html a scroll-padding of its height, and the page that much room at the end`,
        );
    }
  }
  if (name === "phone") await handle(page, name);
  await page.close();
}

const steps = process.argv[process.argv.indexOf("--do") + 1];
if (process.argv.includes("--do")) {
  await act(
    (steps ?? "")
      .split(/[;\n]/)
      .map((s) => s.trim())
      .filter(Boolean),
    process.argv.includes("--wide"),
  );
  quit(0);
}
for (const view of views) {
  try {
    await visit(view);
  } catch (e) {
    say(view[0], e.message);
  }
}
report();
quit(0);

function report() {
  if (found.length) {
    console.log(`${found.length} to look at:\n`);
    for (const [where, what] of found) console.log(`- ${where}: ${what}`);
  } else console.log("Nothing went wrong.");
  console.log(`\nNow open the pictures and judge them yourself, phone first:`);
  for (const file of [
    "phone",
    "phone-further-down",
    "computer",
    "phone-on-its-side",
    "while-dragging",
    "open-1",
    "open-2",
    "open-3",
  ])
    if (saved.has(`${file}.png`)) console.log(join(pictures, `${file}.png`));
}
