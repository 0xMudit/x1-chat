# Future Windows release signing

The [code signing policy](code-signing.md) names the maintainer and explains what users can verify. Betas 32 through 34 have no Windows publisher signature. The exact tag v2.0.2-beta.34 uses the signed manifest alone. Subsequent beta tags require SignPath credentials and both approvals. Missing credentials never trigger an automatic fallback.

## Set up after Foundation approval

1. Use the Foundation invitation to activate the account with multi-factor authentication. Confirm the approved project, repository and publisher identity. Follow the [GitHub Actions integration guide](https://docs.signpath.io/trusted-build-systems/github) and restrict any SignPath GitHub App installation to **0xMudit/x1-chat**.
2. In SignPath require trusted GitHub Actions builds for this repository and the Windows workflow on reviewed release tags. Assign a release submitter with no approval privileges. Require a human approver for each request. Do not enable automatic approval. Use the Foundation production certificate and timestamping.
3. Install [app.xml](../build/signpath/app.xml) and [installers.xml](../build/signpath/installers.xml) as separate ZIP artifact configurations. Check both against SignPath’s schema and the project’s assigned permissions. Each requires a version parameter. The project’s four app executables are signed before packaging. The second request covers the two NSIS installers. Do not sign third-party runtime binaries. The NSIS-generated uninstaller is outside these two requests.
4. In the [GitHub environment](https://github.com/0xMudit/x1-chat/settings/environments), keep **x1-windows-beta** restricted to Windows beta tags. Store the new submitter token in the environment secret **SIGNPATH_API_TOKEN**. Never put it in code, logs, chat, issues or a pull request. Keep the existing **X1_BETA_SIGNING_KEY** for Ed25519 manifests. It is separate from the Windows publisher certificate.
5. Set these environment variables to the exact identifiers assigned in SignPath. Do not use display names or put tokens in variables.

| Variable | Value |
| --- | --- |
| SIGNPATH_ORGANIZATION_ID | Foundation-provided organization UUID |
| SIGNPATH_PROJECT_SLUG | Approved X1 Chat project slug |
| SIGNPATH_POLICY_SLUG | Manual production signing policy slug |
| SIGNPATH_APP_CONFIG | Configuration slug for app.xml |
| SIGNPATH_INSTALLERS_CONFIG | Configuration slug for installers.xml |

## Rehearse without publishing

Run **Actions → Windows beta → Run workflow** on a **branch**. Keep the rehearsal environment empty. This runs tests, builds the same app, validates metadata, packages setup and the app-only update, and proves that the signature checks refuse unsigned files. It installs only on the disposable runner and tests model startup, patch reconstruction, upgrade and browser automation. It cannot test the Foundation API, timestamping or a production certificate. Never use a tag for a rehearsal.

## When the release is authorized

Review the exact commit and confirm all checks. The application version, lockfile, preceding patch baseline and tag must agree. Only tag the reviewed commit on main once the protected environment is ready. A tag starts a public release. Do not create a separate draft first.

Check the source commit, workflow run and files in SignPath before manually approving each of the two requests. Each has a 50-minute timeout. Before packaging, verify that the signed application name and version agree. The release checks require a valid timestamped Authenticode signature issued to SignPath Foundation on every returned file. A different certificate identity requires investigation. Missing credentials, rejected signatures, unexpected files or a failed reconstruction must stop the release.

Only after publisher signing does the workflow build the update patch, sign the manifest and publish the verified assets. Confirm the GitHub release and repeat the upgrade test from the preceding release on a separate machine. Refresh the website’s signed metadata and replace the pending-status notice after verifying the first signed release.
