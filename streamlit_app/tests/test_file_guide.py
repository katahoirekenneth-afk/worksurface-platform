"""Studio page 11 against the stand-in File Analyzer (analyzer/demo_fixture.py): no model, no real files."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

from streamlit.testing.v1 import AppTest

HERE = Path(__file__).resolve().parent
APP = str(HERE.parent / "app.py")
sys.path.insert(0, str(HERE.parent))
import file_guide as FG  # noqa: E402


class FileGuide(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fx = subprocess.Popen([sys.executable, str(HERE.parents[1] / "analyzer" / "demo_fixture.py")], stdout=subprocess.PIPE, text=True)
        cls.info = json.loads(cls.fx.stdout.readline())

    @classmethod
    def tearDownClass(cls):
        cls.fx.kill(); cls.fx.wait()

    def test_only_this_computer(self):
        self.assertEqual(FG.base_url("http://localhost:8765/x"), "http://localhost:8765")
        for bad in ("http://192.168.1.5:8765", "https://example.com", "file:///etc/passwd", "ftp://127.0.0.1"):
            with self.assertRaises(FG.FileGuideError):
                FG.base_url(bad)

    def app(self):
        at = AppTest.from_file(APP, default_timeout=60)
        at.session_state["ws_page"] = "11"
        return at.run()

    def texts(self, at):
        return [t.value for t in at.text] + [c.value for c in at.code]

    def test_page_flow(self):
        at = self.app()
        at.text_input(key="fg-url").input(self.info["url"]); at.text_input(key="fg-token").input("wrong")
        at.button(key="fg-connect").click().run()
        self.assertIn("token was refused", at.error[0].value)
        at.text_input(key="fg-token").input(self.info["token"]); at.button(key="fg-connect").click().run()
        self.assertFalse(at.exception)
        self.assertRegex(at.success[0].value, r"\d+ files read .* 1 sensitive .* read automatically")
        self.assertTrue(any(t.startswith("Sensitive: password or secret") for t in self.texts(at)))
        self.assertFalse(any("not-a-real-one" in t for t in self.texts(at)))
        texts = self.texts(at)   # Recently read files: names and summaries as text, with any project link
        self.assertIn("hotel-brief.md", texts)
        self.assertTrue(any(c.value.startswith("Linked to Buffalo Hotel") or "Linked to Buffalo Hotel" in c.value for c in at.caption), [c.value for c in at.caption])
        rows = self.texts(at)
        self.assertTrue(any(t.startswith("hotel-brief.md · Candidate") for t in rows), rows)
        self.assertTrue(any(t.startswith("bridge.txt · Outside") for t in rows), rows)
        self.assertTrue(any('<img src=x onerror' in t for t in rows))  # shown as text
        at.button(key="fg-suggest").click().run()
        out = self.texts(at)
        self.assertIn("Buffalo Hotel", out)
        self.assertTrue(any(t.startswith("client · from hotel-brief.md") for t in out), out)
        self.assertNotIn("Roads Office", out)
        self.assertNotIn("Buffalo Hotel Wifi", out)   # sensitive file held back until confirmed
        file_id = next(r["file_id"] for r in FG.call(self.info["url"], self.info["token"], f"/orbit?project={self.info['project']}") if r["path"].endswith("hotel-brief.md"))
        at.button(key=f"fg-rejected-{self.info['project']}-{file_id}").click().run()
        self.assertTrue(any(t.startswith("hotel-brief.md · Rejected") for t in self.texts(at)))
        at.button(key="fg-suggest").click().run()
        self.assertNotIn("Buffalo Hotel", self.texts(at))
        at.button(key=f"fg-candidate-{self.info['project']}-{file_id}").click().run()
        self.assertTrue(any(t.startswith("hotel-brief.md · Candidate") for t in self.texts(at)))

    def test_upload_is_analysed_automatically(self):
        import time
        at = self.app()
        at.text_input(key="fg-url").input(self.info["url"]); at.text_input(key="fg-token").input(self.info["token"])
        at.button(key="fg-connect").click().run()
        r = FG.call(self.info["url"], self.info["token"], "/upload", file=("studio upload.md", b"hotel rooms guests Hoima buffalo\nclient: Studio Client\n"))
        self.assertEqual(r["saved"], "studio upload.md")
        for _ in range(100):
            rows = FG.call(self.info["url"], self.info["token"], f"/orbit?project={self.info['project']}")
            if any(x["path"].endswith("studio upload.md") for x in rows): break
            time.sleep(0.1)
        at.button(key="fg-refresh").click().run()
        self.assertTrue(any(t.startswith("studio upload.md · Candidate") for t in self.texts(at)), self.texts(at))
        with self.assertRaises(FG.FileGuideError):
            FG.call(self.info["url"], self.info["token"], "/upload", file=("tool.exe", b"x"))

    def test_unreachable_and_remote_refused(self):
        at = self.app()
        at.text_input(key="fg-url").input("http://127.0.0.1:9"); at.text_input(key="fg-token").input("x")
        at.button(key="fg-connect").click().run()
        self.assertIn("Could not reach", at.error[0].value)
        at.text_input(key="fg-url").input("http://10.0.0.8:8765"); at.button(key="fg-connect").click().run()
        self.assertIn("same computer", at.error[0].value)


if __name__ == "__main__":
    unittest.main()
