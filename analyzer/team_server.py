#!/usr/bin/env python3
"""Worksurface File Analyzer, team edition: one Qwen server for every signed-in member of REI's organizations.

Same analysis as worksurface_analyzer.py (grounded facts, hidden secrets, candidate files, suggestions), with:
- Sign-in: each request carries the member's own Supabase access token. The server asks Supabase who it is
  (GET /auth/v1/user) and which organizations they belong to (rpc rei_studio_my_orgs, which reads the verified
  sign-in, never the request). No secret key is stored here: only the public project address and publishable key.
- One folder and one database per organization, chosen from the membership, so one organization's files, facts
  and history cannot be read through another's.
- Roles from rei_integration_members: every member reads; admin, operator and reviewer add files;
  admin and operator add projects; admin and reviewer confirm or reject files.
- Uploads only (no server folders), analysed one at a time in arrival order.

Run behind HTTPS (for example Caddy) and bind to 127.0.0.1:
  WS_SUPABASE_URL=https://<project>.supabase.co WS_SUPABASE_KEY=<publishable key> \
  WS_TEAM_HOME=/srv/worksurface WS_TEAM_ORIGIN=https://katahoirekenneth-afk.github.io python3 team_server.py
Python 3.9+, standard library only. Not yet deployed anywhere: see docs/QWEN_HOSTING_PLAN.md.
"""
import collections, hashlib, json, os, re, sys, threading, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import worksurface_analyzer as W  # noqa: E402

READ = {"admin", "operator", "reviewer", "learner"}
UPLOAD = {"admin", "operator", "reviewer"}
PROJECTS = {"admin", "operator"}
DECIDE = {"admin", "reviewer"}
ORG_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


class Denied(Exception):
    def __init__(self, code, msg): super().__init__(msg); self.code = code


class Auth:
    """Who is this, and which organizations may they use? Answers are kept 60 s, keyed by a hash of the token."""
    def __init__(self, url, key, ttl=60, timeout=10):
        if not url.startswith("https://") and not url.startswith("http://127.0.0.1"):
            raise ValueError("WS_SUPABASE_URL must be an https:// address")
        self.url, self.key, self.ttl, self.timeout = url.rstrip("/"), key, ttl, timeout
        self.cache, self.lock = collections.OrderedDict(), threading.Lock()

    def _get(self, path, token, body=None):
        req = urllib.request.Request(self.url + path, None if body is None else json.dumps(body).encode(),
                                     {"apikey": self.key, "Authorization": f"Bearer {token}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (401, 403): raise Denied(401, "Your sign-in has expired or is not valid. Sign in again.") from None
            raise Denied(503, "Sign-in service answered with an error; try again shortly.") from None
        except (urllib.error.URLError, OSError, ValueError):
            raise Denied(503, "Sign-in service cannot be reached; try again shortly.") from None

    def who(self, token):
        if not token or len(token) > 8192: raise Denied(401, "Sign in first.")
        k = hashlib.sha256(token.encode()).hexdigest()
        with self.lock:
            hit = self.cache.get(k)
            if hit and hit[0] > time.time(): return hit[1]
        user = self._get("/auth/v1/user", token)
        rows = self._get("/rest/v1/rpc/rei_studio_my_orgs", token, {})
        if not isinstance(user, dict) or not user.get("id") or not isinstance(rows, list):
            raise Denied(503, "Sign-in service gave an unexpected answer.")
        me = {"id": str(user["id"]), "orgs": {str(r["org_id"]): str(r["role"]) for r in rows
                                             if isinstance(r, dict) and ORG_ID.match(str(r.get("org_id", ""))) and r.get("role") in READ}}
        with self.lock:
            self.cache[k] = (time.time() + self.ttl, me)
            while len(self.cache) > 1000: self.cache.popitem(last=False)
        return me


class Queue:
    """Analyses uploads one at a time, organization by organization, in arrival order."""
    def __init__(self, root):
        self.root, self.pending, self.cv = root, collections.deque(), threading.Condition()
        self.current, self.problem = None, {}

    def folder(self, org): return self.root / "orgs" / org

    def add(self, org):
        with self.cv:
            if org not in self.pending: self.pending.append(org)
            self.cv.notify()

    def waiting(self, org):
        with self.cv: return org in self.pending or self.current == org

    def start(self):
        threading.Thread(target=self.run, daemon=True).start(); return self

    def run(self):
        while True:
            with self.cv:
                while not self.pending: self.cv.wait()
                org = self.current = self.pending.popleft()
            t = W.HOME_VAR.set(self.folder(org))
            try:
                inbox = self.folder(org) / "inbox"
                if inbox.is_dir(): W.scan(inbox, lambda *a: None, retry_errors=False)
                self.problem.pop(org, None)
            except W.ModelOffline as e:
                self.problem[org] = ("The model is not installed on the team server; files wait in the queue."
                                     if isinstance(e, W.ModelMissing) else "The model is not running on the team server; files wait in the queue.")
                print("Model offline:", e, file=sys.stderr); time.sleep(10); self.add(org)
            except Exception as e:
                print("Analysis stopped:", repr(e), file=sys.stderr)
            finally:
                W.HOME_VAR.reset(t)
                with self.cv: self.current = None


def org_status(org, queue):
    with W.db() as c:
        return {"org": org, "files": dict(c.execute("SELECT status,COUNT(*) FROM files GROUP BY status").fetchall()),
                "projects": c.execute("SELECT COUNT(*) FROM projects").fetchone()[0],
                "sensitive": c.execute("SELECT COUNT(*) FROM files WHERE status='ok' AND COALESCE(sensitive,'[]')!='[]'").fetchone()[0],
                "scanning": queue.waiting(org), "analysing": None, "model": W.CFG["model"], "auto": None, "uploads": True,
                "problem": queue.problem.get(org)}


def inbox_bytes(folder):
    return sum(p.stat().st_size for p in (folder / "inbox").glob("*") if p.is_file()) if (folder / "inbox").is_dir() else 0


def make_handler(auth, queue, origins, max_org_bytes):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass

        def reply(self, code, data=None):
            b = json.dumps(data if data is not None else {}).encode()
            self.send_response(code)
            o = self.headers.get("Origin")
            if o in origins:
                for k, v in (("Access-Control-Allow-Origin", o), ("Vary", "Origin"),
                             ("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Filename, X-Org"),
                             ("Access-Control-Allow-Methods", "GET, POST, OPTIONS"), ("Access-Control-Max-Age", "600")):
                    self.send_header(k, v)
            self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers(); self.wfile.write(b)

        def do_OPTIONS(self): self.reply(200)
        def do_GET(self): self.route("GET")
        def do_POST(self): self.route("POST")

        def route(self, m):
            try:
                auth_h = self.headers.get("Authorization", "")
                me = auth.who(auth_h[7:].strip() if auth_h.startswith("Bearer ") else "")
                u = urlparse(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}
                if (m, u.path) == ("GET", "/me"): return self.reply(200, {"user": me["id"], "orgs": me["orgs"]})
                org = self.headers.get("X-Org", "")
                role = me["orgs"].get(org) if ORG_ID.match(org) else None
                if not role: raise Denied(403, "You are not a member of that organization.")
                def need(roles, what):
                    if role not in roles: raise Denied(403, f"Your role ({role}) cannot {what}.")
                size = int(self.headers.get("Content-Length") or 0)
                if size < 0: raise ValueError("bad Content-Length")
                folder = queue.folder(org)
                token = W.HOME_VAR.set(folder)
                try:
                    if (m, u.path) == ("POST", "/upload"):
                        need(UPLOAD, "add files")
                        if size > W.CFG["max_bytes"]:
                            self.close_connection = True
                            return self.reply(413, {"error": "file is larger than 25 MB"})
                        if inbox_bytes(folder) + size > max_org_bytes:
                            left = size   # read and drop the body (at most 25 MB) so the sender gets the answer
                            while left > 0:
                                chunk = self.rfile.read(min(left, 65536))
                                if not chunk: break
                                left -= len(chunk)
                            return self.reply(413, {"error": "This organization's file space is full. Ask an admin."})
                        data = self.rfile.read(size)
                        if len(data) != size: raise ValueError("upload was cut off")
                        p = W.save_upload(folder / "inbox", unquote(self.headers.get("X-Filename", "")), data)
                        with W.db() as c: W.log(c, "by", f"{me['id']} uploaded {p.name}")
                        queue.add(org)
                        return self.reply(201, {"saved": p.name, "queued": True})
                    body = {}
                    if m == "POST":
                        if size > 100_000: return self.reply(413, {"error": "request too large"})
                        body = json.loads(self.rfile.read(size) or b"{}")
                        if not isinstance(body, dict): raise ValueError("body must be a JSON object")
                    r = (m, u.path)
                    need(READ, "read")
                    if r == ("GET", "/status"): return self.reply(200, org_status(org, queue))
                    if r == ("GET", "/projects"):
                        with W.db() as c: return self.reply(200, [dict(x) for x in c.execute("SELECT id,name,kind,description FROM projects ORDER BY name")])
                    if r == ("POST", "/projects"):
                        need(PROJECTS, "add projects")
                        pid = W.add_project(str(body["name"]), str(body.get("description", "")), str(body.get("kind", "project")))
                        with W.db() as c: W.log(c, "by", f"{me['id']} project {pid}")
                        return self.reply(201, {"id": pid})
                    if r == ("GET", "/files"): return self.reply(200, W.recent_files(int(q.get("limit", 20))))
                    if r == ("GET", "/orbit"): return self.reply(200, [{**x, "path": Path(x["path"]).name} for x in W.orbit_list(int(q["project"]))])
                    if r == ("POST", "/orbit"):
                        need(DECIDE, "confirm or reject files")
                        W.set_orbit(int(body["file_id"]), int(body["project_id"]), body["orbit"])
                        with W.db() as c: W.log(c, "by", f"{me['id']} {body['orbit']} file {int(body['file_id'])} project {int(body['project_id'])}")
                        return self.reply(200, {"ok": True})
                    if r == ("GET", "/suggest"):
                        return self.reply(200, W.suggest(int(q["project"]), q["field"], q.get("typed", ""), min(20, max(1, int(q.get("limit", 5))))))
                    if r == ("POST", "/scan"): return self.reply(202, {"started": 0, "note": "The team server reads uploads as they arrive."})
                    return self.reply(404, {"error": "not found"})
                finally:
                    W.HOME_VAR.reset(token)
            except Denied as e: self.reply(e.code, {"error": str(e)})
            except KeyError as e: self.reply(400, {"error": f"missing {e}"})
            except (ValueError, TypeError) as e: self.reply(400, {"error": str(e)})
            except W.ModelError as e: self.reply(503, {"error": str(e)})
            except Exception as e:
                print("Server error:", repr(e), file=sys.stderr); self.reply(500, {"error": "internal error"})
    return H


def main():
    url, key = os.environ.get("WS_SUPABASE_URL", ""), os.environ.get("WS_SUPABASE_KEY", "")
    if not url or not key: sys.exit("Set WS_SUPABASE_URL and WS_SUPABASE_KEY (the publishable key, never the secret key).")
    if key.startswith("sb_secret_") or "service_role" in key: sys.exit("That is a secret key. Use the publishable key.")
    root = Path(os.environ.get("WS_TEAM_HOME", "/srv/worksurface")); root.mkdir(parents=True, exist_ok=True, mode=0o700)
    origins = {o for o in os.environ.get("WS_TEAM_ORIGIN", "").split(",") if o}
    host, port = os.environ.get("WS_TEAM_HOST", "127.0.0.1"), int(os.environ.get("WS_TEAM_PORT", "8766"))
    queue = Queue(root).start()
    # Re-queue anything left from before a restart.
    for d in (root / "orgs").glob("*") if (root / "orgs").is_dir() else []:
        if ORG_ID.match(d.name): queue.add(d.name)
    print(f"Team File guide at http://{host}:{port}. Put HTTPS in front of it (see docs/QWEN_HOSTING_PLAN.md).")
    ThreadingHTTPServer((host, port), make_handler(Auth(url, key), queue, origins,
                        int(os.environ.get("WS_TEAM_MAX_MB", "2000")) * 1_000_000)).serve_forever()


if __name__ == "__main__": main()
