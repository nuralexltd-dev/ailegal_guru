"""
Optimized Deep Regression Test for AI Legal Guru
=================================================
- 3 key questions per law code (19 codes) = 57 core + 5 edge = 62 questions
- 6 representative languages: en, hi, bn, ta, gu, ur (covers all script families)
- = 372 total tests
- Estimated ~12 hours at ~114s/question through Ollama
- Saves results incrementally after each question
- Can resume from where it left off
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

# 6 languages covering all major script families
LANGUAGES = ["en", "hi", "bn", "ta", "gu", "ur"]
LANG_NAMES = {
    "en": "English", "hi": "Hindi", "bn": "Bengali",
    "ta": "Tamil", "gu": "Gujarati", "ur": "Urdu",
}

# Script detection ranges
SCRIPT_RANGES = {
    "hi": (0x0900, 0x097F), "bn": (0x0980, 0x09FF),
    "ta": (0x0B80, 0x0BFF), "gu": (0x0A80, 0x0AFF),
    "ur": (0x0600, 0x06FF),
}

# 3 targeted questions per law code — covering different aspects
QUESTIONS = {
    "BNS": [
        "What is the punishment for murder under BNS Section 103?",
        "My neighbour threatened to kill me. Which BNS section applies?",
        "What is mob lynching punishment under BNS?",
    ],
    "IPC": [
        "What is Section 420 IPC and what is the punishment for cheating?",
        "What is Section 498A IPC about dowry harassment?",
        "Explain IPC Section 376 regarding rape and its punishment",
    ],
    "CONSTITUTION": [
        "What are my fundamental rights under Article 21 of the Indian Constitution?",
        "What is the right to constitutional remedies under Article 32?",
        "Explain the right to freedom of speech under Article 19",
    ],
    "CrPC": [
        "What is the procedure for filing an FIR under CrPC Section 154?",
        "What is anticipatory bail under CrPC Section 438?",
        "What are the rights of arrested person under CrPC Section 50?",
    ],
    "BNSS": [
        "What is the process for Zero FIR under BNSS?",
        "What are the new provisions for bail under BNSS?",
        "What is community service as punishment under BNSS?",
    ],
    "MVA": [
        "What is the penalty for drunk driving under Motor Vehicles Act?",
        "What is the penalty for hit and run under Motor Vehicles Act?",
        "How to claim insurance after a road accident under MVA?",
    ],
    "TPA": [
        "What is a sale deed under Transfer of Property Act?",
        "What is a gift deed under TPA Section 122?",
        "What is mortgage under TPA and its types?",
    ],
    "RERA": [
        "Builder has delayed my flat by 2 years. What can I do under RERA?",
        "Can I get refund with interest under RERA?",
        "How to file a complaint in RERA against builder?",
    ],
    "BSA": [
        "How is electronic evidence admissible under Bharatiya Sakshya Adhiniyam?",
        "What is the burden of proof under BSA?",
        "How are dying declarations treated under BSA?",
    ],
    "IT_ACT": [
        "Someone hacked my social media account. What sections of IT Act apply?",
        "What is the punishment for identity theft under IT Act?",
        "How to deal with online financial fraud under IT Act?",
    ],
    "CONSUMER_PROTECTION": [
        "How to file a consumer complaint for defective product?",
        "What compensation can I get for medical negligence as consumer?",
        "What is the time limit to file consumer complaint?",
    ],
    "DV_ACT": [
        "What protection can I get under Domestic Violence Act?",
        "How to file a domestic violence complaint?",
        "Can live-in partner file DV complaint?",
    ],
    "NI_ACT": [
        "What is the procedure for cheque bounce case under Section 138?",
        "What is the time limit to file cheque bounce case?",
        "What is the punishment for cheque bounce?",
    ],
    "ARBITRATION": [
        "How to challenge an arbitral award under Section 34?",
        "What is the process of appointing an arbitrator?",
        "What is interim relief in arbitration under Section 9?",
    ],
    "LABOUR_CODES": [
        "My employer has not paid salary for 3 months. What are my rights?",
        "What are maternity benefits under labour law?",
        "How to claim gratuity from employer?",
    ],
    "POCSO": [
        "What is the procedure to report child abuse under POCSO Act?",
        "What is the punishment for child sexual abuse under POCSO?",
        "What is the mandatory reporting obligation under POCSO?",
    ],
    "SC_ST_ACT": [
        "What legal action can I take for caste discrimination under SC ST Act?",
        "What compensation is available to victims under SC ST Act?",
        "Is anticipatory bail available in SC ST Act cases?",
    ],
    "HINDU_MARRIAGE": [
        "What are the grounds for divorce under Hindu Marriage Act?",
        "What is mutual consent divorce procedure?",
        "How is child custody decided in Hindu marriage divorce?",
    ],
    "GENERAL": [
        "How to file an FIR in India?",
        "What are my rights when arrested by police?",
        "How to get legal aid in India?",
    ],
}

EDGE_CASES = [
    {"q": "namaste", "law_code": "GENERAL", "tag": "greeting"},
    {"q": "My landlord is not returning my deposit of Rs 50000", "law_code": "GENERAL", "tag": "actionable"},
    {"q": "I was in an accident and the other driver ran away", "law_code": "MVA", "tag": "multi_law"},
    {"q": "Section 302", "law_code": "IPC", "tag": "section_lookup"},
    {"q": "What is the difference between BNS and IPC?", "law_code": "BNS", "tag": "comparison"},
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


def validate_response(data: dict, law_code: str, lang: str) -> list[str]:
    errors = []
    msg = data.get("message", {})
    answer = msg.get("content", "")
    refs = data.get("referenced_sections", [])

    # Response quality
    if not answer or len(answer) < 15:
        errors.append(f"SHORT({len(answer)}ch)")
    if "unable to process" in answer.lower():
        errors.append("LLM_ERROR")

    # RAG validation
    if law_code != "GENERAL" and not refs:
        errors.append("NO_RAG")
    elif law_code != "GENERAL" and refs:
        ref_codes = set(s.get("law_code", "") for s in refs)
        equiv = {"BNS": {"IPC"}, "IPC": {"BNS"}, "CrPC": {"BNSS"}, "BNSS": {"CrPC"}, "BSA": {"IEA"}}
        if law_code not in ref_codes and not ref_codes & equiv.get(law_code, set()):
            errors.append(f"WRONG_LAW({','.join(list(ref_codes)[:3])})")

    # Translation check
    if lang != "en" and answer and len(answer) > 50:
        ok, ratio = check_native_script(answer, lang)
        if not ok:
            errors.append("NOT_TRANSLATED")

    return errors


def load_completed(resume_file: Path) -> set[str]:
    """Load completed test keys for resume."""
    if not resume_file.exists():
        return set()
    with open(resume_file) as f:
        results = json.load(f)
    return {f"{r['lang']}|{r['law_code']}|{r['question'][:50]}" for r in results}


async def main():
    import httpx

    langs = LANGUAGES
    if len(sys.argv) > 1 and sys.argv[1] != "--all":
        langs = sys.argv[1].split(",")

    # Build question list
    all_questions = []
    for code, qs in QUESTIONS.items():
        for q in qs:
            all_questions.append({"law_code": code, "q": q})
    for ec in EDGE_CASES:
        all_questions.append({"law_code": ec["law_code"], "q": ec["q"]})

    total_tests = len(all_questions) * len(langs)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)

    # Resume support
    results_file = RESULTS_DIR / "incremental_results.json"
    completed_keys = set()
    all_results = []
    if results_file.exists():
        with open(results_file) as f:
            all_results = json.load(f)
        completed_keys = {f"{r['lang']}|{r['law_code']}|{r['question'][:50]}" for r in all_results}
        print(f"  Resuming: {len(completed_keys)} tests already completed")

    remaining = total_tests - len(completed_keys)

    print(f"{'='*80}")
    print(f"  AI LEGAL GURU — OPTIMIZED REGRESSION TEST")
    print(f"  {len(all_questions)} questions × {len(langs)} languages = {total_tests} tests")
    print(f"  Remaining: {remaining} | Server: {BASE}")
    print(f"  Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"{'='*80}", flush=True)

    start_time = time.time()
    test_num = len(completed_keys)
    passed = sum(1 for r in all_results if r.get("status") == "PASS")
    failed = sum(1 for r in all_results if r.get("status") in ("FAIL", "ERROR"))

    limits = httpx.Limits(max_keepalive_connections=3, max_connections=5)
    async with httpx.AsyncClient(timeout=360.0, limits=limits) as client:
        for lang in langs:
            lang_name = LANG_NAMES.get(lang, lang)
            lang_remaining = [q for q in all_questions if f"{lang}|{q['law_code']}|{q['q'][:50]}" not in completed_keys]
            if not lang_remaining:
                print(f"\n  {lang_name} ({lang}): all done ✓", flush=True)
                continue

            print(f"\n{'─'*80}")
            print(f"  {lang_name} ({lang}) — {len(lang_remaining)} remaining", flush=True)

            for q_item in lang_remaining:
                test_num += 1
                key = f"{lang}|{q_item['law_code']}|{q_item['q'][:50]}"
                start = time.time()
                errors = []
                result = {"lang": lang, "law_code": q_item["law_code"], "question": q_item["q"]}

                try:
                    # Create session with retry
                    for attempt in range(5):
                        try:
                            resp = await client.post(f"{BASE}/chat/sessions")
                            resp.raise_for_status()
                            break
                        except (httpx.ConnectError, httpx.ReadError, httpx.RemoteProtocolError):
                            if attempt == 4: raise
                            wait = 5 * (attempt + 1)
                            print(f"    ↻ session retry {attempt+1}/5 (wait {wait}s)", flush=True)
                            await asyncio.sleep(wait)
                    session_id = resp.json()["id"]

                    # Send message with retry for connection issues
                    for attempt in range(3):
                        try:
                            resp = await client.post(
                                f"{BASE}/chat/sessions/{session_id}/messages",
                                json={"message": q_item["q"], "language": lang},
                            )
                            break
                        except (httpx.ConnectError, httpx.RemoteProtocolError):
                            if attempt == 2: raise
                            wait = 10 * (attempt + 1)
                            print(f"    ↻ message retry {attempt+1}/3 (wait {wait}s)", flush=True)
                            await asyncio.sleep(wait)
                            # Create new session for retry
                            try:
                                resp2 = await client.post(f"{BASE}/chat/sessions")
                                resp2.raise_for_status()
                                session_id = resp2.json()["id"]
                            except Exception:
                                pass
                    elapsed = time.time() - start

                    if resp.status_code == 500:
                        errors.append("SERVER_500")
                    else:
                        resp.raise_for_status()
                        data = resp.json()
                        answer = data.get("message", {}).get("content", "")
                        refs = data.get("referenced_sections", [])
                        errors = validate_response(data, q_item["law_code"], lang)

                        if elapsed > 180:
                            errors.append(f"SLOW({elapsed:.0f}s)")

                        result.update({
                            "answer_len": len(answer),
                            "rag_count": len(refs or []),
                            "rag_codes": list(set(s.get("law_code", "") for s in (refs or []))),
                            "has_action_steps": bool(data.get("action_steps") or data.get("message", {}).get("action_steps")),
                            "has_follow_ups": bool(data.get("follow_up_questions") or data.get("message", {}).get("follow_up_questions")),
                            "confidence": data.get("confidence_score"),
                            "answer_preview": answer[:200],
                        })

                except Exception as e:
                    elapsed = time.time() - start
                    errors = [f"EXC:{type(e).__name__}"]

                result.update({
                    "status": "PASS" if not errors else "FAIL",
                    "elapsed": round(elapsed, 1),
                    "errors": errors,
                    "test_num": test_num,
                })

                if result["status"] == "PASS":
                    passed += 1
                else:
                    failed += 1

                all_results.append(result)

                icon = "✓" if not errors else "✗"
                err_str = f" [{', '.join(errors)}]" if errors else ""
                print(f"  {icon} [{test_num}/{total_tests}] {lang}|{q_item['law_code']:20s} ({elapsed:5.1f}s){err_str}", flush=True)

                # Save after each test for crash recovery
                with open(results_file, "w") as f:
                    json.dump(all_results, f, indent=2, ensure_ascii=False)

                # Wait between tests — longer after errors to let server recover
                if errors:
                    await asyncio.sleep(5)
                else:
                    await asyncio.sleep(2)

    duration = time.time() - start_time
    total = passed + failed

    # Summary
    print(f"\n{'='*80}")
    print(f"  RESULTS: {passed}/{total} PASSED ({round(passed/max(total,1)*100,1)}%)")
    print(f"  Duration: {duration:.0f}s ({duration/60:.1f}m)")
    print(f"{'='*80}")

    # By language
    print(f"\n  BY LANGUAGE:")
    for lang in langs:
        lr = [r for r in all_results if r["lang"] == lang]
        lp = sum(1 for r in lr if r["status"] == "PASS")
        rate = round(lp / max(len(lr), 1) * 100, 1)
        bar = "█" * int(rate / 5) + "░" * (20 - int(rate / 5))
        print(f"  {LANG_NAMES.get(lang, lang):12s}: {lp:2d}/{len(lr):2d} {bar} {rate}%")

    # By law code
    print(f"\n  BY LAW CODE:")
    for code in sorted(QUESTIONS.keys()):
        cr = [r for r in all_results if r["law_code"] == code]
        cp = sum(1 for r in cr if r["status"] == "PASS")
        rate = round(cp / max(len(cr), 1) * 100, 1)
        icon = "✓" if cp == len(cr) else "✗"
        print(f"  {icon} {code:22s}: {cp:2d}/{len(cr):2d} ({rate}%)")

    # Error breakdown
    all_errors = []
    for r in all_results:
        all_errors.extend(r.get("errors", []))
    if all_errors:
        print(f"\n  ERROR BREAKDOWN:")
        for err, count in Counter(all_errors).most_common(15):
            print(f"    {err}: {count}")

    # Save final
    final = {
        "summary": {"total": total, "passed": passed, "failed": failed,
                    "pass_rate": round(passed / max(total, 1) * 100, 1),
                    "duration_seconds": round(duration)},
        "config": {"languages": langs, "questions": len(all_questions), "server": BASE},
        "results": all_results,
    }
    with open(RESULTS_DIR / f"regression_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json", "w") as f:
        json.dump(final, f, indent=2, ensure_ascii=False)
    print(f"\n  Saved to {RESULTS_DIR}/", flush=True)

    return passed, failed


if __name__ == "__main__":
    p, f = asyncio.run(main())
    sys.exit(0 if f == 0 else 1)
