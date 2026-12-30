
import pytest
from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_ready_endpoint():
    response = client.get("/ready")

    assert response.status_code == 200
    data = response.json()

    assert data["status"] == "ready"
    assert data["models_initialized"] is True


def test_chat_rejects_empty_query():
    payload = {
        "text": "This is a sample webpage.",
        "query": "",
        "session_id": "test-session"
    }

    response = client.post("/chat", json=payload)

    assert response.status_code == 422


def test_chat_rejects_missing_session_id():
    payload = {
        "text": "This is a sample webpage.",
        "query": "What is this page about?"
    }

    response = client.post("/chat", json=payload)

    assert response.status_code == 422


def test_chat_rejects_invalid_mode():
    payload = {
        "text": "This is a sample webpage.",
        "query": "What is this page about?",
        "session_id": "test-session",
        "mode": "invalid"
    }

    response = client.post("/chat", json=payload)

    assert response.status_code == 422
