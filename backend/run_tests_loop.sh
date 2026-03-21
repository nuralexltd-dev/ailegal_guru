#!/bin/bash
# Self-restarting test runner — keeps resuming until all 114 tests are done
cd /Users/rishi/Desktop/WorkSpace/AILeagalGuru/backend
source venv/bin/activate

RESULTS="test_bot_results/regression/focused_results.json"
LOG="test_bot_results/regression/loop_run.log"
TARGET=114

echo "$(date): Starting test loop" >> "$LOG"

while true; do
    # Check how many tests are done
    if [ -f "$RESULTS" ]; then
        COUNT=$(python3 -c "import json; print(len(json.load(open('$RESULTS'))))" 2>/dev/null || echo 0)
    else
        COUNT=0
    fi

    echo "$(date): $COUNT/$TARGET tests done" >> "$LOG"

    if [ "$COUNT" -ge "$TARGET" ]; then
        echo "$(date): All tests complete!" >> "$LOG"
        break
    fi

    # Run the test (it will resume from where it left off)
    python -u test_regression_focused.py --all >> "$LOG" 2>&1
    EXIT=$?
    echo "$(date): Test exited with code $EXIT, restarting in 10s..." >> "$LOG"
    sleep 10
done

echo "$(date): Test loop finished" >> "$LOG"
