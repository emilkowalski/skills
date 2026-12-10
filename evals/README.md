# Evals

Checks that tell you whether a skill changes what the agent does, and whether a rewrite made it better or worse. Everything runs through `claude plugin eval`, which starts each run in a clean sandbox with only this plugin loaded, so your globally installed skills don't leak in.

Runs use your normal Claude Code login. On a subscription they count against your plan's usage, not money. The dollar figures in the output are list-price estimates.

## Commands

```bash
node scripts/evals.mjs lint                 # free, runs in CI on every PR
node scripts/evals.mjs triggers             # does the right skill load?
node scripts/evals.mjs triggers animate     # just one skill's prompts
node scripts/evals.mjs behavior             # with the plugin vs without it
node scripts/evals.mjs behavior animate
node scripts/evals.mjs taste                # blind side-by-side review page
node scripts/evals.mjs compare main         # these skills vs main's, same cases
```

Anything after `--` goes to `claude plugin eval`. While you work on a case, `-- --runs 1` keeps it cheap. Before trusting a number, use the default 3 runs: one run can't tell a real change from noise.

## The four layers

**Lint** (`scripts/evals/lint.mjs`) costs nothing. It checks frontmatter, description length, links between skills, the greeting wording, that shared easing tokens match across skills, and that `evals/trigger/` is in sync with `triggers.json`.

**Triggers** (`triggers.json` → `trigger/`). One prompt per case, graded on which skill Claude invoked. `expect` must fire; `accept` lists skills that also count as right; any other skill firing fails the case. Prompts with `"expect": null` should load nothing. Runs with one arm, so the score is the trigger rate. Edit the JSON, then `node scripts/evals.mjs gen`.

Write prompts the way people actually type them, with code pasted in, typos and backstory. Plain one-line requests make triggering look better than it is.

**Behavior** (`animate/`, `review-animations/`). Real tasks, graded with regexes on the output. Each case runs with and without the plugin and reports the difference. That difference is what a skill is worth: a case where the no-plugin run also scores 100% means the model already does it, so either tighten the case or cut that part of the skill.

- Construction cases graded on the CSS declarations, not the prose, so "never use ease-in" in an explanation doesn't count as using it.
- One case where the right answer is to not animate (`animate/command-palette`).
- Review cases with planted bugs, graded on what the review catches, plus one clean case that should be approved, which catches over-flagging.
- Graders that only check the skill's format (the Before/After/Why table, the word "Block") are `arm: with-only`. They're reported but don't count toward the difference, because the model can't know the format without the skill.

**Taste** (`node scripts/evals.mjs taste`). Runs the cases tagged `taste` with and without the plugin, renders both results live in a page with the sides hidden, and you vote. Slow motion helps for judging easing. After you vote, it shows which side had the skills and the duration and easing that actually ran. Votes are kept in the browser and can be exported as JSON. A case is reviewable when its prompt has an `html` block whose buttons use `data-toggle=".selector"` to flip a `data-open` attribute, and asks for the full CSS in one block.

## Rewriting a skill

1. Run `behavior <skill>` and look at the no-plugin column. Rules the model already follows are candidates to cut.
2. Rewrite the skill around what's left. Each rule gets its reason.
3. `node scripts/evals.mjs compare main` runs the same cases against both versions and prints the score change per case next to the change in skill size. The rewrite should score at least as well with fewer words.
4. Run `triggers <skill>` again, since rewrites often change the description.
5. Run `taste` for anything regexes can't judge.

## Adding a case

`claude plugin eval init --bare <name>` writes a blank one, or copy a case folder. A case is `prompt.md` (frontmatter, then the prompt) and a `graders/` folder with one grader per file. Name behavior cases `<skill>--<case>` so `behavior <skill>` can find them. The grader types are in the [docs](https://code.claude.com/docs/en/plugin-evals.md).

Results go to `evals/results/` and `evals/taste-results/`, which are gitignored.
