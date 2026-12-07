# Huế in Motion — offline Chromium verification

Source commit tested: 3acfb832cf793b494faa28e1a4e648932c976ef6.
Exact Git blob hashes verified with git hash-object:
- motionRuntime.mjs: f2c5150313c77505ff23a083a5907e4b8e461d93
- motion.css: e9dc5f637d171ea258568139866f4cefab0daa8a

Executed Chromium with Playwright in an isolated local HTML fixture using the
actual motion source (ES module export syntax removed only for script injection),
the actual stylesheet, matching route selectors and embedded test SVG images.
No production credentials or Supabase project were contacted.

| Viewport | Loads | Scroll cycles | New requests after initial load | Hero geometry unchanged |
|---|---:|---:|---:|---|
| 1440x900 | 2 | 40 | 0 | Yes |
| 390x844 | 2 | 40 | 0 | Yes |

Observed actual animationstart events for rise, stagger, mask, editorial line,
footer rule and scroll-driven decorative parallax. Home reveal fired once per
installation. Eight additional route selector fixtures passed in each viewport.
Reduced-motion and global motion-off checks passed. No page errors.
Disposal removed all runtime animation and active attributes.

Limitations: this is an isolated module test, not full Brianverse end-to-end
verification. It is not a cold/warm production cache measurement, actual
Supabase billing measurement, authenticated role test or cross-browser audit.
The production gate remains closed until actual app network and visual
comparison are independently verified. Footer currently has no separate
heritage artwork layer; only its existing editorial rule is animated.
Header retains the pre-existing pinned collapse behavior. Seasonal Christmas
mode is intentionally left unchanged. The code adds no external resources.
