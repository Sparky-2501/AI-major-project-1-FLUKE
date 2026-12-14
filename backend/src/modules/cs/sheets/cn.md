# Computer networks preparation sheet

## Layers (TCP/IP)
Application (HTTP, DNS), Transport (TCP, UDP), Internet (IP, ICMP), Link (Ethernet, Wi-Fi).

## TCP vs UDP
TCP: connection, ordering, retransmission, flow and congestion control.
UDP: no connection or guarantees, low overhead (video calls, DNS).

## What happens when you open a URL
DNS lookup, TCP handshake, TLS handshake, HTTP request, server response, browser rendering.
(HTTP/3 runs over QUIC on UDP instead of TCP.)

## HTTP
- Idempotent: GET, PUT, DELETE. Not idempotent: POST.
- 200 OK, 201 Created, 204 No content, 301 Moved, 400 Bad request, 401 Unauthenticated,
  403 Forbidden, 404 Not found, 409 Conflict, 429 Too many requests, 500 Server error.

## Addressing
IP identifies a host on a network, MAC a network card on a link, port a service on a host.
/24 gives 254 usable addresses.

## Be ready to answer
1. Cookies vs localStorage for tokens.
2. What is CORS and who enforces it?
3. How do WebSockets differ from HTTP polling?
