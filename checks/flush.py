"""Run one side of the Inngest delivery experiment in isolation."""
import asyncio
import random
import sys
import httpx
from pathlib import Path

sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
from inngest._internal.net import ThreadAwareAsyncHTTPClient
from inngest.connect._internal import (
    execution_handler_test as fixtures,
    connect_pb2 as pb,
)


async def main():
    mode, seed = sys.argv[2:]
    assert mode in {"before", "after"}
    # Keep the first request as our gate and the last as a completion marker.
    acked = set(random.Random(seed).sample(range(1, 100), 50))
    case = (
        getattr(fixtures, "TestExecutionHandler", None)
        or fixtures.TestExecutionHandlerLeaseExtendAck
    )
    h = case()._handler()
    h._state.extend_lease_interval.value = 0
    received = []
    done = asyncio.Event()

    async def receive(reader, writer):
        headers = await reader.readuntil(b"\r\n\r\n")
        assert headers.startswith(b"POST /v0/connect/flush ")
        size = int(
            next(
                line.split(b":")[1]
                for line in headers.lower().splitlines()
                if line.startswith(b"content-length:")
            )
        )
        received.append(int(await reader.readexactly(size)))
        if len(received) == 1:
            for i in sorted(acked):
                h._handle_worker_reply_ack(
                    pb.ConnectMessage(
                        kind=pb.GatewayMessageType.WORKER_REPLY_ACK,
                        payload=pb.WorkerReplyAckData(
                            request_id=str(i)
                        ).SerializeToString(),
                    )
                )
            h._buffer.add("0", b"replacement")
        writer.write(
            b"HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
        )
        await writer.drain()
        writer.close()
        if received[-1] == 100:
            done.set()

    for i in range(101):
        h._buffer.add(str(i), str(i).encode())
    server = await asyncio.start_server(receive, "127.0.0.1", 0)
    h._api_origin = "http://127.0.0.1:" + str(
        server.sockets[0].getsockname()[1]
    )
    async with server, ThreadAwareAsyncHTTPClient(trust_env=False) as client:
        h._http_client = client.initialize()
        with httpx.Client(trust_env=False) as sync:
            h._http_client_sync = sync
            task = asyncio.create_task(h._unacked_msg_flush_poller())
            try:
                await asyncio.wait_for(done.wait(), 15)
            finally:
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
    print(
        mode, seed,
        len(received),
        "HTTP sends,",
        sum(x in acked for x in received),
        "already acknowledged; replacement:",
        h._buffer.get("0"),
    )
    if mode == "after":
        assert received == [i for i in range(101) if i not in acked]
        assert h._buffer.get("0") == b"replacement"
    else:
        assert received == list(range(101))
        assert h._buffer.get("0") is None


asyncio.run(main())
