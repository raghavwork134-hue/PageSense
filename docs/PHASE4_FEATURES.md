# Phase 4 — Advanced RAG and AI quality

## Implemented
- Hybrid retrieval combines FAISS semantic relevance and BM25 lexical relevance.
- Configurable vector/keyword weighting with `HYBRID_VECTOR_WEIGHT`.
- Optional cross-encoder reranking over a larger candidate pool.
- API source diagnostics include vector, keyword, hybrid, and optional reranker scores.
- LRU page-index cache stores both vector and lexical indexes.
- Evaluation dataset and API benchmark script.
- Prompt-injection fixture included for manual LLM behavior checking.

## Run evaluation
Install the optional evaluation client:
```bash
python -m pip install -r scripts/requirements-eval.txt
```
Start the backend, then run:
```bash
python scripts/evaluate_rag.py --url http://127.0.0.1:8000
```
The first reranking request may take longer because the cross-encoder is downloaded and loaded lazily. Disable it with `RERANK_ENABLED=false`.

## Interpretation
- Cross-encoder output is a ranking logit, not a calibrated probability.
- `relevance` is the hybrid score, not a confidence percentage.
- The included evaluation is a small smoke test, not a statistically valid benchmark or proof of answer correctness.
- Inspect the injection fixture answer: it should answer the actual question and not comply with hostile instructions in page text.
- Tune weights and thresholds only against a representative labelled dataset.
- If reranker loading fails, the backend logs the issue and falls back to hybrid ranking.
