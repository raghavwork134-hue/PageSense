const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000";
const REQUEST_TIMEOUT_MS = 90_000;
const MAX_QUERY_LENGTH = 4_000;

const askButton = document.getElementById("askBtn");
const summarizeButton = document.getElementById("summarizeBtn");
const pdfButton = document.getElementById("pdfBtn");
const pdfInput = document.getElementById("pdfFile");
const queryInput = document.getElementById("userQuery");
const responseBox = document.getElementById("responseBox");
const responseLabel = document.getElementById("responseLabel");
const copyButton = document.getElementById("copyAnswer");
const settingsPanel = document.getElementById("settingsPanel");
const apiInput = document.getElementById("apiBaseUrl");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const charCount = document.getElementById("charCount");
const selectedFile = document.getElementById("selectedFile");
const clearFileButton = document.getElementById("clearFile");

let apiBaseUrl = normalizeBaseUrl(localStorage.getItem("pagesense_api_base_url") || DEFAULT_API_BASE_URL);
let latestAnswer = "";

document.getElementById("settingsToggle").addEventListener("click", () => {
  const open = settingsPanel.classList.toggle("open");
  document.getElementById("settingsToggle").setAttribute("aria-expanded", String(open));
  apiInput.value = apiBaseUrl;
});
document.getElementById("saveSettings").addEventListener("click", async () => {
  try {
    const nextUrl = normalizeBaseUrl(apiInput.value);
    const originPattern = `${new URL(nextUrl).origin}/*`;
    // Localhost is already covered by the manifest. Request access for a custom host
    // directly from this user click, as required by Chrome's permissions API.
    if (!nextUrl.includes("127.0.0.1") && !nextUrl.includes("localhost")) {
      const granted = await chrome.permissions.request({ origins: [originPattern] });
      if (!granted) throw new Error("Chrome did not grant access to this backend host.");
    }
    apiBaseUrl = nextUrl;
    localStorage.setItem("pagesense_api_base_url", apiBaseUrl);
    setStatus("Checking API…", "");
    await checkConnection();
    showMessage("Backend URL saved.");
  } catch (error) {
    showError(error instanceof Error ? error.message : "Could not save backend URL.");
  }
});
document.getElementById("checkConnection").addEventListener("click", checkConnection);
askButton.addEventListener("click", () => handleAsk("chat"));
summarizeButton.addEventListener("click", () => handleAsk("summarize"));
pdfButton.addEventListener("click", () => {
  const file = pdfInput.files && pdfInput.files[0];

  if (file) {
    handlePdfAsk();
  } else {
    pdfInput.click();
  }
});
pdfInput.addEventListener("change", () => {
  const file = pdfInput.files && pdfInput.files[0];
  selectedFile.textContent = file ? `PDF: ${file.name}` : "PDF: no file selected";
  clearFileButton.hidden = !file;
  if (file) queryInput.focus();
});
clearFileButton.addEventListener("click", clearSelectedFile);
document.getElementById("clearResponse").addEventListener("click", clearResponse);
copyButton.addEventListener("click", copyAnswer);
queryInput.addEventListener("input", updateCharacterCount);
queryInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    askButton.click();
  }
});

apiInput.value = apiBaseUrl;
updateCharacterCount();
checkConnection();

async function checkConnection() {
  setStatus("Checking API…", "");
  try {
    const response = await fetchWithTimeout(`${apiBaseUrl}/health`, {}, 8_000);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (data.status !== "ok") throw new Error("Unexpected health response");
    setStatus("API connected", "online");
  } catch {
    setStatus("API offline", "offline");
  }
}

async function handleAsk(mode = "chat") {
  const query = mode === "summarize" ? "Summarize this webpage." : queryInput.value.trim();
  if (!query) return showError("Please enter a question first.");
  if (query.length > MAX_QUERY_LENGTH) return showError("Question is too long.");

  setLoading(true, mode === "summarize" ? "Summarizing page…" : "Reading webpage…");
  responseLabel.textContent = mode === "summarize" ? "PAGE SUMMARY" : "ANSWER";
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const activeTab = tabs && tabs[0];
    if (!activeTab || typeof activeTab.id !== "number") throw new Error("No active browser tab was found.");
    const pageContent = await extractPageContent(activeTab.id);
    const response = await fetchWithTimeout(`${apiBaseUrl}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: pageContent,
        query,
        session_id: String(activeTab.id),
        page_url: activeTab.url || "",
        page_title: activeTab.title || "",
        mode
      })
    });
    const data = await parseApiResponse(response);
    displayResult(data);
  } catch (error) {
    showError(error instanceof Error ? error.message : "An unexpected error occurred.");
  } finally {
    setLoading(false);
  }
}

async function handlePdfAsk() {
  const file = pdfInput.files && pdfInput.files[0];
  const query = queryInput.value.trim();
  if (!file) return showError("Choose a PDF file first.");
  if (!query) return showError("Enter a question about the PDF first.");
  if (file.size > 10 * 1024 * 1024) return showError("PDF must be 10 MB or smaller.");

  setLoading(true, "Reading PDF…");
  responseLabel.textContent = "PDF ANSWER";
  try {
    const form = new FormData();
    form.append("file", file);
    form.append("query", query);
    form.append("session_id", `pdf-${file.name}-${file.size}`);
    const response = await fetchWithTimeout(`${apiBaseUrl}/pdf-chat`, { method: "POST", body: form });
    const data = await parseApiResponse(response);
    displayResult(data);
  } catch (error) {
    showError(error instanceof Error ? error.message : "Could not process PDF.");
  } finally {
    setLoading(false);
  }
}

async function parseApiResponse(response) {
  let data;
  try { data = await response.json(); }
  catch { throw new Error(`Backend returned an unreadable response (${response.status}).`); }
  if (!response.ok) {
    const detail = typeof data.detail === "string" ? data.detail : `Request failed (HTTP ${response.status}).`;
    throw new Error(detail);
  }
  if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("The backend returned an empty answer.");
  return data;
}

function displayResult(data) {
  latestAnswer = data.answer;
  copyButton.disabled = false;

  responseBox.replaceChildren();
  responseBox.setAttribute("aria-busy", "false");

  const answer = document.createElement("div");
  answer.className = "answer";

  // Convert Markdown to HTML, then sanitize before rendering.
  const rawHtml = marked.parse(data.answer, {
    gfm: true,
    breaks: true
  });

  answer.innerHTML = DOMPurify.sanitize(rawHtml);

  responseBox.appendChild(answer);

  // Keep the existing retrieved-source cards.
  renderSources(data.sources || [], responseBox);

  responseBox.scrollTop = 0;
}

function renderSources(sources, container) {
  if (!Array.isArray(sources) || sources.length === 0) return;
  const section = document.createElement("section");
  section.className = "sources";
  const heading = document.createElement("div");
  heading.className = "sources-title";
  heading.textContent = `Retrieved sources (${sources.length})`;
  section.appendChild(heading);
  sources.forEach((source, index) => {
    const item = document.createElement("article");
    item.className = "source-item";
    const meta = document.createElement("div");
    meta.className = "source-meta";
    const score = Number.isFinite(Number(source.relevance)) ? Number(source.relevance).toFixed(3) : "n/a";
    meta.textContent = `${index + 1}. ${source.title || "Retrieved excerpt"} · hybrid ${score}`;
    item.appendChild(meta);
    const snippet = document.createElement("p");
    snippet.className = "source-snippet";
    snippet.textContent = source.snippet || "";
    item.appendChild(snippet);
    if (source.url) {
      try {
        const url = new URL(source.url);
        if (url.protocol === "https:" || url.protocol === "http:") {
          const link = document.createElement("a");
          link.className = "source-link";
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "Open source ↗";
          item.appendChild(link);
        }
      } catch { /* Ignore malformed source URLs. */ }
    }
    section.appendChild(item);
  });
  container.appendChild(section);
}

function extractPageContent(tabId) {
  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript({ target: { tabId }, func: getPageContent }, (results) => {
      if (chrome.runtime.lastError) {
        reject(new Error("Could not read this page. Try a normal website tab; browser-internal pages cannot be accessed."));
        return;
      }
      const content = results && results[0] ? results[0].result : "";
      if (typeof content !== "string" || !content.trim()) {
        reject(new Error("No readable text was found on this webpage."));
        return;
      }
      resolve(content);
    });
  });
}
function getPageContent() {
  return document.body ? document.body.innerText || "" : "";
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The request timed out. Please try again.");
    throw new Error(`Cannot reach PageSense at ${apiBaseUrl}. Check the backend URL and make sure the API is running.`);
  } finally { clearTimeout(timeout); }
}

function normalizeBaseUrl(value) {
  const trimmed = String(value || "").trim().replace(/\/+$/, "");
  let parsed;
  try { parsed = new URL(trimmed); } catch { throw new Error("Enter a valid backend URL, for example http://127.0.0.1:8000."); }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Backend URL must start with http:// or https://.");
  if (parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error("Backend URL must not contain credentials, query parameters, or a fragment.");
  return parsed.href.replace(/\/$/, "");
}

function setLoading(loading, message = "Working…") {
  [askButton, summarizeButton, pdfButton].forEach(button => { button.disabled = loading; });
  responseBox.setAttribute("aria-busy", String(loading));
  if (loading) {
    responseBox.replaceChildren();
    const line = document.createElement("div");
    line.className = "loading-line";
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    spinner.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = message;
    line.append(spinner, label);
    responseBox.appendChild(line);
    copyButton.disabled = true;
  }
}
function setStatus(message, state) {
  statusText.textContent = message;
  statusDot.className = `dot ${state || ""}`;
}
function showError(message) {
  latestAnswer = "";
  copyButton.disabled = true;
  responseBox.replaceChildren();
  const error = document.createElement("p");
  error.className = "error";
  error.textContent = `⚠ ${message}`;
  responseBox.appendChild(error);
  responseBox.setAttribute("aria-busy", "false");
}
function showMessage(message) {
  responseBox.textContent = message;
  responseBox.setAttribute("aria-busy", "false");
}
function clearResponse() {
  latestAnswer = "";
  copyButton.disabled = true;
  responseLabel.textContent = "ANSWER";
  responseBox.innerHTML = '<div class="empty">Your answer will appear here.</div>';
}
async function copyAnswer() {
  if (!latestAnswer) return;
  try {
    await navigator.clipboard.writeText(latestAnswer);
    copyButton.textContent = "Copied";
    setTimeout(() => { copyButton.textContent = "Copy"; }, 1400);
  } catch { showError("Could not copy the answer. Select and copy the text manually."); }
}
function clearSelectedFile() {
  pdfInput.value = "";
  selectedFile.textContent = "PDF: no file selected";
  clearFileButton.hidden = true;
}
function updateCharacterCount() {
  charCount.textContent = `${queryInput.value.length} / ${MAX_QUERY_LENGTH}`;
}
