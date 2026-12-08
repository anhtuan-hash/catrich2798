# Gradebook V1 release gate

Status: WIP, **do not merge to main or promote preview**.
Base: 22dbb3e50ce2ef2eb839e79ff460ccd137b6aa8a.

The shared shell, hero, tokens and initial table/score/toolbar primitives have been extracted. The remaining screens still require JSX migration, legacy style isolation, modal/drawer work, responsive refinement and a full regression audit. No database schema, header/footer or business formulas have been changed.

The branch-only workflow uses an isolated local offline QA session with fictional test records. It must never run against a remote deployment. Browser captures and geometry checks are necessary but not sufficient: inspect all screenshots and verify real authenticated workflow, data isolation, egress and release alias before production. All unverified gates remain PENDING.

Second iteration: imported data and rubric layouts migrated, warning rows select the corresponding intervention, class and student editing use a native dialog drawer. PDF test fixture uses the repository Noto Sans font; only the Gradebook route supplies bundled font bytes to the shared PDF exporter. Shared exporter implementation is unchanged relative to main. Browser, authenticated visual and all acceptance gates still pending until evidence is reviewed.

Browser QA on 4caa484: 6 desktop viewport cases passed (72 screen visits), mobile 390x844 failed because the fixed site navigation intercepted the first click. This iteration replaces tablet/mobile horizontal navigation with a native dialog drawer and reserves missing header offset within the Gradebook shell. No shared header/footer change. New commit requires full retest; no release approval yet.

Commit ed3f23d: i18n, Vite, score, roster, mock, exports passed; all six desktop viewport cases passed including the three analytics tabs. Mobile failed because the pinned header wrapper may have height zero even while its children occupy viewport space (see mobile-shell.css). Fix measures visible nav child rectangles, not only the wrapper; adds a center hit-test before the real click. Mobile and final release remain pending until new evidence is available.

Commit 53239f9: build, i18n, score, roster, mock and export checks passed, but all browser viewport cases failed the new visible-search assertion. Root cause: public/bes-remove-visible-search-bars.js automatically hides search inputs unless their ancestor has data-bes-keep-search="true". The new shell opts into the existing supported exception locally. The strengthened test must also verify that typing a known test student filters the table and clearing restores it. No change to the global suppression script or other apps.
