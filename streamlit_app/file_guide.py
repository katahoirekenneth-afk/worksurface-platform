"""Studio page 11: the File guide that runs on this same computer (analyzer/worksurface_analyzer.py serve).

Studio calls it from Python, so no browser permission is needed, but only on this computer (loopback):
online, "this computer" is the Streamlit server, which holds none of your files.
File content is always shown as plain text (st.text / st.code), never as Markdown or HTML.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request

import streamlit as st

DEFAULT = "http://127.0.0.1:8765"
LOOPBACK = {"127.0.0.1", "localhost", "::1"}
ORBIT = {"candidate": "Candidate", "beta": "Candidate", "confirmed": "Confirmed", "rejected": "Rejected", "outside": "Outside"}


class FileGuideError(RuntimeError):
    def __init__(self, msg: str, unreachable: bool = False):
        super().__init__(msg)
        self.unreachable = unreachable


def base_url(text: str) -> str:
    u = urllib.parse.urlsplit((text or "").strip() or DEFAULT)
    if u.scheme not in ("http", "https") or not u.hostname:
        raise FileGuideError("Use an address such as http://127.0.0.1:8765.")
    if u.hostname not in LOOPBACK:
        raise FileGuideError("Studio only calls a File guide on this same computer (127.0.0.1 or localhost).")
    return f"{u.scheme}://{u.netloc}"


def call(base: str, token: str, path: str, body: dict | None = None, timeout: float = 30, file: tuple | None = None):
    if file:   # (name, bytes): sent to the File guide's inbox, which analyses it at once
        req = urllib.request.Request(base + path, file[1], {"Authorization": f"Bearer {token}", "Content-Type": "application/octet-stream",
                                                             "X-Filename": urllib.parse.quote(file[0])})
    else:
        req = urllib.request.Request(base + path, None if body is None else json.dumps(body).encode(),
                                     {"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            msg = json.load(e).get("error", "")
        except ValueError:
            msg = ""
        if e.code == 401:
            msg = 'The token was refused. Run "python3 worksurface_analyzer.py token" and paste it again.'
        raise FileGuideError(msg or f"The File guide answered {e.code}.") from None
    except (urllib.error.URLError, OSError):
        raise FileGuideError(f"Could not reach the File guide at {base}.", unreachable=True) from None


def render() -> None:
    st.subheader("File guide · your files, read on this computer")
    st.write("Reads files on your own computer with a private Qwen model (through Ollama), keeps summaries there, "
             "and suggests form entries with the file and quote they came from. Files are read automatically as they arrive, "
             "stay on this computer and are never changed. "
             "You choose every entry.")
    st.info("This works when Studio runs on the same computer as the File guide "
            "(`streamlit run streamlit_app/app.py`). On the public Streamlit site, \"this computer\" is Streamlit's "
            "server, which holds none of your files. Set-up: `analyzer/README.md`.")
    c1, c2 = st.columns(2)
    addr = c1.text_input("File guide address", value=DEFAULT, key="fg-url")
    tok = c2.text_input("Access token", type="password", key="fg-token",
                        help='From "python3 worksurface_analyzer.py token". Kept for this session only.')
    if st.button("Connect", key="fg-connect", type="primary"):
        st.session_state.pop("fg", None)
        try:
            base = base_url(addr)
            if not tok.strip():
                raise FileGuideError('Paste the token from "python3 worksurface_analyzer.py token".')
            call(base, tok.strip(), "/status")
            st.session_state["fg"] = {"base": base, "token": tok.strip()}
        except FileGuideError as e:
            st.error(str(e))
            if e.unreachable:
                st.code("python3 worksurface_analyzer.py serve ~/Documents/ws-test", language="bash")
    fg = st.session_state.get("fg")
    if not fg:
        return
    api = lambda path, body=None, file=None: call(fg["base"], fg["token"], path, body, file=file)  # noqa: E731
    try:
        connected(api)
    except FileGuideError as e:
        st.error(str(e))


def recent(api) -> None:
    """Every file Qwen has read, with its summary or why it failed, whether or not it matches a project. Text only."""
    st.markdown("**Recently read files**")
    try:
        files = api("/files?limit=15")
    except FileGuideError:
        st.caption("This File guide is older and cannot list files; update analyzer/ on this computer.")
        return
    if not files:
        st.caption("No files read yet.")
        return
    for f in files:
        with st.container(border=True):
            st.text(f["name"])
            if f["status"] == "error":
                st.text(f"Could not be summarised: {f.get('error') or 'unknown reason'}")
            else:
                st.text(f.get("summary") or "(no summary)")
                note = (f"Topics: {', '.join(f['topics'])}. " if f.get("topics") else "") + (
                    f"Linked to {f['project']} ({ORBIT.get(f.get('orbit'), f.get('orbit'))})." if f.get("project")
                    else "Not linked to a project yet: add a project or task whose description matches it.")
                if f.get("sensitive"):
                    note += f" Sensitive text hidden ({', '.join(f['sensitive'])})."
                st.caption(note)
    if any(f["status"] == "error" for f in files) and st.button("Try again", key="fg-retry"):
        api("/scan", {})
        st.info("Trying the failed files again. Press Refresh in a moment.")


def connected(api) -> None:
    s = api("/status")
    f = s.get("files", {})
    st.success(f"{f.get('ok', 0)} files read · {f.get('error', 0)} could not be read · {f.get('missing', 0)} missing"
               + (f" · {s['sensitive']} sensitive" if s.get("sensitive") else "") + f" · model {s.get('model')}"
               + (f" · analysing {s['analysing']}…" if s.get("analysing") else " · checking files…" if s.get("scanning") else "")
               + (f" · new files are read automatically (every {s['auto']} s)" if s.get("auto") else ""))
    if s.get("problem"):
        st.error(s["problem"])
    c1, c2 = st.columns(2)
    if c1.button("Update from folders", key="fg-scan", disabled=bool(s.get("scanning"))):
        api("/scan", {})
        st.info("Checking the folders named when the File guide started. Each new or changed file takes a while; press Refresh.")
    c2.button("Refresh", key="fg-refresh")
    if s.get("uploads") is False:
        st.caption("Uploads are switched off on this computer: put files in a watched folder instead.")
    else:
        sent = st.session_state.setdefault("fg-sent", set())
        for up in st.file_uploader("Add files for analysis (a copy goes to the File guide's inbox on this computer and is read at once)",
                                   accept_multiple_files=True, key="fg-files") or []:
            mark = (up.name, up.size, up.file_id)
            if mark in sent:
                continue
            try:
                r = api("/upload", file=(up.name, up.getvalue()))
                sent.add(mark)
                st.text(f"{up.name}: received as {r['saved']}; analysing automatically. Press Refresh to see it.")
            except FileGuideError as e:
                st.error(f"{up.name}: not sent. {e}")
    recent(api)
    projects = api("/projects")
    with st.expander("Add a project or task"):
        name = st.text_input("Name", key="fg-pname")
        desc = st.text_input("Description (what its files talk about)", key="fg-pdesc")
        kind = st.selectbox("Kind", ["project", "task"], key="fg-pkind")
        if st.button("Add", key="fg-padd"):
            if not name.strip():
                st.error("Give the project a name.")
            else:
                new = api("/projects", {"name": name.strip(), "description": desc.strip(), "kind": kind})["id"]
                st.session_state["fg-project"] = new
                st.rerun()
    if not projects:
        st.info("Add a project or task to start sorting files.")
        return
    ids = [p["id"] for p in projects]
    names = {p["id"]: f"{p['name']} ({p['kind']})" for p in projects}
    if st.session_state.get("fg-project") not in ids:
        st.session_state["fg-project"] = ids[0]
    pid = st.selectbox("Project or task", ids, format_func=names.get, key="fg-project")

    st.markdown("#### Files linked to this project")
    st.caption("Candidate: the file reads like this project, so its facts are offered. Confirm to rank it higher, "
               "or Reject to keep it out on every later scan.")
    rows = api(f"/orbit?project={pid}")
    if not rows:
        st.caption('No files read yet. Press "Update from folders".')
    for r in rows:
        with st.container(border=True):
            name = r["path"].replace("\\", "/").rsplit("/", 1)[-1]
            st.text(f"{name} · {ORBIT.get(r['orbit'], r['orbit'])} · match {r['score']:.2f}"
                    + (f" · read {round(r['coverage'] * 100)}%" if (r.get("coverage") or 1) < 1 else ""))
            if r.get("sensitive"):
                st.text(f"Sensitive: {', '.join(r['sensitive'])}. That text was hidden from the model and is not stored; "
                        "this file's facts are offered only after you Confirm it.")
            st.text(r.get("summary") or "")
            b = st.columns(3)
            for col, (orbit, text) in zip(b, [("confirmed", "Confirm"), ("rejected", "Reject"), ("candidate", "Undo")]):
                show = r["orbit"] in ("confirmed", "rejected") if orbit == "candidate" else r["orbit"] != orbit
                if show and col.button(text, key=f"fg-{orbit}-{pid}-{r['file_id']}"):
                    api("/orbit", {"file_id": r["file_id"], "project_id": pid, "orbit": orbit})
                    st.rerun()

    st.markdown("#### Suggest a form entry")
    c1, c2 = st.columns(2)
    field = c1.text_input("Form field, e.g. client, budget, deadline", value="client", key="fg-field")
    typed = c2.text_input("Starts with or contains (optional)", key="fg-typed")
    if st.button("Suggest", key="fg-suggest", type="primary"):
        q = urllib.parse.urlencode({"project": pid, "field": field.strip() or "client", "typed": typed.strip()})
        r = api("/suggest?" + q)
        if r.get("mode") == "keyword":
            st.caption("The model is off, so these match by words only.")
        if not r["options"]:
            st.caption("Nothing in the linked files. Type the value yourself.")
        for o in r["options"]:
            with st.container(border=True):
                st.code(o["value"], language=None)  # the copy button is on the code block
                st.text(f"{o['label']} · from {o['source']} · {ORBIT.get(o['orbit'], o['orbit'])} · match {o['score']:.2f}")
                st.text(f"\u201c{o['quote']}\u201d")
