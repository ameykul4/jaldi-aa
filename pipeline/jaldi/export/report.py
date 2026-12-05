"""reports/05_signals.md + plots from the exported app JSON."""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT.parent / "app" / "public" / "data"
REPORTS = ROOT / "reports"
COLORS = {"Japan": "#d62828", "Spain": "#f4a300", "Costa Rica": "#2a9d8f", "Germany": "#6c757d"}


def load(rel: str) -> dict[str, Any]:
    out: dict[str, Any] = json.loads((DATA / rel).read_text())
    return out


def main() -> None:
    ch1, ch2 = load("demo/ch1_signals.json"), load("demo/ch2_signals.json")
    table = load("demo/group_e_table.json")
    vmap = load("demo/video_map.json")
    manifest = load("manifest.json")
    q = np.array(table["p_rank_le"]["2"])
    w = np.arange(len(q))
    fig, ax = plt.subplots(figsize=(10, 4.2))
    for i, team in enumerate(table["teams"]):
        ax.plot(w / 60, q[:, i], label=team, color=COLORS[team], lw=1.8)
    for tl, tag in ((ch1, "JPN-ESP"), (ch2, "CRC-GER")):
        for m in tl["moments"]:
            if m["type"] in ("goal", "own_goal"):
                ax.axvline(m["w"] / 60, color="k", lw=0.5, alpha=0.4)
    ax.set_xlabel("wall-clock minutes from kick-off (half-time break included)")
    ax.set_ylabel("P(qualify: top 2)")
    ax.set_title("Group E: qualification probability, Monte Carlo (10,000 seeded sims). Vertical lines = real goals")
    ax.legend(ncol=4, fontsize=8)
    fig.tight_layout()
    fig.savefig(REPORTS / "05_group_e_qualification.png", dpi=130)
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(10, 3.4))
    g = ch1["moments"][0]
    lo, hi = int(g["w"]) - 300, int(g["w"]) + 60
    xs = np.arange(lo, hi)
    ax.plot(xs - g["w"], np.array(ch1["imminence"])[lo:hi], label="imminence (max of both teams)", color="#e63946")
    ax.plot(xs - g["w"], np.array(ch1["leverage"])[lo:hi, 1] * 20, label="Spain leverage x20", color="#f4a300")
    ax.axvline(0, color="k", lw=1)
    ax.set_xlabel("seconds relative to Spain's goal (11')")
    ax.set_title("Foresight: signals in the 5 minutes before the first goal of Japan v Spain")
    ax.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(REPORTS / "05_foresight_before_goal.png", dpi=130)
    plt.close(fig)

    out = ["# 05 — Signals, triggers & table simulation", "",
           "![qualification](05_group_e_qualification.png)", "", "![foresight](05_foresight_before_goal.png)", "",
           "## Qualification probability at real goals (Group E)", "",
           f"Pre-round results used (from data): {table['pre_round']['matches']}", "",
           "| moment | " + " | ".join(table["teams"]) + " |", "|---|" + "---|" * len(table["teams"])]
    rows = [("kick-off", 0)]
    for tl, tag in ((ch1, "JPN-ESP"), (ch2, "CRC-GER")):
        for m in tl["moments"]:
            if m["type"] in ("goal", "own_goal"):
                wi = int(m["w"])
                rows.append((f"{tag} before {m['type']} {m['minute']}' ({m['player']})", max(wi - 2, 0)))
                rows.append((f"{tag} after  {m['type']} {m['minute']}'", min(wi + 2, len(q) - 1)))
    rows.append(("full time", len(q) - 1))
    for label, wi in sorted(rows, key=lambda r: r[1]):
        out.append(f"| {label} (w={wi}) | " + " | ".join(f"{v:.3f}" for v in q[wi]) + " |")
    out += ["", "## Triggers fired", ""]
    for tl in (ch1, ch2):
        c = Counter(t["type"] for t in tl["triggers"])
        out.append(f"- {tl['home']['name']} v {tl['away']['name']}: " + ", ".join(f"{k} {v}" for k, v in sorted(c.items())))
    out += ["", "## Video sync (Japan v Spain) — **human to spot-check at least two links**", "",
            "| moment | period time | video_t | link (10 s before) |", "|---|---|---|---|"]
    for m in vmap["moments"]:
        out.append(f"| {m['type']} {m['minute']}' {m['player']} | P{m['period']} {m['tp']:.0f}s | {m['video_t']}s | {m['url']} |")
    out += ["", "## Export sizes", "", "| file | kB | gzip kB |", "|---|---|---|"]
    out += [f"| {e['file']} | {e['bytes'] / 1e3:.0f} | {e['gzip_bytes'] / 1e3:.0f} |" for e in manifest["files"]]
    (REPORTS / "05_signals.md").write_text("\n".join(out) + "\n")
    print("\n".join(out[7:30]))


if __name__ == "__main__":
    main()
