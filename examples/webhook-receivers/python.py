"""Minimal standard-library receiver: WEBHOOK_SECRET=... python3 python.py"""
import hashlib
import hmac
import json
import os
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

SECRET = os.environ.get("WEBHOOK_SECRET")
if not SECRET:
    raise SystemExit("Set WEBHOOK_SECRET before starting the receiver")


class Receiver(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/webhook":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", "0"))
        if length > 1_048_576:
            self.send_error(413)
            return
        raw = self.rfile.read(length)
        timestamp = self.headers.get("X-StellarGate-Timestamp", "")
        signature = self.headers.get("X-StellarGate-Signature", "")
        try:
            seconds = int(timestamp)
        except ValueError:
            self.send_error(401, "missing timestamp")
            return
        if abs(time.time() - seconds) > 300:
            self.send_error(401, "stale timestamp")
            return
        signed = timestamp.encode() + b"." + raw
        expected = hmac.new(SECRET.encode(), signed, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature.lower()):
            self.send_error(401, "invalid signature")
            return
        try:
            payload = json.loads(raw)
        except (ValueError, UnicodeDecodeError):
            self.send_error(400, "invalid JSON")
            return
        print("verified webhook", payload.get("event"), payload.get("payment_id"))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")


HTTPServer(("127.0.0.1", int(os.environ.get("PORT", "8080"))), Receiver).serve_forever()
