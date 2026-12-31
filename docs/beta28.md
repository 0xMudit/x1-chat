# X1 Chat for Windows · Beta 28

## Install and recover

Use Windows 10 or 11 x64. Keep 3 GB of free storage for updates and more for optional models. New installations require internet to download the starter text model and image projector. Verify the installer with SHA256SUMS.txt. Windows may list an unknown publisher during the beta.

If the transfer stops, check storage and connectivity, then select the same model. X1 verifies the complete file before using it. If the engine stops, let it restart, then retry your last message only if you still want it sent. Repeated failures leave the workspace open. Choose CPU and the starter model, and close memory-heavy applications.

In Workspace, choose Back up. Keep the unencrypted file private. Restore makes new copies. Backups contain saved conversations, images, bookmarks, category labels and branches. Instructions are optional. Backups exclude temporary chats, credentials, learned preferences, drafts and downloaded weights. Maximum import is 2,000 conversations and 256 MiB.

## Update recovery

Choose Settings → Updates → Check for recovery. X1 checks the cached previous application against signed GitHub metadata and requires confirmation. The same installer is rechecked at exit. A compatible restored build pauses updates until a manual check. Beta 27 and earlier ignore this pause. Recovery becomes available after a compatible updater has retained an earlier installer. If X1 cannot open, use a verified setup package from GitHub. Keep a private chat backup before repairs.

## Release checklist

1. Run type checking, lint, unit tests, the production builds and generated speech tests. Use disposable profiles and test pages for browser checks.
2. Validate clean setup, interrupted and resumed transfers, a signed patch, chat history, startup and a local reply. Compare both model hashes, sizes and modification times before and after an upgrade.
3. Record independent results for 4, 8, 16 and 32 GB of RAM and CPU, Intel, AMD and NVIDIA graphics. Collect two weeks of opt-in feedback. Report failures with sanitized reproduction steps and screenshots if possible.
4. Before a final release, review licensing and notices, release notes, credentials and publisher identity. Require no unresolved critical or high-severity defects or known data loss. Day-level reports alone cannot establish a per-session crash-free rate.
5. A final Windows tag must match the package version, include docs/releases/VERSION.md, and have a trusted Windows certificate and the existing manifest signer configured in Actions. The stable workflow fails closed if the signature check fails. Do not use the stable tag for a beta.

Report problems at [GitHub Issues](https://github.com/0xMudit/x1-chat/issues). Omit private messages, documents, recordings, keys and account details.
