#!/usr/bin/env node
/**
 * Puts the tested files into a page, unchanged, so you don't have to type them.
 * Write one line in the <head>, before your own <style>:
 *
 *   <!-- paste: base.css deck.js popups.js -->
 *
 * and run: node paste.mjs index.html
 *
 * It adds everything those need as well (deck.js brings drag.js, spring.js and
 * deck.css), once and in the right order. Your own code goes in a <script
 * type="module"> at the end of the body, which can call all of it.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const folders = [here, join(here, "../../gestures/code")];
const page = process.argv[2];
if (!page || !existsSync(page)) {
  console.log("node paste.mjs <page.html>");
  process.exit(1);
}
const find = (name) =>
  folders.map((f) => join(f, name)).find((path) => existsSync(path));
const before = readFileSync(page, "utf8");
const list = []; // what goes in, in order
const unknown = [];

/** A file, after everything its first comment says it needs. */
function add(name) {
  const mark = name.endsWith(".css") ? `/* ${name} */` : `// ${name}\n`;
  if (list.includes(name) || before.includes(mark)) return;
  const path = /\.(js|css)$/.test(name) && find(name);
  if (!path) return void unknown.push(name);
  if (name.endsWith(".js")) {
    const top = readFileSync(path, "utf8").split("*/")[0];
    const needs = top
      .replace(/\s*\n \*\s*/g, " ")
      .match(/Needs (.*?\.(?:js|css))\.(?:\s|$)/)?.[1];
    for (const other of needs?.match(/[\w-]+\.(?:js|css)/g) ?? []) add(other);
    const style = name.replace(/js$/, "css");
    if (find(style)) add(style);
  }
  list.push(name);
}

let first = true;
const markers = /<!--\s*paste:\s*([\s\S]*?)-->/g;
for (const [, names] of before.matchAll(markers))
  for (const name of names.trim().split(/[\s,]+/)) add(name);
const code = (name) => readFileSync(find(name), "utf8").trim();
const styles = list.filter((n) => n.endsWith(".css"));
const scripts = list.filter((n) => n.endsWith(".js"));
const block = [
  ...styles.map((n) => `<style>/* ${n} */\n${code(n)}\n</style>`),
  ...scripts.map(
    (n) =>
      `<script>// ${n}\n${code(n).replaceAll("</script", "<\\/script")}\n</script>`,
  ),
].join("\n");
writeFileSync(
  page,
  before.replace(markers, () => {
    const out = first ? block : "";
    first = false;
    return out;
  }),
);
console.log(
  list.length
    ? `Pasted ${[...styles, ...scripts].join(", ")}`
    : "Nothing to paste.",
);
if (unknown.length) console.log(`No such file: ${unknown.join(", ")}`);
