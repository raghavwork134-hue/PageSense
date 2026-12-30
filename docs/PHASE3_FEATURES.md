# Phase 3 feature notes

## Webpage summarization
The extension sends `mode: "summarize"` to `POST /chat`. The backend retrieves webpage chunks and asks the LLM for a structured overview, key points, concepts, and takeaway.

## Source snippets
`POST /chat` and `POST /pdf-chat` return a `sources` array. Each item includes a chunk id, title, URL when available, text snippet, and relevance score. These are evidence excerpts from retrieval, not verified inline citations.

## Page-scoped memory
`POST /chat` includes `page_url`. The backend scopes in-memory history using the browser tab session ID plus a hash of the URL. A different page URL in the same tab gets separate history. The memory is still process-local and resets on restart.

## PDF question answering
`POST /pdf-chat` accepts multipart form fields:
- `file`: PDF file
- `query`: user's question
- `session_id`: client session identifier

Limits: 10 MB, up to 100 pages, selectable text only. Password-protected PDFs and OCR for scanned PDFs are unsupported.
