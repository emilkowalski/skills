// Blind side-by-side review of the cases tagged `taste`.
//
// Runs those cases with and without the plugin through `claude plugin eval`
// (so both runs are isolated and use your normal login), pulls the CSS each
// run wrote out of its transcript, and builds a page where you compare the
// two live, unlabelled, and vote. The page reveals which side had the skills
// only after you vote.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { ROOT, EVALS_DIR, parseFrontmatter } from "./lib.mjs";

export function taste({ runs = 2, model, extraArgs = [] } = {}) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outDir = join(EVALS_DIR, "taste-results", stamp);
  mkdirSync(outDir, { recursive: true });
  const jsonPath = join(outDir, "eval.json");

  const args = [
    "plugin", "eval", ROOT,
    "--tag", "taste",
    "--keep-temp", "--trust-plugin", "--no-publish",
    "--runs", String(runs),
    "--concurrency", "4",
    "--json", jsonPath,
    ...(model ? ["--model", model] : []),
    ...extraArgs,
  ];
  console.log(`claude ${args.join(" ")}\n`);
  spawnSync("claude", args, { stdio: ["inherit", "inherit", "inherit"] });
  if (!existsSync(jsonPath)) {
    console.error("The eval run didn't write results; nothing to review.");
    process.exit(1);
  }

  const result = JSON.parse(readFileSync(jsonPath, "utf8"));
  const cases = indexCases();
  const pairs = [];
  const keptDirs = new Set();

  for (const evalCase of result.cases) {
    const source = cases[evalCase.name];
    if (!source) continue;
    const withRuns = (evalCase.arms.with ?? []).map((run) => harvest(run, keptDirs));
    const withoutRuns = (evalCase.arms.without ?? []).map((run) => harvest(run, keptDirs));
    const count = Math.min(withRuns.length, withoutRuns.length);
    for (let i = 0; i < count; i++) {
      const id = `${evalCase.name}#${i + 1}`;
      pairs.push({
        id,
        caseName: evalCase.name,
        request: source.request,
        html: source.html,
        // Seeded by id so the sides stay put when you reload the page.
        withSkillOnLeft: hash(`${stamp}:${id}`) % 2 === 0,
        withSkill: withRuns[i],
        withoutSkill: withoutRuns[i],
      });
    }
  }

  for (const dir of keptDirs) cleanKept(dir);

  const data = { stamp, model: model ?? "default", pairs };
  writeFileSync(join(outDir, "pairs.json"), JSON.stringify(data, null, 2));
  const page = join(outDir, "review.html");
  writeFileSync(page, renderPage(data));
  console.log(`\n${pairs.length} pairs → ${relative(process.cwd(), page)}`);
  if (process.platform === "darwin" && !process.env.NO_OPEN) spawnSync("open", [page]);
}

// name → { request, html } for every case tagged `taste`.
function indexCases() {
  const found = {};
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || /results$/.test(entry.name)) continue;
      const caseDir = join(dir, entry.name);
      const promptFile = join(caseDir, "prompt.md");
      if (!existsSync(promptFile)) {
        walk(caseDir);
        continue;
      }
      const { data, body } = parseFrontmatter(readFileSync(promptFile, "utf8"));
      if (!/\btaste\b/.test(data?.tags ?? "")) continue;
      const html = codeBlock(body, "html");
      if (!html) continue;
      const name = data.name ?? entry.name;
      found[name] = {
        html,
        request: body.split("```")[0].trim(),
      };
    }
  };
  walk(EVALS_DIR);
  return found;
}

function harvest(run, keptDirs) {
  if (!run?.tracePath) return { css: "", reply: run?.error ?? "(no trace)", score: run?.score ?? 0 };
  keptDirs.add(dirname(dirname(run.tracePath)));
  let reply = "";
  try {
    for (const line of readFileSync(run.tracePath, "utf8").split("\n")) {
      if (!line.includes('"type":"result"')) continue;
      const event = JSON.parse(line);
      if (event.type === "result" && typeof event.result === "string") reply = event.result;
    }
  } catch {
    reply = "(couldn't read the transcript)";
  }
  return { css: codeBlock(reply, "css") ?? "", reply, score: run.score };
}

function codeBlock(text, lang) {
  const blocks = [...text.matchAll(new RegExp("```" + lang + "\\s*\\n([\\s\\S]*?)```", "g"))];
  if (!blocks.length) return null;
  // The longest block is the complete stylesheet; shorter ones are usually snippets.
  return blocks.map((match) => match[1]).sort((a, b) => b.length - a.length)[0].trim();
}

// `--keep-temp` leaves each run's sandbox read-only, with the plugin's writes
// sealed at mode 000. Unseal and remove it once the transcript is copied.
function cleanKept(dir) {
  if (!/\/e-[\w-]+$/.test(dir)) return;
  spawnSync("chmod", ["-R", "u+rwx", dir]);
  rmSync(dir, { recursive: true, force: true });
}

function hash(text) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}

function renderPage(data) {
  const template = readFileSync(join(dirname(new URL(import.meta.url).pathname), "taste-review.html"), "utf8");
  // Escape `<` so CSS or replies can't close the script tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return template.replace("/*__DATA__*/null", () => json);
}
