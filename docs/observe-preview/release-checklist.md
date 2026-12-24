# Observe Studio Preview Beta 6

Scope: only preview/observe-studio-20261224 and isolated FREE Supabase project. No production migration or deployment is authorized.

## Verification
- SQL transaction: owner feedback, recipient reflection/acknowledgment, spoof/outsider denied, revoke cascade; synthetic data rolled back.
- Snapshot push requires the local session's acknowledged revision; pull before overwriting an unknown cloud revision. Conditional revision update still prevents races.
- Private evidence listing paginates up to 1,000 files; overflow reported rather than silently truncated.
- Immutable shared report with append-only two-participant discussion. UI shows the latest 100 responses; attachments remain private.

## Release gates (manual, not yet passed)
- Sign into protected Vercel branch preview and use two separate synthetic Observe accounts.
- Verify sign-up/email confirmation, snapshot push/pull, stale revision rejection, private attachment backup/restore/delete, sharing, feedback/reflection, revoke, third-account denial, logout.
- Check desktop/mobile layout, keyboard navigation, both UI languages, export, and existing Brian/PEK regression routes.
- Production integration/auth role model and migration strategy require separate approval. No automatic publication.
