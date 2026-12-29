#!/usr/bin/env python3
"""Read-only, deterministic weekly report. No paid AI service required."""
import json
import os
import subprocess
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

def cell(value):
    return str(value if value is not None else "not measured").replace("|", "\\|").replace("\n", " ")

def build(raw, compact):
    gsc = compact.get("gsc") or {}
    score = gsc.get("growth_scoreboard") or {}
    targets = score.get("targets") or []
    if gsc.get("error") or score.get("error") or not targets:
        raise ValueError("Missing GSC target evidence")
    ads = raw.get("google_ads") or {}
    scopes = {"local": ads.get("local") or {}, "national": ads.get("national") or {}}
    volumes = {}
    for scope, data in scopes.items():
        volumes[scope] = {str(r.get("keyword") or r.get("text") or r.get("query") or "").strip().lower(): r.get("avg_monthly_searches") for r in data.get("ideas", [])}
    mappings = {}
    for r in (raw.get("gsc") or {}).get("current_query_pages", []):
        mappings.setdefault(str(r.get("query") or "").strip().lower(), []).append(r)
    lines = ["## Notification summary", "- Status: MONITOR",
             f"- Goal progress: Top 5 {score.get('top5')}/{score.get('target_count')} (original list {score.get('core_top5')}/{score.get('core_count')})",
             "- Sprint: Commercial keyword audit — no paid AI",
             "- Result: Evidence report created; no website edits performed.",
             "- Needs attention: Review commercial opportunities and missing evidence before preparing changes.",
             "- Review PR: None", "- Published: None", "",
             "## Historical KPI", f"Top 3: {score.get('top3')} | Top 10: {score.get('top10')} | Top 20: {score.get('top20')} | Not observed: {score.get('not_seen_current_28d')}",
             "GSC absence does not prove zero demand or absence of rankings. Positions are GSC averages.", "",
             "## Full target audit", "| Query | Cluster | Priority | Position | Impressions | Clicks | Local monthly demand | National monthly demand | Observed landing pages |",
             "|---|---|---|---:|---:|---:|---:|---:|---|"]
    for row in targets:
        key = str(row.get("query") or "").strip().lower()
        pages = sorted(mappings.get(key, []), key=lambda x: x.get("impressions") or 0, reverse=True)
        urls = "; ".join(str(p.get("page") or p.get("url") or "unknown") for p in pages[:3]) or "not observed"
        vals = [row.get("query"), row.get("cluster"), row.get("priority"), row.get("position"), row.get("impressions"), row.get("clicks"), volumes["local"].get(key), volumes["national"].get(key), urls]
        lines.append("| " + " | ".join(map(cell, vals)) + " |")
    lines += ["", "## Prioritized follow-up"]
    near = sorted([r for r in targets if isinstance(r.get("position"), (int,float)) and 5 < r["position"] <= 15 and (r.get("impressions") or 0)>0], key=lambda r:r.get("impressions") or 0, reverse=True)
    lines += [f"- Review {cell(r['query'])}: position {r['position']}, {r['impressions']} impressions; validate intent and landing page before changing content." for r in near] or ["- No observed near-wins in this position band."]
    lines += ["- Review unobserved queries against exact local demand; do not infer missing values.",
              "- Review plat-dak and sarkingdak indexation from the attached indexing evidence.",
              "- Audit roof and facade intent, external authority, GBP and AI visibility; no unsupported claims.",
              "- Qualified organic leads, competitor strength and AI recommendations: not measured unless independently verified.",
              "- Proposed effort: commercial 30%, external authority 25%, local SEO 20%, GEO 15%, technical 10%.",
              "", "## Evidence", "Raw and compact evidence are available in the linked Actions run. Keyword Planner advertising competition is not organic difficulty.",
              "This report does not publish content, merge PRs, or change website configuration."]
    for name in ("summary", "cannibalization_signals"):
        lines += ["", "### GSC " + name, "```json", json.dumps(gsc.get(name), ensure_ascii=False, indent=2), "```"]
    return "\n".join(lines)

def main():
    raw = json.loads(Path("seo-weekly-context.json").read_text())
    compact = json.loads(Path("seo-weekly-context-compact.json").read_text())
    body = build(raw, compact)
    today = datetime.now(ZoneInfo("Europe/Brussels")).date().isoformat()
    title = f"SEO Weekly — {today} — MONITOR"
    repo = os.environ["GITHUB_REPOSITORY"]
    run = os.environ["GITHUB_RUN_ID"]
    body += f"\n\nRun: https://github.com/{repo}/actions/runs/{run}\n"
    p = Path("seo-weekly-report.md")
    p.write_text(body, encoding="utf-8")
    issues = json.loads(subprocess.check_output(["gh","issue","list","--repo",repo,"--state","all","--search",f'"SEO Weekly — {today}" in:title',"--json","title,url","--limit","50"],text=True))
    existing = [i for i in issues if i["title"].startswith(f"SEO Weekly — {today} —")]
    if existing:
        print("Existing report retained:", existing[0]["url"])
        return
    subprocess.run(["gh","issue","create","--repo",repo,"--title",title,"--body-file",str(p)],check=True)

if __name__ == "__main__":
    main()
