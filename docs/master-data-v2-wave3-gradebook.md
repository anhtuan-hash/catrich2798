# Master Data V2.0 – Gradebook consumer (review branch)

Wave 2 deployment f41bd6bf05ed1e1c4454c04eeb2d037f580143aa: Vercel preview READY, production untouched. 18 unit checks passed in local and included in release gates. Proposed assignment RPC is not installed, so the preview still relies on the existing DB projection until release.

## Gradebook read-through changes
- Assigned gradebooks read exact school-year/class roster. No legacy promotion or automatic creation from a teacher's local list. Missing cloud row and verified zero students are distinct.
- True master snapshots attach by immutable roster ID first, then unique code, then unambiguous demographics. The existing local student IDs, grades and notes remain. Unmatched local historical records remain archived (not deleted and not counted active); private gradebooks retain additive behavior. If master read fails, do not archive local records or write to master.
- Active assigned gradebooks have readonly membership, with CSV export, search, active/archive filters and subject-specific note editing. Private gradebooks keep their previous create/import/archive workflow. Existing marks can still be entered. Historical, revoked, or unresolved assignments cannot mutate shared roster. Gradebook no longer flushes its old canonical-write queue: queued operations remain stored (not silently discarded), need review/migration before release.
- On same-tab registry/roster events and on focus after a minute, refresh assignment scope (bounded, latest request wins). Existing scoped roster subscription still reads live changes.
- Common low-level Gradebook roster writers reject assigned canonical keys. Homeroom's separate legacy writer is NOT migrated in this wave; database guard is still staged, not applied.

## Evidence
25/25 local tests across roster, school assignment, and Gradebook source/permission handling, plus existing verified-roster bridge/history regression passed. Tests use isolated synthetic fixtures only. Build and authenticated responsive/UAT still separate.

## Remaining
- Finish Homeroom, Attendance, Assessment, Weekly Practice and Dashboard consumers; check direct RPC and pending queues for writes before enabling canonical database guard. Integrate assignment change propagation across devices/roles; validate revocation and current-year filters.
- Implement atomic cross-class transfer, global uniqueness/role enforcement, complete full-system authenticated UAT on isolated database, then seek production approval. No fake or live rows created, edited, or deleted in these checks.
- New progress estimate 62% = 55% wave 2 + 7% weighted consumer integration. This is implementation progress, not a claim all apps are ready.
