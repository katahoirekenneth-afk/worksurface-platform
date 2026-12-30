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


if __name__ == "__main__":
    unittest.main()
