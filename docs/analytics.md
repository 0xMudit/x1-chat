# Optional installation analytics

Desktop Beta 27 adds **Settings → Privacy → Share usage statistics**. Android has the same switch in Settings. The default is off. A new random ID is generated only after consent. Disabling the switch aborts pending requests and removes the local ID. Re-enabling starts a new ID. There is no account association or hardware fingerprint.

## Reading the dashboard

1. Open [Private analytics](https://x1-chat-0x-mudit.vercel.app/admin/analytics). Enter the owner email. On first use, choose a unique dashboard password of at least 12 characters.
2. Open the emailed sign-in link in the same browser within ten minutes. First-time password enrollment completes only after verification. Subsequent sign-ins require both the saved password and a new email link.
3. Sign out on shared devices. The signed, Secure, HttpOnly, SameSite=Lax cookie expires after eight hours.

Only the preconfigured owner can sign in. The previous SQL login is removed. A private database row binds the challenge to the browser. Five link attempts and ten password attempts per ten-minute window are allowed. Email delivery also depends on the Supabase project quota.

## Interpreting the totals

- Each installation represents an opted-in app profile. New installations are first reports. Reinstalling, changing profile or opting back in may change the ID. Neither uninstalls nor offline devices can be counted reliably.
- Active means an app foreground or interaction report arrived on that UTC day. Windows tray startup and background-only update checks do not start a new active day. Time windows include today. Day 7 retention uses the 30 cohorts first seen 7–36 days ago.
- Reports are coalesced. Repeated check-ins merge flags and model names into one daily row. Each installation can use several models. Temporary chat replies skip model reporting. API providers and custom model names are reduced to broad categories.
- An upgrade means a newer version launched after a previously observed version. Failure flags cover detectable failed downloads or update operations. Windows renderer failures and fatal Android JavaScript errors are best effort. No crash dumps, exceptions, audio, prompts or responses are uploaded. Abrupt termination or long offline periods may lose observations.
- The startup median uses the first sample per reporting installation per UTC day. Windows measures Electron process start to main page load, Android measures the JavaScript startup clock to workspace mount. This does not measure inference latency.
- Supabase stores a hash of the installation ID. A separately keyed daily network hash limits ingestion to 1,000 requests per network address per UTC day. The endpoint is public for unsigned clients. Counts can be affected by spoofed reports, shared networks or blocked requests. Vercel handles the network request and may keep its own infrastructure logs.
- Daily activity expires after 90 days, installation records after 365 inactive days. A scheduled cleanup runs at 00:05 UTC. Past reports are not linked to a new ID after opting out.

## Deployment

Use the migrations in `supabase/migrations` on the X1 project. After the first migration provision distinct random 32-byte read and write secrets as 64-character hex values. The private table `x1_metrics.keys` stores only the lowercase SHA-256 hex digest of each UTF-8 secret under the corresponding purpose (`read` or `write`). The site uses a production-only sensitive Vercel variable `X1_ANALYTICS` containing JSON with `url`, `key` (Supabase publishable key), `read`, `write` and an independent 32-byte hex `session` secret. Never use a public environment prefix or a Supabase service key. Changing the session secret invalidates issued cookies.

Run `node --test website/tests/*.cjs` and `npm test` before deployment. Verify guest denial, code replay denial and idempotent reporting in an isolated project. Android source lives in the separate local mobile workspace. Keep its copy of the reporting client aligned with `desktop/analytics.cjs`.

Provision one lowercase owner email in the private x1_metrics.owner table. Keep public API roles revoked. Allow the exact production /admin/confirm URL in Supabase Auth. Set the email link lifetime to 600 seconds. X1 binds the link to a browser using PKCE. It does not save the Supabase access or refresh token. Keep the server's session secret stable because it also protects the dashboard password verifier.

## Owner recovery

To revoke all browser sessions and outstanding email challenges, set the server-only production variable `X1_OWNER_COOKIE_GENERATION` to a fresh random UUID in Vercel and redeploy. Verify the old browser returns to the sign-in screen. Never remove or reuse an earlier generation. Restrict access to superseded deployments. Keep the session secret unchanged for ordinary sign-outs.

For a forgotten dashboard password, first secure the owner mailbox and revoke browser sessions as above. The database administrator can clear enrollment in the Supabase SQL editor using the statement below. Confirm the owner address independently first. This operation keeps the existing email address, requires a fresh email verification, and does not change the Supabase account password.

```sql
update x1_metrics.owner
set password_hash = null, salt = gen_random_uuid(), pending_hash = null,
    challenge = null, expires = null, guesses = 0, attempts = 0, sent_at = null
where singleton;
```

Open the production dashboard, choose a new unique password and complete the email challenge in that browser. Never include passwords, sign-in links or production environment values in issue reports.
