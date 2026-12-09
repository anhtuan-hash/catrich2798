# Admin Sandbox — implementation stage 1

Production remains untouched. Use a separate origin, a static-only build, no production Supabase or Vercel credentials, and a sandboxed cross-origin iframe. The original React application is loaded only after an origin- and source-checked snapshot handoff. Existing offline storage adapters provide the initial local homeroom and gradebook simulation. A simulated admin identity is never a production Supabase principal.

Do not enable until a server-authorized, password-rotated snapshot source and the production launcher are implemented, the dedicated deployment has the restrictive CSP, and browser integration tests pass. No real student snapshot may be committed to Git or embedded in public build output. Do not give vanthanhpek an actual admin role.

The snapshot adapter currently supports homeroom and gradebook only. Online administration, external integrations, real account creation, real publication and notifications need explicit local implementations. Unsupported operations must fail closed, not pretend success. The full Admin workspace and data parity are not established.

Required test: real account vanthanhpek receives only its authorized snapshot, a different account cannot request it, production database hashes unchanged after simulated edits, no outbound POST/PUT/PATCH/DELETE, reset restores snapshot, actual Admin unchanged.
