"""Test fixture only: a stand-in for Ollama and a File guide holding three sample files.

python3 analyzer/demo_fixture.py [--origin URL ...]
Prints one JSON line {"url", "token", "project"} and serves on 127.0.0.1 until stopped.
Uploads go to a temporary inbox and are analysed automatically, as with `serve`.
No model and no real files are used. One sample deliberately holds HTML, to prove pages show it as text.
"""
import argparse, json, os, re, sys, tempfile, threading, zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

TMP = tempfile.mkdtemp(prefix="ws-fixture-")
os.environ["WS_HOME"] = TMP + "/home"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import worksurface_analyzer as W  # noqa: E402


class FakeOllama(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/api/embed":
            def vec(t):
                v = [0.0] * 512
                for w in W.words(t.split(": ", 1)[-1]): v[zlib.crc32(w.encode()) % 512] += 1
                return v
            r = {"embeddings": [vec(t) for t in b["input"]]}
        else:
            body = b["messages"][1]["content"].split("<file>")[1].split("</file>")[0]
            facts = [{"label": m[1], "value": m[2].strip(), "quote": m[0]} for m in re.finditer(r"(?m)^(\w+): (.+)$", body)]
            r = {"message": {"content": json.dumps({"doc_type": "note", "summary": body.strip()[:200], "topics": ["sample"], "facts": facts})}}
        d = json.dumps(r).encode(); self.send_response(200); self.send_header("Content-Length", str(len(d))); self.end_headers(); self.wfile.write(d)


def serve(h):
    s = ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=s.serve_forever, daemon=True).start(); return s


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--origin", action="append", default=[]); a = ap.parse_args()
    W.CFG["ollama"] = f"http://127.0.0.1:{serve(FakeOllama).server_port}"; W.CFG["threshold"] = 0.3
    docs = Path(TMP) / "docs"; docs.mkdir()
    (docs / "hotel-brief.md").write_text("hotel rooms guests Hoima buffalo\nclient: Buffalo Hotel\nbudget: UGX 40,000,000\ndeadline: 31/03/2027\n")
    (docs / "hotel-notes.md").write_text("hotel rooms guests buffalo kitchen\nclient: <img src=x onerror=\"window.__xss=1\">\n")
    (docs / "bridge.txt").write_text("bridge steel concrete beams\nclient: Roads Office\n")
    (docs / "hotel-wifi.md").write_text("hotel rooms guests buffalo wifi\nclient: Buffalo Hotel Wifi\npassword: not-a-real-one\n")
    pid = W.add_project("Buffalo Hotel", "hotel rooms guests Hoima buffalo")
    W.scan(docs, lambda *x: None)
    tok = "fixture-token-not-secret"
    inbox = Path(TMP) / "inbox"
    W.STATE.update(auto=2, uploads=True)
    worker = W.Worker([docs, inbox], every=2, say=lambda *x: None).start()
    s = ThreadingHTTPServer(("127.0.0.1", 0), W.make_handler(tok, set(a.origin), [str(docs), str(inbox)], worker, inbox))
    print(json.dumps({"url": f"http://127.0.0.1:{s.server_port}", "token": tok, "project": pid}), flush=True)
    try: s.serve_forever()
    except KeyboardInterrupt: pass


if __name__ == "__main__": main()
