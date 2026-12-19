# Integration candidate — Master Data V2 + all-class mock examinations

This is a separate **feature testing branch** based on the live production commit b3c83b501c5dec1ab3615c2d215b462a6189378c. It incorporates the tested Master Data V2 wave 5 source changes from e4acb043582aac8ffe2159293f96ad6f761d6f24. No production ref or domain is changed, and no database migration is run.

- Common ancestor: 51b8645eeeee1ac3b2db77a487f6aed999dadf66.
- Nine production-only file changes were examined: seven restored exactly from production; GradebookStudio.jsx combined without conflicting lines; English translation dictionary preserved both versions after resolving one insertion conflict.
- Verified 3,383 translation keys preserve every original feature and production mapping.
- Executed the all-class mock-examination regression on the candidate: PASS for all-grade access, zero score, score separation, normalization and CSV behavior. Added this regression to the Vercel release checks; Master Data roster-reconciliation regressions remain enabled.
- Source-only compatibility is not authenticated integration or database migration approval. No production rollout. Review SQL, isolated authorized UAT, attendance backend linking and GVCN handover remain blockers.

Wave 6 authorization checkpoint adds review-only roster policy, unambiguous assignment RPC and weekly dashboard permission revisions; see master-data-v2-wave6-rls-review.md. Local focused tests pass 42/42.
