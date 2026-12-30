"""Run: python3 test_worksurface.py   Uses a stand-in for Ollama, so no model is needed."""
import json, os, re, tempfile, threading, unittest, urllib.request, urllib.error, zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
T = tempfile.TemporaryDirectory(); os.environ["WS_HOME"] = T.name + "/home"
import worksurface_analyzer as W
import zlib
CALLS = {"chat": 0}; BAD_FIRST = {"on": False}
class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/api/embed":
            def e(t):
                v = [0.0] * 512
                for w in W.words(t.split(": ", 1)[1]): v[zlib.crc32(w.encode()) % 512] += 1
                return v
            r = {"embeddings": [e(t) for t in b["input"]]}
        else:
            CALLS["chat"] += 1; u = b["messages"][1]["content"]; body = u.split("<file>")[1].split("</file>")[0]
            facts = [{"label": m[1], "value": m[2].strip(), "quote": m[0]} for m in re.finditer(r"(?m)^(\w+): (.+)$", body)]
            facts.append({"label": "budget", "value": "INVENTED 999", "quote": "INVENTED 999"})
            c = "<think>hm</think>Sure! ```json\n" + json.dumps({"doc_type": "note", "summary": body.strip()[:300], "topics": [], "facts": facts}) + "\n```"
            if BAD_FIRST["on"]: BAD_FIRST["on"] = False; c = "Here is your summary"
            r = {"message": {"content": c}}
        d = json.dumps(r).encode(); self.send_response(200); self.send_header("Content-Length", str(len(d))); self.end_headers(); self.wfile.write(d)
def start(h):
    s = ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=s.serve_forever, daemon=True).start(); return s, f"http://127.0.0.1:{s.server_port}"
class All(unittest.TestCase):
    def test_flow(self):
        _, W.CFG["ollama"] = start(Fake); W.CFG["threshold"] = 0.3; q = lambda *a: None
        root = Path(T.name) / "docs"; root.mkdir()
        hotel = root / "hotel.md"; hotel.write_text("hotel rooms guests Hoima buffalo\nclient: Buffalo Hotel\nbudget: 40m UGX\n")
        (root / "bridge.txt").write_text("bridge steel concrete beams\nclient: Roads Office\n")
        (root / "empty.txt").write_text(" "); (root / "passwords.txt").write_text("client: leak")
        with zipfile.ZipFile(root / "d.docx", "w") as z:
            z.writestr("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>steel notes</w:t></w:r></w:p></w:document>')
        pid = W.add_project("Hotel", "hotel rooms guests Hoima buffalo"); BAD_FIRST["on"] = True
        r = W.scan(root, q); self.assertEqual((r["analysed"], r["errors"]), (3, 1))       # retry worked, empty file reported
        o = {Path(x["path"]).name: x for x in W.orbit_list(pid)}
        self.assertEqual((o["hotel.md"]["orbit"], o["bridge.txt"]["orbit"]), ("candidate", "outside"))
        self.assertNotIn("passwords.txt", o)
        s = W.suggest(pid, "client")["options"]; self.assertEqual(s[0]["value"], "Buffalo Hotel")
        self.assertFalse(any(x["value"] in ("Roads Office", "INVENTED 999") for x in W.suggest(pid, "budget", limit=20)["options"]))
        n = CALLS["chat"]; self.assertEqual(W.scan(root, q)["unchanged"], 3); self.assertEqual(CALLS["chat"], n)
        W.set_orbit(o["hotel.md"]["file_id"], pid, "rejected")
        hotel.write_text("hotel rooms guests Hoima buffalo\nclient: New Client\n"); W.scan(root, q)
        self.assertEqual({Path(x["path"]).name: x["orbit"] for x in W.orbit_list(pid)}["hotel.md"], "rejected")
        self.assertEqual(W.suggest(pid, "client")["options"], [])
        W.set_orbit(o["hotel.md"]["file_id"], pid, "confirmed"); self.assertEqual(W.suggest(pid, "client")["options"][0]["value"], "New Client")
        # API
        srv, url = start(W.make_handler("tok", {"https://ok.example"}, [str(root)]))
        def call(p, tok="tok", body=None, origin="https://ok.example"):
            rq = urllib.request.Request(url + p, None if body is None else json.dumps(body).encode(), {"Authorization": "Bearer " + tok, "Origin": origin})
            try:
                with urllib.request.urlopen(rq) as f: return f.status, json.load(f), f.headers
            except urllib.error.HTTPError as e: return e.code, json.load(e), e.headers
        self.assertEqual(call("/status", "bad")[0], 401); self.assertEqual(call("/nope")[0], 404)
        self.assertEqual(call("/suggest?project=1")[0], 400)
        c, d, h = call(f"/suggest?project={pid}&field=client"); self.assertEqual((c, d["options"][0]["value"]), (200, "New Client"))
        self.assertEqual(h["Access-Control-Allow-Origin"], "https://ok.example")
        self.assertIsNone(call("/status", origin="https://evil.example")[2]["Access-Control-Allow-Origin"])
        self.assertEqual(call("/orbit", body={"file_id": 1, "project_id": 99, "orbit": "candidate"})[0], 400)
        # offline: keyword suggestions still work, and files are not marked broken
        good = W.CFG["ollama"]; W.CFG["ollama"] = "http://127.0.0.1:9"
        s = W.suggest(pid, "client"); self.assertEqual((s["mode"], s["options"][0]["value"]), ("keyword", "New Client"))
        hotel.write_text("changed")
        with self.assertRaises(W.ModelOffline): W.scan(root, q)
        self.assertEqual(W.status()["files"]["error"], 1); W.CFG["ollama"] = good
        hotel.unlink(); self.assertEqual(W.scan(root, q)["missing"], 1); self.assertEqual(W.suggest(pid, "client")["options"], [])
        # long file is split and coverage reported
        (root / "long.txt").write_text("steel beam data. " * 4000); W.scan(root, q)
        self.assertLess([x for x in W.orbit_list(pid) if x["path"].endswith("long.txt")][0]["coverage"], 1)
class Browser(unittest.TestCase):
    """Added for the Worksurface portal: a public page asks the browser before it calls this computer."""
    def test_preflight_and_bad_length(self):
        import http.client
        _, url = start(W.make_handler("tok", {"https://katahoirekenneth-afk.github.io"}, []))
        host, port = url[7:].split(":")
        c = http.client.HTTPConnection(host, int(port), timeout=5)
        c.request("OPTIONS", "/status", headers={"Origin": "https://katahoirekenneth-afk.github.io",
            "Access-Control-Request-Method": "GET", "Access-Control-Request-Private-Network": "true"})
        r = c.getresponse(); r.read()
        self.assertEqual(r.getheader("Access-Control-Allow-Private-Network"), "true")
        self.assertEqual(r.getheader("Access-Control-Allow-Origin"), "https://katahoirekenneth-afk.github.io")
        c.request("OPTIONS", "/status", headers={"Origin": "https://evil.example", "Access-Control-Request-Private-Network": "true"})
        r = c.getresponse(); r.read()
        self.assertIsNone(r.getheader("Access-Control-Allow-Private-Network"))
        c.request("POST", "/orbit", body=b"", headers={"Authorization": "Bearer tok", "Content-Length": "-5"})
        r = c.getresponse(); self.assertEqual(r.status, 400); r.read()
class Rename(unittest.TestCase):
    """29/12/2026: an older database with "beta" links is converted to "candidate", with a backup first."""
    def test_old_database_is_converted(self):
        import sqlite3
        old = W.HOME; W.HOME = Path(T.name) / "old-home"; W.HOME.mkdir()
        try:
            o = sqlite3.connect(W.HOME / "worksurface.db")
            o.executescript(W.SCHEMA.replace("'candidate'", "'beta'"))
            o.execute("INSERT INTO projects(id,name) VALUES(1,'P')")
            o.executemany("INSERT INTO files(id,path,status) VALUES(?,?,'ok')", [(1, "/a"), (2, "/b"), (3, "/c")])
            o.executemany("INSERT INTO links VALUES(?,1,?,?)", [(1, 0.9, "beta"), (2, 0.8, "confirmed"), (3, 0.1, "outside")])
            o.execute("INSERT INTO history(at,action,detail) VALUES(0,'beta','file 1 project 1')"); o.commit(); o.close()
            with W.db() as c:
                self.assertEqual([r[0] for r in c.execute("SELECT orbit FROM links ORDER BY file_id")], ["candidate", "confirmed", "outside"])
                self.assertNotIn("'beta'", c.execute("SELECT sql FROM sqlite_master WHERE name='links'").fetchone()[0])
                self.assertEqual(c.execute("PRAGMA user_version").fetchone()[0], W.SCHEMA_VERSION)
                self.assertEqual(c.execute("SELECT COUNT(*) FROM history WHERE action='beta'").fetchone()[0], 1)  # history kept as written
            backups = list(W.HOME.glob("backup-before-candidate-rename-*.db"))
            self.assertEqual(len(backups), 1)
            b = sqlite3.connect(backups[0]); self.assertEqual(b.execute("SELECT orbit FROM links WHERE file_id=1").fetchone()[0], "beta"); b.close()
            W.set_orbit(2, 1, "beta")              # an older client's word still works, stored as candidate
            with W.db() as c: self.assertEqual(c.execute("SELECT orbit FROM links WHERE file_id=2").fetchone()[0], "candidate")
            with W.db() as c: pass                 # second open: nothing to do, no second backup
            self.assertEqual(len(list(W.HOME.glob("backup-before-candidate-rename-*.db"))), 1)
        finally:
            W.HOME = old

class Automatic(unittest.TestCase):
    """30/12/2026: files are analysed as soon as they arrive (upload or folder), and sensitive text is hidden."""
    def setUp(self):
        import sqlite3
        self.old = W.HOME; W.HOME = Path(tempfile.mkdtemp(dir=T.name)); _, W.CFG["ollama"] = start(Fake); W.CFG["threshold"] = 0.3
        self.pid = W.add_project("Hotel", "hotel rooms guests Hoima buffalo")
    def tearDown(self): W.HOME = self.old
    def wait(self, cond, secs=10):
        import time
        end = time.time() + secs
        while time.time() < end:
            if cond(): return True
            time.sleep(0.05)
        self.fail("timed out")

    def test_upload_is_analysed_at_once(self):
        import http.client
        inbox, folder = W.HOME / "inbox", W.HOME / "watched"; folder.mkdir()
        wk = W.Worker([folder, inbox], every=0, say=lambda *a: None).start()
        _, url = start(W.make_handler("tok", set(), [str(folder), str(inbox)], wk, inbox))
        host, port = url[7:].split(":")
        def up(name, data):
            c = http.client.HTTPConnection(host, int(port), timeout=5)
            c.request("POST", "/upload", body=data, headers={"Authorization": "Bearer tok", "X-Filename": name, "Content-Type": "application/octet-stream"})
            r = c.getresponse(); return r.status, json.loads(r.read())
        self.assertEqual(up("notes.exe", b"x")[0], 400)
        self.assertEqual(up("my%20passwords.txt", b"client: x")[0], 400)
        W.CFG["max_bytes"], big = 10, W.CFG["max_bytes"]
        try: self.assertEqual(up("big.txt", b"hotel" * 10)[0], 413)
        finally: W.CFG["max_bytes"] = big
        code, d = up("..%2F..%2Fhotel%20brief.md", b"hotel rooms guests Hoima buffalo\nclient: Buffalo Hotel\n")
        self.assertEqual((code, d["saved"], d["queued"]), (201, "hotel brief.md", True))   # path parts dropped
        self.assertEqual(up("hotel brief.md", b"hotel rooms guests\nclient: Second Copy\n")[1]["saved"], "hotel brief-1.md")  # never overwrites
        self.assertTrue((inbox / "hotel brief.md").exists() and not (W.HOME.parent / "hotel brief.md").exists())
        self.wait(lambda: sum(x["path"].endswith(("hotel brief.md", "hotel brief-1.md")) for x in W.orbit_list(self.pid)) == 2)
        self.assertEqual({o["value"] for o in W.suggest(self.pid, "client")["options"]}, {"Buffalo Hotel", "Second Copy"})
        (folder / "late.md").write_text("hotel rooms guests buffalo\nclient: Folder Client\n")   # a file dropped in a folder
        wk.request()
        self.wait(lambda: any(x["path"].endswith("late.md") for x in W.orbit_list(self.pid)))
        self.wait(lambda: not W.status()["scanning"])   # the run finishes after its last file is saved

    def test_sensitive_text_is_hidden_and_held_back(self):
        root = W.HOME / "s"; root.mkdir()
        (root / "hotel-access.md").write_text("hotel rooms guests Hoima buffalo\nclient: Buffalo Hotel\npassword: hunter2\n"
                                             "api_key = sk_live_ABCDEFGHIJKLMNOP\nmanager: CM12345678ABCD\n")
        seen = []
        orig = W.ask
        W.ask = lambda u: (seen.append(u), orig(u))[1]
        try: W.scan(root, lambda *a: None)
        finally: W.ask = orig
        self.assertTrue(seen and not any(x in u for u in seen for x in ("hunter2", "sk_live_", "CM12345678ABCD")))  # never sent to the model
        f = W.orbit_list(self.pid)[0]
        self.assertEqual(f["sensitive"], ["password or secret", "access token", "national ID number"])
        self.assertNotIn("hunter2", f["summary"])
        with W.db() as c:
            stored = " ".join(r[0] + r[1] for r in c.execute("SELECT value, quote FROM facts"))
        self.assertNotIn("hunter2", stored); self.assertNotIn("CM12345678ABCD", stored)
        self.assertEqual(W.suggest(self.pid, "client")["options"], [])          # held back while only a candidate
        W.set_orbit(f["file_id"], self.pid, "confirmed")
        self.assertEqual(W.suggest(self.pid, "client")["options"][0]["value"], "Buffalo Hotel")
        self.assertEqual(W.status()["sensitive"], 1)

    def test_failed_file_waits_for_a_change(self):
        root = W.HOME / "e"; root.mkdir(); (root / "empty.txt").write_text(" ")
        W.scan(root, lambda *a: None, retry_errors=False)
        with W.db() as c: first = c.execute("SELECT updated FROM files").fetchone()[0]
        W.scan(root, lambda *a: None, retry_errors=False)
        with W.db() as c: self.assertEqual(c.execute("SELECT updated FROM files").fetchone()[0], first)   # not tried again
        W.scan(root, lambda *a: None)                                            # a manual Update tries again
        with W.db() as c: self.assertGreater(c.execute("SELECT updated FROM files").fetchone()[0], first)

    def test_version_1_database_gains_columns(self):
        import sqlite3
        home = W.HOME; W.HOME = Path(tempfile.mkdtemp(dir=T.name))
        try:
            o = sqlite3.connect(W.HOME / "worksurface.db")
            o.executescript(W.SCHEMA.replace(", mtime REAL, sensitive TEXT", "")); o.execute("PRAGMA user_version=1")
            o.execute("INSERT INTO files(path,status) VALUES('/a','ok')"); o.commit(); o.close()
            with W.db() as c:
                self.assertTrue({"mtime", "sensitive"} <= {r[1] for r in c.execute("PRAGMA table_info(files)")})
                self.assertEqual(c.execute("PRAGMA user_version").fetchone()[0], 2)
                self.assertEqual(c.execute("SELECT COUNT(*) FROM files").fetchone()[0], 1)
            self.assertEqual(list(W.HOME.glob("backup-before-candidate-rename-*.db")), [])   # nothing to rename here
        finally: W.HOME = home

class WhyNotSummarised(unittest.TestCase):
    """31/12/2026: an upload that was not summarised must say why, and a summarised file must be visible."""
    def setUp(self):
        self.old = (W.HOME, W.CFG["ollama"], W.CFG["timeout"]); W.HOME = Path(tempfile.mkdtemp(dir=T.name)); W.CFG["threshold"] = 0.3
        self.inbox = W.HOME / "inbox"; self.inbox.mkdir()
    def tearDown(self): W.HOME, W.CFG["ollama"], W.CFG["timeout"] = self.old

    def test_missing_model_waits_with_the_install_command(self):
        class NoModel(BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_POST(self):
                self.rfile.read(int(self.headers["Content-Length"])); d = b'{"error":"model \\"qwen3.5:4b\\" not found, try pulling it first"}'
                self.send_response(404); self.send_header("Content-Length", str(len(d))); self.end_headers(); self.wfile.write(d)
        _, W.CFG["ollama"] = start(NoModel)
        (self.inbox / "brief.md").write_text("hotel rooms\nclient: Buffalo Hotel\n")
        wk = W.Worker([self.inbox], every=0, say=lambda *a: None); wk.once()
        self.assertIn("ollama pull", W.STATE["problem"]); self.assertIn("not installed", W.STATE["problem"])
        self.assertEqual(W.status()["files"].get("error", 0), 0, "the file waits; it is not marked as failed")
        _, W.CFG["ollama"] = start(Fake); wk.once()    # after "ollama pull" the same file is read
        self.assertIsNone(W.STATE["problem"]); self.assertEqual(W.recent_files()[0]["status"], "ok")

    def test_slow_model_is_a_failure_with_a_reason_not_offline(self):
        import time
        class Slow(BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_POST(self):
                self.rfile.read(int(self.headers["Content-Length"])); time.sleep(2)
                self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"{}")
        _, W.CFG["ollama"] = start(Slow); W.CFG["timeout"] = 1
        (self.inbox / "long.md").write_text("hotel rooms\n")
        W.Worker([self.inbox], every=0, say=lambda *a: None).once()
        f = W.recent_files()[0]
        self.assertEqual((f["name"], f["status"]), ("long.md", "error")); self.assertIn("did not finish within 1 s", f["error"])

    def test_summary_shows_even_when_no_project_matches(self):
        _, W.CFG["ollama"] = start(Fake)
        (self.inbox / "minutes.md").write_text("board meeting minutes about rainfall\n")
        W.Worker([self.inbox], every=0, say=lambda *a: None).once()
        f = W.recent_files()[0]
        self.assertEqual((f["name"], f["status"], f["project"]), ("minutes.md", "ok", None))
        self.assertIn("rainfall", f["summary"]); self.assertNotIn("path", f)

class BackupCommand(unittest.TestCase):
    def test_backup_finishes_and_copies(self):
        import os, subprocess, sys as _s, tempfile as _t
        home = _t.mkdtemp()
        r = subprocess.run([_s.executable, str(Path(__file__).with_name("worksurface_analyzer.py")), "backup"],
                           env={**os.environ, "WS_HOME": home}, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(len(list(Path(home).glob("backup-*.db"))), 1)

if __name__ == "__main__": unittest.main()
