"""Exercise the real routes and CalDAV parser without POSIX flags or live services."""
import importlib.util
import os
from pathlib import Path
import secrets
import sys
import types

from fastapi import FastAPI
from fastapi.testclient import TestClient
import httpx
import pytest

ROOT = Path(__file__).resolve().parents[1]
DAV_FIXTURE = b'''<d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
<d:response><d:href>/calendars/example/</d:href><d:propstat><d:prop>
<d:displayname>Example Calendar</d:displayname><d:resourcetype><c:calendar/></d:resourcetype>
</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>'''


def test_dashboard_status_and_discovery_without_posix_file_flags(monkeypatch, tmp_path):
    for attr in ('O_DIRECTORY', 'O_NOFOLLOW', 'O_NONBLOCK'):
        monkeypatch.delattr(os, attr, raising=False)
    # Force a cold import even when other route tests ran first.
    for name in tuple(sys.modules):
        if name.startswith('_kalends_dashboard_'):
            monkeypatch.delitem(sys.modules, name)
    spec = importlib.util.spec_from_file_location('windows_dashboard', ROOT / 'dashboard/plugin_api.py')
    api = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(api)

    def stub(name, **values):
        module = types.ModuleType(name)
        vars(module).update(values)
        monkeypatch.setitem(sys.modules, name, module)

    user = 'sample@example.invalid'
    token = secrets.token_hex(16)
    config = {'plugins': {'entries': {'kalends': {'settings': {'apple_id': user}}}}}
    stub('hermes_cli.config', load_config_readonly=lambda: config)
    stub('agent.secret_scope', get_secret_str=lambda key: token if key == api.SECRET_ENV else None)
    stub('hermes_constants', get_hermes_home=lambda: tmp_path)
    stub('plugins.plugin_storage', plugin_data_dir=lambda plugin_id: tmp_path / 'plugin-data' / plugin_id)
    stub('hermes_cli.plugin_host_http_auth', admitted_for_sensitive_route=lambda req: req.headers.get('x-test-admitted') == 'yes')
    from datetime import datetime, timezone
    stub('hermes_time', now=lambda: datetime(2026, 11, 1, tzinfo=timezone.utc))

    upstream = []

    def transport(request):
        upstream.append(request.method)
        assert request.method == 'PROPFIND' and request.url.host == 'caldav.icloud.com'
        return httpx.Response(207, content=DAV_FIXTURE)

    client_class = api._runtime.CalDAVClient

    def build_client(*args, **kwargs):
        client = client_class(*args, **kwargs)
        client._client.close()
        client._client = httpx.Client(transport=httpx.MockTransport(transport))
        return client

    monkeypatch.setattr(api._runtime, 'CalDAVClient', build_client)
    app = FastAPI()
    app.include_router(api.router)
    with TestClient(app) as client:
        assert client.get('/status').status_code == 401
        client.headers['x-test-admitted'] = 'yes'
        response = client.get('/status')
        assert response.status_code == 200
        status = response.json()
        assert status['has_apple_id'] and status['has_credential']
        assert status['permissions'] == {} and status['network_verified'] is False
        assert user not in response.text and token not in response.text
        assert client.post('/discover', json={'owner_id': 'old-owner'}).status_code == 409
        assert upstream == []
        response = client.post('/discover', json={'owner_id': status['owner_id']})
        assert response.status_code == 200
        [calendar] = response.json()['calendars']
        assert calendar['name'] == 'Example Calendar'
        assert calendar['capabilities'] == dict.fromkeys(('read', 'create', 'edit', 'delete'), False)
        assert upstream == ['PROPFIND']
        response = client.put('/special/automation-settings', json={'owner_id': status['owner_id'], 'ids': []})
        assert response.status_code == 200
        assert response.json()['state'] == 'unavailable'
        assert response.headers['cache-control'] == 'no-store'
    assert not (tmp_path / 'plugin-data').exists()
    with pytest.raises(NotImplementedError):
        api.special.save_jobs(tmp_path, [], lambda: True)
    assert not (tmp_path / 'plugin-data').exists()
