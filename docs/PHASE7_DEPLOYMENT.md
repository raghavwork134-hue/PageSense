# Phase 7 — Deployment and production configuration

## Included deployment files
- `Dockerfile`: Python 3.11 container for the FastAPI backend.
- `.dockerignore`: excludes secrets, local environments, extension assets, and docs from the backend image.
- `render.yaml`: Render Blueprint for a Docker web service.
- `scripts/check_deployment.py`: checks the deployed `/health` and `/ready` endpoints.
- The extension already supports a configurable backend base URL in Settings.

## Deploy with Render and GitHub

1. Push this project to a GitHub repository. Do not commit `.env`, API keys, `.venv`, or local model/cache files.
2. Sign in to Render and choose **New → Blueprint**.
3. Connect the GitHub repository containing `render.yaml`.
4. Review the `pagesense-api` service and create it.
5. When Render asks for `GROQ_API_KEY`, add your key as a secret environment variable. Never put the key in `render.yaml`, GitHub, or the extension.
6. Wait for the Docker build and deployment to finish.
7. Copy the service URL shown by Render, for example `https://your-service.onrender.com`.
8. Check:
   - `https://your-service.onrender.com/health`
   - `https://your-service.onrender.com/ready`
9. Open the Chrome extension → **Settings** → enter the service base URL (without `/chat`) → **Save**. Approve the host permission prompt.
10. Test Ask page, Summarize, and PDF Q&A through the deployed backend.

## Manual Render setup alternative

If you create a Web Service manually, select the repository, choose Docker as the runtime, set the Dockerfile path to `./Dockerfile`, and use `/health` as the health-check path. Add `GROQ_API_KEY` in Render's environment settings.

## Deployment smoke check

Install the small script dependency if it is not already installed:
```bash
python -m pip install requests
```
Then run:
```bash
python scripts/check_deployment.py https://your-service.onrender.com
```

## Important free-tier and production notes
- A free web service may sleep after inactivity and take time to wake up. The first request can be slow while the service starts and loads the embedding model.
- Free-tier resource limits and availability can change. Check the current Render dashboard for the service's actual limits.
- The Render Blueprint disables the cross-encoder reranker by default to reduce memory use. Hybrid FAISS + BM25 retrieval remains enabled. You can enable reranking later only after confirming memory and startup stability.
- The FAISS page cache and conversation history are in-memory and reset on restart. The default deployment is a single service; do not scale horizontally expecting shared sessions.
- Basic IP rate limiting is not user authentication. Reverse proxies may cause clients to share an observed IP; use a trusted gateway/Redis-backed limiter and authentication before treating this as a public production service.
- Configure provider-side Groq usage limits and monitor usage. This deployment exposes an endpoint that can incur model costs.
- The current backend has no persistent database, user accounts, or durable conversation storage.
- HTTPS is provided by the hosting platform when using its service URL. Do not expose the API key in the extension.

## CORS and extension permissions
The backend permits Chrome extension origins matching the configured 32-character Chrome extension ID pattern. The extension requests access to the specific backend host when you save its URL. If you use a different browser or a custom extension scheme, adjust `CORS_ORIGIN_REGEX` deliberately rather than opening CORS to every origin.

## Local Docker test
From the project root:
```bash
docker build -t pagesense-api .
docker run --rm -p 10000:10000 --env-file .env -e PORT=10000 pagesense-api
```
Then open `http://127.0.0.1:10000/health`.

## Validation status
The deployment files are statically checked for syntax and expected paths. No cloud deployment was performed from this ZIP. A successful Docker build and live Render test must be completed in your account.
