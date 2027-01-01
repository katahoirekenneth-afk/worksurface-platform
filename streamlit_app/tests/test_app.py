"""Streamlit app tests: the same worked examples as tests/calc-core.test.cjs, through the real app.

Run: python -m unittest discover -s streamlit_app/tests -v
"""
import sys
import unittest
from pathlib import Path

try:
    from streamlit.testing.v1 import AppTest
except ImportError:
    AppTest = None

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
import worksurface as W  # noqa: E402

APP = str(HERE / "app.py")


def metrics(at):
    return {m.label: m.value for m in at.metric}


class Bridge(unittest.TestCase):
    def test_job_score_example(self):
        r = W.calc("scoreJob", {"expectedQuantity": 25, "claimedQuantity": 20, "provenQuantity": 18, "hours": 4,
                                "revenue": 200000, "operationsCost": 120000}, {"gainRatio": 0.6, "throughput": 6})
        self.assertEqual(r["label"], "0.83")
        self.assertEqual(r["unitCost"], 6000)

    def test_hotel_plan_and_refusal(self):
        p = W.plan(W.templates()["hotel"], block_name="hour")
        self.assertEqual((p["summary"]["cost"], p["summary"]["ruleCost"], p["summary"]["finish"], p["summary"]["proven"]), (147, 149, 14, True))
        r = W.what_if(W.templates()["hotel"], "t2")
        self.assertFalse(r["allowed"])
        self.assertIn("Fix water heater, floor 2", r["reason"])

    def test_refusals(self):
        with self.assertRaisesRegex(W.WorksurfaceError, "Hours must be above 0"):
            W.calc("scoreJob", {"expectedQuantity": 25, "claimedQuantity": 20, "provenQuantity": 18, "hours": 0,
                                "revenue": 1, "operationsCost": 1}, {"gainRatio": 0.6, "throughput": 6})
        with self.assertRaisesRegex(W.WorksurfaceError, "Unknown calculation"):
            W.calc("constructor")
        self.assertEqual(len(W.build("hotel-shift", {})["missing"]), 9)


@unittest.skipIf(AppTest is None, "Streamlit not installed; full AppTest required in CI")
class App(unittest.TestCase):
    def setUp(self):
        self.at = AppTest.from_file(APP, default_timeout=60).run()
        self.assertFalse(self.at.exception, self.at.exception)

    def go(self, page):
        self.at.selectbox(key="ws_page").set_value(page).run()
        self.assertFalse(self.at.exception, self.at.exception)

    def test_value_tab_shows_the_worked_examples(self):
        self.go("15")
        m = metrics(self.at)
        self.assertEqual(m["Job score"], "0.83")
        self.assertEqual(m["Unit cost"], "UGX 6,000")
        self.assertEqual(m["Evidence gap"], "10%")
        self.assertEqual(m["Estimate gap"], "20%")
        self.assertEqual(m["Work value (WVU, UGX)"], "UGX 960,000")
        self.assertEqual(m["Indicative equity points"], "WITHHELD")
        self.assertEqual(m["Gross compensation shortfall (comparison only)"], "UGX 500,000")
        self.assertTrue(any("Cash paid is below agreed pay" in w.value for w in self.at.warning))

    def test_no_profit(self):
        self.go("15")
        self.at.number_input(key="j-rev").set_value(100000.0).run()
        self.assertEqual(metrics(self.at)["Job score"], "No profit")

    def test_hotel_plan_in_the_app(self):
        self.go("16")
        self.at.button(key="plan-btn").click().run()
        self.assertFalse(self.at.exception, self.at.exception)
        m = metrics(self.at)
        self.assertEqual(m["Plan cost"], "147")
        self.assertEqual(m["Priority rule"], "149")
        self.assertEqual(m["Engine reports"], "proven best")
        self.at.selectbox(key="whatif-task").set_value("t2").run()
        self.at.button(key="whatif-btn").click().run()
        self.assertTrue(any("Fix water heater, floor 2" in w.value for w in self.at.warning))

    def test_empty_form_blocks_planning(self):
        self.go("16")
        self.at.selectbox(key="board").set_value("hotel-shift").run()
        self.assertTrue(any("9 items missing" in w.value for w in self.at.warning))
        self.assertTrue(self.at.button(key="plan-btn").disabled)

    def test_pricing_tab(self):
        self.go("15")
        m = metrics(self.at)
        self.assertIn("Price", m)
        self.assertTrue(m["Price"].startswith("UGX "))

    def test_numbered_pages(self):
        for page in ["07","08","09","12","13","17","18","21"]:
            self.go(page)
            self.assertFalse(self.at.error, self.at.error)
        self.assertEqual(len(self.at.selectbox(key="ws_page").options),21)

    def test_intake_public_sample(self):
        self.go("12")
        self.at.checkbox(key="intake-consent").check().run()
        self.at.button(key="prepare-intake").click().run()
        self.assertFalse(self.at.exception, self.at.exception)
        self.assertFalse(self.at.error,self.at.error)
        self.assertTrue(any("Review and approve" in h.value for h in self.at.subheader))

    def test_private_incomplete_locks(self):
        import os
        from unittest.mock import patch
        with patch.dict(os.environ, {"REI_PRIVATE_MODE":"true"}):
            at=AppTest.from_file(APP,default_timeout=60).run()
            self.assertTrue(any("Private workspace locked" in e.value for e in at.error))
            self.assertFalse(any(x.key=="ws_page" for x in at.selectbox))


if __name__ == "__main__":
    unittest.main()
