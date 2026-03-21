#!/usr/bin/env python3
"""
Focused Regression Test — designed for slow Ollama inference (~120-260s/response).
1 question per law code × 6 languages = 114 tests.
With resume support and 6-minute timeout per request.
"""
import asyncio
import json
import time
import sys
import os
from datetime import datetime
from pathlib import Path
from collections import Counter

BASE = os.environ.get("TEST_BASE_URL", "http://localhost:8015/api/v1")
RESULTS_DIR = Path("test_bot_results/regression")

LANGUAGES = ["en", "hi", "bn", "ta", "gu", "ur"]
LANG_NAMES = {
    "en": "English", "hi": "Hindi", "bn": "Bengali",
    "ta": "Tamil", "gu": "Gujarati", "ur": "Urdu",
}

SCRIPT_RANGES = {
    "hi": (0x0900, 0x097F), "bn": (0x0980, 0x09FF),
    "ta": (0x0B80, 0x0BFF), "gu": (0x0A80, 0x0AFF),
    "ur": (0x0600, 0x06FF),
}

# 1 best question per law code
QUESTIONS = [
    {"law_code": "BNS", "q": "What is the punishment for murder under BNS Section 103?"},
    {"law_code": "IPC", "q": "What is Section 420 IPC and what is the punishment for cheating?"},
    {"law_code": "CONSTITUTION", "q": "What are my fundamental rights under Article 21?"},
    {"law_code": "CrPC", "q": "What is the procedure for filing an FIR under CrPC Section 154?"},
    {"law_code": "BNSS", "q": "What is the process for Zero FIR under BNSS?"},
    {"law_code": "MVA", "q": "What is the penalty for drunk driving under Motor Vehicles Act?"},
    {"law_code": "TPA", "q": "What is a sale deed under Transfer of Property Act?"},
    {"law_code": "RERA", "q": "Builder delayed my flat by 2 years. What can I do under RERA?"},
    {"law_code": "BSA", "q": "How is electronic evidence admissible under Bharatiya Sakshya Adhiniyam?"},
    {"law_code": "IT_ACT", "q": "Someone hacked my social media account. What IT Act sections apply?"},
    {"law_code": "CONSUMER_PROTECTION", "q": "How to file a consumer complaint for defective product?"},
    {"law_code": "DV_ACT", "q": "What protection can I get under Domestic Violence Act?"},
    {"law_code": "NI_ACT", "q": "What is the procedure for cheque bounce case under Section 138?"},
    {"law_code": "ARBITRATION", "q": "How to challenge an arbitral award under Section 34?"},
    {"law_code": "LABOUR_CODES", "q": "My employer has not paid salary for 3 months. What are my rights?"},
    {"law_code": "POCSO", "q": "What is the procedure to report child abuse under POCSO Act?"},
    {"law_code": "SC_ST_ACT", "q": "What legal action can I take for caste discrimination under SC ST Act?"},
    {"law_code": "HINDU_MARRIAGE", "q": "What are the grounds for divorce under Hindu Marriage Act?"},
    {"law_code": "GENERAL", "q": "How to file an FIR in India?"},
]


def check_native_script(text: str, lang: str) -> tuple[bool, float]:
    if lang == "en" or lang not in SCRIPT_RANGES:
        return True, 1.0
    non_ascii = sum(1 for c in text if ord(c) > 127)
    total_alpha = sum(1 for c in text if c.isalpha())
    if total_alpha == 0:
        return True, 1.0
    ratio = non_ascii / total_alpha
    return ratio > 0.15, ratio


async def run_test(session, question: str, lang: str, law_code: str) -> dict:
    """Run a single test with a pre-created session."""
    import httpx
    start = time.time()
    errors = []
    result = {"lang": lang, "law_code": law_code, "question": question}

    try:
        resp = await session.post(
            f"{BASE}/chat/sessions/{session._session_id}/messages",
            json={"message": question, "language": lang},
        )
        elapsed = time.time() - start

        if resp.status_code >= 500:
            errors.append(f"SERVER_{resp.status_code}")
        else:
            resp.raise_for_status()
            data = resp.json()
            answer = data.get("message", {}).get("content", "")
            refs = data.get("referenced_sections", [])

            if not answer or len(answer) < 15:
                errors.append(f"SHORT({len(answer)}ch)")
            if answer and "unable to process" in answer.lower():
                errors.append("LLM_ERROR")

            # RAG check
            if law_code != "GENERAL" and not refs:
                errors.append("NO_RAG")
            elif law_code != "GENERAL" and refs:
                ref_codes = set(s.get("law_code", "") for s in refs)
                equiv = {"BNS": {"IPC"}, "IPC": {"BNS"}, "CrPC": {"BNSS"}, "BNSS": {"CrPC"}, "BSA": {"IEA"}}
                if law_code not in ref_codes and not ref_codes & equiv.get(law_code, set()):
                    errors.append(f"WRONG_LAW({','.join(list(ref_codes)[:3])})")

            # Translation
            if lang != "en" and answer and len(answer) > 50:
                ok, ratio = check_native_script(answer, lang)
                if not ok:
                    errors.append("NOT_TRANSLATED")

            result.update({
                "answer_len": len(answer),
                "rag_count": len(refs or []),
                "rag_codes": list(set(s.get("law_code", "") for s in (refs or []))),
                "confidence": data.get("confidence_score"),
                "has_action_steps": bool(data.get("action_steps") or data.get("message", {}).get("action_steps")),
                "has_follow_ups": bool(data.get("follow_up_questions") or data.get("message", {}).get("follow_up_questions")),
                "answer_preview": answer[:200],
            })

    except Exception as e:
        elapsed = time.time() - start
        errors = [f"EXC:{type(e).__name__}"]

    result.update({
        "status": "PASS" if not errors else "FAIL",
        "elapsed": round(elapsed, 1),
        "errors": errors,
    })
    return result


async def main():
    import httpx

    langs = LANGUAGES
    if len(sys.argv) > 1 and sys.argv[1] != "--all":
        langs = sys.argv[1].split(",")

    total_tests = len(QUESTIONS) * len(langs)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)

    # Resume support
    results_file = RESULTS_DIR / "focused_results.json"
    all_results = []
    completed_keys = set()
    if results_file.exists():
        with open(results_file) as f:
            all_results = json.load(f)
        completed_keys = {f"{r['lang']}|{r['law_code']}" for r in all_results}
        print(f"  Resuming: {len(completed_keys)} tests already done", flush=True)

    remaining = total_tests - len(completed_keys)

    print(f"{'='*80}", flush=True)
    print(f"  AI LEGAL GURU — FOCUSED REGRESSION TEST", flush=True)
    print(f"  {len(QUESTIONS)} questions × {len(langs)} languages = {total_tests} tests", flush=True)
    print(f"  Remaining: {remaining} | Server: {BASE}", flush=True)
    print(f"  Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}", flush=True)
    print(f"{'='*80}", flush=True)

    start_time = time.time()
    test_num = len(completed_keys)
    passed = sum(1 for r in all_results if r.get("status") == "PASS")
    failed = sum(1 for r in all_results if r.get("status") in ("FAIL", "ERROR"))

    # Use a very long timeout (6 minutes) for each request
    limits = httpx.Limits(max_keepalive_connections=2, max_connections=3)
    transport = httpx.AsyncHTTPTransport(retries=2)

    async with httpx.AsyncClient(timeout=httpx.Timeout(360.0, connect=30.0), limits=limits, transport=transport) as client:
        for lang in langs:
            lang_name = LANG_NAMES.get(lang, lang)
            lang_qs = [q for q in QUESTIONS if f"{lang}|{q['law_code']}" not in completed_keys]
            if not lang_qs:
                print(f"\n  {lang_name} ({lang}): all done ✓", flush=True)
                continue

            print(f"\n{'─'*80}", flush=True)
            print(f"  {lang_name} ({lang}) — {len(lang_qs)} tests", flush=True)

            for q_item in lang_qs:
                test_num += 1
                start = time.time()

                # Create a fresh session for each question
                try:
                    for attempt in range(5):
                        try:
                            resp = await client.post(f"{BASE}/chat/sessions")
                            resp.raise_for_status()
                            session_id = resp.json()["id"]
                            break
                        except Exception:
                            if attempt == 4:
                                raise
                            await asyncio.sleep(5 * (attempt + 1))

                    # Monkey-patch session_id onto client for the test function
                    client._session_id = session_id

                    result = await run_test(client, q_item["q"], lang, q_item["law_code"])
                except Exception as e:
                    elapsed = time.time() - start
                    result = {
                        "lang": lang, "law_code": q_item["law_code"],
                        "question": q_item["q"], "status": "ERROR",
                        "elapsed": round(elapsed, 1),
                        "errors": [f"EXC:{type(e).__name__}"],
                    }

                result["test_num"] = test_num
                all_results.append(result)

                if result["status"] == "PASS":
                    passed += 1
                else:
                    failed += 1

                icon = "✓" if result["status"] == "PASS" else "✗"
                err_str = f" [{', '.join(result.get('errors', []))}]" if result.get("errors") else ""
                elapsed = result.get("elapsed", 0)
                print(f"  {icon} [{test_num}/{total_tests}] {lang}|{q_item['law_code']:20s} ({elapsed:5.1f}s){err_str}", flush=True)

                # Save after EVERY test
                with open(results_file, "w") as f:
                    json.dump(all_results, f, indent=2, ensure_ascii=False)

                # Wait between tests to let Ollama recover
                await asyncio.sleep(3)

    duration = time.time() - start_time
    total = passed + failed

    # Summary
    print(f"\n{'='*80}", flush=True)
    print(f"  OVERALL: {passed}/{total} PASSED ({round(passed/max(total,1)*100,1)}%)", flush=True)
    print(f"  Duration: {duration:.0f}s ({duration/60:.1f}m | {duration/3600:.1f}h)", flush=True)
    print(f"{'='*80}", flush=True)

    print(f"\n  BY LANGUAGE:", flush=True)
    for lang in langs:
        lr = [r for r in all_results if r["lang"] == lang]
        lp = sum(1 for r in lr if r["status"] == "PASS")
        rate = round(lp / max(len(lr), 1) * 100, 1)
        bar = "█" * int(rate / 5) + "░" * (20 - int(rate / 5))
        print(f"  {LANG_NAMES.get(lang, lang):12s}: {lp:2d}/{len(lr):2d} {bar} {rate}%", flush=True)

    print(f"\n  BY LAW CODE:", flush=True)
    for q in QUESTIONS:
        code = q["law_code"]
        cr = [r for r in all_results if r["law_code"] == code]
        cp = sum(1 for r in cr if r["status"] == "PASS")
        rate = round(cp / max(len(cr), 1) * 100, 1)
        icon = "✓" if cp == len(cr) else "✗"
        print(f"  {icon} {code:22s}: {cp:2d}/{len(cr):2d} ({rate}%)", flush=True)

    # Translation quality
    print(f"\n  TRANSLATION QUALITY:", flush=True)
    for lang in langs:
        if lang == "en": continue
        lr = [r for r in all_results if r["lang"] == lang and r.get("answer_preview")]
        if lr:
            untrans = sum(1 for r in lr if "NOT_TRANSLATED" in r.get("errors", []))
            print(f"  {LANG_NAMES.get(lang,lang):12s}: {len(lr)-untrans}/{len(lr)} translated correctly", flush=True)

    # Errors
    all_errors = []
    for r in all_results:
        all_errors.extend(r.get("errors", []))
    if all_errors:
        print(f"\n  ERROR BREAKDOWN:", flush=True)
        for err, count in Counter(all_errors).most_common(15):
            print(f"    {err}: {count}", flush=True)

    # Save final
    final = {
        "summary": {"total": total, "passed": passed, "failed": failed,
                    "pass_rate": round(passed/max(total,1)*100,1),
                    "duration_seconds": round(duration)},
        "results": all_results,
    }
    with open(RESULTS_DIR / f"focused_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json", "w") as f:
        json.dump(final, f, indent=2, ensure_ascii=False)
    print(f"\n  Saved to {RESULTS_DIR}/", flush=True)

    return passed, failed


if __name__ == "__main__":
    p, f = asyncio.run(main())
    sys.exit(0 if f == 0 else 1)
