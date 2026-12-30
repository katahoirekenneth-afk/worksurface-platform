"""Co-series operators through the bridge: Studio gets calc-core.js's own answer, not a Python copy."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import worksurface as W  # noqa: E402


class Operators(unittest.TestCase):
    def test_rho_and_pi_examples(self):
        H = W.calc("standardMinutes", 25, 90, 9)
        self.assertEqual(round(H, 1), 24.5)
        self.assertEqual(W.calc("operatorStatement", "co_pi_cycle", 28, H)["statement"], "Slower than standard")
        self.assertEqual(W.calc("operatorStatement", "co_rho_load", 19.6, 22.5)["statement"], "Not worth it")
        self.assertEqual(W.calc("operatorStatement", "co_rho_load", 19.6, 30)["statement"], "Healthy")
        self.assertEqual(W.calc("operatorStatement", "co_rho_load", 19.6, 0)["statement"], "Not enough data")

    def test_unknown_operator_refused(self):
        with self.assertRaises(W.WorksurfaceError):
            W.calc("operatorStatement", "co_mu", 1, 1)


class Clock(unittest.TestCase):
    """Time and dates come from calc-core.js's one clock, in Kampala time, never from Python."""
    NOW = 1798614000000  # Wednesday 30/12/2026 10:00 in Kampala

    def test_deadline_and_finish(self):
        d = W.calc("deadlineCountdown", "2027-01-04", self.NOW, {})
        self.assertEqual([d["calendarDays"], d["workdays"], d["workingHours"]], [5, 3, 22])
        e = W.calc("finishEstimate", {"now": self.NOW, "dueDay": "2027-01-04", "remainingHours": 20, "people": 1, "cal": {}})
        self.assertEqual([e["finishDay"], e["slackHours"]], ["2027-01-04", 2])
        self.assertEqual(W.calc("holidayName", "2027-03-26", {}), "Good Friday")
        self.assertEqual(W.calc("workState", self.NOW, {})["state"], "working")

    def test_schedule_and_checks(self):
        S = W.calc("scheduleWork", [{"id": "a", "owner": "Lead", "hours": 8, "dueDay": "2026-12-31"}], {"now": self.NOW, "cal": {}})
        self.assertEqual([S["items"][0]["finishDay"], S["items"][0]["late"]], ["2026-12-31", False])
        self.assertEqual(W.calc("periodRange", "2026-12-30", "week"), {"from": "2026-12-28", "to": "2027-01-03"})
        v = W.calc("verifyStatus", {"status": "Done", "done": 5, "target": 10, "now": self.NOW, "cal": {}})
        self.assertEqual([c["key"] for c in v["checks"]], ["done_short"])


if __name__ == "__main__":
    unittest.main()
