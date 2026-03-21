#!/usr/bin/env python3
"""Aggregate and analyze all regression test results."""
import json, glob, os
from collections import Counter

base = '/Users/rishi/Desktop/WorkSpace/AILeagalGuru/backend/test_bot_results/regression/'

# Collect all results, deduplicate by lang+law_code+question
all_results = {}
for f in sorted(glob.glob(base + '*.json')):
    try:
        d = json.load(open(f))
        if isinstance(d, list):
            for r in d:
                key = f"{r.get('lang','')}|{r.get('law_code','')}|{r.get('question','')[:40]}"
                existing = all_results.get(key)
                if not existing or (r.get('status') == 'PASS' and existing.get('status') != 'PASS'):
                    all_results[key] = r
    except:
        pass

results = list(all_results.values())
total = len(results)
passed = sum(1 for r in results if r['status'] == 'PASS')
failed = total - passed

print('=' * 80)
print(f'  AGGREGATED REGRESSION TEST RESULTS')
print(f'  {total} unique tests | {passed} PASSED | {failed} FAILED | {round(passed / max(total, 1) * 100, 1)}%')
print('=' * 80)

# By language
print(f'\n  BY LANGUAGE:')
langs = sorted(set(r.get('lang', '') for r in results))
for lang in langs:
    lr = [r for r in results if r.get('lang') == lang]
    lp = sum(1 for r in lr if r['status'] == 'PASS')
    rate = round(lp / max(len(lr), 1) * 100, 1)
    bar = '█' * int(rate / 5) + '░' * (20 - int(rate / 5))
    print(f'  {lang:5s}: {lp:3d}/{len(lr):3d} {bar} {rate}%')

# By law code
print(f'\n  BY LAW CODE (across all languages):')
codes = sorted(set(r.get('law_code', '') for r in results))
for code in sorted(codes, key=lambda c: sum(1 for r in results if r.get('law_code') == c and r['status'] != 'PASS'), reverse=True):
    cr = [r for r in results if r.get('law_code') == code]
    cp = sum(1 for r in cr if r['status'] == 'PASS')
    rate = round(cp / max(len(cr), 1) * 100, 1)
    icon = '✓' if cp == len(cr) else '✗'
    print(f'  {icon} {code:22s}: {cp:3d}/{len(cr):3d} ({rate}%)')

# Error breakdown
print(f'\n  ERROR BREAKDOWN:')
all_errors = []
for r in results:
    if r.get('errors'):
        all_errors.extend(r['errors'])
for err, count in Counter(all_errors).most_common(15):
    print(f'    {err}: {count}')

# Passing tests details
print(f'\n  PASSING TESTS ({passed}):')
for r in sorted([r for r in results if r['status'] == 'PASS'], key=lambda x: x.get('lang', '')):
    preview = r.get('answer_preview', '')[:80] if r.get('answer_preview') else ''
    rag = r.get('rag_count', 0)
    law = r.get('law_code', '?')
    lang = r.get('lang', '?')
    elapsed = r.get('elapsed', 0)
    print(f'  ✓ {lang:5s}|{law:20s} {elapsed:6.1f}s RAG:{rag} {preview[:60]}...')

# Translation quality
print(f'\n  TRANSLATION CHECK (non-English passing tests):')
for r in [r for r in results if r['status'] == 'PASS' and r.get('lang', 'en') != 'en']:
    preview = r.get('answer_preview', '')[:100]
    non_ascii = sum(1 for c in preview if ord(c) > 127)
    total_alpha = sum(1 for c in preview if c.isalpha())
    ratio = non_ascii / max(total_alpha, 1)
    lang = r.get('lang', '?')
    law = r.get('law_code', '?')
    print(f'  {lang:5s}|{law:20s} script_ratio={ratio:.1%} preview={preview[:60]}')

# Response time stats
times = [r.get('elapsed', 0) for r in results if r.get('elapsed', 0) > 0 and r['status'] == 'PASS']
if times:
    print(f'\n  RESPONSE TIME STATS (passing tests):')
    print(f'    Min: {min(times):.1f}s | Max: {max(times):.1f}s | Avg: {sum(times)/len(times):.1f}s | Median: {sorted(times)[len(times)//2]:.1f}s')
