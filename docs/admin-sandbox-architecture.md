# Admin Sandbox — implementation stage 1

Production remains untouched. Use a separate origin, a static-only build, no production Supabase or Vercel credentials, and a sandboxed cross-origin iframe. The original React application is loaded only after an origin- and source-checked snapshot handoff. Existing offline storage adapters provide the initial local homeroom and gradebook simulation. A simulated admin identity is never a production Supabase principal.

Do not enable until a server-authorized, password-rotated snapshot source and the production launcher are implemented, the dedicated deployment has the restrictive CSP, and browser integration tests pass. No real student snapshot may be committed to Git or embedded in public build output. Do not give vanthanhpek an actual admin role.

The snapshot adapter currently supports homeroom and gradebook only. Online administration, external integrations, real account creation, real publication and notifications need explicit local implementations. Unsupported operations must fail closed, not pretend success. The full Admin workspace and data parity are not established.

Required test: real account vanthanhpek receives only its authorized snapshot, a different account cannot request it, production database hashes unchanged after simulated edits, no outbound POST/PUT/PATCH/DELETE, reset restores snapshot, actual Admin unchanged.

## Stage 2: safer transfer and storage

Use protocol v2, per-frame nonce, source/origin validation, a verified ready message before any snapshot RPC, mounted-shell acknowledgement, and cancellation on stale generation or timeout. Local and session storage are replaced with memory-only stores before the original app imports; IndexedDB and service-worker registration are disabled. Reset replaces only the isolated document. Exiting discards the seed. No production activation until an actual build and end-to-end tests succeed. 33 core unit assertions passed in Node.js against Git blob-verified copies. Browser integration remains unverified; local Chromium navigation was blocked by the testing environment. Vercel Git deployment currently fails with HTTP 429.
