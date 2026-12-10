import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SKILLS_DIR = join(ROOT, "skills");
export const EVALS_DIR = join(ROOT, "evals");

// Flat `key: value` frontmatter is all these skills use, so a full YAML parser isn't needed.
export function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { data: null, body: text };
  const data = {};
  for (const line of match[1].split("\n")) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].trim();
  }
  return { data, body: text.slice(match[0].length) };
}

export function loadSkills(skillsDir = SKILLS_DIR) {
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const dir = join(skillsDir, entry.name);
      const file = join(dir, "SKILL.md");
      const text = existsSync(file) ? readFileSync(file, "utf8") : null;
      const { data, body } = text ? parseFrontmatter(text) : { data: null, body: "" };
      return {
        dir,
        dirName: entry.name,
        file,
        text,
        body,
        frontmatter: data,
        name: data?.name,
        description: data?.description,
        userOnly: data?.["disable-model-invocation"] === "true",
        words: readdirSync(dir)
          .filter((name) => name.endsWith(".md"))
          .reduce((sum, name) => sum + readFileSync(join(dir, name), "utf8").split(/\s+/).filter(Boolean).length, 0),
      };
    });
}

// Matches a Skill tool call for any of the given skill names, with or without
// the plugin namespace (`emil:animate` or `animate`).
export function skillCallPattern(names) {
  return `"skill"\\s*:\\s*"(?:[\\w-]+:)?(?:${names.join("|")})"`;
}
