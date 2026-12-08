# Gradebook V1 release gate

Status: WIP, **do not merge to main or promote preview**.
Base: 22dbb3e50ce2ef2eb839e79ff460ccd137b6aa8a.

The shared shell, hero, tokens and initial table/score/toolbar primitives have been extracted. The remaining screens still require JSX migration, legacy style isolation, modal/drawer work, responsive refinement and a full regression audit. No database schema, header/footer or business formulas have been changed.

The branch-only workflow uses an isolated local offline QA session with fictional test records. It must never run against a remote deployment. Browser captures and geometry checks are necessary but not sufficient: inspect all screenshots and verify real authenticated workflow, data isolation, egress and release alias before production. All unverified gates remain PENDING.
