"""Regression tests for WebSocket browser auth via subprotocol token.

Browsers cannot send an Authorization header on a WebSocket upgrade, so the
frontend passes the JWT as the only Sec-WebSocket-Protocol value. Two bugs
made that transport fail in real browsers:

1. The backend read only the raw header string, which Starlette returns as
   ``None`` when a header is repeated. Browsers send one header per offered
   protocol, so the token lookup must use ``scope["subprotocols"]``.
2. The backend called ``websocket.accept()`` without a subprotocol, so the
   handshake response had no Sec-WebSocket-Protocol header and the browser
   rejected the connection (WHATWG WebSocket spec, opening handshake).

These tests use small fake apps so they exercise the real Starlette
TestClient transport without importing the heavy ``main`` module
(mediapipe/cv2/openai) or requiring SKIP_AUTH.
"""

import os

os.environ.setdefault("JWT_SECRET", "test-only-secret-value-at-least-32-chars")
# Force the real auth path. backend-cv/.env sets SKIP_AUTH=1 and auth.py
# calls load_dotenv() on import; with override=False an explicit env var
# wins over the .env value, so set it (don't just pop it).
os.environ["SKIP_AUTH"] = "0"

import pytest
from fastapi import FastAPI, HTTPException, WebSocket
from starlette.testclient import TestClient

from auth import (
    create_access_token,
    get_current_user_from_ws,
    selected_websocket_subprotocol,
)


@pytest.fixture(autouse=True)
def _force_real_auth(monkeypatch):
    """Another test module may import auth after this module; keep the
    real auth path active for every test in this file regardless."""
    monkeypatch.setenv("SKIP_AUTH", "0")


def _echos_app() -> FastAPI:
    app = FastAPI()

    @app.websocket("/ws/echo")
    async def echo(websocket: WebSocket):
        try:
            user = await get_current_user_from_ws(websocket)
        except HTTPException:
            await websocket.close(code=4003, reason="Authentication failed")
            return
        await websocket.accept(subprotocol=selected_websocket_subprotocol(websocket))
        await websocket.send_json({"sub": user.get("sub"), "role": user.get("role")})
        await websocket.close(code=1000)

    return app


@pytest.fixture()
def client() -> TestClient:
    return TestClient(_echos_app(), raise_server_exceptions=False)


def _token(**extra) -> str:
    data = {"sub": "candidate-1", "role": "CANDIDATE", "type": "access"}
    data.update(extra)
    return create_access_token(data)


def _assert_rejected_with_4003(client, **connect_kwargs):
    with pytest.raises(Exception) as excinfo, client.websocket_connect("/ws/echo", **connect_kwargs):
        pass
    assert getattr(excinfo.value, "code", None) == 4003


def test_bare_token_subprotocol_authenticates_and_is_echoed(client):
    token = _token()
    with client.websocket_connect(
        "/ws/echo", subprotocols=[token], headers={"origin": "http://testserver"}
    ) as ws:
        assert ws.accepted_subprotocol == token
        payload = ws.receive_json()
        assert payload == {"sub": "candidate-1", "role": "CANDIDATE"}


def test_browser_style_repeated_protocol_headers_authenticate(client):
    # Browsers send one Sec-WebSocket-Protocol header per offered protocol.
    # The TestClient joins them into one header, but the token must still be
    # found in scope["subprotocols"] regardless of its position.
    token = _token()
    with client.websocket_connect(
        "/ws/echo",
        subprotocols=["chat", token],
        headers={"origin": "http://testserver"},
    ) as ws:
        assert ws.accepted_subprotocol == token
        assert ws.receive_json()["sub"] == "candidate-1"


def test_authorization_header_still_works_for_non_browser_clients(client):
    token = _token()
    with client.websocket_connect(
        "/ws/echo",
        headers={
            "authorization": f"Bearer {token}",
            "origin": "http://testserver",
        },
    ) as ws:
        # No subprotocol was offered, so none is selected.
        assert ws.accepted_subprotocol is None
        assert ws.receive_json() == {"sub": "candidate-1", "role": "CANDIDATE"}


def test_missing_token_is_rejected_with_4003(client):
    _assert_rejected_with_4003(client, headers={"origin": "http://testserver"})


def test_invalid_token_is_rejected(client):
    _assert_rejected_with_4003(
        client,
        subprotocols=["not-a-valid-jwt"],
        headers={"origin": "http://testserver"},
    )


def test_refresh_token_is_not_accepted_as_access_token(client):
    from auth import create_refresh_token

    token = create_refresh_token({"sub": "candidate-1"})
    _assert_rejected_with_4003(
        client,
        subprotocols=[token],
        headers={"origin": "http://testserver"},
    )


def test_selected_subprotocol_only_echoes_an_offered_token():
    class _FakeWebSocket:
        def __init__(self, subprotocols, headers=None):
            self.scope = {"subprotocols": subprotocols}
            self._headers = headers or {}

            class _Headers(dict):
                def getlist(self, key):
                    value = self.get(key.lower(), "")
                    return [value] if value else []

            self.headers = _Headers(self._headers)

    # Exact offered token wins.
    assert selected_websocket_subprotocol(_FakeWebSocket(["a-token"])) == "a-token"
    # JWT-shaped candidate wins over a plain protocol name.
    assert (
        selected_websocket_subprotocol(_FakeWebSocket(["chat", "aaa.bbb.ccc"]))
        == "aaa.bbb.ccc"
    )
    # Nothing offered -> nothing selected.
    assert selected_websocket_subprotocol(_FakeWebSocket([])) is None
    # A header value that was never offered is never reflected.
    assert (
        selected_websocket_subprotocol(
            _FakeWebSocket(["offered"], {"sec-websocket-protocol": "attacker-value"})
        )
        == "offered"
    )
