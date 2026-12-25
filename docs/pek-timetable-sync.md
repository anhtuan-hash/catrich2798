# Pétrus Ký timetable sync

The source is the public timetable page and the school's embedded public lookup transport. This is not an official supported integration API. No authentication bypass; no student or grades data are accessed. Get school approval before enabling recurrent requests.

## Deployment gate (not enabled on this branch)

1. Test the preview against a separate Supabase test database. Apply `supabase/migrations/20261224150000_pek_timetable_sync.sql` there first. Confirm staff and student authorization, responsive layout and existing dashboard behavior.
2. After explicit production approval, apply the same isolated migration to production, verify the existing server-side Supabase service role configuration, and set `PEK_TIMETABLE_SYNC_ENABLED=true`. Store `CRON_SECRET` as a server-only random secret; never expose it in the client.
3. Run **Đồng bộ nguồn** as admin/TTCM; verify the active version and next effective date. For Vercel Hobby legacy Cron, add to vercel.json:
   ```json
   "crons": [{"path": "/api/pek-timetable-cron", "schedule": "0 22 * * *"}]
   ```
   This runs daily near 05:00 Vietnam time (delivery may be delayed); faster checking requires an appropriately supported scheduler. An authorized scheduler may GET the same URL with Authorization: Bearer CRON_SECRET. Never commit the secret. No active cron was added to this branch.
4. Verify logs and the dashboard's last successful check; disable by removing the schedule and setting the flag false. Valid snapshots remain available.

## Behavior

Only published versions are considered, using Vietnam dates. A new version is collected when detected; current and nearest upcoming versions are retained. A same-ID change is checked again after 24 hours or during an authorized manual sync. Source errors do not overwrite validated snapshots. Source IDs are retained; automatic profile matching is exact normalized full-name matching, with manual selection when missing or ambiguous. Class/subject views derive from the collected teacher timetable and may omit non-teacher events. Source schedule changes are not pushed in real time; latency depends on scheduler frequency. Withdrawal of an already collected version requires administrative review; historic snapshots are intentionally retained.

## Tests

`node scripts/test-pek-timetable-sync.mjs` tests parsing, dates, source restrictions and validation. `node scripts/test-vercel-hobby-function-budget.mjs` checks the existing function limit. No new Vercel function is created. The release build runs the new regression check.

## Production source failure handling

Production has a daily cron configuration at 05:00 Vietnam time (delivery may be delayed). An upstream HTTP 403 is not retried or bypassed. Logs distinguish school-page, school-frame and school-lookup stages. The UI shows the last successful check and latest failure, with a localized denial message after manual sync. When the source is unverified and the saved snapshot belongs to an earlier week, the calendar displays that saved week, not a falsely current week. A current check is required before relying on updates. For persistent access denial, contact the school administrator for an approved integration/access method; the last validated snapshot remains available.
