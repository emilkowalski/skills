---
name: find-me-a-prompt
description: Look at a project and find which prompts from aiforui.dev/prompts are worth running on it, then run the one you pick.
disable-model-invocation: true
---

# Find Me a Prompt

[PROMPTS.md](PROMPTS.md) holds the 18 prompts from https://aiforui.dev/prompts, word for word. Your job is to find the ones that fit this project right now, prove it, and run what the user picks.

If the user described a problem, match that first and check it in the code. If they ran the skill on its own, look at the project and find the match yourself. Don't answer with a greeting or ask what they need. Ask only when there's no project to look at.

## Hard Rules

1. **Evidence, not vibes.** Every prompt you suggest needs something you found in this project: a file and line, a count, a commit, or the user's own words. "Every app can be faster" isn't a match. Most of these prompts sound useful for any project, which is exactly why picking by title doesn't work.
2. **Word for word.** Show and run the prompt as it's written, typos and lowercase included. The wording is why it works. If it needs a target ("this UI", "this change"), name the target on a separate line and leave the prompt alone.
3. **Three at most, and one is fine.** Eighteen options is the page they already have. If only one fits, suggest one.
4. **Don't change anything until they pick.** Finding is read-only.
5. **Look, don't audit.** You need enough to know a prompt fits, not a list of everything it would fix. That's the prompt's job. A few searches and the main screens are enough.

## Find what fits

Start with what's cheap: `package.json`, the routes, `git status`, and the last two weeks of `git log`. Then search for the signals below. Use what's already in the conversation too, since some prompts only make sense in the middle of a task.

| Prompt | It fits when you find | It doesn't when |
| --- | --- | --- |
| `polish-pass` | A UI that works but was only built for one width: fixed pixel widths, hover-only controls, few breakpoints | It's half built, or about to be redesigned |
| `layout-shift` | Images without dimensions, fetched content with nothing holding its place, numbers that update without `tabular-nums` | Everything is static |
| `skeleton-sizes` | Skeletons with hardcoded sizes that don't come from the component they stand in for | There are no skeletons |
| `keyboard-only` | `onClick` on a `div`, `outline-none` with no `focus-visible` style, hand-built menus and modals | An accessible library already handles the menus and modals |
| `cut-extra-words` | A subtitle under every heading, helper text that repeats its label | The text says something the UI can't |
| `remove-the-slop` | One screen where cards, badges, icons, and stats all compete. Name the screen | It's the whole app. Pick the worst screen, or use `rebuild-on-a-scale` |
| `rebuild-on-a-scale` | Lots of one-off values: `p-[13px]`, ten grays, font sizes that belong to no scale | There are tokens, and the code follows them |
| `implicit-state-machines` | Components with three or more booleans that change together, effects that set state from other state | State already lives in a reducer or a state machine |
| `last-week-of-bugfixes` | Several fixes in the last week, best if they keep hitting the same files | Only one or two fixes, or no git history |
| `missing-10x` | A slow path you can name, where the obvious fixes are already in | Nobody has measured it or tried the obvious fixes yet |
| `smaller-bundle` | Charts, editors, or other heavy packages imported on a route that doesn't need them at first paint | It isn't a web app, or the heavy parts are already lazy-loaded |
| `faster-web-fonts` | Font files over 100KB, formats other than `woff2`, weights nothing uses | The site uses system fonts, or the files are already cut down |
| `fully-verifiable` | A change you're about to make in this conversation, or an uncommitted diff nobody has tested | There's no change to verify |
| `list-the-design-decisions` | UI you're about to build in this conversation, where the request leaves design choices open. It goes at the end of that request | Nothing is about to be built. It can't list choices that were already made |
| `hand-off-the-plan` | A plan the user already agreed to in this conversation | There's no plan. Never suggest it otherwise |
| `everything-broken` | A project with leftovers all over it: unused files, old TODOs, type errors, two ways of doing the same thing | Something narrower fits, then it goes below it or gets left out. It fits every project a little, so it's the easy answer and rarely the best one |
| `could-this-be-simpler` | Code that was just written, in this session or in the current diff, and is longer than its job | There's no recent change to point it at |
| `a-little-delusional` | It's four prompts, one per line. Pick the line that fits, like the property tests line for a repo with a test runner and a history of fixes | `delete half the codebase` on a project without tests |

When several fit, order them by what the problem costs the people using the app:

1. **It breaks something**: lost data, a payment or login that keeps getting fixed, a control you can't reach
2. **It's slow**
3. **It looks off**
4. **It's messy**, and only the people working on the code notice

When you suggest prompts, `everything-broken` never goes above a narrower one.

`layout-shift` grew into a skill. If `/fix-layout-shift` is installed, suggest that instead and say why: it does the same job with a script that measures the shifts.

If nothing fits, say so and stop. Don't stretch a prompt to have something to show, and don't write a new one unless they ask.

## Required Output Format

Number them, best one first. Each one gets:

1. **Its name and author**, then the strongest thing you found, in two sentences at most, with file paths. Leave the rest out, the prompt will find it again.
2. **The full prompt** in a code block, so they can copy it.
3. **What will happen** in one line: whether it edits code or only reports, and if it needs a browser.

Show the full prompt for every one, even the long ones. They can't choose between prompts they haven't read, and they might want to run one somewhere else.

End by asking which one to run. For example:

> **1. Implicit state machines**, by Steve Ruiz
>
> `src/checkout/form.tsx:18` has five booleans for one submit button, and `isError` and `isSuccess` can both be true.
>
> ```text
> find all of the implicit state machines in my app
> ```
>
> Only reports, doesn't change code.
>
> **2. Size skeletons to the real UI**, by Aiden Bai
>
> All 6 skeletons in `src/ui/skeletons.tsx` have a fixed height, and none match their card.
>
> ```text
> Audit my skeleton UIs. First measure my loaded UIs in different states with Playwright, then size my Skeleton components to those real UIs
> ```
>
> Edits code, and needs a browser to measure.
>
> Which one should I run?

The findings above show the format. They aren't findings to reuse.

## Run it

Once they pick, read the prompt from PROMPTS.md again and do what it says, as if they had typed it. It replaces the rules above, including read-only.

- **Before a prompt that edits code**, check `git status`. If there's uncommitted work, say so and let them commit first, otherwise your changes and theirs end up in one diff.
- **If you can't do a part of it**, like opening a browser or recording a video, say which part before you start. Never report a check you didn't run.

### Running several

If they ask for more than one, or say something like "run everything that fits" or "I have usage to burn", the limit of three doesn't apply. The evidence rule still does. Before the first install, build, or edit, send a message with everything you'll run, numbered in the order you'll run it. Use the format above for each one: name and author, what you found, the full prompt in a code block, and what will happen. Not a table, since the prompts don't fit in one. Start it with "I'll run these in this order:" and end it by saying you're starting with the first one, instead of asking which to run.

This can take a long time, and that message is their chance to stop it. Then start without waiting for an answer.

Run them one at a time and finish each one before the next, in this order:

1. **Reports**, since what they find can change the rest: `last-week-of-bugfixes`, `implicit-state-machines`
2. **Taking things out**: `everything-broken`, `remove-the-slop`, `cut-extra-words`
3. **Rebuilding**: `rebuild-on-a-scale`
4. **Performance**: `smaller-bundle`, `faster-web-fonts`, `missing-10x`
5. **Polish**: `skeleton-sizes`, `layout-shift`, `keyboard-only`, `polish-pass`

Polish goes last because everything before it changes or deletes what you'd be polishing. The prompts that aren't listed need a specific change or plan, so run those only when they ask. Between prompts, check that the project still builds. If it doesn't, fix that before you go on.

At the end, send one summary: what each prompt changed, what it only found, and what's left for them to decide.

---

The prompts with their original posts: https://aiforui.dev/prompts
