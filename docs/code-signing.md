# Code signing policy

This policy covers the [public Windows desktop app](https://github.com/0xMudit/x1-chat), its installer and its app-only updater. The source is available under the [MIT license](../LICENSE). [Third-party notices](../notices/THIRD-PARTY.txt) apply to dependencies and model downloads.

**Current status.** Windows Betas 32 through 36 use a signed update manifest and have no Windows publisher signature. X1 Chat does not have a SignPath Foundation certificate. Windows may show an unknown publisher warning. The workflow reserves an exception for the exact Beta 36 tag in the current release workflow. Future Windows beta tags require publisher signing unless the policy is explicitly changed.

## Who can sign

| Role | Member | Responsibility |
| --- | --- | --- |
| Author and committer | [0xMudit](https://github.com/0xMudit) | Maintains the project and its Windows build scripts |
| Reviewer | [0xMudit](https://github.com/0xMudit) | Reviews outside contributions, including dependencies and workflow changes, before accepting them |
| Signing approver | [0xMudit](https://github.com/0xMudit) | Reviews revisions and artifacts. Future SignPath requests require manual approval once signing is available. |

All signing team members must use multi-factor authentication on GitHub and SignPath. Contributors cannot initiate signing from forks or pull requests. Changes to this list require a policy update.

## What the signature covers

Only tagged releases built from reviewed X1 Chat source by the [Windows release workflow](../.github/workflows/windows-beta.yml) are eligible. Only project executables and the two project installers may be submitted. We do not submit upstream libraries or standalone third-party programs for signing. The signing service must enforce the product name X1 Chat and the same product version across a build. We require successful verification before publishing a SignPath release.

The updater also verifies a separate Ed25519 signature over the release metadata and checks the downloaded bytes. A valid update manifest alone does not establish the publisher in Windows.

## How to check

Download from the [official download page](https://x1-chat-0x-mudit.vercel.app/download). Compare the SHA-256 checksum with the download page or SHA256SUMS.txt. For releases advertised as publisher-signed, open the file’s **Properties → Digital Signatures**. Check for a valid signature from **SignPath Foundation** before running it. Stop if the signer, signature or checksum is unexpected. Report discrepancies through [GitHub](https://github.com/0xMudit/x1-chat/issues) without posting private data.

Read the [Windows privacy policy](privacy.md) before installing. You can uninstall X1 Chat in **Windows Settings → Apps → Installed apps**.
