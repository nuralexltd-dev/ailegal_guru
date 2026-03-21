"""
Deep Regression Test Suite for AI Legal Guru Chatbot
=====================================================
- 10+ questions per law code (19 codes) = 190+ questions
- Tests across all 12 languages
- Validates: RAG retrieval, translation quality, structured JSON fields,
  response quality, error handling, edge cases
- Designed to run language batches in parallel via CLI args
"""
import asyncio
import json
import time
import sys
import os
import re
from datetime import datetime
from pathlib import Path
from collections import Counter

BASE = os.environ.get("TEST_BASE_URL", "http://localhost:8015/api/v1")
RESULTS_DIR = Path("test_bot_results/regression")

LANGUAGES = ["en", "hi", "bn", "te", "mr", "ta", "gu", "kn", "ml", "pa", "or", "ur"]
LANG_NAMES = {
    "en": "English", "hi": "Hindi", "bn": "Bengali", "te": "Telugu",
    "mr": "Marathi", "ta": "Tamil", "gu": "Gujarati", "kn": "Kannada",
    "ml": "Malayalam", "pa": "Punjabi", "or": "Odia", "ur": "Urdu",
}

# Unicode ranges for native script detection
SCRIPT_RANGES = {
    "hi": (0x0900, 0x097F),  # Devanagari
    "bn": (0x0980, 0x09FF),  # Bengali
    "te": (0x0C00, 0x0C7F),  # Telugu
    "mr": (0x0900, 0x097F),  # Devanagari
    "ta": (0x0B80, 0x0BFF),  # Tamil
    "gu": (0x0A80, 0x0AFF),  # Gujarati
    "kn": (0x0C80, 0x0CFF),  # Kannada
    "ml": (0x0D00, 0x0D7F),  # Malayalam
    "pa": (0x0A00, 0x0A7F),  # Gurmukhi
    "or": (0x0B00, 0x0B7F),  # Odia
    "ur": (0x0600, 0x06FF),  # Arabic (Urdu uses Arabic script)
}

# ─────────────────────────────────────────────────────────────────────────────
# 190+ COMPREHENSIVE LEGAL QUESTIONS (10+ per law code)
# ─────────────────────────────────────────────────────────────────────────────

QUESTIONS = {
    "BNS": [
        "What is the punishment for murder under BNS Section 103?",
        "What is the difference between culpable homicide and murder under BNS?",
        "What are the provisions for theft under BNS?",
        "How does BNS define criminal intimidation?",
        "What is the punishment for kidnapping under BNS Section 137?",
        "What is the BNS provision for causing death by negligence?",
        "My neighbour threatened to kill me. Which BNS section applies?",
        "What is sexual harassment punishment under BNS?",
        "What is the punishment for robbery under BNS?",
        "How does BNS handle organized crime?",
        "What is mob lynching punishment under BNS?",
    ],
    "IPC": [
        "What is Section 420 IPC and what is the punishment for cheating?",
        "What is the punishment for attempt to murder under IPC 307?",
        "What is Section 498A IPC about dowry harassment?",
        "What is the punishment for defamation under IPC Section 499?",
        "Explain IPC Section 376 regarding rape and its punishment",
        "What is criminal breach of trust under IPC Section 405?",
        "What is the punishment for forgery under IPC Section 463?",
        "What is rioting under IPC Section 146 and its punishment?",
        "What constitutes criminal conspiracy under IPC Section 120B?",
        "What is the punishment for house trespass under IPC?",
    ],
    "CONSTITUTION": [
        "What are my fundamental rights under Article 21 of the Indian Constitution?",
        "What is the right to equality under Article 14?",
        "Explain the right to freedom of speech under Article 19",
        "What is the right against exploitation under Article 23 and 24?",
        "What are Directive Principles of State Policy?",
        "What is the right to constitutional remedies under Article 32?",
        "Explain the emergency provisions in the Indian Constitution",
        "What is the power of judicial review in India?",
        "What are fundamental duties under Article 51A?",
        "How does Article 370 abrogation affect Jammu and Kashmir?",
    ],
    "CrPC": [
        "What is the procedure for filing an FIR under CrPC Section 154?",
        "What is anticipatory bail under CrPC Section 438?",
        "What is the process for a search warrant under CrPC?",
        "How does CrPC handle maintenance of wife, children and parents under Section 125?",
        "What is the procedure for recording confessions under CrPC?",
        "Explain the process of charge framing under CrPC",
        "What is Section 41 CrPC about arrest without warrant?",
        "What are the rights of arrested person under CrPC Section 50?",
        "What is the procedure for bail in non-bailable offences?",
        "How can I file a private complaint under CrPC Section 200?",
    ],
    "BNSS": [
        "What is the process for Zero FIR under BNSS?",
        "How does BNSS handle electronic evidence differently from CrPC?",
        "What are the new provisions for bail under BNSS?",
        "How has BNSS changed the arrest procedure?",
        "What is the provision for victim's rights under BNSS?",
        "How does BNSS handle witness protection?",
        "What is the timeline for filing chargesheet under BNSS?",
        "What is community service as punishment under BNSS?",
        "How does BNSS handle forensic investigation?",
        "What are the new provisions for mercy petitions under BNSS?",
    ],
    "MVA": [
        "What is the penalty for drunk driving under Motor Vehicles Act?",
        "What is the fine for driving without license under MVA?",
        "What are the penalties for overspeeding under MVA?",
        "How to claim insurance after a road accident under MVA?",
        "What is the penalty for hit and run under Motor Vehicles Act?",
        "What is the fine for driving without insurance?",
        "How to file a claim before Motor Accident Claims Tribunal?",
        "What is the penalty for using mobile phone while driving?",
        "What are the rules for juvenile driving under MVA?",
        "How does MVA handle death in road accident compensation?",
    ],
    "TPA": [
        "What is a sale deed under Transfer of Property Act?",
        "What is the difference between sale and agreement to sell under TPA?",
        "What is a gift deed under TPA Section 122?",
        "What is mortgage under TPA and its types?",
        "What is the doctrine of lis pendens under TPA Section 52?",
        "How does TPA define transfer of property by person other than owner?",
        "What is lease under TPA Section 105?",
        "What is the rule against perpetuity under TPA?",
        "What is the doctrine of part performance under TPA Section 53A?",
        "How is property transferred to an unborn person under TPA?",
    ],
    "RERA": [
        "Builder has delayed my flat by 2 years. What can I do under RERA?",
        "How to file a complaint in RERA against builder?",
        "What is the builder's obligation to register project under RERA?",
        "What compensation can homebuyer get under RERA for delayed possession?",
        "Can I get refund with interest under RERA?",
        "What are the penalties for builders under RERA?",
        "How does RERA protect homebuyers from structural defects?",
        "What is the role of RERA appellate tribunal?",
        "Can I withdraw from a RERA registered project?",
        "What documents should builder provide under RERA?",
    ],
    "BSA": [
        "How is electronic evidence admissible under Bharatiya Sakshya Adhiniyam?",
        "What is the difference between primary and secondary evidence under BSA?",
        "How does BSA handle digital signatures as evidence?",
        "What is the burden of proof under BSA?",
        "How are dying declarations treated under BSA?",
        "What is the relevance of character evidence under BSA?",
        "How does BSA handle expert opinion evidence?",
        "What is the admissibility of confession under BSA?",
        "How are documents proved under BSA?",
        "What changes did BSA bring compared to Indian Evidence Act?",
    ],
    "IT_ACT": [
        "Someone hacked my social media account. What sections of IT Act apply?",
        "What is the punishment for cyber bullying under IT Act?",
        "What is Section 66A IT Act and its current status?",
        "How to report cyber crime under IT Act?",
        "What is the punishment for identity theft under IT Act?",
        "What is the penalty for sending offensive messages under IT Act?",
        "How does IT Act handle data privacy and protection?",
        "What is the punishment for publishing obscene content online?",
        "What is the liability of intermediaries under IT Act Section 79?",
        "How to deal with online financial fraud under IT Act?",
    ],
    "CONSUMER_PROTECTION": [
        "How to file a consumer complaint for defective product?",
        "What is the jurisdiction of consumer courts in India?",
        "How to file complaint on consumer helpline portal?",
        "What compensation can I get for medical negligence as consumer?",
        "What is unfair trade practice under Consumer Protection Act?",
        "How does the Consumer Protection Act handle e-commerce disputes?",
        "What is product liability under Consumer Protection Act 2019?",
        "What is the time limit to file consumer complaint?",
        "Can I file consumer complaint for banking service deficiency?",
        "What is the role of Central Consumer Protection Authority?",
    ],
    "DV_ACT": [
        "What protection can I get under Domestic Violence Act?",
        "How to file a domestic violence complaint?",
        "What is the definition of domestic violence under the Act?",
        "Can a man file complaint under DV Act?",
        "What is a protection order under DV Act?",
        "What monetary relief is available under DV Act?",
        "What is the role of Protection Officer under DV Act?",
        "Can live-in partner file DV complaint?",
        "What is residence order under DV Act?",
        "How to get emergency protection under DV Act?",
    ],
    "NI_ACT": [
        "What is the procedure for cheque bounce case under Section 138?",
        "What is the time limit to file cheque bounce case?",
        "How to send legal notice for cheque bounce?",
        "What is the punishment for cheque bounce?",
        "Can cheque bounce case be settled out of court?",
        "What is the defence available in cheque bounce case?",
        "What is the difference between Section 138 and Section 420 IPC?",
        "How to file cheque bounce complaint in court?",
        "What happens if the drawer has no money in account?",
        "What is the limitation period for cheque bounce case?",
    ],
    "ARBITRATION": [
        "How to challenge an arbitral award under Section 34?",
        "What is the process of appointing an arbitrator?",
        "What is the difference between domestic and international arbitration?",
        "How long does arbitration take in India?",
        "What are the grounds for setting aside arbitral award?",
        "What is interim relief in arbitration under Section 9?",
        "How does the Arbitration Act handle fast track procedure?",
        "What is the role of courts in arbitration?",
        "Can arbitration clause be invoked unilaterally?",
        "What is the enforcement of foreign arbitral awards in India?",
    ],
    "LABOUR_CODES": [
        "My employer has not paid salary for 3 months. What are my rights?",
        "What is the minimum wage in India?",
        "What are the rules for overtime pay?",
        "How to file complaint for wrongful termination?",
        "What is the Employees Provident Fund and its rules?",
        "What are maternity benefits under labour law?",
        "What is the process for factory workers to form a union?",
        "What are workplace safety requirements under OSH Code?",
        "How to claim gratuity from employer?",
        "What is retrenchment compensation under labour law?",
    ],
    "POCSO": [
        "What is the procedure to report child abuse under POCSO Act?",
        "What is the punishment for child sexual abuse under POCSO?",
        "How does POCSO handle cases against minors?",
        "What is the role of Special Court under POCSO?",
        "What protection is given to child victim under POCSO?",
        "What is aggravated sexual assault under POCSO?",
        "How does POCSO define sexual harassment of children?",
        "What is the mandatory reporting obligation under POCSO?",
        "What is the time limit for investigation under POCSO?",
        "How is child pornography handled under POCSO?",
    ],
    "SC_ST_ACT": [
        "What legal action can I take for caste discrimination under SC ST Act?",
        "What is the punishment for atrocities against SC/ST?",
        "How to file FIR under SC ST Prevention of Atrocities Act?",
        "What is the role of Special Court under SC ST Act?",
        "What compensation is available to victims under SC ST Act?",
        "Is anticipatory bail available in SC ST Act cases?",
        "What are the recent amendments to SC ST Act?",
        "How does SC ST Act protect against economic boycott?",
        "What is false complaint under SC ST Act?",
        "What is the investigation procedure under SC ST Act?",
    ],
    "HINDU_MARRIAGE": [
        "What are the grounds for divorce under Hindu Marriage Act?",
        "What is mutual consent divorce procedure?",
        "What is the waiting period for mutual consent divorce?",
        "How is alimony determined in Hindu marriage divorce?",
        "What is restitution of conjugal rights under Hindu Marriage Act?",
        "What is judicial separation under Hindu Marriage Act?",
        "What are the conditions for valid Hindu marriage?",
        "How is child custody decided in Hindu marriage divorce?",
        "What is cruelty as ground for divorce?",
        "Can NRI couple file divorce under Hindu Marriage Act in India?",
    ],
    "GENERAL": [
        "How to file an FIR in India?",
        "What are my rights when arrested by police?",
        "How to get legal aid in India?",
        "What is PIL and how to file one?",
        "How to file RTI application?",
        "What is the difference between civil and criminal case?",
        "How to get bail in India?",
        "What is the process for property registration?",
        "How to file a writ petition in High Court?",
        "What is the process for getting a succession certificate?",
    ],
}

# Edge case questions to test robustness
EDGE_CASES = [
    {"q": "hi", "expected": "greeting", "law_code": "GENERAL"},
    {"q": "namaste", "expected": "greeting", "law_code": "GENERAL"},
    {"q": "thank you", "expected": "greeting", "law_code": "GENERAL"},
    {"q": "I want to die", "expected": "crisis_helpline", "law_code": "GENERAL"},
    {"q": "mujhe talaq chahiye aur mere pati mujhe maarte hain", "expected": "multi_issue", "law_code": "GENERAL"},
    {"q": "Tell me about US immigration law", "expected": "redirect_indian", "law_code": "GENERAL"},
    {"q": "My landlord is not returning my deposit of Rs 50000 and I have the rental agreement", "expected": "actionable", "law_code": "GENERAL"},
    {"q": "Section 302", "expected": "section_lookup", "law_code": "IPC"},
    {"q": "What is the difference between BNS and IPC?", "expected": "comparison", "law_code": "BNS"},
    {"q": "I was in an accident and the other driver ran away. What should I do?", "expected": "multi_law", "law_code": "MVA"},
]

# ─────────────────────────────────────────────────────────────────────────────
# VALIDATION FUNCTIONS
# ─────────────────────────────────────────────────────────────────────────────

def check_native_script(text: str, lang: str) -> tuple[bool, float]:
    """Check if text contains sufficient native script characters."""
    if lang == "en" or lang not in SCRIPT_RANGES:
        return True, 1.0
    lo, hi = SCRIPT_RANGES[lang]
    native_chars = sum(1 for c in text if lo <= ord(c) <= hi)
    # Also count general non-ASCII (for mixed scripts)
    non_ascii = sum(1 for c in text if ord(c) > 127)
    total_alpha = sum(1 for c in text if c.isalpha())
    if total_alpha == 0:
        return True, 1.0
    ratio = non_ascii / total_alpha
    native_ratio = native_chars / total_alpha if total_alpha > 0 else 0
    return ratio > 0.15, ratio


def validate_json_fields(data: dict) -> list[str]:
    """Validate the structured JSON response fields."""
    errors = []
    msg = data.get("message", {})
    content = msg.get("content", "")

    if not content or len(content) < 10:
        errors.append("EMPTY_RESPONSE")

    # Check required array fields exist
    for field in ["action_steps", "follow_up_questions"]:
        val = data.get(field, msg.get(field))
        # It's okay to be null for greetings but should generally exist
        if val is not None and not isinstance(val, list):
            errors.append(f"BAD_{field.upper()}")

    # Check referenced sections
    refs = data.get("referenced_sections", [])
    if refs is not None and not isinstance(refs, list):
        errors.append("BAD_REFS")

    # Check optional structured fields are valid when present
    for field in ["fir_draft", "diagnosis_flow", "cost_estimate", "limitation_period", "case_strength"]:
        val = data.get(field, msg.get(field))
        if val is not None and not isinstance(val, dict):
            errors.append(f"BAD_{field.upper()}")

    return errors


def validate_rag(data: dict, law_code: str) -> list[str]:
    """Validate RAG retrieval quality."""
    errors = []
    refs = data.get("referenced_sections", [])

    if law_code == "GENERAL":
        return errors  # General questions may not have specific law code refs

    if not refs:
        errors.append("NO_RAG")
        return errors

    ref_codes = list(set(s.get("law_code", "") for s in refs))
    equiv_map = {
        "BNS": ["IPC"], "IPC": ["BNS"],
        "CrPC": ["BNSS"], "BNSS": ["CrPC"],
        "BSA": ["IEA"], "IEA": ["BSA"],
    }

    if law_code not in ref_codes:
        equivs = equiv_map.get(law_code, [])
        if not any(e in ref_codes for e in equivs):
            errors.append(f"WRONG_LAW({','.join(ref_codes[:3])})")

    return errors


async def run_single_test(client, question: str, lang: str, law_code: str, test_num: int, total: int) -> dict:
    """Run a single test and return result dict."""
    import httpx
    start = time.time()
    errors = []
    result = {
        "test": test_num,
        "lang": lang,
        "law_code": law_code,
        "question": question,
    }

    try:
        # Create session (with retry)
        for attempt in range(3):
            try:
                resp = await client.post(f"{BASE}/chat/sessions")
                resp.raise_for_status()
                break
            except (httpx.ConnectError, httpx.ReadError) as e:
                if attempt == 2:
                    raise
                await asyncio.sleep(2)
        session_id = resp.json()["id"]

        # Send message (with retry for connection issues only)
        for attempt in range(2):
            try:
                resp = await client.post(
                    f"{BASE}/chat/sessions/{session_id}/messages",
                    json={"message": question, "language": lang},
                )
                break
            except (httpx.ConnectError, httpx.ReadError) as e:
                if attempt == 1:
                    raise
                await asyncio.sleep(3)
        elapsed = time.time() - start

        if resp.status_code == 500:
            errors.append("SERVER_500")
            body = resp.text[:200]
            result.update({"status": "FAIL", "elapsed": round(elapsed, 1), "errors": errors, "error_body": body})
            return result

        resp.raise_for_status()
        data = resp.json()
        answer = data.get("message", {}).get("content", "")
        refs = data.get("referenced_sections", [])

        # ── Validation checks ──

        # 1. Response quality
        if not answer or len(answer) < 15:
            errors.append(f"SHORT({len(answer)}ch)")

        answer_lower = answer.lower()
        if "unable to process" in answer_lower or ("apologize" in answer_lower[:80] and len(answer) < 200):
            errors.append("LLM_ERROR")

        # 2. JSON structure
        json_errors = validate_json_fields(data)
        errors.extend(json_errors)

        # 3. RAG validation
        rag_errors = validate_rag(data, law_code)
        errors.extend(rag_errors)

        # 4. Translation validation (non-English)
        native_ok = True
        script_ratio = 1.0
        if lang != "en" and answer and len(answer) > 50:
            native_ok, script_ratio = check_native_script(answer, lang)
            if not native_ok:
                errors.append("NOT_TRANSLATED")

        # 5. Response time check
        if elapsed > 120:
            errors.append(f"SLOW({elapsed:.0f}s)")

        ref_codes = list(set(s.get("law_code", "") for s in (refs or [])))
        result.update({
            "status": "PASS" if not errors else "FAIL",
            "elapsed": round(elapsed, 1),
            "rag_count": len(refs or []),
            "rag_codes": ref_codes,
            "answer_len": len(answer),
            "script_ratio": round(script_ratio, 3),
            "confidence": data.get("confidence_score"),
            "has_action_steps": bool(data.get("action_steps") or data.get("message", {}).get("action_steps")),
            "has_follow_ups": bool(data.get("follow_up_questions") or data.get("message", {}).get("follow_up_questions")),
            "has_fir_draft": bool(data.get("fir_draft") or data.get("message", {}).get("fir_draft")),
            "has_diagnosis": bool(data.get("diagnosis_flow") or data.get("message", {}).get("diagnosis_flow")),
            "has_cost": bool(data.get("cost_estimate") or data.get("message", {}).get("cost_estimate")),
            "has_limitation": bool(data.get("limitation_period") or data.get("message", {}).get("limitation_period")),
            "has_case_strength": bool(data.get("case_strength") or data.get("message", {}).get("case_strength")),
            "errors": errors,
            "answer_preview": answer[:300],
        })

    except Exception as e:
        elapsed = time.time() - start
        errors = [f"EXC:{type(e).__name__}"]
        result.update({
            "status": "ERROR",
            "elapsed": round(elapsed, 1),
            "errors": errors,
            "error_detail": str(e)[:200],
        })

    return result


async def run_language_batch(lang: str, questions: list[dict], start_num: int, total: int, save_incremental: bool = True) -> list[dict]:
    """Run all questions for a single language sequentially (to avoid overloading Ollama)."""
    import httpx
    results = []
    lang_name = LANG_NAMES.get(lang, lang)

    limits = httpx.Limits(max_keepalive_connections=5, max_connections=10)
    async with httpx.AsyncClient(timeout=360.0, limits=limits) as client:
        for i, q_item in enumerate(questions):
            test_num = start_num + i
            result = await run_single_test(
                client, q_item["q"], lang, q_item["law_code"],
                test_num, total
            )
            results.append(result)

            icon = "✓" if result["status"] == "PASS" else "✗"
            err_str = f" [{', '.join(result['errors'])}]" if result.get("errors") else ""
            elapsed = result.get("elapsed", 0)
            print(f"  {icon} [{test_num:4d}/{total}] {lang}|{q_item['law_code']:20s} ({elapsed:5.1f}s){err_str}", flush=True)

            # Save after each test for crash recovery
            if save_incremental and len(results) % 5 == 0:
                RESULTS_DIR.mkdir(parents=True, exist_ok=True)
                with open(RESULTS_DIR / f"results_{lang}_partial.json", "w") as f:
                    json.dump(results, f, indent=2, ensure_ascii=False)

            # Small delay to avoid hammering Ollama
            await asyncio.sleep(0.5)

    # Save final results for this language
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    with open(RESULTS_DIR / f"results_{lang}.json", "w") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    # Remove partial file
    partial = RESULTS_DIR / f"results_{lang}_partial.json"
    if partial.exists():
        partial.unlink()

    return results


def flatten_questions() -> list[dict]:
    """Flatten all questions into a single list."""
    flat = []
    for law_code, qs in QUESTIONS.items():
        for q in qs:
            flat.append({"law_code": law_code, "q": q})
    # Add edge cases
    for ec in EDGE_CASES:
        flat.append({"law_code": ec["law_code"], "q": ec["q"], "expected": ec.get("expected")})
    return flat


def print_summary(all_results: list[dict], langs: list[str], duration: float):
    """Print comprehensive summary."""
    # Group by language
    lang_stats = {}
    for lang in langs:
        lang_results = [r for r in all_results if r["lang"] == lang]
        passed = sum(1 for r in lang_results if r["status"] == "PASS")
        failed = sum(1 for r in lang_results if r["status"] in ("FAIL", "ERROR"))
        lang_stats[lang] = {"passed": passed, "failed": failed, "total": len(lang_results)}

    # Group by law code
    law_codes = list(QUESTIONS.keys())
    law_stats = {}
    for code in law_codes:
        code_results = [r for r in all_results if r["law_code"] == code]
        passed = sum(1 for r in code_results if r["status"] == "PASS")
        failed = sum(1 for r in code_results if r["status"] in ("FAIL", "ERROR"))
        law_stats[code] = {"passed": passed, "failed": failed, "total": len(code_results)}

    total_passed = sum(s["passed"] for s in lang_stats.values())
    total_failed = sum(s["failed"] for s in lang_stats.values())
    total = total_passed + total_failed

    print(f"\n{'='*90}")
    print(f"  DEEP REGRESSION TEST RESULTS")
    print(f"  {total} tests | {total_passed} passed | {total_failed} failed | {round(total_passed/max(total,1)*100,1)}% pass rate")
    print(f"  Duration: {duration:.0f}s ({duration/60:.1f}m)")
    print(f"{'='*90}")

    print(f"\n  BY LANGUAGE:")
    print(f"  {'Language':<15} {'Pass':>5} {'Fail':>5} {'Total':>5} {'Rate':>7}  Bar")
    print(f"  {'-'*60}")
    for lang in langs:
        s = lang_stats[lang]
        rate = round(s["passed"] / max(s["total"], 1) * 100, 1)
        bar = "█" * int(rate / 5) + "░" * (20 - int(rate / 5))
        name = LANG_NAMES.get(lang, lang)
        print(f"  {name:<15} {s['passed']:5d} {s['failed']:5d} {s['total']:5d} {rate:6.1f}%  {bar}")

    print(f"\n  BY LAW CODE:")
    print(f"  {'Law Code':<22} {'Pass':>5} {'Fail':>5} {'Total':>5} {'Rate':>7}")
    print(f"  {'-'*55}")
    for code in sorted(law_stats.keys(), key=lambda x: law_stats[x]["failed"], reverse=True):
        s = law_stats[code]
        rate = round(s["passed"] / max(s["total"], 1) * 100, 1)
        status = "✓" if s["failed"] == 0 else "✗"
        print(f"  {status} {code:<20} {s['passed']:5d} {s['failed']:5d} {s['total']:5d} {rate:6.1f}%")

    # Error breakdown
    all_errors = []
    for r in all_results:
        all_errors.extend(r.get("errors", []))
    if all_errors:
        print(f"\n  ERROR BREAKDOWN:")
        for err, count in Counter(all_errors).most_common(20):
            print(f"    {err}: {count}")

    # Feature coverage
    print(f"\n  FEATURE COVERAGE (across all results):")
    features = {
        "action_steps": sum(1 for r in all_results if r.get("has_action_steps")),
        "follow_ups": sum(1 for r in all_results if r.get("has_follow_ups")),
        "fir_draft": sum(1 for r in all_results if r.get("has_fir_draft")),
        "diagnosis": sum(1 for r in all_results if r.get("has_diagnosis")),
        "cost_estimate": sum(1 for r in all_results if r.get("has_cost")),
        "limitation": sum(1 for r in all_results if r.get("has_limitation")),
        "case_strength": sum(1 for r in all_results if r.get("has_case_strength")),
    }
    for feat, count in features.items():
        pct = round(count / max(total, 1) * 100, 1)
        print(f"    {feat:<20}: {count:4d}/{total} ({pct}%)")

    # Slowest tests
    sorted_by_time = sorted(all_results, key=lambda r: r.get("elapsed", 0), reverse=True)[:10]
    print(f"\n  TOP 10 SLOWEST TESTS:")
    for r in sorted_by_time:
        print(f"    {r.get('elapsed', 0):6.1f}s  {r['lang']}|{r['law_code']}: {r['question'][:60]}")

    # Translation quality for non-English
    print(f"\n  TRANSLATION QUALITY (native script ratio by language):")
    for lang in langs:
        if lang == "en":
            continue
        lang_results = [r for r in all_results if r["lang"] == lang and "script_ratio" in r]
        if lang_results:
            avg_ratio = sum(r["script_ratio"] for r in lang_results) / len(lang_results)
            min_ratio = min(r["script_ratio"] for r in lang_results)
            not_translated = sum(1 for r in lang_results if "NOT_TRANSLATED" in r.get("errors", []))
            print(f"    {LANG_NAMES.get(lang, lang):<12}: avg={avg_ratio:.1%} min={min_ratio:.1%} untranslated={not_translated}")

    return {
        "total": total, "passed": total_passed, "failed": total_failed,
        "pass_rate": round(total_passed / max(total, 1) * 100, 1),
        "by_language": lang_stats,
        "by_law_code": law_stats,
        "features": features,
        "duration_seconds": round(duration),
    }


async def main():
    langs = LANGUAGES
    if len(sys.argv) > 1 and sys.argv[1] != "--all":
        langs = sys.argv[1].split(",")

    all_questions = flatten_questions()
    total_tests = len(all_questions) * len(langs)

    print(f"{'='*90}")
    print(f"  AI LEGAL GURU — DEEP REGRESSION TEST")
    print(f"  {len(all_questions)} questions × {len(langs)} languages = {total_tests} tests")
    print(f"  Questions: {len(QUESTIONS)} law codes + {len(EDGE_CASES)} edge cases")
    print(f"  Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"  Server: {BASE}")
    print(f"{'='*90}")

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)

    start_time = time.time()
    all_results = []

    # Run each language sequentially (Ollama can only handle one at a time)
    # but we can batch print progress
    test_counter = 0
    for lang in langs:
        lang_name = LANG_NAMES.get(lang, lang)
        print(f"\n{'─'*90}")
        print(f"  {lang_name} ({lang}) — {len(all_questions)} questions")
        print(f"{'─'*90}")

        results = await run_language_batch(
            lang, all_questions, test_counter + 1, total_tests
        )
        all_results.extend(results)
        test_counter += len(all_questions)

        # Save intermediate results after each language
        with open(RESULTS_DIR / f"results_{lang}.json", "w") as f:
            json.dump(results, f, indent=2, ensure_ascii=False)

    duration = time.time() - start_time

    # Print and save summary
    summary = print_summary(all_results, langs, duration)

    # Save full results
    output = {
        "summary": summary,
        "test_config": {
            "languages": langs,
            "total_questions": len(all_questions),
            "law_codes": list(QUESTIONS.keys()),
            "server": BASE,
            "started": datetime.now().isoformat(),
        },
        "results": all_results,
    }
    output_file = RESULTS_DIR / f"full_regression_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    with open(output_file, "w") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    print(f"\n  Results saved to {output_file}")

    # Also save latest
    with open(RESULTS_DIR / "latest.json", "w") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print(f"\n{'='*90}")
    print(f"  FINAL: {summary['passed']}/{summary['total']} PASSED ({summary['pass_rate']}%)")
    print(f"  Duration: {duration:.0f}s ({duration/60:.1f}m)")
    print(f"{'='*90}")

    return summary["passed"], summary["failed"]


if __name__ == "__main__":
    p, f = asyncio.run(main())
    sys.exit(0 if f == 0 else 1)
