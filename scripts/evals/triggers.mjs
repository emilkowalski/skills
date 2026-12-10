// Turns evals/triggers.json into one `claude plugin eval` case per prompt under
// evals/trigger/. Edit the JSON, then run `node scripts/evals.mjs gen`.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { EVALS_DIR, loadSkills, skillCallPattern } from "./lib.mjs";

const SOURCE = join(EVALS_DIR, "triggers.json");
const OUT = join(EVALS_DIR, "trigger");

function readSource() {
  return JSON.parse(readFileSync(SOURCE, "utf8"));
}

// Returns { relativePath: contents } for every generated file.
function render(source, skills) {
  const autoSkills = skills.filter((skill) => !skill.userOnly).map((skill) => skill.dirName);
  const files = {};

  for (const entry of source.cases) {
    const base = entry.id;
    const tags = entry.expect ? ["trigger", entry.expect] : ["trigger", "negative"];
    files[`${base}/prompt.md`] = [
      "---",
      `name: trigger-${entry.expect ?? "none"}--${entry.id}`,
      `tags: [${tags.join(", ")}]`,
      "allowed_tools: [Read, Glob, Grep, Skill]",
      `runs: ${entry.runs ?? source.runs ?? 3}`,
      "---",
      "",
      entry.prompt.trim(),
      "",
    ].join("\n");

    if (entry.expect) {
      const correct = [entry.expect, ...(entry.accept ?? [])];
      const wrong = autoSkills.filter((name) => !correct.includes(name));
      files[`${base}/graders/fired.md`] = grader({
        type: "tool_used",
        tool: "Skill",
        input_match: skillCallPattern(correct),
      });
      files[`${base}/graders/no-wrong-skill.md`] = grader({
        type: "tool_used",
        tool: "Skill",
        input_match: skillCallPattern(wrong),
        min: 0,
        max: 0,
      });
    } else {
      files[`${base}/graders/no-skill.md`] = grader({
        type: "tool_used",
        tool: "Skill",
        input_match: skillCallPattern(autoSkills),
        min: 0,
        max: 0,
      });
    }
  }
  return files;
}

function grader(fields) {
  const lines = Object.entries(fields).map(([key, value]) =>
    typeof value === "string" && key === "input_match" ? `${key}: '${value}'` : `${key}: ${value}`,
  );
  return ["---", ...lines, "---", ""].join("\n");
}

export function generateTriggerCases() {
  const files = render(readSource(), loadSkills());
  rmSync(OUT, { recursive: true, force: true });
  for (const [path, contents] of Object.entries(files)) {
    const full = join(OUT, path);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, contents);
  }
  console.log(`Wrote ${Object.keys(files).filter((p) => p.endsWith("prompt.md")).length} trigger cases to evals/trigger/`);
}

// Used by lint: the JSON names real skills, covers every skill Claude can load
// on its own, and the generated cases on disk match it.
export function checkTriggerCases(skills) {
  const problems = [];
  if (!existsSync(SOURCE)) return problems;
  const source = readSource();
  const names = new Set(skills.map((skill) => skill.dirName));
  const ids = new Set();

  for (const entry of source.cases) {
    if (ids.has(entry.id)) problems.push({ level: "error", message: `evals/triggers.json: duplicate id "${entry.id}"` });
    ids.add(entry.id);
    for (const name of [entry.expect, ...(entry.accept ?? [])].filter(Boolean)) {
      if (!names.has(name)) problems.push({ level: "error", message: `evals/triggers.json: "${entry.id}" names unknown skill "${name}"` });
      const skill = skills.find((s) => s.dirName === name);
      if (skill?.userOnly) {
        problems.push({ level: "error", message: `evals/triggers.json: "${entry.id}" expects ${name}, which only runs when the user calls it` });
      }
    }
  }

  for (const skill of skills.filter((s) => !s.userOnly)) {
    const count = source.cases.filter((entry) => entry.expect === skill.dirName).length;
    if (count < 2) {
      problems.push({ level: "warn", message: `evals/triggers.json: ${skill.dirName} has ${count} trigger prompt(s); aim for 3+` });
    }
  }

  const expected = render(source, skills);
  const onDisk = {};
  const walk = (dir, prefix = "") => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), path);
      else onDisk[path] = readFileSync(join(dir, entry.name), "utf8");
    }
  };
  walk(OUT);
  const stale =
    Object.keys(expected).length !== Object.keys(onDisk).length ||
    Object.entries(expected).some(([path, contents]) => onDisk[path] !== contents);
  if (stale) {
    problems.push({ level: "error", message: "evals/trigger/ is out of date with evals/triggers.json; run `node scripts/evals.mjs gen`" });
  }
  return problems;
}
