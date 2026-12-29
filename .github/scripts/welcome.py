"""Welcome first-time PR authors using repository metadata only."""

import json
import os
import subprocess

MARKER = "<!-- x1-first-contribution -->"


def api(path, body=None):
    command = ["gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/{path}"]
    if body is not None:
        subprocess.run(command + ["--method", "POST", "--input", "-", "--silent"],
                       input=json.dumps({"body": body}), text=True, check=True)
        return
    pages = subprocess.check_output(command + ["--paginate", "--slurp"])
    return [row for page in json.loads(pages) for row in page]


def message(repo, login):
    return (
        f"{MARKER}\nThanks for your first X1 Chat pull request, @{login}! "
        "Please link the issue and tell us how you tested the change. "
        "If possible, attach a screenshot or short video showing the issue and the fix. "
        "Please hide private information first.\n\n"
        f"Need a hand? [Ask a question](https://github.com/{repo}/discussions/categories/q-a) "
        "or [find another starter task](https://x1-chat-0x-mudit.vercel.app/contributors#start)."
    )


def welcome(repo, preview=None):
    owner = repo.split("/")[0].casefold()
    # Include closed and merged PRs, even if the author has since renamed their account.
    history = api("pulls?state=all&per_page=100")
    if preview is not None and not any(p["number"] == preview for p in history):
        raise ValueError("Unknown preview PR")
    seen = set()
    for pr in sorted(history, key=lambda p: p["number"]):
        number = pr["number"]
        author = pr.get("user") or {}
        returning = author.get("id") in seen
        seen.add(author.get("id"))
        selected = pr["state"] == "open" if preview is None else number == preview
        if not selected:
            continue
        if author.get("type") != "User" or author["login"].casefold() == owner:
            print(f"#{number} skipped (owner or non-user)")
            continue
        if returning:
            print(f"#{number} skipped (returning contributor)")
            continue
        path = f"issues/{number}/comments"
        if any(MARKER in (c.get("body") or "") and
               (c.get("user") or {}).get("login") == "github-actions[bot]"
               for c in api(path + "?per_page=100")):
            print(f"#{number} already welcomed")
            continue
        body = message(repo, author["login"])
        if preview is not None:
            print(f"Preview only for #{number}\n{body}")
        else:
            api(path, body)
            print(f"Welcomed #{number}")


if __name__ == "__main__":
    # Only automatic runs can post. A missing or malformed preview fails closed.
    event = os.environ["GITHUB_EVENT_NAME"]
    if event == "workflow_run":
        welcome(os.environ["GITHUB_REPOSITORY"])
    elif event == "workflow_dispatch":
        welcome(os.environ["GITHUB_REPOSITORY"], int(os.environ["PREVIEW_PR"]))
    else:
        raise ValueError("Unexpected event")
