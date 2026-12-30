# PageSense – AI-Powered Webpage & PDF Assistant

PageSense is a Chrome extension powered by Retrieval-Augmented Generation (RAG) that lets users interact with webpage and PDF content using natural language.

Instead of manually searching through lengthy articles or documents, users can ask questions, generate summaries, and retrieve relevant information directly through the extension.

PageSense uses **FastAPI, FAISS, BGE embeddings, BM25, and a Groq-hosted LLM** to provide context-aware answers, with DuckDuckGo search available as a fallback when webpage context is insufficient.

## Live Deployment

- **Backend API:** https://pagesense-api-v3ml.onrender.com
- **API Health:** https://pagesense-api-v3ml.onrender.com/health
- **API Readiness:** https://pagesense-api-v3ml.onrender.com/ready
- **API Documentation:** https://pagesense-api-v3ml.onrender.com/docs
- **Source Code:** https://github.com/raghavwork134-hue/PageSense

The FastAPI backend is deployed on Render. The Chrome extension can connect either to the deployed backend or to a locally running backend.

> Note: The Render free instance may sleep after inactivity, so the first request can take longer while the service starts.

## Features

### 1. Ask Questions About Webpages
- Extracts readable text from the active browser tab.
- Retrieves relevant webpage chunks using semantic and keyword-based search.
- Generates context-aware answers using a Groq-hosted language model.
- Falls back to DuckDuckGo search when webpage context is insufficient.

### 2. Webpage Summarization
- Generates an overview of the active webpage.
- Extracts key points and important concepts.
- Provides a concise takeaway from the content.

### 3. PDF Question Answering
- Upload text-based PDF documents.
- Ask questions using the extracted document content.
- Supports PDFs up to 10 MB and 100 pages.
- Displays relevant source excerpts.

### 4. Advanced RAG Pipeline
- Combines FAISS semantic retrieval with BM25 keyword retrieval.
- Supports optional cross-encoder reranking.
- Uses normalized BGE embeddings.
- Applies configurable relevance thresholds.
- Returns retrieved source snippets and relevance scores.

### 5. Retrieval Optimization
- Uses SHA-256 hashing to identify unchanged webpage content.
- Caches FAISS indexes using a bounded LRU cache.
- Reuses existing indexes to avoid unnecessary embedding computations.
- Supports configurable retrieval parameters.

### 6. Extension Experience
- Configurable backend URL.
- API connection status.
- Ask, Summarize, and PDF actions.
- Source excerpt display.
- Copy answers and clear conversations.
- Improved popup layout and accessibility.

## Architecture

```mermaid
flowchart TD
    A[Chrome Extension] --> B[Extract Webpage Text]
    B --> C[FastAPI Backend]
    C --> D[Normalize and Hash Content]
    D --> E{Cached Page Index?}

    E -->|Yes| F[Reuse FAISS Index]
    E -->|No| G[Chunk Text and Generate BGE Embeddings]
    G --> H[Build FAISS Index]
    H --> F

    F --> I[Hybrid Retrieval]
    I --> J[FAISS Semantic Search]
    I --> K[BM25 Keyword Search]

    J --> L[Combine Candidates]
    K --> L

    L --> M{Cross-Encoder Enabled?}
    M -->|Yes| N[Rerank Candidates]
    M -->|No| O[Select Relevant Context]
    N --> O

    O --> P[Groq LLM]
    P --> Q{Sufficient Context?}

    Q -->|Yes| R[Generate Grounded Answer]
    Q -->|No| S[DuckDuckGo Search]
    S --> T[Generate Search-Based Answer]

    R --> U[Return Answer and Sources]
    T --> U
    U --> A
```

## Technology Stack

| Component | Technology |
|---|---|
| Browser extension | JavaScript, HTML, CSS |
| Extension platform | Chrome Manifest V3 |
| Backend | Python, FastAPI |
| Language model | Groq API |
| Embeddings | BAAI/bge-small-en |
| Vector search | FAISS |
| Keyword search | BM25 |
| Reranking | Cross-encoder |
| Web search | DuckDuckGo |
| PDF extraction | PyPDF |
| Deployment | Docker, Render |
| Version control | Git, GitHub |

## Local Setup

### Requirements

- Python 3.11
- Google Chrome or a Chromium-based browser
- Groq API key

### 1. Clone the repository

```bash
git clone https://github.com/raghavwork134-hue/PageSense.git
cd PageSense
```

### 2. Create and activate a virtual environment

```bash
python3.11 -m venv .venv
source .venv/bin/activate
```

### 3. Install dependencies

```bash
python -m pip install --upgrade pip
python -m pip install -r backend/requirements.txt
```

### 4. Configure environment variables

Create a `.env` file in the repository root:

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
```

Optional retrieval configuration:

```env
MAX_CACHED_PAGE_INDEXES=8
RETRIEVAL_K=4
RELEVANCE_THRESHOLD=0.20
EMBEDDING_DEVICE=cpu
```

Refer to `.env.example` for the available configuration options.

**Never commit your `.env` file or expose your API key.**

### 5. Start the backend

```bash
python -m uvicorn backend.main:app --reload
```

Local API:

```text
http://127.0.0.1:8000
```

Verify that the backend is running:

```text
http://127.0.0.1:8000/health
```

### 6. Load the Chrome extension

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click Load unpacked.
4. Select the `extension` folder from the repository.
5. Open a regular webpage.
6. Open the PageSense extension.
7. Configure its API Base URL.

For local development:

```text
http://127.0.0.1:8000
```

For the deployed backend:

```text
https://pagesense-api-v3ml.onrender.com
```

The local backend must be running when using the local URL. The deployed backend runs independently of your computer.

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/health` | GET | Liveness check |
| `/ready` | GET | Backend readiness check |
| `/chat` | POST | Webpage questions and summarization |
| `/pdf-chat` | POST | PDF question answering |

Interactive API documentation:

https://pagesense-api-v3ml.onrender.com/docs

## Retrieval Pipeline

PageSense uses a hybrid retrieval approach to improve the relevance of retrieved webpage content.

**Semantic retrieval:** BGE embeddings represent text chunks as vectors, and FAISS retrieves semantically relevant content.

**Keyword retrieval:** BM25 identifies relevant chunks using keyword matching.

**Hybrid retrieval:** Results from semantic and keyword retrieval are combined to identify candidate chunks.

**Optional reranking:** A cross-encoder can rerank retrieved candidates based on query-context relevance.

**Context generation:** The selected context is passed to the Groq-hosted language model to generate an answer.

### Caching

PageSense uses SHA-256 hashing of normalized webpage content to identify previously indexed pages.

The LRU cache stores a bounded number of FAISS indexes, allowing unchanged webpage content to reuse previously generated embeddings and indexes.

## Security and Reliability

- API keys remain on the backend.
- Configurable CORS restrictions.
- Basic per-IP rate limiting.
- Request and PDF input limits.
- Thread-safe in-memory session history.
- Security response headers.
- Webpage content and search results are treated as untrusted input in the model instructions.
- Health and readiness endpoints for deployment monitoring.

## Current Limitations

- Conversation history and retrieval caches are held in process memory and are cleared when the backend restarts.
- The current application does not implement user authentication.
- In-memory rate limiting is not shared across multiple backend instances.
- Scanned/image-only PDFs are not supported; OCR is not implemented.
- Password-protected PDFs are not supported.
- Webpage extraction uses `document.body.innerText`, which may include navigation and other non-article content.
- The extension displays a typewriter animation, but API responses are not token-streamed.
- RAG quality, latency, and search quality have not yet been benchmarked systematically.
- The default relevance threshold is a configurable starting value, not a validated quality guarantee.

## Testing

Run the backend tests:

```bash
python -m pytest -q
```

Check the deployed backend:

```bash
python scripts/check_deployment.py https://pagesense-api-v3ml.onrender.com
```

Run the RAG evaluation fixture:

```bash
python scripts/evaluate_rag.py
```

The included RAG evaluation fixture is a smoke test, not a formal benchmark.

## Future Improvements

- User authentication and persistent conversation history.
- OCR support for scanned PDF documents.
- More advanced webpage content extraction.
- Streaming responses.
- Persistent caching and scalable session management.
- Formal retrieval evaluation and latency benchmarking.

---

**PageSense** – Making webpages and documents easier to understand through AI-powered retrieval and conversation.
