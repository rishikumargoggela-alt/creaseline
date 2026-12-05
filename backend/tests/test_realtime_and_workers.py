import json
import pytest

from app.realtime.broadcaster import RealtimeBroadcaster


@pytest.mark.asyncio
async def test_realtime_broadcaster_publishes_to_subscribers():
    b = RealtimeBroadcaster()
    q = b.subscribe()
    assert b.subscriber_count == 1
    await b.publish("live_matches", {"matches": [{"id": "m1"}]})
    raw = await q.get()
    payload = json.loads(raw)
    assert payload["event"] == "live_matches"
    assert payload["data"]["matches"][0]["id"] == "m1"
    b.unsubscribe(q)
    assert b.subscriber_count == 0


def test_websocket_connection_and_initial_event(client):
    with client.websocket_connect("/ws/matches") as ws:
        msg = ws.receive_json()
        assert msg["event"] == "connected"
        assert msg["data"]["status"] == "connected"


@pytest.mark.asyncio
async def test_sse_stream_generator_emits_connected_and_updates():
    from app.realtime.broadcaster import broadcaster
    from app.realtime.routes import _sse_generator

    q = broadcaster.subscribe()
    gen = _sse_generator(q)
    first = await anext(gen)
    assert "event: connected" in first

    await broadcaster.publish("live_matches", {"matches": [{"id": "m_sse"}]})
    second = await anext(gen)
    assert "event: match_update" in second
    assert "m_sse" in second
    await gen.aclose()
