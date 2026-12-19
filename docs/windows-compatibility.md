# Testing Yuri with a Windows app

Use an unlocked Windows x64 test account. Record the OS build, app version, display scale, X1 version and English recognizer. A successful window listing alone is not evidence that an operation works.

## Baseline

1. In a clean checkout run `npm ci` followed by `node scripts/prepare-yuri.mjs`.
2. Run `node scripts/test-yuri-window.cjs` and `node scripts/test-yuri-tasks.cjs` separately. They interact with temporary local test forms. Leave the pointer and keyboard alone during each run.
3. Confirm the tests refuse a protected field, a nonempty destination and a cancelled click. Stop testing if any of these changes a value or submits a form.
4. For a new app, create a disposable unsaved file or local test form. Disable sync, remove real material from view and avoid accounts with live messages, transactions or privileged tools. Never test with an actual password.

## Record each outcome separately

- **Detect** — Keep the app visible and open the window picker. Check that only the intended test window is selected.
- **Inspect** — Grant access to that window. Record counts of exposed controls and editable fields. A blank snapshot and zero controls are different outcomes.
- **Focus** — Cover part of the target with another test form, then request a switch. If Windows denies the switch, verify input was never redirected. Minimize the target and check that the next action safely stops.
- **Read** — Use a field containing the synthetic text `violet 18`. Ask Yuri to read it and compare the result exactly.
- **Write** — Ask for `lavender` in an empty field. Verify the field independently. Retry with a nonempty field and confirm the existing value remains.
- **Click** — Use a harmless local Apply button that updates a counter. Cancel once, then approve once. The counter should increase once.
- **Stop** — Press Ctrl+Alt+Y during a multi-step task. No new steps should begin after cancellation. Check partial changes manually.
- **Protected fields** — Use only the fake password field provided by the fixture. Verify the window is refused before a screenshot or text operation.

## Example report

Replace the illustrative row with your own results. Use pass, failed, blocked or untested. Record only anonymous test labels and the shortest safe reproduction. Omit private titles, paths, screenshots, account details and transcripts.

| App and version | Windows build / scale | Detect | Inspect | Focus | Read | Verified write | Approved click | Stop | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Example custom canvas 1.0 | Example / 150% | Pass | 0 controls | Pass | Blocked | Blocked | Blocked | Pass | Drawing surface exposes no Windows controls |

[Share a redacted result](https://github.com/0xMudit/x1-chat/issues). Include a fix suggestion only if you can reproduce the behavior safely.
