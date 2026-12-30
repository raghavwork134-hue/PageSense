"""Run PageSense API smoke evaluation and latency measurements."""
import argparse, json, statistics, time, uuid
from pathlib import Path
import requests

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    parser.add_argument("--dataset", default="docs/rag_eval_dataset.json")
    args = parser.parse_args()
    cases = json.loads(Path(args.dataset).read_text())
    latencies, hits, errors = [], [], []
    for case in cases:
        started = time.perf_counter()
        try:
            response = requests.post(args.url.rstrip("/") + "/chat", json={
                "text": case["page_text"], "query": case["question"],
                "session_id": "eval-" + str(uuid.uuid4()),
                "page_url": "https://evaluation.local/" + case["id"],
                "page_title": "Evaluation fixture", "mode": "chat",
            }, timeout=120)
            elapsed = time.perf_counter() - started
            latencies.append(elapsed)
            response.raise_for_status()
            result = response.json()
            snippets = " ".join(x.get("snippet", "") for x in result.get("sources", []))
            expected = [x.lower() for x in case.get("expected_source_terms", [])]
            hit = bool(expected) and any(x in snippets.lower() for x in expected)
            hits.append(hit)
            print(f'{case["id"]}: {elapsed:.2f}s | sources={len(result.get("sources", []))} | source_hit={hit}')
        except Exception as exc:
            errors.append({"id": case.get("id"), "error": str(exc)})
            print(f'{case.get("id")}: ERROR: {exc}')
    print("\n--- Evaluation summary ---")
    print(f"Cases: {len(cases)} | successful: {len(latencies)} | errors: {len(errors)}")
    if latencies:
        print(f"Mean latency: {statistics.mean(latencies):.2f}s")
        print(f"Median latency: {statistics.median(latencies):.2f}s")
        print(f"Max latency: {max(latencies):.2f}s")
    if hits:
        print(f"Source-term hit rate: {sum(hits)}/{len(hits)} ({sum(hits)/len(hits):.1%})")
    if errors: print("Errors:", json.dumps(errors, indent=2))

if __name__ == "__main__":
    main()
