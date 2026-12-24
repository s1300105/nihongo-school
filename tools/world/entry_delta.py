"""Aggregate pre/post version runs made by entry.cjs, optionally with --drag."""

import csv
import json
from pathlib import Path
from statistics import median
import sys

from entry_report import report


def measures(folder):
    rows = [json.loads(line) for line in (folder / 'results.jsonl').read_text().splitlines()]
    live = [r for r in rows if not r['fixed']]
    if any(r.get('full', True) or not r.get('end') for r in live):
        raise ValueError('Supply the previous version of the app as the third argument')
    if len({bool(r.get('drag')) for r in live}) != 1:
        raise ValueError('Mixed trials')
    for town, runs, *values in report(folder):
        selected = [r for r in live if r['town'] == town]
        groups = [[r for r in selected if r['phase'] == p] for p in ('before', 'after')]
        metrics = [
            lambda r: r['open'],
            lambda r: max(r['gaps']),
            lambda r: r['end'] - r['start'],
            lambda r: r['end'] - r['open'],
        ]
        if live[0].get('drag'):
            metrics.append(lambda r: r['response'])
        medians = [round(median(fn(r) for r in group), 1) for fn in metrics for group in groups]
        worst = [round(max(max(r['gaps']) for r in group), 1) for group in groups]
        yield [town, runs, *medians, *worst, values[-1]]


if __name__ == '__main__':
    data = list(measures(Path(sys.argv[1])))
    metrics = ['open', 'max_gap', 'rebuild', 'ready_after_open']
    if len(data[0]) == 15:
        metrics.append('drag')
    metrics.append('worst_gap')
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['town', 'pairs', *(f'{p}_{m}_ms' for m in metrics for p in ('old', 'new')), 'diff_px'])
    writer.writerows(data)
