---
name: trigger-animation-performance--perf-marquee-code
tags: [trigger, animation-performance]
allowed_tools: [Read, Glob, Grep, Skill]
runs: 3
---

this logo marquee is janky on older laptops, any idea why?

```css
.marquee-track { position: relative; animation: scroll 20s linear infinite; }
@keyframes scroll { from { left: 0; } to { left: -100%; } }
```
