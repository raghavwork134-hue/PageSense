# Phase 5 — Extension UI/UX polish

## What changed
- Rebuilt the popup with a consistent responsive dark interface and clearer hierarchy.
- Restored and exposed the Ask page, Summarize, and Ask PDF actions.
- Added API connection status and a manual connection check.
- Added configurable backend base URL, stored locally in the extension.
- Added an explicit Chrome host-permission request when saving a non-local backend URL.
- Added character count, Enter/Shift+Enter behavior, PDF filename display and remove action.
- Added accessible labels, focus states, reduced-motion support, and live response status.
- Added copy-answer and clear-response actions.
- Source rendering uses DOM text nodes and validates external link protocols.

## Backend URL setup
The default backend is `http://127.0.0.1:8000`. To use a deployed backend:
1. Open PageSense.
2. Choose **Settings**.
3. Enter the backend base URL, without `/chat` or `/pdf-chat`.
4. Click **Save** and approve Chrome's host access prompt.
5. Confirm the header says **API connected**.

The backend must separately allow the extension's origin through its CORS configuration. A browser extension's host permission does not replace backend CORS configuration.

## Reload the extension
Open `chrome://extensions`, find PageSense, and click Reload. The extension popup is `extension/popup.html`.

## Validation status
This phase has been statically checked for JavaScript syntax, manifest JSON validity, and required UI element wiring. Browser rendering, Chrome permission prompts, clipboard behavior, and live API requests still need to be tested in Chrome.
