# Tend development notes

See [README.md](README.md) for commands and [RELEASE_REVIEW.md](RELEASE_REVIEW.md) for release checks.

- Use fictional records in the demo, browser tests and API tests. Keep the disposable database and local mail and storage test doubles isolated from production.
- The adapter in `src/api/client.js` maps camelCase API responses for web callers that use snake_case.
- Enforce access in `server/access.ts` for each object and bulk operation. Preserve completed logs, notes and comments when merging routines. Pass the household and last-seen timestamp where applicable.
- Use server-side sessions for the web app. Keep each mobile bearer token in SecureStore and its hash on the server. Keep credentials, private URLs and records out of logs.
- Keep calendar calculations, planning examples and weekly summaries in `shared/`. Install both lockfiles and run `npm run verify` for cross-client changes.
- Generate and review database migrations. Test the journal against a fresh database. Rehearse upgrades separately on an isolated copy.
