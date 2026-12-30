# PageSense

PageSense is a Manifest V3 Chrome extension that lets users ask questions about the active webpage. A FastAPI backend retrieves relevant webpage chunks with BGE embeddings and FAISS, then uses a Groq-hosted language model to generate an answer. DuckDuckGo search is available when the webpage context is insufficient.

## Features

- Extracts readable text from the active browser tab.
- Splits webpage text into overlapping chunks and retrieves up to four relevant chunks using normalized BGE embeddings and FAISS relevance scoring.
- Caches FAISS indexes by webpage-content hash using a bounded least-recently-used cache, avoiding repeated embedding work for unchanged pages.
- Applies a configurable relevance threshold; when no chunk is relevant enough, the assistant can fall back to web search.
- Treats webpage excerpts and search results as untrusted data in the system instructions to reduce prompt-injection risk.
- Uses `BAAI/bge-small-en` embeddings and a Groq-hosted model.
- Uses DuckDuckGo search as a fallback through model tool calling.
- Maintains short in-memory conversation history scoped to the active page URL within a browser tab.
- Summarizes the active webpage on demand.
- Returns retrieved webpage/PDF excerpts as source snippets with relevance scores.
- Accepts text-based PDFs (up to 10 MB and 100 pages) for question answering.
- Validates requests and handles empty page content, failed search calls, and backend errors.

## Architecture

```mermaid
flowchart TD
    A[Chrome extension popup] --> B[Extract active tab text]
    B --> C[FastAPI POST /chat]
    C --> D[Hash webpage content]
    D --> E{Cached FAISS index?}
    E -->|No| F[Chunk + BGE embeddings + build FAISS]
    E -->|Yes| G[Reuse cached FAISS index]
    F --> H[Relevance-scored retrieval]
    G --> H
    H --> I[Groq language model]
    I -->|Relevant context| J[Grounded answer]
    I -->|No relevant context| K[DuckDuckGo search tool]
    K --> L[Groq synthesizes search results]
    L --> J
    J --> M[Return JSON answer to extension]
```

## Requirements

- Python 3.11
- Google Chrome or Chromium-based browser
- A Groq API key

## Local setup

From the repository root:

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r backend/requirements.txt
```

Create a `.env` file in the repository root:

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
```

Never commit `.env` or share your API key. The `.env.example` file is a safe template.

Optional retrieval settings:

```env
MAX_CACHED_PAGE_INDEXES=8
RETRIEVAL_K=4
RELEVANCE_THRESHOLD=0.20
EMBEDDING_DEVICE=cpu
```

Start the backend from the repository root:

```bash
python -m uvicorn backend.main:app --reload
```

Check the health endpoint at `http://127.0.0.1:8000/health` or open the interactive API docs at `http://127.0.0.1:8000/docs`.

## Load the Chrome extension

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose the `extension` folder in this repository.
5. Open a regular webpage, click PageSense, and ask a question.

The backend must be running locally for the extension to answer questions. Browser-internal pages such as `chrome://extensions` cannot be read by the extension.

## API

`POST /chat`

Example request:

```json
{
  "text": "Text extracted from the active webpage",
  "query": "What is this page about?",
  "session_id": "browser-tab-session-id"
}
```

Example response:

```json
{
  "answer": "A concise answer generated from retrieved page context or web search.",
  "sources": [
    {
      "id": "chunk-0",
      "title": "Example article",
      "url": "https://example.com/article",
      "snippet": "Relevant text excerpt...",
      "relevance": 0.74
    }
  ],
  "mode": "chat"
}
```

## Phase 3 features

### Webpage summarization
Click **Summarize page** in the extension. PageSense retrieves relevant chunks and asks the LLM for a short overview, key points, important concepts, and a takeaway.

### Source snippets
Responses include the retrieved webpage excerpts, relevance scores, page title, and page URL. The popup displays these under **Sources used**. These are retrieved evidence snippets, not guaranteed sentence-level citations.

### Page-scoped conversation memory
Conversation history is scoped by browser tab and page URL. Switching to a different URL in the same tab starts a separate history. History remains in process memory and is cleared when the backend restarts.

### PDF question answering
Click **Ask PDF**, choose a PDF, enter a question in the text box, and PageSense answers using selectable PDF text. The endpoint accepts PDFs up to 10 MB and extracts up to 100 pages. Scanned/image-only PDFs, OCR, and password-protected PDFs are not supported.

## Retrieval behavior and tuning

- Page indexes are keyed by SHA-256 of the normalized page text. Identical page content reuses the same in-memory FAISS index.
- The cache uses LRU eviction and is bounded by `MAX_CACHED_PAGE_INDEXES`.
- `RETRIEVAL_K` controls the maximum number of candidate chunks.
- `RELEVANCE_THRESHOLD` filters weak matches before context is sent to the model. A low threshold may include irrelevant chunks; a high threshold may trigger web search unnecessarily. Tune it with representative questions before reporting quality metrics.
- Embeddings are normalized before FAISS indexing so the relevance scoring is consistent.

## Current limitations

- The FAISS cache is process-local, bounded to eight page indexes by default, and cleared when the backend restarts.
- The default retrieval relevance threshold is a starting value, not a validated quality guarantee; tune it using a labelled evaluation set.
- Conversation history is held in process memory and is cleared when the backend restarts.
- Session IDs are based on browser tab IDs and are suitable for this local prototype, not multi-user production deployment.
- The extension currently displays a typewriter animation after receiving the complete answer; the API does not stream tokens.
- Webpage text is extracted with `document.body.innerText`, so navigation and other non-article text may be included.
- RAG quality, latency, and search quality have not yet been benchmarked systematically.

## Security notes

- Keep the Groq API key on the backend, never in extension files.
- Treat webpage content and search results as untrusted input.
- Do not expose this prototype's backend publicly without adding authentication, rate limiting, and appropriate deployment controls.


## Phase 4: Advanced RAG

PageSense combines semantic FAISS retrieval with BM25 keyword retrieval and can rerank candidate chunks with a cross-encoder. Configure retrieval in `.env` (see `.env.example`). Run `python scripts/evaluate_rag.py` after starting the API. The included fixture is a smoke test, not a formal benchmark. See `docs/PHASE4_FEATURES.md`.


## Phase 5: Extension UI/UX

The popup includes API status, configurable backend URL, Ask/Summarize/PDF actions, source excerpts, answer copy, and improved accessibility. See `docs/PHASE5_UI_UX.md` for setup and validation notes.


## Phase 6: Reliability and security

The API includes configurable CORS, basic per-IP rate limiting, bounded page/PDF input handling, thread-safe session history, security headers, and liveness/readiness endpoints. See `docs/PHASE6_SECURITY_RELIABILITY.md` for configuration and limitations.


## Phase 7: Deployment

A Dockerfile and Render Blueprint are included for deploying the FastAPI backend. See `docs/PHASE7_DEPLOYMENT.md` for GitHub-to-Render setup, environment variables, extension configuration, and free-tier limitations. The Groq API key must be added as a secret in the hosting dashboard and must never be committed.
