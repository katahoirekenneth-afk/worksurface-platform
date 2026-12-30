"""Team server tests: stand-ins for Supabase sign-in and for Ollama. No real accounts, keys or model.

Run: python3 test_team_server.py
"""
import http.client, json, tempfile, threading, time, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import demo_fixture  # sets a temporary WS_HOME before the analyzer is imported
import worksurface_analyzer as W
import team_server as TS

PEOPLE = {  # access token -> (user id, memberships), as rei_studio_my_orgs would return them
    "tok-op": ("u-op", [{"org_id": "hotel", "role": "operator"}]),
    "tok-rev": ("u-rev", [{"org_id": "hotel", "role": "reviewer"}]),
    "tok-learn": ("u-learn", [{"org_id": "hotel", "role": "learner"}]),
    "tok-eng": ("u-eng", [{"org_id": "engfirm", "role": "admin"}]),
    "tok-odd": ("u-odd", [{"org_id": "../escape", "role": "admin"}, {"org_id": "hotel", "role": "owner"}]),
}
CALLS = {"n": 0}


class FakeSupabase(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def answer(self, code, data):
        b = json.dumps(data).encode(); self.send_response(code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def who(self):
        CALLS["n"] += 1
        if self.headers.get("apikey") != "sb_publishable_test": return None
        return PEOPLE.get(self.headers.get("Authorization", "")[7:])
    def do_GET(self):
        p = self.who()
        if self.path == "/auth/v1/user" and p: return self.answer(200, {"id": p[0]})
        self.answer(401, {"msg": "invalid JWT"})
    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length") or 0)); p = self.who()
        if self.path == "/rest/v1/rpc/rei_studio_my_orgs" and p: return self.answer(200, p[1])
        self.answer(401, {"msg": "invalid JWT"})


def serve(h):
    s = ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=s.serve_forever, daemon=True).start(); return s


class Team(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        W.CFG["ollama"] = f"http://127.0.0.1:{serve(demo_fixture.FakeOllama).server_port}"; W.CFG["threshold"] = 0.3
        cls.supa = serve(FakeSupabase)
        cls.root = Path(tempfile.mkdtemp())
        cls.queue = TS.Queue(cls.root).start()
        cls.auth = TS.Auth(f"http://127.0.0.1:{cls.supa.server_port}", "sb_publishable_test")
        cls.srv = serve(TS.make_handler(cls.auth, cls.queue, {"https://katahoirekenneth-afk.github.io"}, 1_000_000))

    def call(self, method, path, token="tok-op", org="hotel", body=None, raw=None, name=None):
        c = http.client.HTTPConnection("127.0.0.1", self.srv.server_port, timeout=10)
        h = {"Authorization": f"Bearer {token}"} if token else {}
        if org: h["X-Org"] = org
        if name: h["X-Filename"] = name
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        c.request(method, path, body=data, headers=h)
        r = c.getresponse(); return r.status, json.loads(r.read() or b"{}")

    def wait_for(self, cond, secs=10):
        end = time.time() + secs
        while time.time() < end:
            if cond(): return
            time.sleep(0.05)
        self.fail("timed out")

    def test_1_sign_in_and_membership(self):
        self.assertEqual(self.call("GET", "/me", token=None)[0], 401)
        self.assertEqual(self.call("GET", "/me", token="forged")[0], 401)
        code, me = self.call("GET", "/me", org=None)
        self.assertEqual((code, me), (200, {"user": "u-op", "orgs": {"hotel": "operator"}}))
        self.assertEqual(self.call("GET", "/projects", org="engfirm")[0], 403)          # not a member
        self.assertEqual(self.call("GET", "/projects", token="tok-odd", org="../escape")[0], 403)   # unsafe id refused
        self.assertEqual(self.call("GET", "/me", token="tok-odd", org=None)[1]["orgs"], {})       # unknown role ignored

    def test_2_roles(self):
        self.assertEqual(self.call("POST", "/upload", token="tok-learn", raw=b"x", name="a.md")[0], 403)
        self.assertEqual(self.call("GET", "/projects", token="tok-learn")[0], 200)
        self.assertEqual(self.call("POST", "/projects", token="tok-rev", body={"name": "X"})[0], 403)

    def test_3_upload_analyse_decide_and_isolate(self):
        code, d = self.call("POST", "/projects", body={"name": "Buffalo Hotel", "description": "hotel rooms guests Hoima buffalo"})
        self.assertEqual(code, 201); pid = d["id"]
        code, d = self.call("POST", "/upload", raw=b"hotel rooms guests Hoima buffalo\nclient: Buffalo Hotel\npassword: hunter2\n", name="brief.md")
        self.assertEqual((code, d["saved"]), (201, "brief.md"))
        self.wait_for(lambda: self.call("GET", f"/orbit?project={pid}")[1])
        row = self.call("GET", f"/orbit?project={pid}")[1][0]
        self.assertEqual((row["path"], row["orbit"], row["sensitive"]), ("brief.md", "candidate", ["password or secret"]))   # no server path
        self.assertNotIn("hunter2", json.dumps(row))
        self.assertEqual(self.call("GET", f"/suggest?project={pid}&field=client")[1]["options"], [])   # held back
        self.assertEqual(self.call("POST", "/orbit", body={"file_id": row["file_id"], "project_id": pid, "orbit": "confirmed"})[0], 403)
        self.assertEqual(self.call("POST", "/orbit", token="tok-rev", body={"file_id": row["file_id"], "project_id": pid, "orbit": "confirmed"})[0], 200)
        self.assertEqual(self.call("GET", f"/suggest?project={pid}&field=client")[1]["options"][0]["value"], "Buffalo Hotel")
        # The engineering firm sees none of it, even asking for the same project number.
        self.assertEqual(self.call("GET", "/projects", token="tok-eng", org="engfirm")[1], [])
        self.assertEqual(self.call("GET", f"/orbit?project={pid}", token="tok-eng", org="engfirm")[1], [])
        self.assertEqual(self.call("GET", f"/suggest?project={pid}&field=client", token="tok-eng", org="engfirm")[1]["options"], [])
        self.assertEqual(self.call("GET", "/status", token="tok-eng", org="engfirm")[1]["files"], {})
        self.assertFalse((self.root / "orgs" / "engfirm" / "inbox").exists())
        # Every action is recorded with who did it, in the organization's own history.
        W.HOME_VAR.set(self.root / "orgs" / "hotel")
        with W.db() as c: who = [r[0] for r in c.execute("SELECT detail FROM history WHERE action='by'")]
        self.assertTrue(any(x.startswith("u-op uploaded brief.md") for x in who) and any(x.startswith("u-rev confirmed") for x in who), who)

    def test_4_space_limit_and_types(self):
        self.assertEqual(self.call("POST", "/upload", raw=b"x" * 1_000_001, name="big.md")[0], 413)
        self.assertEqual(self.call("POST", "/upload", raw=b"x", name="run.exe")[0], 400)

    def test_5_sign_in_service_down(self):
        self.call("GET", "/me", token="tok-rev", org=None)          # cached
        port = self.supa.server_port; self.supa.shutdown(); self.supa.server_close()
        try:
            self.assertEqual(self.call("GET", "/me", token="tok-rev", org=None)[0], 200)   # within 60 s
            self.auth.cache.clear()
            self.assertEqual(self.call("GET", "/me", token="tok-rev", org=None)[0], 503)   # clear error, not a crash
        finally:
            type(self).supa = serve(FakeSupabase); self.auth.url = f"http://127.0.0.1:{self.supa.server_port}"

    def test_6_refuses_plain_http_sign_in_service(self):
        with self.assertRaises(ValueError): TS.Auth("http://example.com", "k")


if __name__ == "__main__":
    unittest.main()
