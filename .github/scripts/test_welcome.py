import json
import subprocess
import unittest
from unittest.mock import patch

from welcome import MARKER, welcome


def pr(number, uid=1, name="newcomer", state="open", kind="User"):
    return {"number": number, "state": state,
            "user": {"type": kind, "login": name, "id": uid}}


class WelcomeTests(unittest.TestCase):
    def setUp(self):
        self.repo = "owner/example"
        env = patch.dict("os.environ", GITHUB_REPOSITORY=self.repo)
        env.start()
        self.addCleanup(env.stop)
        for attr in ("check_output", "run"):
            mock = patch("welcome.subprocess." + attr)
            setattr(self, attr, mock.start())
            self.addCleanup(mock.stop)

    def test_first_pr_posts_once_and_only_to_correct_thread(self):
        history = json.dumps([[pr(15)], [pr(10)]])
        fake = {"user": {"login": "newcomer"}, "body": MARKER}
        real = {"user": {"login": "github-actions[bot]"}, "body": MARKER}
        self.check_output.side_effect = [history, json.dumps([[fake]]),
                                         history, json.dumps([[fake], [real]])]
        welcome(self.repo)
        welcome(self.repo)
        self.run.assert_called_once()
        args, kwargs = self.run.call_args
        self.assertEqual(args[0][2], "repos/owner/example/issues/10/comments")
        self.assertIn("POST", args[0])
        body = json.loads(kwargs["input"])["body"]
        for phrase in (MARKER, "@newcomer", "screenshot or short video", "hide private"):
            self.assertIn(phrase, body)

    def test_skips_owner_bot_deleted_user_and_returning_author(self):
        self.check_output.return_value = json.dumps([
            [pr(9, 2, "Owner"), pr(8, 3, "automation", kind="Bot"), pr(7)],
            [{"number": 6, "user": None, "state": "open"}, pr(1, name="old-name", state="closed")]
        ])
        welcome(self.repo)
        self.check_output.assert_called_once()
        self.run.assert_not_called()

    def test_closed_pr_preview_is_read_only(self):
        self.check_output.side_effect = [json.dumps([[pr(1, state="closed")]]), "[[]]"]
        welcome(self.repo, preview=1)
        self.assertEqual(self.check_output.call_count, 2)
        self.run.assert_not_called()

    def test_cannot_preview_missing_pr(self):
        self.check_output.return_value = json.dumps([[pr(2)]])
        with self.assertRaises(ValueError):
            welcome(self.repo, preview=999)
        self.run.assert_not_called()

    def test_failed_comment_lookup_never_posts(self):
        self.check_output.side_effect = [json.dumps([[pr(1)]]), subprocess.CalledProcessError(1, "gh")]
        with self.assertRaises(subprocess.CalledProcessError):
            welcome(self.repo)
        self.run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
