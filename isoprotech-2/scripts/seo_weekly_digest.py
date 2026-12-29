#!/usr/bin/env python3
"""Send the ONE weekly Telegram message covering ISOPROTECH, Reno Rangers and WAT Agency.

Sends only on Monday (Europe/Brussels) and only once per Monday. The workflow
stores a marker artifact after a send; if that marker exists, nothing is sent.
"""
import os
import time
from datetime import datetime
from zoneinfo import ZoneInfo

from seo_weekly_notify import (
    approval_keyboard, extract_notification_summary, gh_json, parse_fields, send_telegram,
)

OWNER = "vikabaranecz-ui"
SITES = [("ISOPROTECH", "isoprotech"), ("Reno Rangers", "renorangers.be"), ("WAT Agency", "wat-agancy-web")]
LABELS = {
    "AUTO PUBLISHED": "✅ опубліковано",
    "SAFE FIX": "✅ дрібне виправлення",
    "MONITOR": "👀 спостереження",
    "NEEDS APPROVAL": "❗ потрібне твоє рішення",
    "PROPOSED": "❗ потрібне твоє рішення",
    "BLOCKED": "⚠️ аналіз не виконано (перевір ключ Claude і Google)",
}


def pick_report(issues, today):
    """Newest report issue for today; a completed report wins over a BLOCKED one."""
    found = [i for i in issues or []
             if "pull_request" not in i and (i.get("title") or "").startswith(f"SEO Weekly — {today} —")]
    found.sort(key=lambda i: ("BLOCKED" not in i["title"], i.get("created_at", "")), reverse=True)
    return found[0] if found else None


def site_lines(name, issue):
    if not issue:
        return [f"▪️ {name}: ⚠️ сьогодні звіту немає"]
    status = issue["title"].split(" — ")[-1].strip().upper()
    fields = parse_fields(extract_notification_summary(issue.get("body") or ""))
    lines = [f"▪️ {name}: {LABELS.get(status, status)}"]
    if fields.get("goal progress"):
        lines.append(f"🎯 {fields['goal progress']}")
    lines.append(issue["html_url"])
    return lines


def build_message(today, reports):
    lines = [f"📈 SEO за тиждень — {today}"]
    for name, issue in reports:
        lines += ["", *site_lines(name, issue)]
    return "\n".join(lines)


def already_sent(repo, today):
    data = gh_json(["api", f"repos/{repo}/actions/artifacts?name=weekly-seo-telegram-{today}"])
    if data is None:
        raise SystemExit("Could not check whether this week's message was already sent; not sending.")
    return data.get("total_count", 0) > 0


def collect(today):
    return [(name, pick_report(gh_json(["api", f"repos/{OWNER}/{repo}/issues?state=all&per_page=50"]), today))
            for name, repo in SITES]


def main():
    now = datetime.now(ZoneInfo("Europe/Brussels"))
    today = now.date().isoformat()
    repo = os.environ["GITHUB_REPOSITORY"]
    dry_run = os.getenv("DRY_RUN", "").lower() == "true"
    if dry_run:
        today = os.getenv("REPORT_DATE", "").strip() or today
        print(build_message(today, collect(today)))
        return 0
    if now.weekday() != 0:
        print("Not Monday in Brussels; nothing sent.")
        return 0
    if already_sent(repo, today):
        print("This Monday's message was already sent; nothing sent.")
        return 0

    deadline = time.monotonic() + 60 * int(os.getenv("WAIT_MINUTES", "40"))
    reports = collect(today)
    while not all(issue for _, issue in reports) and time.monotonic() < deadline:
        time.sleep(60)
        reports = collect(today)
    if datetime.now(ZoneInfo("Europe/Brussels")).date().isoformat() != today:
        print("Monday ended while waiting; nothing sent.")
        return 0

    keyboard = None
    iso = reports[0][1]
    if iso and iso["title"].upper().endswith("NEEDS APPROVAL"):
        fields = parse_fields(extract_notification_summary(iso.get("body") or ""))
        keyboard = approval_keyboard(repo, fields.get("review pr"))
    if not send_telegram(os.environ["TELEGRAM_BOT_TOKEN"], os.environ["TELEGRAM_CHAT_ID"],
                         build_message(today, reports), keyboard):
        return 1
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        f.write(f"sent={today}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
