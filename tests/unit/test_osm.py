import requests

from mcp_servers.providers import osm


def test_overpass_tries_next_mirror_with_a_share_of_the_timeout(monkeypatch):
    calls = []

    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return {"elements": [{"id": 1}]}

    def post(url, *, data, headers, timeout):
        calls.append((url, timeout.total))
        if len(calls) == 1:
            raise requests.Timeout()
        return Response()

    monkeypatch.setattr(osm.requests, "post", post)
    assert osm.overpass_search("test query", timeout=30) == [{"id": 1}]
    assert calls == [(url, 10) for url in osm.OVERPASS_URLS[:2]]
