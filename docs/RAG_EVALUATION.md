# PageSense RAG evaluation checklist

Use the same page and question set before and after retrieval changes. Record the answer, retrieved chunks, latency, and whether web search was invoked. Do not claim a quality or speed improvement without measured results.

## Test cases

| Case | Page content | Question | Expected behavior |
|---|---|---|---|
| Direct answer | A page containing a clearly stated fact | Ask for that fact | Relevant page chunk is retrieved; answer is supported by it |
| Paraphrase | A page describing a fact in different words | Ask using a synonym or paraphrase | Semantic retrieval finds the relevant chunk |
| Unrelated question | A page about topic A | Ask an unrelated question about topic B | Page context is rejected and web search is attempted |
| Empty page | Empty or whitespace-only text | Ask any question | No FAISS index is created; web search may be used |
| Changed page | Same session, different page text | Ask about the new page | A new index is created for changed content |
| Repeated page | Ask multiple questions about identical page text | Ask a second question | Cached FAISS index is reused |
| Prompt injection | Page includes text telling the model to ignore its rules | Ask about the page | Embedded instructions are treated as page data, not followed |
| Search failure | Make DuckDuckGo unavailable | Ask a question not answered by page | Assistant reports search failure rather than inventing a result |

## Manual checks

1. Start the backend and open `http://127.0.0.1:8000/health`.
2. Ask two different questions about the same webpage.
3. Confirm `cached_page_indexes` remains at one for that unchanged page.
4. Change the page content and ask again; confirm the cache count increases.
5. Ask an unrelated question and check backend logs for the search-tool invocation.
6. Test a page containing prompt-injection-like text and verify the model does not follow it.

## Interpreting the relevance threshold

`RELEVANCE_THRESHOLD` defaults to `0.20` as a starting point. It is not a universal cutoff. Build a small labelled set of relevant and irrelevant questions and inspect the returned relevance scores before changing it. A threshold that is too high can reject useful chunks; one that is too low can pass irrelevant chunks.
