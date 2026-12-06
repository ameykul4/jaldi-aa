# ruff: noqa: ISC004  (report lines are intentionally split across string literals)
"""python -m jaldi.backtest.report -> reports/07_backtest.md from 07_calibration.json + 07_backtest.json (TS runner outputs)."""

from __future__ import annotations

import json
from typing import Any

from jaldi.signals.timeline import ROOT

R = ROOT / "reports"


def f(x: Any, d: int = 3) -> str:
    return "n/a" if x is None else f"{x:.{d}f}"


def ci(v: dict[str, Any], k: str) -> str:
    lo, hi = v["ci95"][k]
    return "[n/a]" if lo is None or hi is None else f"[{lo:.3f}, {hi:.3f}]"


def main() -> None:
    cal = json.loads((R / "07_calibration.json").read_text())
    bt = json.loads((R / "07_backtest.json").read_text())
    g = bt["groups"]
    L = ["# 07 — Backtest & evaluation (CR-1 version)", "",
         "**Big moment** (fixed before any tuning, STATE A1): a goal, a penalty awarded, a red card, a high-stakes set piece (set-piece stakes score at or above the train 90th percentile), "
         "a big chance (shot xG ≥ 0.3, not a goal or penalty) for a followed team's match, or a goal elsewhere that moves a followed team's P(qualify) by ≥ 0.10.", "",
         "**Metrics.** *precision*: share of alerts with a big moment in the same match from 10 s before to 120 s after the alert. *recall in advance*: share of big moments with an alert ≥ 10 s earlier. "
         "*recall before screen*: share of big moments for which an alert plus 6 s to switch lands before the moment reaches the fan's screen (persona stream delay: cable 7 s, streaming 20 s). "
         "Fans watching the match in question are excluded from that match's recall (stay rule). *random* = same number of alerts at random times (mean of 20 draws).", "",
         "## Calibration (tournament validation: WC18, Euro20, AFCON23, Copa24)", "",
         f"{cal['n_nights']} simultaneous group-final nights × 4 followed teams × 3 personas. Objective: {cal['objective']}.", "",
         f"First-pass grid {cal['n_configs']} configs (busy price × t1 margin × matchLevRef × tableLevRef, then the watching-price offset), then a widened pass (t1 up to 0.6, tableLevRef up to 4, matchLevRef 0.04–0.16). "
         f"**Chosen:** {json.dumps(cal['chosen'])}. Unconstrained optimum: {json.dumps(cal['unconstrained']['over'])} (tableLevRef at the grid edge, i.e. the table term wanted to switch itself off). "
         "The chosen config constrains tableLevRef ≤ 1 so table-awareness (a core product claim) stays active; the cost was "
         f"{cal['unconstrained']['metrics']['recall_before_screen'] - cal['chosen_metrics']['recall_before_screen']:.3f} recall. matchLevRef = 0.04 is the lower edge of the widened grid. "
         "The asleep price and the meeting offset were not calibrated.", "",
         "| config | recall before screen | precision | alerts/match |", "|---|---|---|---|",
         f"| previous defaults | {f(cal['default_metrics']['recall_before_screen'])} | {f(cal['default_metrics']['precision'])} | {f(cal['default_metrics']['alerts_per_match'], 2)} |",
         f"| chosen | {f(cal['chosen_metrics']['recall_before_screen'])} | {f(cal['chosen_metrics']['precision'])} | {f(cal['chosen_metrics']['alerts_per_match'], 2)} |", "",
         "## Held-out test (WC 2022 + Euro 2024; config frozen; evaluated once)", "",
         f"{bt['n_nights']} nights × 4 followed teams; 95% CIs resample nights (1000 draws, seed 42). The every-event baseline is generous: it notifies at the event time with zero app lag.", "",
         "| persona | system | alerts/match | precision (CI) | recall in advance | recall before screen (CI) | silent | outcome-revealing |", "|---|---|---|---|---|---|---|---|"]
    for p in ("night_owl", "office", "multi_game"):
        for s in ("jaldi", "every_event", "close_game", "random"):
            v = g[f"{s}|{p}"]
            L.append(f"| {p} | {s} | {f(v['alerts_per_match'], 2)} | {f(v['precision'])} {ci(v, 'precision')} | {f(v['recall_in_advance'])} | {f(v['recall_before_screen'])} {ci(v, 'recall_before_screen')} | {f(v['silent_share'])} | {f(v['outcome_revealing_share'])} |")
    L += ["", "Lift of Jaldi Aa (ratio of the metric):", "", "| persona | precision vs random | recall-before-screen vs random | precision vs every-event | recall-before-screen vs every-event |", "|---|---|---|---|---|"]
    for p, v in bt["lift"].items():
        L.append(f"| {p} | {f(v['precision_vs_random'], 1)}× | {f(v['recall_before_screen_vs_random'], 1)}× | {f(v['precision_vs_every_event'], 2)}× | {f(v['recall_before_screen_vs_every_event'], 2)}× |")
    o = g["jaldi|office"]
    L += ["", "### Where the alerts go (Jaldi Aa, office persona)", "", f"- alerts by trigger: {json.dumps(o['by_trigger'])}", f"- tiers [T0, T1, T2, T3]: {o['tiers']}; T3 beyond one per night: {o['t3_excess']}",
          f"- set-piece alerts: {o['set_piece_alerts']['high_stakes']} high-stakes, {o['set_piece_alerts']['low_stakes']} low-stakes",
          f"- pre-moment lead (kick − alert, s) and post-event timing (≈ −1 s): {json.dumps(o['pre_moment_lead_s'])}", "",
         "Single-match nights (office fan follows the home team, other test matches):", "", "| system | alerts/match | precision | recall in advance | recall before screen |", "|---|---|---|---|---|"]
    for s, v in bt["single_match_office"].items():
        L.append(f"| {s} | {f(v['alerts_per_match'], 2)} | {f(v['precision'])} | {f(v['recall_in_advance'])} | {f(v['recall_before_screen'])} |")
    L += ["", "## Honest reading", "",
          f"- Jaldi Aa does **not** beat the every-event baseline on recall before the screen (the CIs overlap); the baseline gets there with about {g['every_event|office']['alerts_per_match'] / g['jaldi|office']['alerts_per_match']:.1f}x the alerts (office), and {g['every_event|office']['outcome_revealing_share']:.0%} of its alerts reveal the outcome. "
          f"Jaldi Aa's gain is precision ({bt['lift']['office']['precision_vs_every_event']:.1f}x to {bt['lift']['multi_game']['precision_vs_every_event']:.1f}x the baseline; {bt['lift']['office']['precision_vs_random']:.0f}x to {bt['lift']['multi_game']['precision_vs_random']:.0f}x random) and silence, with 0% outcome-revealing alerts.",
          "- Most of the recall comes from the post-event head-start path (a spoiler-free 'now' alert ahead of the delayed stream). Recall *in advance* (before the moment happens) is low (single digits), as expected for rare events.",
          "- The night-owl persona (already watching the followed team's match) receives no alerts at all, by the stay rule; their metrics are empty, not good.",
          "- Euro 2020 / AFCON 2023 best-third-place rules are not modelled (top-2 qualification only).",
          "- The test set has been evaluated three times in total (Slice 7; the first CR-1 run before the table-swing rule was added; this final run). The table-swing rule was added because the demo night (not a test match) showed the table term was effectively off; the thresholds were then re-tuned on tournament validation only. Numbers above are from the final run.", ""]
    (R / "07_backtest.md").write_text("\n".join(L))
    print("\n".join(L[-14:]))


if __name__ == "__main__":
    main()
