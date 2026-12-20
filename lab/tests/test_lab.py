"""Tests use synthetic responses only, never claim they are provider trials."""
import json,math,os,sys,tempfile,unittest
from pathlib import Path
from decimal import Decimal as D,localcontext
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from reference import evaluate,json_value,ledger,constants,PREC
from validate import cases,compare_value,validation,parse_json,MISSING,LAB,digest
from model_compare import prompt,capture,evaluate_trial,compare_trials,collect_api

class LabTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cfg=cases();cls.oracle={c["id"]:json_value(evaluate(c)) for c in cls.cfg["cases"]}
        cls.answers={c["id"]:{k:cls.oracle[c["id"]][k] for k in c["fields"]} for c in cls.cfg["cases"]}
        cls.raw=json.dumps({"protocol":cls.cfg["protocol"],"answers":cls.answers})
    def rec(self,provider="chatgpt",trial=1,raw=None,transport="completed"):
        return capture(provider,"synthetic-test-not-real-model",trial,self.raw if raw is None else raw,mode="manual" if provider in ("chatgpt","claude") else "api",transport=transport)
    def test_independent_identities_and_guards(self):
        with localcontext() as ctx:
            ctx.prec=PREC
            for p in (dict(z0=".5",beta=".05",N=105),dict(z0="90",beta=".01",N=100),dict(z0=".000001",beta=".000001",N=105)):
                L=ledger(p);self.assertTrue(L["available"])
                self.assertLess(abs(L["process_sum"]/L["process_closed"]-1),D("1e-95"))
                self.assertLess(abs(L["outcome_sum"]/L["outcome_closed"]-1),D("1e-95"))
            self.assertGreater(ledger(dict(z0="20",beta=".05",N=105))["process_closed"],0)
            self.assertFalse(ledger(dict(z0="0",beta=".05",N=105))["available"])
            self.assertIsNone(ledger(dict(z0=".5",beta=".05",N=0))["conversion"])
    def test_constants_independent_cross_checks(self):
        with localcontext() as ctx:
            ctx.prec=PREC
            c=constants({})
            self.assertAlmostEqual(float(c["zeta2"]),math.pi**2/6,places=14)
            self.assertAlmostEqual(float(c["gamma_1_minus_lambda"]),math.gamma(1-float(c["lambda"])),places=12)
            # Positive series and monotone integral bounds provide an independent enclosure for zeta(3).
            s=sum((D(k)**-3 for k in range(1,2049)),D(0))
            self.assertLessEqual(s+D(1)/(2*2049**2),c["zeta3"])
            self.assertGreaterEqual(s+D(1)/(2*2048**2),c["zeta3"])
            self.assertGreater(c["polygamma5_lambda"],0)
            self.assertAlmostEqual(float(c["xi_kkt"]*c["xi_reciprocal"]),1.0,places=14)
    def test_tolerance_never_erases_positive_tiny_reference(self):
        self.assertFalse(compare_value("8.496e-18",0)[0])
        self.assertTrue(compare_value("8.496e-18","8.49600001e-18")[0])
        self.assertFalse(compare_value(3,"3.000000001")[0])
        self.assertFalse(compare_value(False,0)[0])
        self.assertFalse(compare_value(None,MISSING)[0])
        self.assertTrue(compare_value(None,None)[0])
        self.assertFalse(compare_value("1.0","NaN")[0])
        self.assertFalse(compare_value([1,2],[1])[0])
    def test_prompt_identical_frozen_no_reference_values(self):
        self.assertEqual(prompt().encode(),(LAB/"fixtures/PROMPT.txt").read_bytes())
        self.assertNotIn("1.163933153346",prompt())
        self.assertNotIn("0.730762969401",prompt())
        self.assertEqual(len(self.cfg["cases"]),37)
    def test_actual_platform_validation_expected_failures(self):
        with tempfile.TemporaryDirectory() as td:
            r=validation(Path(td)/"run","synthetic-test-revision")
            self.assertEqual(r["unexpected"],[])
            self.assertEqual(r["unexpected_passes"],[])
            self.assertEqual(r["case_counts"],{"PASS":27,"KNOWN_FAILURE":5,"FAIL":0,"RESEARCH_ONLY":5})
            self.assertEqual(len(r["known_failures"]),11)
            self.assertTrue((Path(td)/"run"/"REPORT.md").is_file())
            self.assertTrue((Path(td)/"run"/"platform.json").is_file())
    def test_trials_missing_and_invalid_not_credited(self):
        r=evaluate_trial(self.rec(),self.oracle)
        self.assertEqual(r["matched_fields"],r["total_fields"])
        self.assertEqual(r["passed_cases"],37)
        bad=json.loads(self.raw);del bad["answers"]["ledger-default"]["process_sum"];bad["answers"]["ledger-cancel-20"]["conversion"]=None;bad["answers"]["ledger-pole"]["available"]=0
        r=evaluate_trial(self.rec(raw=json.dumps(bad)),self.oracle)
        self.assertEqual(r["matched_fields"],r["total_fields"]-3)
        self.assertEqual(r["passed_cases"],34)
        r=evaluate_trial(self.rec(raw='{"answers":{},"answers":{}}'),self.oracle)
        self.assertEqual(r["matched_fields"],0)
        self.assertTrue(r["protocol_violations"])
        r=evaluate_trial(self.rec(transport="incomplete"),self.oracle)
        self.assertEqual(r["matched_fields"],0)
    def test_trial_integrity_and_equal_pairing(self):
        a=self.rec();b=self.rec("claude")
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)
            result=compare_trials([a],[b],out/"compare")
            self.assertEqual(result["left"]["value_accuracy"],1)
            self.assertEqual(result["right"]["case_accuracy"],1)
            self.assertTrue((out/"compare"/"COMPARISON.md").exists())
            with self.assertRaises(ValueError):compare_trials([a],[self.rec("claude",trial=2)],out/"wrong")
            with self.assertRaises(ValueError):compare_trials([a],[self.rec("anthropic-api")],out/"mixed")
            with self.assertRaises(ValueError):compare_trials([a,a],[b,b],out/"dup")
            mutated={**a,"raw_response":"{}"}
            with self.assertRaises(ValueError):evaluate_trial(mutated,self.oracle)
            with self.assertRaises(ValueError):evaluate_trial({**a,"prompt_sha256":"0"*64},self.oracle)
    def test_api_contracts_mocked_no_network(self):
        seen=[]
        def mock(url,headers,payload):
            seen.append((url,headers,payload))
            if "openai" in url:return {"id":"mock-1","model":"mock-openai","status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":self.raw}]}],"usage":{"output_tokens":100}}
            return {"id":"mock-2","model":"mock-claude","stop_reason":"end_turn","content":[{"type":"text","text":self.raw}],"usage":{"output_tokens":100}}
        with patch.dict(os.environ,{"OPENAI_API_KEY":"fake-key-not-real","ANTHROPIC_API_KEY":"fake-key-not-real"}):
            with self.assertRaises(ValueError):collect_api("openai-api","mock",1,False,mock)
            self.assertEqual(seen,[])
            a=collect_api("openai-api","mock",1,True,mock);b=collect_api("anthropic-api","mock",1,True,mock)
            self.assertEqual(seen[0][2]["input"],seen[1][2]["messages"][0]["content"])
            self.assertEqual(seen[0][2]["input"],prompt())
            self.assertIs(seen[0][2]["store"],False)
            self.assertNotIn("tools",seen[0][2]);self.assertNotIn("tools",seen[1][2])
            self.assertEqual(seen[1][1]["anthropic-version"],"2026-10-21")
            self.assertEqual(a["transport"],"completed");self.assertEqual(b["transport"],"completed")
            self.assertNotIn("fake-key",json.dumps(a));self.assertNotIn("fake-key",json.dumps(b))
            def failure(*args):raise TimeoutError("private-key-should-not-be-logged")
            r=collect_api("openai-api","mock",2,True,failure)
            self.assertEqual(r["transport"],"error");self.assertNotIn("private-key",json.dumps(r))
            self.assertEqual(evaluate_trial(r,self.oracle)["matched_fields"],0)

if __name__=="__main__":unittest.main()
