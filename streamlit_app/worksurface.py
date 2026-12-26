"""Python access to Worksurface's shared JavaScript (calc-core.js and the guarded Guide engine).

Every number comes from the repository's own JavaScript through streamlit_app/bridge.mjs, so the
Streamlit app and the web app can never disagree about a formula.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

BRIDGE = Path(__file__).with_name("bridge.mjs")


class WorksurfaceError(Exception):
    """A calculation or plan was refused; the message is written for the person using the app."""


def node_binary() -> str:
    """The Node.js that ships with nodejs-wheel-binaries, else one on PATH (version 18 or later)."""
    try:
        import nodejs_wheel  # noqa: PLC0415  (optional until installed)

        path = Path(nodejs_wheel.__file__).parent / ("node.exe" if os.name == "nt" else "bin/node")
        if path.exists():
            return str(path)
    except ImportError:
        pass
    found = shutil.which("node")
    if not found:
        raise WorksurfaceError("Node.js was not found. Install the requirements: pip install -r streamlit_app/requirements.txt")
    return found


def call(request: dict, timeout: float = 60) -> dict:
    done = subprocess.run([node_binary(), str(BRIDGE)], input=json.dumps(request), capture_output=True,
                          text=True, timeout=timeout, check=False)
    try:
        answer = json.loads(done.stdout or "{}")
    except json.JSONDecodeError as e:
        raise WorksurfaceError("The calculation engine did not answer. " + done.stderr[-300:]) from e
    if "error" in answer:
        raise WorksurfaceError(answer["error"])
    return answer


def calc(fn: str, *args):
    """Run one function of calc-core.js, for example calc("scoreJob", job, benchmark)."""
    return call({"op": "calc", "fn": fn, "args": list(args)})["result"]


def templates() -> dict:
    return call({"op": "templates"})


def build(template: str, form: dict) -> dict:
    return call({"op": "build", "template": template, "form": form})


def plan(tasks: list, block_minutes: int | None = None, block_name: str = "block", minutes_needed: dict | None = None) -> dict:
    return call({"op": "plan", "tasks": tasks, "blockMinutes": block_minutes, "blockName": block_name,
                 "minutesNeeded": minutes_needed, "opt": {"maxScored": 2000}})


def what_if(tasks: list, task_id: str) -> dict:
    return call({"op": "whatIf", "tasks": tasks, "taskId": task_id})
