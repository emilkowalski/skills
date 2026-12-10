// Static checks that cost nothing to run. Errors fail the run; warnings don't.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { ROOT, EVALS_DIR, loadSkills } from "./lib.mjs";
import { checkTriggerCases } from "./triggers.mjs";

// The values several skills repeat. A skill that redefines one of these tokens
// must use the same curve, or two skills give the agent two different answers.
const CANONICAL_TOKENS = {
  "--ease-out": "cubic-bezier(0.23, 1, 0.32, 1)",
  "--ease-in-out": "cubic-bezier(0.77, 0, 0.175, 1)",
  "--ease-drawer": "cubic-bezier(0.32, 0.72, 0, 1)",
};

// Agent Skills spec limit; Claude Code also truncates the listing past this.
const MAX_DESCRIPTION = 1024;
const MAX_LINES = 500;

const errors = [];
const warnings = [];
const rel = (path) => relative(ROOT, path);

export function lint() {
  const skills = loadSkills();
  const names = new Set(skills.map((skill) => skill.dirName));

  for (const skill of skills) {
    const where = rel(skill.file);
    if (!skill.text) {
      errors.push(`${rel(skill.dir)}: missing SKILL.md`);
      continue;
    }
    if (!skill.frontmatter) {
      errors.push(`${where}: missing frontmatter`);
      continue;
    }
    if (skill.name !== skill.dirName) {
      errors.push(`${where}: name "${skill.name}" doesn't match its folder "${skill.dirName}"`);
    }
    if (!skill.description) {
      errors.push(`${where}: missing description`);
    } else if (skill.description.length > MAX_DESCRIPTION) {
      errors.push(`${where}: description is ${skill.description.length} characters (max ${MAX_DESCRIPTION})`);
    }

    // The greeting regression fixed in 639e054: this wording makes a skill that
    // loads mid-task reply with only the greeting and stop.
    if (/first invoked without a specific question/i.test(skill.text)) {
      errors.push(`${where}: old greeting wording ("first invoked without a specific question"); use "If the user runs this skill on its own, with no request attached"`);
    }

    const lines = skill.text.split("\n").length;
    if (lines > MAX_LINES) {
      warnings.push(`${where}: ${lines} lines (guideline is under ${MAX_LINES}; move detail into a reference file)`);
    }

    for (const file of readdirSync(skill.dir).filter((name) => name.endsWith(".md"))) {
      const path = join(skill.dir, file);
      const text = readFileSync(path, "utf8");
      checkLinks(path, text, skill.dir, names);
      checkTokens(path, text);
    }
  }

  checkReadme(names);
  checkEvalCases();
  for (const problem of checkTriggerCases(skills)) {
    (problem.level === "error" ? errors : warnings).push(problem.message);
  }

  for (const warning of warnings) console.log(`warn   ${warning}`);
  for (const error of errors) console.log(`error  ${error}`);
  console.log(`\n${skills.length} skills · ${errors.length} error(s) · ${warnings.length} warning(s)`);
  return errors.length === 0;
}

function checkLinks(path, text, skillDir, names) {
  // Markdown links and bare `../other-skill/FILE.md` references.
  const targets = new Set();
  for (const match of text.matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)) targets.add(match[1]);
  for (const match of text.matchAll(/`(\.\.\/[\w-]+\/[\w.-]+\.md)`/g)) targets.add(match[1]);
  for (const target of targets) {
    if (/^https?:/.test(target)) continue;
    const absolute = resolve(skillDir, target);
    if (!existsSync(absolute)) errors.push(`${rel(path)}: link to ${target} doesn't resolve`);
  }
  for (const match of text.matchAll(/\.\.\/([\w-]+)\/SKILL\.md/g)) {
    if (!names.has(match[1])) errors.push(`${rel(path)}: references a skill that doesn't exist: ${match[1]}`);
  }
}

function checkTokens(path, text) {
  for (const [token, value] of Object.entries(CANONICAL_TOKENS)) {
    const pattern = new RegExp(`${token}:\\s*(cubic-bezier\\([^)]*\\))`, "g");
    for (const match of text.matchAll(pattern)) {
      const normalized = match[1].replace(/\s+/g, " ").replace(/\(\s*/, "(").replace(/\s*\)/, ")");
      if (normalized !== value) errors.push(`${rel(path)}: ${token} is ${match[1]}, other skills use ${value}`);
    }
  }
}

function checkReadme(names) {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const listed = new Set([...readme.matchAll(/aiforui\.dev\/skills\/([\w-]+)/g)].map((match) => match[1]));
  for (const name of listed) {
    if (!names.has(name)) errors.push(`README.md: lists "${name}", which has no folder in skills/`);
  }
  for (const name of names) {
    if (!listed.has(name)) warnings.push(`README.md: "${name}" isn't listed in the Reference section`);
  }
}

// `claude plugin eval` refuses to load a case without graders, so catch it here first.
function checkEvalCases() {
  if (!existsSync(EVALS_DIR)) return;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === "results") continue;
      const caseDir = join(dir, entry.name);
      if (existsSync(join(caseDir, "prompt.md"))) {
        const graders = join(caseDir, "graders");
        const count = existsSync(graders) ? readdirSync(graders).filter((f) => f.endsWith(".md")).length : 0;
        if (count === 0) errors.push(`${rel(caseDir)}: eval case has no graders`);
      } else {
        walk(caseDir);
      }
    }
  };
  walk(EVALS_DIR);
}
