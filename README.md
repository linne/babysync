# BabySync

BabySync is an open-source planner and activity log for caregivers. Share a daily schedule, assign tasks, time a nap and leave a note for the next shift. The app appears as **Tend** on screen.

The React web app and the Expo apps for iOS and Android share an Express API and PostgreSQL database.

[Try it locally](#try-it-locally) · [Run the mobile app](#run-the-expo-app) · [View the phone layout](docs/phone.png) · [Report a bug](https://github.com/linne/babysync/issues/new/choose)

![A sample day in Tend showing two caregivers and their share of the scheduled tasks](docs/schedule.png)

## Try it locally

Use Node.js 22.22.x and npm. Run as a regular user on a machine supported by embedded PostgreSQL. The demo starts a fresh database each time and needs no external services.

```sh
git clone https://github.com/linne/babysync.git
cd babysync
npm ci
npm run demo
```

**Use fictional data in the demo.** Open [the registration page](http://127.0.0.1:4176/register). Register with a made-up email address and a new password of at least eight characters. Choose **Add task → Nap → Start Timer**, refresh the page and choose **Done**. Look in **Log**. Apply a sample routine from **Today** and check that the completed nap stays in the log.

Stop with Ctrl+C. A private browser window keeps test cookies and timers separate. The local demo disables email, invitations and photo storage. Read the [release review](RELEASE_REVIEW.md) before operating a service or distributing signed apps.

## Run the checks

From the repository root, install both sets of dependencies. Playwright uses Chrome in the standard macOS location if available. Otherwise run `npx playwright install chromium` once. Stop the demo first so port 4176 is free.

```sh
npm ci
npm --prefix mobile ci
npm run verify
npm audit
npm --prefix mobile audit
```

`verify` runs lint, type checks, both web and server builds, database and API tests, and browser workflows in desktop and phone layouts. The tests use temporary PostgreSQL instances, an in-memory mailbox and a local storage simulator. The mobile API test substitutes an in-memory keychain. To run suites individually, run `npm run build` first, then `npm test` or `npm run test:e2e`. Browser output goes into `test-results/`.

## Use a persistent development database

1. Create a dedicated, empty PostgreSQL database. Use its owner role for migrations and the API. For an existing installation, follow the migration notes in the [release review](RELEASE_REVIEW.md).
2. Copy `.env.example` to `.env`. Set `DATABASE_URL` and a fresh `SESSION_SECRET`. Generate a secret locally with `openssl rand -hex 32`.
3. Run `npm run db:migrate` from the root. Drizzle records which migrations ran. The application role needs permission to create the migration journal.
4. Run `npm run dev:server` and `npm run dev:client` in separate terminals. Visit [the web client](http://127.0.0.1:5000). Keep `BASE_URL` equal to that exact origin.

Vite proxies `/api` to Express on port 3001. The API checks permissions on household resources. The migrations enable row-level security and leave direct reads disabled for other database roles. Keep database and provider credentials on the server.

## Run the Expo app

Start both development processes above, then use another terminal.

```sh
cd mobile
npm ci
cp .env.example .env
npm run typecheck
npm run check:sdk
npm start
```

Set `EXPO_PUBLIC_API_URL` to the origin serving the web app and API. The example uses loopback for a simulator that can reach the host. A physical phone needs a reachable origin, such as a dedicated HTTPS staging site. Expo includes [public configuration](https://docs.expo.dev/guides/environment-variables/) in the client. Never put a secret there.

From `mobile/`, use `npx expo-doctor` to check SDK compatibility and `npm run bundle` to export JavaScript and assets for both platforms. For release testing set the HTTPS origin before bundling. Rebuild after changing it. The native app uses SecureStore for an independent session on each device. Follow invitation and recovery links in a browser, then open the app and sign in.

## Configure a hosted test

- Set `BASE_URL` to the public HTTPS origin without a trailing slash, `DATABASE_URL` to a private database, and `SESSION_SECRET` to a fresh random secret. Set `TRUST_PROXY=1` only behind a single trusted proxy that overwrites forwarding headers and blocks direct access to Express.
- Configure `RESEND_API_KEY` and `MAIL_FROM` on the server. Production sign-up requires inbox verification. Invitations, recovery and email changes use the same sender. For development with a test mailbox provider set `REQUIRE_VERIFICATION=1`.
- Set `OPERATOR_NAME`, `SUPPORT_EMAIL` and `RETENTION_NOTICE` to accurate, publishable information. Review `/legal?section=privacy` and `/delete-account` while signed out.
- Photos are optional. For uploads, configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_PRIVATE_BUCKET`. Set up a [private bucket](https://supabase.com/docs/guides/storage/buckets/fundamentals) with an explicit limit of at most 8 MiB and an allowlist drawn from `image/jpeg`, `image/png`, `image/webp` and `image/heic`. The API checks the bucket before signing URLs.
- Run `npm run release:check -- --mobile` to check the configuration, including `mobile/.env` or the exported mobile origin. Omit `--mobile` for a web-only deployment. This command checks format locally and prints only the names of missing or invalid settings.
- In the staging environment run `npm run db:migrate` against the dedicated test database, `npm run build` and `npm start`. Express serves `dist/` from `build/server.js`. Use `/health` for liveness. Complete the [staging checklist](RELEASE_REVIEW.md#hosted-service) before inviting families.

## Code map

| Directory | Contents |
| --- | --- |
| `src/` | React web app, Vite and TanStack Query |
| `mobile/` | Expo SDK 58 and React Native |
| `server/` | Express routes, authentication, email and storage |
| `shared/` | Schema, calendar math, planning examples and weekly summaries |
| `drizzle/` | Database migrations and journal |
| `scripts/` and `tests/` | Demo, migration, configuration checks and regression suites |

The legacy `base44` import name is a compatibility adapter to the local API. You can run this version without a Base44 account.

## Help and contributions

Use [GitHub Issues](https://github.com/linne/babysync/issues) for questions, feature ideas and reproducible bugs. Include the affected platform and steps using a fictional household. For sensitive reports, follow the [security reporting guide](SECURITY.md).

For a pull request, explain the user-visible change, include a regression test for a bug fix and run `npm run verify`. Use synthetic data for screenshots.

## License

The original BabySync code is available under the [MIT License](LICENSE). Dependencies and third-party material retain their own licenses. The code license does not grant rights to the Tend name or artwork.

The web app includes components adapted from [shadcn/ui](https://github.com/shadcn-ui/ui), copyright (c) 2023 shadcn. Those components are distributed under the same [MIT terms](LICENSE). Keep both copyright notices and the license with distributed copies.
