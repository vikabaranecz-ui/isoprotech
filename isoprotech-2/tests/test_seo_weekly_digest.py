import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import seo_weekly_digest as d

DAY = "2027-01-04"


def issue(mode, created="1", day=DAY):
    return {"title": f"SEO Weekly — {day} — {mode}", "created_at": created, "html_url": "https://x/1",
            "body": "## Notification summary\n- Goal progress: Top 5 3/40\n\n## Other\n"}


class DigestTests(unittest.TestCase):
    def run_main(self, day, sent=0, reports=None):
        reports = reports or [(n, issue("MONITOR")) for n, _ in d.SITES]
        env = {"GITHUB_REPOSITORY": "o/r", "TELEGRAM_BOT_TOKEN": "t", "TELEGRAM_CHAT_ID": "c",
               "WAIT_MINUTES": "0", "DRY_RUN": "", "GITHUB_OUTPUT": tempfile.mktemp()}
        with mock.patch.dict(d.os.environ, env), mock.patch.object(d, "datetime") as dt, \
             mock.patch.object(d, "gh_json", return_value={"total_count": sent}), \
             mock.patch.object(d, "collect", return_value=reports), \
             mock.patch.object(d, "send_telegram", return_value=True) as send:
            dt.now.return_value = day
            self.assertEqual(d.main(), 0)
        return send

    def test_one_message_covers_all_three_sites(self):
        send = self.run_main(datetime(2027, 1, 4, 8))
        self.assertEqual(send.call_count, 1)
        for name, _ in d.SITES:
            self.assertIn(name, send.call_args.args[2])

    def test_nothing_on_tuesday(self):
        self.run_main(datetime(2027, 1, 5, 8)).assert_not_called()

    def test_nothing_when_already_sent(self):
        self.run_main(datetime(2027, 1, 4, 20), sent=1).assert_not_called()

    def test_missing_report_still_sends_one_message(self):
        send = self.run_main(datetime(2027, 1, 4, 8), reports=[(n, None) for n, _ in d.SITES])
        self.assertEqual(send.call_count, 1)

    def test_not_sent_if_marker_check_fails(self):
        with mock.patch.object(d, "gh_json", return_value=None), self.assertRaises(SystemExit):
            d.already_sent("o/r", DAY)

    def test_completed_report_beats_blocked_and_old_ones(self):
        got = d.pick_report([issue("BLOCKED", "3"), issue("MONITOR", "2"), issue("MONITOR", "9", "2026-12-28")], DAY)
        self.assertEqual(got["created_at"], "2")


if __name__ == "__main__":
    unittest.main()
