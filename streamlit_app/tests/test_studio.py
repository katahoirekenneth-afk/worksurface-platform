"""Shared-engine and private-access contract tests, no Supabase credentials required."""
import sys
import time
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
import worksurface as W
from private_access import AccessError, PrivateConfig, PrivateAccess


def call(op,**q):
    return W.call({"op":op,**q})


class Studio(unittest.TestCase):
    def test_number_register_and_search(self):
        d=call("catalog")
        numbers=[p["number"] for p in d["register"]["pages"]]
        # Pages 01 to 20 were adopted by the owner; later pages are appended in order (21: economic bulletin).
        self.assertGreaterEqual(len(numbers),21)
        self.assertEqual(numbers,[f"{i:02d}" for i in range(1,len(numbers)+1)])
        self.assertEqual([p["route"] for p in d["register"]["pages"]],[p["route"] for p in d["catalog"]])
        self.assertEqual(call("rank",query="12",intent="",group="")["rows"][0]["entry"]["number"],"12")

    def test_payroll_suppression(self):
        e={"payMode":"hourly","approvedHours":40,"approvedUnits":0,"agreedRate":20000,"marketRate":20000,"difficulty":1.2,"quality":1,"cashPaid":300000}
        p=call("payrollShadow",entry=e,risk=2)
        self.assertEqual((p["grossPayUGX"],p["workValueUGX"],p["cashComparisonUGX"]),(800000,960000,500000))
        self.assertIsNone(p["indicativePoints"])
        self.assertNotIn("equityPoints",p)
        e["cashPaid"]=800000
        self.assertEqual(call("payrollShadow",entry=e,risk=2)["indicativePoints"],320000)
        with self.assertRaises(W.WorksurfaceError):
            W.calc("calculatePay",e,2)
        e["agreedRate"]=0
        with self.assertRaises(W.WorksurfaceError):
            call("payrollShadow",entry=e,risk=2)

    def test_samples_and_capacity(self):
        d=call("pilotSamples")
        for s in ["hotel","engineering"]:
            p=call("staffing",input=d["staffing"][s])
            self.assertTrue(p["valid"])
            r=call("project",tasks=d["projects"][s],available=5)
            self.assertGreater(r["finishHours"],0)
            self.assertTrue(r["proposalOnly"])
        tasks=d["projects"]["hotel"]
        tasks[0]["after"]=[tasks[-1]["id"]]
        with self.assertRaisesRegex(W.WorksurfaceError,"Dependency cycle"):
            call("project",tasks=tasks,available=5)

    def test_cycle_blocked(self):
        q=[{"id":"a","name":"blocked","hours":2,"due":"2026-12-28","impact":5,"blocked":True},
           {"id":"b","name":"ready","hours":2,"due":"2026-12-28","impact":3,"blocked":False}]
        r=call("cycle",items=q,today="2026-12-26",capacity=8)
        self.assertEqual([x["id"] for x in r["ready"]],["b"])
        self.assertEqual([x["id"] for x in r["blocked"]],["a"])

    def test_field_missing_not_zero(self):
        r=call("workfield",sector="hotel",scope="org",id="",asOf="2026-12-26")["rows"]
        self.assertEqual(len(r),11)
        self.assertIsNone(next(x["score"] for x in r if x["key"]=="objective"))
        self.assertTrue(all(0<=x["known"]<=x["total"] for x in r))
        for scope in ["task","team","project","department","objective"]:
            for k,_ in call("fieldChoices",sector="engineering",scope=scope)["choices"][:1]:
                self.assertEqual(len(call("workfield",sector="engineering",scope=scope,id=k,asOf="2026-12-26")["rows"]),11)

    def test_intake_approval_and_missing_days(self):
        csv=call("intakeSample",sector="hotel")["csv"]
        mp=call("intakeMap",csv=csv)["mapping"]
        opt={"origin":"SYNTHETIC","sector":"hotel","map":mp["map"],"dateFormat":"ISO","durationUnit":"min"}
        d=call("intakePrepare",csv=csv,options=opt)
        self.assertTrue(all("rows" not in g for g in d["groups"]))
        decisions=[{"groupId":g["id"],"approved":i==1,"confirmed":True,"stepId":g["candidates"][0]["stepId"],"unit":"rooms","observed":g["rowDays"],"closed":[]} for i,g in enumerate(d["groups"])]
        a=call("intakeApprove",csv=csv,options=opt,hash=d["draftHash"],decisions=decisions)
        t=a["approved"]
        self.assertEqual(t["exactQLabels"],0)
        self.assertEqual(len(t["T"]),1)
        self.assertEqual(t["coverage"][0][2],"missing")
        self.assertEqual(t["T"][0][2],[None]*8)
        self.assertEqual(a["calibrations"][0]["missingDays"],1)
        with self.assertRaisesRegex(W.WorksurfaceError,"Input changed"):
            call("intakeApprove",csv=csv.replace(",18,",",19,",1),options=opt,hash=d["draftHash"],decisions=decisions)
        with self.assertRaises(W.WorksurfaceError):
            call("intakePrepare",csv=csv,options={**opt,"origin":"OBSERVED"})
        decisions[1]["confirmed"]=False
        with self.assertRaisesRegex(W.WorksurfaceError,"Human-checked"):
            call("intakeApprove",csv=csv,options=opt,hash=d["draftHash"],decisions=decisions)

    def test_guide_diagnostics(self):
        r=call("diagnostics")
        self.assertEqual(r["manifest"]["version"],"0.3")
        self.assertEqual((r["benchmark"]["cost"],r["benchmark"]["ruleCost"]),(147,149))
        self.assertFalse(r["realTraining"])


class Private(unittest.TestCase):
    def setUp(self):
        self.client=PrivateAccess(PrivateConfig("https://testproject.supabase.co","sb_publishable_test_only_abcdef"))
        self.s={"token":"test-token","expires":time.time()+60}
        self.members=[{"org_id":"a","origin":"SYNTHETIC","role":"operator"}]

    def test_reject_unsafe_configuration(self):
        for url,key in [("http://x.supabase.co","sb_publishable_test_only_abcdef"),
                        ("https://attacker.com","sb_publishable_test_only_abcdef"),
                        ("https://testproject.supabase.co","sb_secret_abcdef")]:
            with self.assertRaises(AccessError):
                PrivateConfig(url,key)

    def test_membership_scope_and_expiry(self):
        with patch.object(self.client,"_request",side_effect=[{"id":"u"},self.members]) as q:
            with self.assertRaisesRegex(AccessError,"Organization access denied"):
                self.client.workspace(self.s,"b")
            self.assertEqual(q.call_count,2)
        with patch.object(self.client,"_request") as q:
            with self.assertRaises(AccessError):
                self.client.memberships({"token":"expired","expires":0})
            q.assert_not_called()

    def test_scoped_read_and_revocation(self):
        workspace={"org_id":"a","display_name":"Sample A","pilot_status":"SYNTHETIC_ONLY"}
        with patch.object(self.client,"_request",side_effect=[{"id":"u"},self.members,[workspace]]) as q:
            self.assertEqual(self.client.workspace(self.s,"a"),workspace)
            self.assertIn("org_id=eq.a",q.call_args.args[0])
            self.assertEqual(q.call_args.kwargs["token"],"test-token")
        with patch.object(self.client,"_request",side_effect=[{"id":"u"},[]]):
            with self.assertRaises(AccessError):
                self.client.workspace(self.s,"a")
        with patch.object(self.client,"_request",side_effect=[{"id":"u"},self.members,[{"org_id":"b"}]]):
            with self.assertRaises(AccessError):
                self.client.workspace(self.s,"a")

    def test_sign_in_fails_if_no_membership(self):
        with patch.object(self.client,"_request",side_effect=[{"access_token":"test-token","expires_in":3600},{"id":"u"},[]]):
            with self.assertRaises(AccessError):
                self.client.sign_in("synthetic@example.invalid","fake")
