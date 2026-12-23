"""Loaded by Python at startup through PYTHONPATH: the same as node.mjs."""

import os
import sys

LOCAL = {"127.0.0.1", "::1", "localhost"}


def block(event, args):
    if event == "socket.getaddrinfo":
        host = args[0]
    elif event in {"socket.connect", "socket.sendto", "socket.sendmsg"} and isinstance(args[1], tuple):
        host = args[1][0]
    else:
        return
    host = host.decode() if isinstance(host, bytes) else host
    if host not in LOCAL:
        with open(os.environ["NETWORK_LOG"], "a") as log:
            log.write(f"{host}\n")
        raise ConnectionError(f"Connection to {host} blocked: the tests only use the simulated API")


sys.addaudithook(block)

# The SDK has the production URL as its default: use the simulated API
import docutray._base_client  # noqa: E402

docutray._base_client.DEFAULT_BASE_URL = os.environ["DOCUTRAY_BASE_URL"]
