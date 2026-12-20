"""Compare independent Python oracle to platform engines; preserve failures."""
from decimal import Decimal as D, localcontext
from pathlib import Path
import hashlib,json,platform,subprocess,sys
from reference import evaluate,json_value,PREC,decimal
ROOT=Path(__file__).resolve().parents[1]
LAB=ROOT/"lab"
CASE_FILE=LAB/"fixtures/cases.json"
CLAIM_FILE=LAB/"fixtures/claims.json"
KNOWN_FILE=LAB/"fixtures/known_failures.json"
MISSING=object()
MAX_INPUT=1_000_000

def digest(data):
    return hashlib.sha256(data).hexdigest()

def file_hash(path):
    return digest(path.read_bytes())

def reject_duplicates(pairs):
    obj={}
    for k,v in pairs:
        if k in obj:raise ValueError("duplicate JSON key: "+k)
        obj[k]=v
    return obj

def read_json(path):
    raw=Path(path).read_bytes()
    if len(raw)>MAX_INPUT:raise ValueError("input exceeds size limit")
    return parse_json(raw.decode("utf-8"))

def parse_json(s):
    def reject_constant(x):raise ValueError("nonfinite JSON constant: "+x)
    return json.loads(s,object_pairs_hook=reject_duplicates,parse_constant=reject_constant)

def write_json(path,data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(json_value(data),indent=2,ensure_ascii=False,allow_nan=False)+"\n",encoding="utf-8")

def cases():
    data=read_json(CASE_FILE)
    ids=[c["id"] for c in data["cases"]]
    claims={x["id"] for x in read_json(CLAIM_FILE)["claims"]}
    if len(set(ids))!=len(ids) or any(c["claim"] not in claims or len(c["fields"])!=len(set(c["fields"])) for c in data["cases"]):
        raise ValueError("invalid case/claim registry")
    return data

def compare_value(expected,actual,relative="1e-8",zero_absolute="1e-10"):
    if actual is MISSING:return False,"missing"
    if expected is None:return (actual is None,"expected null")
    if isinstance(expected,bool):return (type(actual) is bool and actual==expected,"boolean")
    if isinstance(expected,list):
        if not isinstance(actual,list) or len(actual)!=len(expected):return False,"array shape"
        fails=[]
        for i,(e,a) in enumerate(zip(expected,actual)):
            ok,why=compare_value(e,a,relative,zero_absolute)
            if not ok:fails.append(f"{i}: {why}")
        return (not fails,"; ".join(fails[:3]) or "array values")
    try:
        with localcontext() as ctx:
            ctx.prec=PREC
            e,a=decimal(expected),decimal(actual)
            # exact integer/count semantics. Python oracle serializes Decimals as strings.
            if type(expected) is int:return a==e,"exact integer"
            delta=abs(a-e)
            limit=(D(zero_absolute) if e==0 else abs(e)*D(relative))
            return delta<=limit,f"|delta|={delta:.4E}; threshold={limit:.4E}"
    except (ArithmeticError,ValueError,TypeError):
        return False,"invalid or nonfinite numeric value"

def validate_reference(case,ref):
    """Independent consistency checks against known identities, not JS outputs."""
    engine=case["engine"]
    if engine=="ledger" and ref["available"]:
        for a,b in (("process_sum","process_closed"),("outcome_sum","outcome_closed")):
            if not compare_value(ref[a],ref[b],"1e-95","1e-100")[0]:raise AssertionError("oracle closure mismatch: "+case["id"]+" "+a)
    if engine=="ladder" and ref["available"]:
        if not compare_value(ref["csch105"],case["input"]["target"],"1e-90","1e-95")[0]:raise AssertionError("oracle ladder calibration mismatch")
    if engine=="network":
        if sum(ref["balance"])!=0 or ref["F"]!=[[cell[2] for cell in row] for row in ref["L"]]:raise AssertionError("oracle network accounting mismatch")
    if engine=="phase" and ref["available"]:
        if not compare_value(ref["J_total"],ref["ln_tan"],"1e-90","1e-95")[0]:raise AssertionError("oracle log identity mismatch")

def inspect_rows(case,ref,actual):
    # Full row re-evaluation: small standalone terms use relative tolerance;
    # subtraction-derived quantities use an absolute budget appropriate to
    # precision of parent coordinates, AND separately report lost-significance.
    if case["engine"]!="ladder" or not ref.get("available") or not actual.get("available"):return [],[]
    exp,obs=ref["rows"],actual.get("rows",[])
    if len(exp)!=len(obs):return [{"field":"rows","reference":len(exp),"observed":len(obs),"detail":"row count mismatch"}],[]
    bad=[];loss=[]
    keys=["step","cycle","theta","omega","zeta_m1","dev","inc","xi","beta","csch","beta_frac","efficiency","pole","perception_gap","laplacian_DminusA"]
    for er,ar in zip(exp,obs):
        for k in keys:
            ev=er[k];av=ar.get(k,MISSING)
            if k in ("laplacian_DminusA","perception_gap"):
                with localcontext() as ctx:
                    ctx.prec=PREC
                    try:
                        parent=max(D(1),abs(decimal(er["xi"])),abs(decimal(er["csch"])))
                        ok=abs(decimal(ev)-decimal(av))<=parent*D("1e-8")
                        if k=="laplacian_DminusA" and decimal(ev)!=0 and decimal(av)==0:
                            loss.append({"step":er["step"],"field":k,"reference":json_value(ev),"observed":0})
                    except (ValueError,ArithmeticError,TypeError):ok=False
            else:
                ok,_=compare_value(ev,av)
            bad.append({"field":f"row {er['step']}:{k}","reference":json_value(ev),"observed":None if av is MISSING else av,"missing":av is MISSING,"ok":ok,"detail":"row value check"})
    return bad,loss

def inspect_tensor(case,ref,actual):
    if case["engine"]!="network":return []
    fail=[]
    for k in ("F","L","G","B","measured","incoming","out","balance"):
        ok,reason=compare_value(json_value(ref[k]),actual.get(k,MISSING))
        if not ok:fail.append({"field":k,"detail":reason,"ok":False})
    return fail

def known_symptom(spec,actual):
    if actual is MISSING:return False
    if "observed_interval" in spec:
        try:return decimal(spec["observed_interval"][0])<=decimal(actual)<=decimal(spec["observed_interval"][1])
        except (ValueError,ArithmeticError,TypeError):return False
    return type(actual) is type(spec["observed"]) and actual==spec["observed"]

def validation(out,revision=None):
    cfg=cases();known=read_json(KNOWN_FILE)
    expected_fail={(x["case"],x["field"]):x for x in known["failures"]}
    if len(expected_fail)!=len(known["failures"]):raise ValueError("duplicate known failures")
    completed=set();unexpected=[];xfail=[];xpass=[];records=[];oracle={}
    raw=subprocess.run(["node",str(LAB/"platform-adapter.cjs")],input=CASE_FILE.read_bytes(),capture_output=True,timeout=60,check=True).stdout
    observed=parse_json(raw.decode("utf-8"))
    for c in cfg["cases"]:
        ref=evaluate(c);validate_reference(c,ref);oracle[c["id"]]=json_value(ref)
        obj=observed.get(c["id"],{});actual=obj.get("result")
        if "error" in obj or ("result" not in obj):
            unexpected.append({"case":c["id"],"field":"adapter","reason":obj.get("error","missing adapter result")});records.append({"id":c["id"],"engine":c["engine"],"status":"FAIL","fields":[]});continue
        if actual is None:
            records.append({"id":c["id"],"engine":c["engine"],"status":"RESEARCH_ONLY","fields":[]});continue
        fields=[];failed=False;has_known=False
        for key in c["fields"]:
            ev=json_value(ref[key]);av=actual.get(key,MISSING);ok,reason=compare_value(ev,av)
            entry={"case":c["id"],"field":key,"reference":ev,"observed":None if av is MISSING else av,"detail":reason}
            k=(c["id"],key)
            if k in expected_fail:
                completed.add(k);spec=expected_fail[k]
                if ok:
                    entry["status"]="XPASS";xpass.append(entry);failed=True
                elif known_symptom(spec,av):
                    entry["status"]="XFAIL";xfail.append(entry);has_known=True
                else:
                    entry["status"]="FAIL";unexpected.append(entry);failed=True
            elif ok:entry["status"]="PASS"
            else:entry["status"]="FAIL";unexpected.append(entry);failed=True
            fields.append(entry)
        problems,losses=inspect_rows(c,ref,actual)
        problems+=inspect_tensor(c,ref,actual)
        extra=[]
        for entry in problems:
            entry["case"]=c["id"];key=(c["id"],entry["field"]);ok=entry.get("ok",False)
            if key in expected_fail:
                completed.add(key);spec=expected_fail[key]
                if ok:entry["status"]="XPASS";xpass.append(entry);failed=True
                elif not entry.get("missing") and known_symptom(spec,entry.get("observed",MISSING)):entry["status"]="XFAIL";xfail.append(entry);has_known=True
                else:entry["status"]="FAIL";unexpected.append(entry);failed=True
                extra.append(entry)
            elif not ok:
                entry["status"]="FAIL";unexpected.append(entry);failed=True;extra.append(entry)
        records.append({"id":c["id"],"engine":c["engine"],"status":"FAIL" if failed else "KNOWN_FAILURE" if has_known else "PASS",
                        "fields":fields,"row_checks":len(ref.get("rows",[]))*15,
                        "row_precision_losses":losses,"extra_problems":extra})
    for case,field in set(expected_fail)-completed:unexpected.append({"case":case,"field":field,"detail":"expected failure fixture was not executed"})
    counts={k:sum(x["status"]==k for x in records) for k in ("PASS","KNOWN_FAILURE","FAIL","RESEARCH_ONLY")}
    manifest={"protocol":cfg["protocol"],"revision":revision or "local-uncommitted/unspecified","python":platform.python_version(),
              "node":subprocess.check_output(["node","--version"],text=True).strip(),"decimal_precision":PREC,
              "fixture_sha256":file_hash(CASE_FILE),"prompt_sha256":file_hash(LAB/"fixtures/PROMPT.txt"),"claims_sha256":file_hash(CLAIM_FILE),"known_failures_sha256":file_hash(KNOWN_FILE),
              "sources":{str(p.relative_to(ROOT)):file_hash(p) for p in [ROOT/"integrity-core.js",ROOT/"ladder-core.js",ROOT/"dynamics-core.js",LAB/"reference.py",LAB/"validate.py",LAB/"platform-adapter.cjs",LAB/"model_compare.py",LAB/"run.py"]}}
    report={"manifest":manifest,"case_counts":counts,"unexpected":unexpected,"known_failures":xfail,"unexpected_passes":xpass,"records":records}
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    write_json(out/"reference.json",oracle)
    write_json(out/"platform.json",observed)
    write_json(out/"validation.json",report)
    (out/"REPORT.md").write_text(markdown(report,oracle),encoding="utf-8")
    return report

def short(n):
    if n is None:return "unavailable"
    if isinstance(n,bool):return str(n).lower()
    try:return f"{decimal(n):.10g}"
    except (ValueError,ArithmeticError):return str(n)

def markdown(report,oracle):
    m=report["manifest"];counts=report["case_counts"];K=oracle["constants-kkt"];L=oracle["ledger-default"]
    lines=["# REI independent research laboratory — validation report","",
           f"Protocol: `{m['protocol']}` · Source revision: `{m['revision']}`",
           f"Python {m['python']} · Node {m['node']} · Decimal {m['decimal_precision']} digits",
           "", "**Evidence boundary:** synthetic fixtures and numerical checks; no empirical, physical, financial, or certification authority.",
           "", "| Platform-mapped case status | Count |","|---|---:|"]
    for k,v in counts.items():lines.append(f"| {k} | {v} |")
    lines+=["",f"Known failed fields: **{len(report['known_failures'])}**. Unexpected failed fields: **{len(report['unexpected'])}**. Unexpected passes: **{len(report['unexpected_passes'])}**.",
            "", "## Reproduced reference constants","", "| Definition | Independent result |","|---|---:|"]
    for label,val in [("ζ(3)/ζ(2)",K["xi_kkt"]),("λ = √7/3",K["lambda"]),("sech(λ)",K["sech_lambda"]),("Γ(1−λ)",K["gamma_1_minus_lambda"]),("ψ⁽⁵⁾(λ)",K["polygamma5_lambda"]),("ζ(3)/ζ(8)",K["co_psi"]),("λ ζ(3)/ζ(8)",K["E0"]),("Default Σ process",L["process_sum"]),("Default Σ outcome",L["outcome_sum"]),("Default R",L["conversion"])]:
        lines.append(f"| {label} | {short(val)} |")
    lines+=["","## Known failures — Step 12 / restructure","", "| Case | Field | Reference | Platform |","|---|---|---:|---:|"]
    for row in report["known_failures"]+report["unexpected"]+report["unexpected_passes"]:
        lines.append(f"| {row['case']} | {row['field']} | {short(row.get('reference'))} | {short(row.get('observed'))} |")
    lines+=["","A known failure is not a pass. The large-z endpoint subtraction loses small nonzero values; a stable exponential-difference form is the proposed repair. The ladder can lose a mathematically nonzero terminal Laplacian increment when adjacent coordinates round to the same binary64 value. The theoretical zero at θ=π/2 also contaminates small increments when evaluated with binary64 cosine. Full row checks use parent-coordinate error budgets for subtractions; lost nonzero-to-zero values are separately recorded in validation.json. Do not treat tiny absolute residuals as evidence of relative closure.",
            "", "## Case register","", "| Case | Engine | Status | Full row checks | Nonzero Laplacian lost to zero |","|---|---|---|---:|---:|"]
    for r in report["records"]:lines.append(f"| {r['id']} | {r['engine']} | {r['status']} | {r.get('row_checks',0)} | {len(r.get('row_precision_losses',[]))} |")
    lines+=["","## Model comparison","", "No ChatGPT or Claude trial was executed for this baseline. Use the identical generated prompt and capture/evaluate actual replies. OpenAI API and Claude API are separate from product-interface trials. Never fabricate provider results.",
            "", "## Provenance","", "The machine-readable reference.json, platform.json and validation.json in the run directory preserve exact values, per-field outcomes and source SHA-256 hashes. The claims registry lists unresolved canonical guide definitions and hypotheses. Research-only cases have no platform adapter; they are not platform passes.",""]
    return "\n".join(lines)
