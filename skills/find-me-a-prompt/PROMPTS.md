# The prompts

The 18 prompts from https://aiforui.dev/prompts. Each belongs to the person credited, quoted as they wrote it.

## polish-pass

**Polish pass**, by Emil Kowalski: https://x.com/emilkowalski/status/2120508498236596597

```text
Test this in the browser at different widths, with touch emulation, and on a throttled 3G connection. Fix anything that looks broken or feels off. Save a before and after screenshot for every fix and send me a summary afterwards.
```

## layout-shift

**Fix layout shift**, by Emil Kowalski: https://x.com/emilkowalski/status/2127799873571336547

```text
Load every page in my app with a slow connection and cache disabled, at mobile and desktop widths.

Record every layout shift: content that jumps when fonts, images, or data arrive, buttons that move right before you click them, text that changes width when a number updates.

Then click through the main flows and check for shifts after interaction too, not just on load. Fix the cause of each one, not the symptom. Reserve space, set dimensions, use tabular numbers, and keep skeletons the same size as the content they stand in for.

Record a before and after video of every fix so I can see the jump is gone, and send me a list of what you changed and why.
```

## skeleton-sizes

**Size skeletons to the real UI**, by Aiden Bai: https://x.com/aidenybai/status/2112012000272564532

```text
Audit my skeleton UIs. First measure my loaded UIs in different states with Playwright, then size my Skeleton components to those real UIs
```

## keyboard-only

**Keyboard only**, by Mohak Bajaj: https://x.com/MohakBajaj5/status/2130587888920490099

```text
use this app with the keyboard only. tab through every screen, open every menu, modal and form, and submit each one without touching the mouse. list every spot where focus disappears, gets trapped, skips a control, or lands somewhere you can't see. fix each one with real buttons, labels and a visible focus ring, not tabindex hacks or click handlers on divs.
```

## cut-extra-words

**Cut the extra words**, by Vox: https://x.com/Voxyz_ai/status/2113254050170843418

```text
Cut taglines, helper text and secondary labels. If a screen needs them to make sense, fix the layout.
```

## remove-the-slop

**Remove the slop**, by Luke Wroblewski: https://x.com/LukeW/status/2122490348337565697

```text
remove the 75% of this UI that's agent slop.
```

## rebuild-on-a-scale

**Rebuild on a scale**, by Vox: https://x.com/Voxyz_ai/status/2121981549713457427

```text
Run my app, open every page in Chrome yourself and screenshot it. List the 5 biggest hierarchy and density problems first. Then define a spacing scale, type scale and max 5 color tokens. Rebuild using only those. No gradients. Screenshot at 1440 and 390, fix what looks off
```

## implicit-state-machines

**Implicit state machines**, by Steve Ruiz: https://x.com/steveruizok/status/2116552016218710389

```text
find all of the implicit state machines in my app
```

## last-week-of-bugfixes

**Learn from last week’s bugs**, by Steve Ruiz: https://x.com/steveruizok/status/2124233664326467953

```text
Look at the last week of bugfixes. If we were to start this project over from scratch, what architecture decisions or feature adjustments would totally obviate those problems?
```

## missing-10x

**The missing 10x**, by Tobi Lütke: https://x.com/davidsenra/status/2132138897333243911

```text
Hey my really cracked engineering friend had a look at what we're doing here and told me there was like a 10x improvement in runtime speed and I just can't find it. Can you help?
```

## smaller-bundle

**A smaller first load**, by Pontus Abrahamsson: https://x.com/pontusab/status/2128231120923967979

```text
Do a production build and record the gzipped initial JS and LCP. Find the biggest dependencies and routes, then lazy-load anything not needed on first paint and prefetch it on hover. Verify nothing breaks, then show a before/after table.
```

## faster-web-fonts

**Faster web fonts**, adapted from Shu Ding: https://x.com/shuding/status/2115855028737200211

```text
Make this site's web fonts load faster without changing how anything looks. Don't touch font-display or the fallback fonts.

Measure first: the size of each font file and the font bytes each page loads. Then find out what the site actually uses, which characters, weights, axis ranges and OpenType features, and cut each font down to that.

Split each font into two files: a small core that gets preloaded, and an extended file behind unicode-range that only downloads when a page needs it.

Pixel-diff the pages before and after and explain every visible difference. When you're done, tell me the bytes before and after, per font and per page.
```

## fully-verifiable

**Make it verifiable**, by Matt Pocock: https://x.com/mattpocockuk/status/2118313863917564136

```text
How do we make this change fully verifiable?
```

## list-the-design-decisions

**Avoid AI slop**, by Thariq: https://x.com/trq212/status/2136923689232855137

```text
while implementing this, keep a running list of the taste and design decisions you run into that weren't in my prompt. Output them for me at the end, along with the other options you considered for each one.
```

## hand-off-the-plan

**Hand off the plan**, by Mitchell Hashimoto: https://www.youtube.com/watch?v=rF50NzSIpik&t=530s

```text
This plan sounds good. Make me a handoff prompt for another highly capable, trusted agent to work on as a markdown artifact. I'll copy and paste it myself. Don't be overly defensive, trust the agent.
```

## everything-broken

**Everything that’s broken**, by Alex Albert: https://x.com/alexalbert__/status/2119884951550386671

```text
Read this entire project and find everything that’s broken, inconsistent, inefficient, or no longer needed. Fix what you’re sure about and list the rest for me to review.
```

## could-this-be-simpler

**Could this be simpler?**, by DHH: https://x.com/dhh/status/2118712924218773709

```text
could this be simpler?
```

## a-little-delusional

**A little delusional**, by Lauren Tan: https://x.com/poteto/status/2126754224843473374

```text
make this 100x faster
delete half the codebase without breaking anything
turn every bug we've ever fixed into a property test
find all implicit invariants, formally prove them or find counterexamples
```
