---
name: ask-emil
description: Ask which skill or flow fits your situation. A router over the skills in this repo.
disable-model-invocation: true
---

# Ask Emil

Before stating what a skill does or recommending one, read that skill's SKILL.md: the summaries here are for orientation only. Then recommend **one** skill (or one short sequence) for the user's situation, say why in a sentence, and name the skill they'd reach for next. Don't list the whole map back at them.

A **flow** is a path through the skills. Most UI work travels one **main flow**, from idea to shipped. Some skills are **upkeep** you run on a codebase that already exists, some are **references** that sit underneath everything, and a few stand alone.

## The main flow: idea → ship

1. **Not sure what it should look or feel like?** If you don't know how good products solve it, start with **`/ui-research`**: it opens the best references, measures what they do, and ends in one recommendation, or a handoff prompt for another agent if you ask for one. If you know the options but can't choose, detour through **`/prototype`**. It builds several genuinely different versions behind a live picker, then promotes the one you pick into the real code. Reach for it whenever a design question is hard to settle in words.

2. **Build it.** Pick the builder by what's moving:
   - **`/pick-ui-library`** first if the task needs a dependency (dropdown, dialog, toast, drawer, command menu, drag and drop, charts). Don't let the agent hand-roll a toast.
   - **`/emil-design-eng`** for building anything on the web: a page, a screen, a component, or one animation. It has a floor to start from, tested popups and tooltips, the motion decisions, and a last pass over what you wrote.
   - **`/choreograph`** when several elements move together: staggers, hero entrances, view swaps, an item leaving while siblings close the gap.
   - **`/gestures`** when the user's finger drives it: drag, swipe, sheets, snap points, swipe-to-dismiss.
   - **`/animate-expo`** for any of the above in React Native or Expo.
   - **`/ask-sonner`** when the work is toasts with Sonner.

3. **Try to break it.** Before calling it done:
   - **`/break-ui`** feeds it worst-case data (long names, empty lists, huge counts, emoji, non-Latin text) behind a toggle and reports what broke. **`/break-ui use`** goes through it like a real visitor: Enter twice, two quick deletes, Undo, a reload.
   - **`/improve-animations review`** reviews the motion in the diff against a strict bar. Default to flagging; approval is earned.
   - **`/mobile-native`** if it runs on a phone as a web app: sticky hover, the 100vh bug, inputs that zoom, safe areas.
   - **`/improve-animations performance`** if anything drops frames.
   - **`/fix-layout-shift`** if anything jumps while the page loads or after a click: late fonts, images, data, banners, buttons that move right before you tap them. It records a before and after video of every fix.
   - **`/improve-animations interrupt`** if anything opens and closes: it interrupts every animation halfway and fixes the ones that jump, restart, or ignore clicks.

4. **Learn from the session.** **`/learn-taste`** closes the loop. Run it at the end, in the same session, before you clear: it collects every design correction you made (including edits you made yourself) and turns each into a rule with its why, so the next agent doesn't repeat the mistake.

## Upkeep: a codebase that already exists

Not feature work. Run these when you have a spare moment, or when the app "feels off". They're all one skill, **`/improve-animations`**, used in different ways:

- **The motion needs work across the app** → **`/improve-animations audit`**. Read-only: it audits every animation and writes prioritized, self-contained plans another agent (or a cheaper model) can execute.
- **It feels static** → **`/improve-animations find`**. Read-only: it proposes motion with exact values, and rejects everything that shouldn't move. Build the ones you accept with `/emil-design-eng`.
- **It feels slow or over-animated** → **`/improve-animations remove`**. Edits code, but only to subtract: motion on keyboard actions, high-frequency surfaces, decoration with no purpose.

With `review`, `interrupt`, and `performance` from the main flow, that's all six ways to use it. If the user isn't sure which, ask whether the problem is *bad* motion, *missing* motion, or *too much* motion.

No particular problem in mind, just time or usage to spend on the app? **`/find-me-a-prompt`** looks at the project, finds which prompts from https://aiforui.dev/prompts fit it, and runs the one you pick. It isn't only about motion: it covers state, performance, copy, and cleanup too.

## References underneath

Model-invoked skills the others lean on. Reach for them directly when the **knowledge**, not a process, is what's missing.

- **`/apple-design`**: Apple's principles for interface design and fluid, physical motion, translated for the web.
- **`/animation-vocabulary`**: when the problem is the **word**. "What's it called when…" turns a vague description into the exact term to prompt with.

## Standalone

- **`/write-swift`**: modern Swift, Swift 6 concurrency, and native iOS code. Off the web flow entirely.

## Common situations

| You say | Reach for |
| --- | --- |
| "Build this page" / "animate this" / "polish this button" | `/emil-design-eng` |
| "These should come in one after another" | `/choreograph` |
| "It doesn't follow my finger" | `/gestures` |
| "It stutters" / "it's janky" | `/improve-animations performance` |
| "Does this animation feel right?" | `/improve-animations review` |
| "Make the app feel better" | `/improve-animations audit` |
| "What could animate here?" | `/improve-animations find` |
| "Too much is moving" | `/improve-animations remove` |
| "How do the best apps do this?" | `/ui-research` |
| "Give me a few options" | `/prototype` |
| "Which library should I use?" | `/pick-ui-library` |
| "Works in Chrome, feels wrong on my phone" | `/mobile-native` |
| "Try the worst case" | `/break-ui` |
| "Try it out" / "does the whole flow work?" | `/break-ui use` |
| "The page jumps while it loads" / "the button moved as I clicked" | `/fix-layout-shift` |
| "It jumps when I click quickly" | `/improve-animations interrupt` |
| "What's that bouncy thing called?" | `/animation-vocabulary` |
| "Stop making that mistake" | `/learn-taste` |
| "What should I run on this project?" / "I have usage left" | `/find-me-a-prompt` |

---

Before/after examples and docs for this skill: https://aiforui.dev/skills/ask-emil
