---
name: kitchen-sink
description: "Render a whole design system on one page, so it can be judged by eye before anyone builds on it: colors by job with their contrast, type, radii, shadows, motion, every component in the states that break, and one real screen made from all of it. Reads everything from the system's own source, then looks at the result in every mode and at phone width and lists what to fix in the system. Works with only tokens, with a finished system, or on an existing product. Use when setting up a design system and wanting to see it first, after changing tokens, or when nobody knows what the system looks like as a whole. Triggers on: kitchen sink, component gallery, design system preview, visualize the design system, show me the design system, see all our components, style guide page, styleguide, living style guide, token preview, what does our system look like, validate the design system visually."
---

# Kitchen Sink

A design system reads fine as a file. You only see that two grays are too close, or that a card and an input don't share a corner, once everything is on one page. This skill builds that page, looks at it, and sends every problem back to the system.

The page is evidence, not a deliverable. Never make the page look better than the system. If a cell only looks right with an extra class, the system has a problem, and the extra class hides it from the person who's deciding.

## What exists decides what you build

Check the files, then say which row you're on before building:

| What exists | Build |
| --- | --- |
| Tokens only, no components | Foundations, and one screen in plain markup styled with roles only. This is the cheapest moment to change a color: nothing uses it yet. |
| Tokens and components | All of it. |
| A product with no defined system | All of it, from what the code uses today. Nothing is merged or renamed; duplicates are shown side by side. |
| Nothing | Stop, there's nothing to show. Tell the user to define colors, type and radii first, and offer to help with that. |

A page that already renders the components counts as the kitchen sink, whatever it's called: a `/gallery` route, a `gallery` path in `DESIGN.md`, a style guide. Extend it and keep its route. Never start a second one.

## Step 1: Read the system

Collect these from the source, with the file each one came from:

- **Tokens:** `DESIGN.md` and the theme it generates. Without a `DESIGN.md`, use the Tailwind theme or CSS variables. Take each token's job from its description. Without one, look at where the code uses it.
- **Components:** the folders listed in `DESIGN.md`. If none are listed, ask the user which folders hold the reusable ones. Never pick them from import counts: only the user knows which are the system and which are product code. List them in your report, so a wrong one gets noticed.
- **States:** each component's variants and sizes from its props, its limits from its docs or comments if it has any, and how it's called in real screens.
- **Content:** names, labels and sentences from the product itself. If there aren't enough yet, write them for the product `DESIGN.md` describes.
- **The last screen:** on a new product, the first screen the user plans to build. If nothing says which, ask. It's the only thing here you can't read from the code.

## Step 2: Build the page

One route in the app, `/kitchen-sink` unless there's already a page, using the app's own layout, fonts and theme provider. A separate tool with its own CSS shows you a different system. Return a 404 in production unless the user wants it public.

### Rules for the whole page

- **Import, never copy.** Every component on the page is the real one. A copied button keeps looking right after the real one breaks.
- **Never type a value.** Swatches use the token, and any number shown next to one (a hex, a ratio, a size) is read from the rendered element. A typed value is wrong the day the token changes.
- **No styles of its own.** The page's layout uses the same tokens, and gets no lint exemption. If something needs a value the system doesn't have, never invent it: build that part without it and report the gap. Scales with no class or variable are the one exception to using tokens, so read them from the token source and set them inline.
- **One file per section.** Limits like one primary button per view are about a screen, and each section stands in for one.
- **Real content.** Never "Lorem ipsum", "Button", "Item 1" or "Card title". Placeholder words are all the same length, and length is what breaks layouts.
- **Flat and quiet.** Hairlines between cells, one small label per cell, nothing decorative. The components have to be the loudest thing on the page.

### Sections, in this order

**1. Color, by job.** Show roles, not the whole palette. Sixty swatches say nothing about which one to use.

- Every text role as a sentence on every surface it's allowed on, with the measured contrast ratio next to it. Mark anything under 4.5:1, or under 3:1 for text from 24px (18.66px bold).
- Surfaces nested the way they nest in the product: page, then raised, then sunken inside it. Two that can't be told apart when nested are one surface with two names.
- Borders drawn on each surface. Accent and status colors as the product uses them, as text and as fill.
- Scales last, as one strip each, with the steps nothing uses marked.

**2. Type.** One row per style: a sentence from the product, then the typeface, size, weight and line height it renders in. Check that the typeface actually loaded (`document.fonts`), since a fallback has all the right numbers and the wrong letters. Let one heading and one paragraph wrap, since line height doesn't show on a single line. Include numbers in a column if the product shows any.

**3. Shape.** Radii on boxes of the same size, then nested as they nest in the product (input in card, card in dialog). Shadows on the surface they're used on, next to each other, so it's visible whether they form an order.

**4. Motion.** One tile per duration and easing pair, named after what uses it, that plays when pressed. Never loop them: a page where everything moves can't be judged. Keep them playable under reduced motion, since pressing is asking.

**5. Icons,** if the product has its own set. Every one, at the size the product uses, in one grid. Uneven weight only shows in a group.

**6. Components.** A grid of cells divided by hairlines, with the component's name in a corner. Walk this for each component:

```
Is there a state where it has something to hide?
 ├── It takes text        → one cell at its longest real value, or its documented limit
 ├── It can be wrong      → the error, with the real message
 ├── It can wait          → loading, next to idle, so a change in size shows
 ├── It can be off        → disabled, next to enabled
 ├── It can be empty      → empty, or no results
 ├── It opens             → a working trigger; never pinned open, it steals focus
 └── It's used next to another component in the product
                          → both in one cell (an input beside a button)
```

Skip the states a component doesn't have. Never render every combination of props: a wall of forty buttons gets scrolled past. Group variants of one component in one cell. Everything works: type in the input, open the menu, tab through the page.

**7. Together.** One real screen from the product, built only from what's above. Where it needs a component that doesn't exist, use plain markup styled with roles, and report the component as a hole. Parts that look right alone often don't match side by side, so this section decides whether the system works. Never skip it.

Put a theme switch at the top if the system has more than one mode, wired to the app's own theme.

### Keep it complete

A kitchen sink that misses three components is worse than none, because people trust it. If the project has a script or lint rule that checks the design system, make it report any component in the reusable folders that the page doesn't import. Without one, tell the user the page has to be updated by hand when a component is added.

## Step 3: Look at it

Open the page in a browser and take screenshots in every mode, at 1440px and 390px wide, one per section. A full-page capture of a page this long can repeat the top where the end should be. Read the images, not the code.

Then use it: hover, focus and press one of each control, on each surface it sits on, and measure the contrast again while it's hovered. A hover that fades the button fades its label too, and no screenshot of the page at rest shows that. If you can't open a browser, say so and ask the user to look; never claim a page you haven't seen looks right.

Check each of these and write down what you see:

1. **Contrast.** Which text and surface pairs are marked, at rest and on hover?
2. **Near-duplicates.** Are there two grays, radii, sizes or shadows you can't tell apart without reading the label?
3. **Alignment between components.** Do an input and a button side by side share a height, a corner and a text size?
4. **Nesting.** Where the padding is smaller than the outer radius, is the inner radius the outer one minus that padding? With more padding than that, the corners don't relate and any inner radius is fine.
5. **Hierarchy.** In the screen at the end, is the primary action the first thing you see?
6. **Modes.** Does anything lose its edge in dark, where shadows stop working?
7. **Width.** Does anything clip, wrap badly or scroll sideways at 390px?
8. **States.** Does every hover show on every surface? Does anything change size, or lose focus, while it loads?
9. **Holes.** What did the last screen need that the system doesn't have?

Report it as one table, worst first, at most ten rows. If there are more, say how many you left out:

```md
| Problem | Where you see it | Fix in the system |
| --- | --- | --- |
| `content-tertiary` is 3.6:1 on `surface-sunken` | Color, row 3 | Darken the token one step |
| Input has a 6px corner, the button beside it is a pill | Components, Input | Your call: one shape, or both on purpose |
```

Use real numbers from the page. Give a fix where there's one right answer, and say "your call" where it's taste. A choice the user made on purpose looks exactly like a mistake from the outside. If nothing is wrong, say that, and don't fill the table.

Then give the user the URL, with the dev server running, and stop. They decide what changes.

## Step 4: Fix the system, not the page

For each change the user approves, edit the source (the token, wherever it's defined, or the component itself), regenerate the theme if it's generated, and take the same screenshots again. If the page needs an edit to show a changed token, a value was typed. Fix that too. Repeat until the user approves what they see.
