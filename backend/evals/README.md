# Checking the AI

Tests prove the code is right. This proves the **model** is good enough. It sends the real model the same jobs
Fluke does and scores the results against answers we already know.

```bash
npm run eval -- --quick     # a few minutes
npm run eval                # fuller, about 40 model calls
```

| Number | What it tells you | Fix if it fails |
|---|---|---|
| Schema first try | Does the model follow the JSON format | Bigger model, or a model with better JSON support |
| Invented skills | Does resume parsing make things up | Bigger model, lower temperature |
| Scoring checks | Weak answers score low and strong ones high | Bigger model, or tighten the scoring prompt |
| Solve accuracy | Can it answer questions with known answers; this is also what the blind checker relies on | Bigger model, or use `LLM_VERIFIER_MODEL` |
| Seconds, slowest | Will users wait too long | Smaller model, or a hosted one |

**Comparing models:** run it once per model (`LLM_MODEL=qwen2.5:3b npm run eval`, then another model). Results
are saved in `evals/results/`. Pick the smallest model that passes.

**What numbers cannot judge:** whether follow-up questions feel natural. The run prints a few; read them. Then
do one real interview and ask yourself whether you would learn from it.

Scores near 100% on a 3B model would be a surprise. A small model failing the targets is a normal result and
the reason the deployed version should use a hosted model.
