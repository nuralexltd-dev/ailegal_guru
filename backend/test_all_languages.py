"""
Focused chatbot test: 1 best question per law code × all 12 languages.
Runs sequentially to avoid Ollama contention.
"""
import asyncio
import json
import time
import sys
from datetime import datetime
from pathlib import Path

BASE = "http://localhost:8015/api/v1"
RESULTS_DIR = Path("test_bot_results")

LANGUAGES = ["en", "hi", "bn", "te", "mr", "ta", "gu", "kn", "ml", "pa", "or", "ur"]
LANG_NAMES = {
    "en": "English", "hi": "Hindi", "bn": "Bengali", "te": "Telugu",
    "mr": "Marathi", "ta": "Tamil", "gu": "Gujarati", "kn": "Kannada",
    "ml": "Malayalam", "pa": "Punjabi", "or": "Odia", "ur": "Urdu",
}

# 1 representative question per law code (19 questions)
CORE_QUESTIONS = [
    {"law_code": "BNS", "q": "What is the punishment for murder under BNS Section 103?"},
    {"law_code": "IPC", "q": "What is Section 420 IPC and what is the punishment for cheating?"},
    {"law_code": "CONSTITUTION", "q": "What are my fundamental rights under Article 21 of the Indian Constitution?"},
    {"law_code": "CrPC", "q": "What is the procedure for filing an FIR under CrPC Section 154?"},
    {"law_code": "BNSS", "q": "What is the process for Zero FIR under BNSS?"},
    {"law_code": "MVA", "q": "What is the penalty for drunk driving under Motor Vehicles Act?"},
    {"law_code": "TPA", "q": "What is a sale deed under Transfer of Property Act?"},
    {"law_code": "RERA", "q": "Builder has delayed my flat by 2 years. What can I do under RERA?"},
    {"law_code": "BSA", "q": "How is electronic evidence admissible under Bharatiya Sakshya Adhiniyam?"},
    {"law_code": "IT_ACT", "q": "Someone hacked my social media account. What sections of IT Act apply?"},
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


async def main():
    import httpx

    langs = LANGUAGES
    if len(sys.argv) > 1:
        langs = sys.argv[1].split(",")

    total_tests = len(CORE_QUESTIONS) * len(langs)
    print(f"{'='*80}")
    print(f"  AI LEGAL GURU — MULTI-LANGUAGE CHATBOT VALIDATION")
    print(f"  {len(CORE_QUESTIONS)} questions × {len(langs)} languages = {total_tests} tests")
    print(f"  Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"{'='*80}")

    RESULTS_DIR.mkdir(exist_ok=True)

    # Track results per language and per law code
    lang_stats = {l: {"passed": 0, "failed": 0, "errors": []} for l in langs}
    law_stats = {q["law_code"]: {"passed": 0, "failed": 0} for q in CORE_QUESTIONS}
    all_results = []
    test_num = 0

    async with httpx.AsyncClient(timeout=180.0) as client:
        for lang in langs:
            lang_name = LANG_NAMES.get(lang, lang)
            print(f"\n── {lang_name} ({lang}) ──")

            for q_item in CORE_QUESTIONS:
                test_num += 1
                law_code = q_item["law_code"]
                question = q_item["q"]
                start = time.time()
                test_errors = []

                try:
                    # Create session
                    resp = await client.post(f"{BASE}/chat/sessions")
                    resp.raise_for_status()
                    session_id = resp.json()["id"]

                    # Send message
                    resp = await client.post(
                        f"{BASE}/chat/sessions/{session_id}/messages",
                        json={"message": question, "language": lang},
                    )
                    elapsed = time.time() - start

                    if resp.status_code == 500:
                        test_errors.append("SERVER 500")
                    else:
                        resp.raise_for_status()
                        data = resp.json()
                        answer = data.get("message", {}).get("content", "")
                        refs = data.get("referenced_sections", [])
                        ref_codes = list(set(s["law_code"] for s in refs))

                        # Validate
                        if not answer or len(answer) < 15:
                            test_errors.append(f"SHORT ({len(answer)}ch)")

                        answer_lower = answer.lower()
                        if "unable to process" in answer_lower or ("apologize" in answer_lower[:80] and len(answer) < 200):
                            test_errors.append("LLM_ERROR")

                        if not refs:
                            test_errors.append("NO_RAG")

                        # Check law code routing
                        equiv_map = {"BNS": ["IPC"], "IPC": ["BNS"], "CrPC": ["BNSS"], "BNSS": ["CrPC"], "BSA": ["IEA"]}
                        if law_code not in ("GENERAL",):
                            if law_code not in ref_codes:
                                equivs = equiv_map.get(law_code, [])
                                if not any(e in ref_codes for e in equivs):
                                    test_errors.append(f"WRONG_LAW({','.join(ref_codes[:3])})")

                        # For non-English, check that response is not empty/error
                        if lang != "en" and answer and len(answer) > 50:
                            # Check if response contains some non-ASCII for non-Latin script languages
                            if lang in ("hi", "bn", "te", "mr", "ta", "gu", "kn", "ml", "pa", "or", "ur"):
                                non_ascii = sum(1 for c in answer if ord(c) > 127)
                                if non_ascii < 10 and "section" not in answer_lower:
                                    test_errors.append("NOT_TRANSLATED")

                        result_entry = {
                            "test": test_num,
                            "lang": lang,
                            "law_code": law_code,
                            "question": question,
                            "status": "PASS" if not test_errors else "FAIL",
                            "elapsed": round(elapsed, 1),
                            "rag_count": len(refs),
                            "rag_codes": ref_codes,
                            "answer_len": len(answer),
                            "confidence": data.get("confidence_score"),
                            "errors": test_errors,
                            "answer_preview": answer[:200],
                        }
                        all_results.append(result_entry)

                except Exception as e:
                    elapsed = time.time() - start
                    test_errors = [f"EXC:{type(e).__name__}"]
                    all_results.append({
                        "test": test_num,
                        "lang": lang,
                        "law_code": law_code,
                        "question": question,
                        "status": "ERROR",
                        "elapsed": round(elapsed, 1),
                        "errors": test_errors,
                    })

                # Update stats
                if test_errors:
                    lang_stats[lang]["failed"] += 1
                    law_stats[law_code]["failed"] += 1
                    lang_stats[lang]["errors"].extend(test_errors)
                    icon = "✗"
                else:
                    lang_stats[lang]["passed"] += 1
                    law_stats[law_code]["passed"] += 1
                    icon = "✓"

                err_str = f" [{', '.join(test_errors)}]" if test_errors else ""
                print(f"  {icon} [{test_num:3d}/{total_tests}] {law_code:20s} ({elapsed:5.1f}s){err_str}")

                await asyncio.sleep(1)

    # ── Summary ──
    total_passed = sum(s["passed"] for s in lang_stats.values())
    total_failed = sum(s["failed"] for s in lang_stats.values())
    total = total_passed + total_failed

    print(f"\n{'='*80}")
    print(f"  RESULTS BY LANGUAGE")
    print(f"{'='*80}")
    for lang in langs:
        s = lang_stats[lang]
        total_l = s["passed"] + s["failed"]
        rate = round(s["passed"] / max(total_l, 1) * 100, 1)
        bar = "█" * int(rate / 5) + "░" * (20 - int(rate / 5))
        print(f"  {LANG_NAMES.get(lang, lang):12s} ({lang}): {s['passed']:2d}/{total_l:2d} {bar} {rate}%")

    print(f"\n{'='*80}")
    print(f"  RESULTS BY LAW CODE")
    print(f"{'='*80}")
    for code, s in sorted(law_stats.items(), key=lambda x: x[1]["failed"], reverse=True):
        total_c = s["passed"] + s["failed"]
        rate = round(s["passed"] / max(total_c, 1) * 100, 1)
        status = "✓ ALL PASS" if s["failed"] == 0 else f"✗ {s['failed']} FAIL"
        print(f"  {code:22s}: {s['passed']:2d}/{total_c:2d} ({rate}%) {status}")

    print(f"\n{'='*80}")
    print(f"  OVERALL: {total_passed}/{total} PASSED ({round(total_passed/max(total,1)*100,1)}%)")
    print(f"  Finished: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"{'='*80}")

    # Error analysis
    all_errors = []
    for s in lang_stats.values():
        all_errors.extend(s["errors"])
    if all_errors:
        from collections import Counter
        error_counts = Counter(all_errors)
        print(f"\n  ERROR BREAKDOWN:")
        for err, count in error_counts.most_common(10):
            print(f"    {err}: {count}")

    # Save
    with open(RESULTS_DIR / "all_languages_results.json", "w") as f:
        json.dump({
            "summary": {
                "total": total, "passed": total_passed, "failed": total_failed,
                "pass_rate": round(total_passed / max(total, 1) * 100, 1),
            },
            "by_language": {l: {k: v for k, v in s.items() if k != "errors"} for l, s in lang_stats.items()},
            "by_law_code": law_stats,
            "results": all_results,
        }, f, indent=2, ensure_ascii=False)

    print(f"\n  Saved to {RESULTS_DIR}/all_languages_results.json")
    return total_passed, total_failed


if __name__ == "__main__":
    p, f = asyncio.run(main())
    sys.exit(0 if f == 0 else 1)
