#!/usr/bin/env node
// Entry point for the skill checks. See evals/README.md.
//
//   node scripts/evals.mjs lint                  free static checks (CI runs this)
//   node scripts/evals.mjs gen                   regenerate evals/trigger/ from evals/triggers.json
//   node scripts/evals.mjs triggers [skill]      does the right skill load? (one arm)
//   node scripts/evals.mjs behavior [skill]      with the plugin vs without it
//   node scripts/evals.mjs taste                 blind side-by-side review page
//   node scripts/evals.mjs compare <ref>         this branch's skills vs <ref>'s, same cases
//
// Anything after `--` goes straight to `claude plugin eval`, e.g.
//   node scripts/evals.mjs behavior animate -- --runs 1 --model claude-haiku-5-5
import { spawnSync } from "node:child_process";
import { ROOT } from "./evals/lib.mjs";
import { lint } from "./evals/lint.mjs";
import { generateTriggerCases } from "./evals/triggers.mjs";
import { taste } from "./evals/taste.mjs";
import { compare } from "./evals/compare.mjs";

const argv = process.argv.slice(2);
const split = argv.indexOf("--");
const own = split === -1 ? argv : argv.slice(0, split);
const passThrough = split === -1 ? [] : argv.slice(split + 1);
const [command, arg] = own;

function evalRun(args) {
  const full = ["plugin", "eval", ROOT, "--trust-plugin", "--no-publish", "--concurrency", "4", ...args, ...passThrough];
  console.log(`claude ${full.join(" ")}\n`);
  const result = spawnSync("claude", full, { stdio: "inherit" });
  process.exit(result.status ?? 1);
}

switch (command) {
  case "lint":
    process.exit(lint() ? 0 : 1);

  case "gen":
    generateTriggerCases();
    break;

  case "triggers":
    generateTriggerCases();
    // One arm: a "did the skill load" check can't pass without the plugin, so
    // the baseline arm would only cost usage. The score is the trigger rate.
    evalRun(["--ablation", "none", "--case", arg ? `trigger-${arg}--*` : "trigger-*"]);
    break;

  case "behavior":
    evalRun(["--case", arg ? `${arg}--*` : "*--*", "--tag", "behavior"]);
    break;

  case "taste":
    taste({ extraArgs: passThrough });
    break;

  case "compare":
    compare(arg, passThrough);
    break;

  default:
    console.log(readUsage());
    process.exit(command ? 1 : 0);
}

function readUsage() {
  return [
    "Usage: node scripts/evals.mjs <command>",
    "",
    "  lint                 free static checks",
    "  gen                  regenerate evals/trigger/ from evals/triggers.json",
    "  triggers [skill]     trigger suite, one arm (score = trigger rate)",
    "  behavior [skill]     behavior suite, with vs without the plugin",
    "  taste                blind side-by-side review page for cases tagged taste",
    "  compare <ref>        current skills vs <ref>'s skills on the same cases",
    "",
    "Pass extra `claude plugin eval` flags after --, e.g. -- --runs 1",
  ].join("\n");
}
