"""
Parallel chatbot test runner — tests all questions in all languages.
Splits work into batches, runs sequentially with progress tracking.
Results saved to test_bot_results/ directory.
"""
import asyncio
import json
import sys
import os
import time
from datetime import datetime
from pathlib import Path

BASE = "http://localhost:8015/api/v1"
RESULTS_DIR = Path("test_bot_results")

LANGUAGES = {
    "en": "English",
    "hi": "Hindi",
    "bn": "Bengali",
    "te": "Telugu",
    "mr": "Marathi",
    "ta": "Tamil",
    "gu": "Gujarati",
    "kn": "Kannada",
    "ml": "Malayalam",
    "pa": "Punjabi",
    "or": "Odia",
    "ur": "Urdu",
}


def validate_response(data: dict, law_code: str) -> list[str]:
    """Validate a chatbot response, return list of errors."""
    errors = []

    # Basic structure
    if "message" not in data:
        errors.append("MISSING: message field")
        return errors

    answer = data.get("message", {}).get("content", "")
    if not answer or len(answer) < 15:
        errors.append(f"ANSWER TOO SHORT: {len(answer)} chars")

    # Check for error/apology responses
    answer_lower = answer.lower()
    if "unable to process" in answer_lower or ("apologize" in answer_lower[:100] and len(answer) < 200):
        errors.append("LLM ERROR: apology/error response")

    # RAG should return sections
    ref_sections = data.get("referenced_sections", [])
    if not ref_sections:
        errors.append("RAG: no sections retrieved")

    # Check law code routing (skip for GENERAL/CROSS queries)
    if law_code not in ("GENERAL", "CROSS"):
        ref_codes = [s["law_code"] for s in ref_sections]
        if law_code not in ref_codes:
            # Check for equivalent codes (BNS↔IPC, CrPC↔BNSS, IEA↔BSA)
            equivalents = {
                "BNS": ["IPC"], "IPC": ["BNS"],
                "CrPC": ["BNSS"], "BNSS": ["CrPC"],
                "BSA": ["IEA"], "IEA": ["BSA"],
            }
            equiv = equivalents.get(law_code, [])
            if not any(e in ref_codes for e in equiv):
                errors.append(f"RAG ROUTING: {law_code} not in [{', '.join(set(ref_codes))}]")

    # Confidence score
    conf = data.get("confidence_score")
    if conf is not None and conf < 0.3:
        errors.append(f"LOW CONFIDENCE: {conf}")

    return errors


async def test_batch(batch_id: int, questions: list[dict], language: str, lang_name: str):
    """Test a batch of questions in a specific language."""
    import httpx

    results = []
    passed = 0
    failed = 0

    async with httpx.AsyncClient(timeout=120.0) as client:
        for i, q in enumerate(questions):
            law_code = q["law_code"]
            question = q["question"]
            test_errors = []
            start = time.time()

            try:
                # Create session
                resp = await client.post(f"{BASE}/chat/sessions")
                resp.raise_for_status()
                session_id = resp.json()["id"]

                # Send message
                resp = await client.post(
                    f"{BASE}/chat/sessions/{session_id}/messages",
                    json={"message": question, "language": language},
                )
                elapsed = time.time() - start

                if resp.status_code == 500:
                    test_errors.append("SERVER 500 ERROR")
                else:
                    resp.raise_for_status()
                    data = resp.json()
                    test_errors = validate_response(data, law_code)

                    results.append({
                        "question": question,
                        "law_code": law_code,
                        "language": language,
                        "status": "PASS" if not test_errors else "FAIL",
                        "elapsed_sec": round(elapsed, 1),
                        "rag_sections": len(data.get("referenced_sections", [])),
                        "rag_law_codes": list(set(s["law_code"] for s in data.get("referenced_sections", []))),
                        "answer_length": len(data.get("message", {}).get("content", "")),
                        "confidence": data.get("confidence_score"),
                        "has_action_steps": bool(data.get("action_steps")),
                        "has_follow_ups": bool(data.get("follow_up_questions")),
                        "errors": test_errors,
                        "answer_preview": data.get("message", {}).get("content", "")[:150],
                    })

            except Exception as e:
                elapsed = time.time() - start
                test_errors = [f"EXCEPTION: {type(e).__name__}: {str(e)[:100]}"]
                results.append({
                    "question": question,
                    "law_code": law_code,
                    "language": language,
                    "status": "ERROR",
                    "elapsed_sec": round(elapsed, 1),
                    "errors": test_errors,
                })

            if test_errors:
                failed += 1
                status_char = "✗"
            else:
                passed += 1
                status_char = "✓"

            total_idx = i + 1
            print(f"  [{batch_id}][{language}] {status_char} {total_idx}/{len(questions)} {law_code}: {question[:50]}... ({elapsed:.0f}s)")

            # Brief pause between tests
            await asyncio.sleep(1)

    return {"passed": passed, "failed": failed, "results": results}


async def run_language_test(language: str, lang_name: str, questions: list[dict]):
    """Run all questions for a single language."""
    print(f"\n{'='*70}")
    print(f"  TESTING LANGUAGE: {lang_name} ({language}) — {len(questions)} questions")
    print(f"{'='*70}")

    batch_size = 50
    all_results = []
    total_passed = 0
    total_failed = 0

    for batch_start in range(0, len(questions), batch_size):
        batch = questions[batch_start:batch_start + batch_size]
        batch_id = batch_start // batch_size + 1
        result = await test_batch(batch_id, batch, language, lang_name)
        total_passed += result["passed"]
        total_failed += result["failed"]
        all_results.extend(result["results"])

    # Save results
    RESULTS_DIR.mkdir(exist_ok=True)
    output = {
        "language": language,
        "language_name": lang_name,
        "total": total_passed + total_failed,
        "passed": total_passed,
        "failed": total_failed,
        "pass_rate": round(total_passed / max(total_passed + total_failed, 1) * 100, 1),
        "results": all_results,
    }
    with open(RESULTS_DIR / f"results_{language}.json", "w") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print(f"\n  {lang_name}: {total_passed}/{total_passed + total_failed} PASSED ({output['pass_rate']}%)")
    return output


async def main():
    from test_questions_bank import QUESTIONS

    # Build flat question list
    all_questions = []
    for law_code, qs in QUESTIONS.items():
        for q in qs:
            all_questions.append({"law_code": law_code, "question": q})

    # Parse args
    languages = list(LANGUAGES.keys())
    if len(sys.argv) > 1:
        languages = sys.argv[1].split(",")

    print(f"{'='*70}")
    print(f"  AI LEGAL GURU — COMPREHENSIVE CHATBOT VALIDATION")
    print(f"  {len(all_questions)} questions × {len(languages)} languages = {len(all_questions) * len(languages)} total tests")
    print(f"  Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"{'='*70}")

    RESULTS_DIR.mkdir(exist_ok=True)
    summaries = []

    for lang in languages:
        lang_name = LANGUAGES.get(lang, lang)
        summary = await run_language_test(lang, lang_name, all_questions)
        summaries.append(summary)

    # Final summary
    print(f"\n{'='*70}")
    print(f"  FINAL RESULTS")
    print(f"{'='*70}")
    total_all = sum(s["total"] for s in summaries)
    passed_all = sum(s["passed"] for s in summaries)
    for s in summaries:
        print(f"  {s['language_name']:15s} ({s['language']}): {s['passed']:3d}/{s['total']:3d} PASSED ({s['pass_rate']}%)")
    print(f"  {'─'*50}")
    print(f"  {'TOTAL':15s}     : {passed_all:3d}/{total_all:3d} PASSED ({round(passed_all/max(total_all,1)*100,1)}%)")
    print(f"  Finished: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

    # Save overall summary
    with open(RESULTS_DIR / "summary.json", "w") as f:
        json.dump({
            "total_tests": total_all,
            "total_passed": passed_all,
            "total_failed": total_all - passed_all,
            "pass_rate": round(passed_all / max(total_all, 1) * 100, 1),
            "languages": [{k: v for k, v in s.items() if k != "results"} for s in summaries],
        }, f, indent=2)

    print(f"\n  Results saved to {RESULTS_DIR}/")


if __name__ == "__main__":
    asyncio.run(main())
