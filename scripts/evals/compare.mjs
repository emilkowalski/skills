// Old skills vs new skills on the same eval cases.
//
// Checks out <ref> (usually `main`) in a temporary worktree, copies the
// current evals/ into it so both sides run identical cases, runs the suite
// against each version of the plugin, and prints the score change per case
// next to the change in skill size. This is the check for a rewrite: the new
// version should score at least as well while costing fewer tokens.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, cpSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ROOT, EVALS_DIR, loadSkills } from "./lib.mjs";

export function compare(ref, evalArgs) {
  if (!ref) {
    console.error("Usage: node scripts/evals.mjs compare <git-ref> [-- extra claude plugin eval args]");
    process.exit(1);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outDir = join(EVALS_DIR, "results", `compare-${stamp}`);
  mkdirSync(outDir, { recursive: true });

  const worktree = join(mkdtempSync(join(tmpdir(), "skills-compare-")), "base");
  git(["worktree", "add", "--detach", worktree, ref]);
  try {
    rmSync(join(worktree, "evals"), { recursive: true, force: true });
    cpSync(EVALS_DIR, join(worktree, "evals"), {
      recursive: true,
      filter: (src) => !/\/(results|taste-results)(\/|$)/.test(src),
    });

    const basePath = join(outDir, "base.json");
    const headPath = join(outDir, "head.json");
    console.log(`\n── ${ref} ──`);
    runEval(worktree, basePath, evalArgs);
    console.log("\n── working tree ──");
    runEval(ROOT, headPath, evalArgs);

    if (!existsSync(basePath) || !existsSync(headPath)) {
      console.error("One of the runs didn't write results.");
      process.exit(1);
    }
    const base = JSON.parse(readFileSync(basePath, "utf8"));
    const head = JSON.parse(readFileSync(headPath, "utf8"));
    const report = table(ref, base, head, sizes(join(worktree, "skills")), sizes(join(ROOT, "skills")));
    writeFileSync(join(outDir, "summary.txt"), report);
    console.log(`\n${report}\nSaved to ${outDir}`);
  } finally {
    git(["worktree", "remove", "--force", worktree]);
  }
}

function runEval(target, jsonPath, evalArgs) {
  // One arm per side: this compares two versions of the plugin, so the
  // no-plugin baseline would only double the usage.
  const args = ["plugin", "eval", target, "--ablation", "none", "--trust-plugin", "--no-publish", "--concurrency", "4", "--json", jsonPath, ...evalArgs];
  spawnSync("claude", args, { stdio: "inherit" });
}

function git(args) {
  const result = spawnSync("git", args, { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Words in each skill's markdown files; a rough stand-in for on-invoke tokens.
function sizes(skillsDir) {
  const out = {};
  if (!existsSync(skillsDir)) return out;
  for (const skill of loadSkills(skillsDir)) out[skill.dirName] = skill.words;
  return out;
}

function table(ref, base, head, baseSizes, headSizes) {
  const lines = [];
  const pad = (text, width) => String(text).padEnd(width);
  const pct = (value) => (value == null ? "  —" : `${Math.round(value * 100)}%`.padStart(4));
  const baseByName = Object.fromEntries(base.cases.map((c) => [c.name, c]));
  const width = Math.max(30, ...head.cases.map((c) => c.name.length + 2));

  lines.push(`${pad("CASE", width)}${pad(ref, 8)}${pad("NOW", 8)}CHANGE`);
  for (const now of head.cases) {
    const before = baseByName[now.name];
    const a = before?.aggregates.score;
    const b = now.aggregates.score;
    const change = a == null ? "new" : b > a ? `+${Math.round((b - a) * 100)}` : b < a ? `${Math.round((b - a) * 100)}  ◀ worse` : "";
    lines.push(`${pad(now.name, width)}${pad(pct(a), 8)}${pad(pct(b), 8)}${change}`);
  }
  lines.push("");
  lines.push(`overall   ${pct(base.aggregates.overallScore)} → ${pct(head.aggregates.overallScore)}`);
  lines.push(`cost      $${base.costUsd.toFixed(2)} → $${head.costUsd.toFixed(2)} (list-price estimate)`);

  const changed = Object.keys({ ...baseSizes, ...headSizes }).filter((name) => baseSizes[name] !== headSizes[name]);
  if (changed.length) {
    lines.push("", "skill size (words)");
    for (const name of changed) lines.push(`  ${pad(name, 28)}${baseSizes[name] ?? "—"} → ${headSizes[name] ?? "—"}`);
  }
  return lines.join("\n");
}
