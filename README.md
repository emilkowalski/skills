<a href="https://aiforui.dev/">
<img width="360" height="202" alt="opengraph-image 2" src="https://github.com/user-attachments/assets/84fca9a6-0b2b-4927-8f48-f3ce194a5c47" />
</a>

# Skills For Designers and Engineers

[![skills.sh](https://skills.sh/b/emilkowalski/skills)](https://skills.sh/emilkowalski/skills)

For designers and engineers to help them build better user interfaces.

Knowing whether you made a right choice when it comes to animations, or design in general, is hard. These skills aim to help you get to those right decisions faster.

They are based on my years of experience working at companies like Vercel and Linear.

All the skills here are a side-effect of domain-expertise. AI doesn’t replace such expertise, it amplifies what you can get out of it and makes you way better relative to others.

So learn to code, design, or develop expertise in any other field. It’s extremely valuable.

You can stay up to date with my skills here:

[Sign Up To The Newsletter](https://aiforui.dev/newsletter)

## Install

```bash
npx skills@latest add emilkowalski/skills
```

Or, in Claude Code, install it as a plugin:

```
/plugin marketplace add emilkowalski/skills
/plugin install emil@emilkowalski
```

Plugin skills are namespaced, so you call them as `/emil:emil-design-eng`, `/emil:improve-animations review`, and so on. Claude still picks them up on its own when your request matches.

Every skill page at [aiforui.dev/skills](https://aiforui.dev/skills) shows when to use the skill, an example of the result, and prompts to try.

## Updating from an earlier version

Six skills were merged into two others, so `/animate` is now part of `/emil-design-eng`, and `/review-animations` is `/improve-animations review`. If you installed with `npx skills`, update and remove the old copies:

```bash
npx skills@latest update
npx skills@latest remove animate review-animations find-animation-opportunities remove-animations interrupt-ui animation-performance
```

Add `-g` to both if you installed them globally.

## Why use it?

Agents don’t have great taste

I have seen plenty of times that agents don’t pick the right ingredients for an animation. An `ease-in` easing for an enter animation when it’s supposed to be `ease-out` ([here’s why](https://emilkowal.ski/ui/7-practical-animation-tips#4.-choose-the-right-easing)). Or they choose a solid border instead of a semi-transparent shadow for your UIs.

All these small things compound and make your interface either amazing, or just... not that great.

As explained in [Agents with Taste](https://emilkowal.ski/ui/agents-with-taste), these skills list all the little mistakes agents can potentially make and explain how to fix them.

This is your shortcut to great interfaces. A shortcut to stand out in a sea of slop.

## Reference

- **[emil-design-eng](https://aiforui.dev/skills/emil-design-eng)** — The main skill. Use it for building anything on the web: a page, a screen, a component, or one animation. It brings a floor to start from, tested code for menus, dialogs and tooltips, the decisions behind good motion, and a last pass that catches what people run into.
- **[animate-expo](https://aiforui.dev/skills/animate-expo)** — The same bar, for React Native and Expo: gestures, sheets, haptics, screen transitions, and keeping motion off the JS thread.
- **[improve-animations](https://aiforui.dev/skills/improve-animations)** — Everything about the motion you already have. There are six ways to use it:
  - [`review`](https://aiforui.dev/skills/review-animations): a strict review of a diff or component, ending in Block or Approve.
  - `audit`: go through all the animations in your codebase and get prioritized, self-contained plans that any agent can execute.
  - [`find`](https://aiforui.dev/skills/find-animation-opportunities): find the places that would genuinely benefit from motion, and what not to animate.
  - [`remove`](https://aiforui.dev/skills/remove-animations): remove the animations your app doesn't need.
  - [`interrupt`](https://aiforui.dev/skills/interrupt-ui): interrupt every animation halfway, and fix the ones that jump, restart, or ignore your clicks.
  - [`performance`](https://aiforui.dev/skills/animation-performance): find out why an animation drops frames.
- **[choreograph](https://aiforui.dev/skills/choreograph)** — Coordinate several elements that animate together: what leads, what follows, what runs in parallel, and what shouldn't move at all.
- **[animation-vocabulary](https://aiforui.dev/skills/animation-vocabulary)** — Get better animations from an AI by telling it exactly what you want by using the right words.
- **[apple-design](https://aiforui.dev/skills/apple-design)** — Apple’s principles for interface design and fluid motion, distilled from their WWDC design talks and translated for the web.
- **[gestures](https://aiforui.dev/skills/gestures)** — Tested code for everything people drag, swipe, hold or reorder: sheets, cards, carousels, sliders, lists, toasts, pull to refresh. Built from small files that work in plain JavaScript and React.
- **[pick-ui-library](https://aiforui.dev/skills/pick-ui-library)** — Have your agent pick the right library for the task based on libraries I use and trust, instead of letting AI hand-roll a toast component or install an abandoned package.
- **[ui-research](https://aiforui.dev/skills/ui-research)** — Research how the best products solve a UI problem before you build it, and get one recommendation with exact values. Ask for a handoff and you get a prompt you can paste into another agent.
- **[prototype](https://aiforui.dev/skills/prototype)** — Build multiple different versions of a UI piece you describe and go through them using a switcher.
- **[mobile-native](https://aiforui.dev/skills/mobile-native)** — Make your web app feel native on a phone: sticky hover states, tap highlight flashes, the 100vh bug, inputs that zoom the page, laggy taps, safe areas, and the rest of the small fixes that separate a website from an app.
- **[break-ui](https://aiforui.dev/skills/break-ui)** — Try to break the UI you built, in two ways:
  - with worst-case data: long names, unusual emails, one-letter names, huge counts, empty lists, long labels.
  - `use`: go through it like a real visitor, who presses Enter twice, changes their mind, and comes back tomorrow.
- **[fix-layout-shift](https://aiforui.dev/skills/fix-layout-shift)** — Load every page on a slow connection at mobile and desktop widths, record every layout shift (on load and after interaction), fix the cause instead of the symptom, and get a before and after video of every fix.
- **[learn-taste](https://aiforui.dev/skills/learn-taste)** — Run it at the end of a session. It collects every design correction you made, including the edits you made yourself, and turns each one into a rule with its reason in your `DESIGN.md`, so the next agent doesn’t make the same mistake.
- **[ask-emil](https://aiforui.dev/skills/ask-emil)** — Not sure which skill to use? Describe your situation and it points you to the right skill, or the right sequence of them, from idea to shipped.
- **[find-me-a-prompt](https://aiforui.dev/skills/find-me-a-prompt)** — Looks at your project, finds which of the [prompts I collected](https://aiforui.dev/prompts) are worth running on it, and runs the one you pick.
- **[ask-sonner](https://aiforui.dev/skills/ask-sonner)** — Your guide to working with [Sonner](https://sonner.emilkowal.ski), my toast library. Contains setup, styling, recipes, and fixes for the most common issues.
