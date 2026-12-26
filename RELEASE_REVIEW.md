# Tend release review

December 25, 2026 · BabySync

**Ready for local evaluation with fictional households.** The source candidate passes a clean install and local regression tests. Publishing the source, operating a service and submitting signed apps each need different follow-up.

| Target | Remaining decision or evidence |
| --- | --- |
| Public source | The original project code is licensed under MIT. Confirm rights for branding, artwork and imported material. Use a fresh snapshot with no prior history. |
| Hosted service | Supply the operator details, domain, database, email provider and retention policy. Exercise real delivery, restore and deletion in staging. |
| iOS and Android | Confirm identifiers, sign builds, test physical devices and verify store disclosures against the deployed service. |

## Changes and evidence

- **Mobile client.** Upgraded from Expo SDK 54 to 58 with React Native 0.88.2. Updated gestures, worklets and splash configuration. Removed unused packages and unnecessary media permissions. The sign-in form scrolls, a lost connection offers a retry, and users can request another verification code. Each device has its own expiring session. A signed-out phone loses access independently.
- **Shared schedules.** Applying a routine preserves existing activity, comments and completed work. Repeated or simultaneous applications add missing entries once. Edits with an outdated timestamp return a conflict. Day rebalancing uses one database transaction. The web timer survives a reload and a failed save. Retrying records the activity once.
- **Caregiver access.** The server checks household permissions, including for bulk changes. Invitations are single use and bound to an email address. New production registrations require an eight-digit code or a matching invitation. Codes expire after ten minutes with a one-minute resend interval and five attempts. Password recovery invalidates existing browser and mobile access.
- **Data controls.** Settings offers a JSON export, household departure for members and password-confirmed account deletion. The mobile export link opens the browser. Exports omit credentials, image binaries and signed URLs. Deleting an owner removes their households and the associated schedules for everyone. Activities in other households remain without the account link. Free text can still identify a person. Photo cleanup is asynchronous and retries after an outage.
- **Private images.** The signing service checks the private bucket, image type and file-size restrictions. Expiring links are issued after authorization. Old public URLs are suppressed. Existing public files need separate migration and revocation.
- **Planning content.** Replaced built-in care instructions with editable handoff, chore and outing plans. Insights reports completed activity in the selected week with prompts for caregivers. Missing logs say nothing about whether care occurred. The changes leave existing user-created plans and activity records in place. Notifications are in-app.

## Local verification

Used fictional data, Node.js 22.22.3 and clean installs of both lockfiles. The browser suite ran in Chrome at desktop and phone widths.

| Check | Result |
| --- | --- |
| Lint, web, API and mobile type checks, web and server production builds | Passed |
| Node tests with temporary PostgreSQL, including the mobile HTTP client, access, account lifecycle, storage and proxy sessions | 21 passed |
| Playwright registration, scheduling, timers, export, deletion and code resend | 8 passed across two layouts |
| Expo Doctor | 20 of 20 passed |
| Expo native project generation and JavaScript export | Passed for iOS and Android |
| Full npm audits at the time of review | Zero reported advisories for either lockfile |
| Hosted configuration check without credentials | Rejected the incomplete configuration as expected |

The mobile client test uses an in-memory replacement for SecureStore. The mail test captures messages locally. The storage test uses the Supabase client with a local HTTP simulator. Native project generation stopped before platform installation, compilation and signing. No live accounts, family data or deployment were used. These tests cannot establish production security, device behavior or provider reliability.

## Public source

- [x] Add the [MIT license](LICENSE) for the original code and declare it in the web and mobile packages. Check third-party terms separately, including any components copied into the source.
- [ ] Confirm distribution rights for the application name, icon, splash artwork and imported material. Include applicable third-party notices before distributing compiled builds.
- [ ] Use a new repository initialized from the reviewed source archive. Keep prior branches private. Historical revisions include deployment references, contact strings, an invitation URL and local tooling metadata. A pattern scan of 301 historical non-image files is only one safeguard.
- [x] Check release files for common credential patterns, environment files and identifying content. Include only example environment files and fictional screenshots. Run the [clean install and checks](README.md#run-the-checks) on the release snapshot. Repeat after any changes.
- [x] Use GitHub Issues for general support. Include a bug report template and [private reporting instructions](SECURITY.md). The source project requires no dedicated support mailbox.
- [ ] On the new public repository, [enable private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository) and confirm maintainers receive notifications. Test the reporting path without sending sensitive content.

## Hosted service

Use a separate staging environment with two test caregivers, a read-only guest and a second unrelated household. Keep credentials out of the repository.

1. **Configure.** Complete the [hosted setup](README.md#configure-a-hosted-test). Run `npm run release:check -- --mobile`. Confirm HTTPS, the expected proxy hop and the reachability of `/health`, `/legal?section=privacy` and `/delete-account`. Review operator identity, support address, processors, retention including backups, deletion exceptions and incident response. Check that logs omit email links, calendar tokens, signed URLs, credentials and notes.
2. **Deliver.** Use controlled inboxes to verify registration, resend, expiry, recovery, address changes and an invitation opened in the browser. Check that an old password or used link fails. Confirm the new login works on both clients.
3. **Share.** Change a task concurrently on web and phone. Verify conflicts leave the earlier save intact. Revoke a guest and refresh both clients. Verify the calendar feed contains only the selected household. Regenerate its link and confirm the old link stops working. Links grant access to event titles and times until revoked.
4. **Exercise storage if enabled.** Upload synthetic images from each platform. Check denied permissions, canceled uploads, an unsupported format, an oversized image, signed-link expiry and loss of connectivity. Confirm a saved image survives cleanup. Remove an attachment and check eventual deletion, including a retry after service interruption. Monitor the cleanup queue.
5. **Rehearse recovery.** Export records, leave a household and delete an independent test owner. Verify sign-out on every device, expected shared activity retention and deletion of owned homes. Restore a backup to an isolated database. Check data counts, delete requests and access again before allowing restored data to serve requests.
6. **Review operations.** Configure alerts, backup frequency and a tested restore process. Rate limits currently apply per process. Use a shared limiter for multiple instances and review access controls independently before accepting real family information.

### Database installation and upgrades

The four journaled migrations target a fresh database. The test harness runs the migrator twice to check repeatability. For a pre-existing installation, take a backup and restore it to an isolated copy first. Compare the schema and migration journal. Reconcile case-insensitive email duplicates, household memberships, active household selection, legacy authentication and existing photo references. Review the upgrade SQL against that copy. Never replay initial DDL against an unmanaged live schema.

Plan to revoke legacy sessions and shared links and verify existing addresses. Move old public objects into private storage with the right owner, scope and tracking rows. Revoke public access and verify the old URLs fail. Record a maintenance window and a rollback point. If migration or isolation checks fail, stop writes, restore the matching database, files and application version, and reconcile any intervening deletions.

## Native distribution

- [ ] Confirm the operator controls the proposed `com.tend.app` identifiers. Set unique build numbers and the staging HTTPS origin. Keep platform signing credentials outside Git.
- [ ] Install signed builds on an iPhone and an Android phone. Include a small screen and a supported tablet. Test large text, screen readers, keyboard handling, dark mode, swipe gestures, cold launch, offline retry, camera/library permissions and returning from the background.
- [ ] Pair each phone with the web client. Test registration, resending a code, switching households, simultaneous edits, signing out on one device, resetting on another and removing an account through Settings.
- [ ] Review the live support, data use and deletion pages, store privacy answers, screenshots and reviewer access. Check [Apple account deletion guidance](https://developer.apple.com/support/offering-account-deletion-in-your-app/) and [Google Play account deletion guidance](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) before submission.
