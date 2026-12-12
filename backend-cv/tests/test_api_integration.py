import json

import httpx
import pytest
import websockets

URL = 'http://localhost:8000'
WS_CV = 'ws://localhost:8000/ws/cv'
WS_INT = 'ws://localhost:8000/ws/interview'


@pytest.fixture(scope='module')
def http_client():
    with httpx.Client(base_url=URL, timeout=10.0) as client:
        yield client


HEALTH_PATH = '/api/health'


class TestHealth:
    def test_health_returns_200(self, http_client):
        response = http_client.get(HEALTH_PATH)
        assert response.status_code == 200, f'health returned {response.status_code}'

    def test_health_payload_is_dict_with_status(self, http_client):
        response = http_client.get(HEALTH_PATH)
        body = response.json()
        assert isinstance(body, dict)
        assert body.get('status') in ('ok', 'healthy', 'live', 'operational')
        assert isinstance(body.get('agents'), list)

    def test_openapi_doc_route_serves_json(self, http_client):
        response = http_client.get('/openapi.json')
        assert response.status_code == 200
        body = response.json()
        assert isinstance(body, dict)
        assert 'openapi' in body or 'paths' in body


@pytest.mark.skipif(
    not hasattr(httpx, 'Client'),
    reason='httpx client unavailable on this runner',
)
class TestAuthBypass:
    @pytest.fixture(autouse=True)
    def requires_skip_auth_env(self):
        import os as _os

        if _os.environ.get('SKIP_AUTH') != '1':
            pytest.skip('SKIP_AUTH=1 not set — auth bypass tests skipped in this environment')

    def test_unauthenticated_party_endpoint_does_not_500(self, http_client):
        response = http_client.get('/api/v1/party')
        assert response.status_code != 500

    def test_unauthenticated_health_endpoint(self, http_client):
        response = http_client.get('/api/v1/health')
        assert response.status_code == 200


class TestWebSocketCvHandshake:
    @pytest.mark.asyncio()
    async def test_cv_ws_handshake_and_ping_pong(self):
        async with websockets.connect(WS_CV, open_timeout=10, ping_interval=None) as ws:
            await ws.send(json.dumps({'type': 'ping', 'ts': 1}))
            echo = await ws.recv()
            parsed = json.loads(echo)
            assert parsed.get('type') == 'pong'

    @pytest.mark.asyncio()
    async def test_cv_ws_receives_pong_after_ping(self):
        async with websockets.connect(WS_CV, open_timeout=10, ping_interval=None) as ws:
            await ws.send(json.dumps({'type': 'ping', 'ts': 99}))
            msg = await ws.recv()
            parsed = json.loads(msg)
            assert parsed.get('type') == 'pong'


class TestWebSocketInterviewHandshake:
    @pytest.mark.asyncio()
    async def test_interview_ws_handshake_returns_system_message(self):
        async with websockets.connect(WS_INT, open_timeout=10, ping_interval=None) as ws:
            welcome = await ws.recv()
            parsed = json.loads(welcome)
            assert parsed.get('role') == 'system'
            assert 'ai_mode' in parsed

    @pytest.mark.asyncio()
    async def test_interview_ws_ping_then_system_message(self):
        async with websockets.connect(WS_INT, open_timeout=10, ping_interval=None) as ws:
            await ws.send(json.dumps({'type': 'ping', 'ts': 200}))
            msg = await ws.recv()
            parsed = json.loads(msg)
            assert parsed.get('role') == 'system'
