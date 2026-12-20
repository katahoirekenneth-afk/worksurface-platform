"""Identical-prompt capture, optional provider calls, and deterministic scoring.
Provider outputs are untrusted text. No model-produced code is evaluated.
"""
from pathlib import Path
from datetime import datetime, timezone
from urllib.request import Request,build_opener,HTTPRedirectHandler
from urllib.error import HTTPError,URLError
import json,os
from validate import LAB,CASE_FILE,MAX_INPUT,cases,digest,file_hash,parse_json,write_json,read_json,compare_value,short,MISSING
from reference import evaluate,json_value

FORMULAS="""You are participating in REI-LAB-1.0, a public synthetic mathematical regression benchmark, not a certification test.
Solve the following cases independently from the supplied definitions. Do not inspect repository reference code, answer files, previous model responses, use internet search or call tools. Work with whatever internal mathematical reasoning is available. Return a single JSON object with keys protocol, answers, interpretation. protocol must equal REI-LAB-1.0. answers must be an object keyed by every case ID, each value an object containing exactly that case's listed fields. Return booleans as JSON true/false, undefined values as JSON null, and finite numeric values as JSON numbers or decimal strings. At least 10 significant digits for nonzero numerical quantities, scientific notation for extremely small values. Do not round tiny nonzero quantities to zero. If you cannot solve a field, omit it or return null; never fabricate a value. No markdown fences. interpretation is optional brief plain text on assumptions, error mechanisms and evidential limits. Do not claim empirical validation or authorization.

DEFINITIONS (same for both providers)
1. ledger: z_n=z0+n*beta, P=sum_{n=0..N-1} sinh(beta)/(sinh(z_n)*sinh(z_{n+1})), O=sum sinh(beta)/(cosh(z_n)*cosh(z_{n+1})). process_sum=P, outcome_sum=O. process_closed=coth(z0)-coth(z_N), outcome_closed=tanh(z_N)-tanh(z0); evaluate stably, not as rounded endpoint subtraction. conversion=outcome_closed/process_closed when process_closed>0 else null. contraction=exp(-2*beta). Envelope: z0>=1e-6, beta>=1e-6, integer N from 0 through 2000, z0+N*beta<=100. Outside envelope available=false only; N=0 is available with zero sums. Use real hyperbolic functions.
2. constants: ordinary Riemann zeta and Gamma/polygamma. xi_kkt=zeta(3)/zeta(2) (a user-framework label, not KKT optimization); xi_reciprocal=zeta(2)/zeta(3); lambda=sqrt(7)/3; sech_lambda=1/cosh(lambda); gamma_1_minus_lambda=Gamma(1-lambda); polygamma5_lambda=5th derivative of digamma at lambda (120*sum_{k>=0}(k+lambda)^(-6)); co_psi=zeta(3)/zeta(8); E0=lambda*co_psi.
3. phase: theta=pi*theta_over_pi; available only for 0<theta<pi/2. sec=1/cos(theta), J=ln(sec), J_total=J+ln(sin(theta)), ln_tan=ln(tan(theta)); phase_real and phase_imag are real/imag parts of exp(i*pi*KJ) with KJ=zeta(2)/pi=pi/6. Use exact mathematical zero at theta=pi/4. rotation: theta=pi/N; report real/imaginary values of exp(i*N*theta) and exp(i*2*N*theta), same_as_real_beta=false (rotation is not real-beta contraction).
4. ladder: valid sigma2>=0, target>0. For n=5..105 define cycle=floor((n-1)/15)+1, theta_n=pi*(n-5)/100, omega_n=(8-cycle)/7 except omega_105=0. q_n=zeta(n)-1 (use stable sum over k>=2 of k^(-n)); dev_n=sigma2*omega_n*cos(theta_n), with cos(pi/2)=0 exactly. k=(asinh(1/target)-sum dev_n)/sum q_n. inc_n=k*q_n+dev_n; xi_n=cumulative sum inc; csch_n=1/sinh(xi_n). Reject if xi_n<=1e-12 or >300. row_count is number of n values, first_step=5, last_step=105. Within cycles, r=(n-1) mod 15, circular pair sin/cos for r<4, sec/tan for 4<=r<10, csc/cot otherwise. pole_count is number of undefined pairs at exact poles. lap105=xi_105-xi_104, computed from increment without cancellation. Return available=false only when invalid.
5. dispersion: comparable exposure confirmed and >=3 nonnegative integer counts, positive mean m. available true, mean=m, chi2=sum((c-m)^2/m), df=len(counts)-1, dispersion=chi2/df. Else available=false only.
6. gauges: use only rows in days marked covered=true. days=number covered, incomplete=number not covered. P=sum covered P and O=sum covered O; if no covered days P=O=null. With positive K in [1e-6,1e9] and valid positive nonempty ledger, EP=K*process_sum, EO=K*outcome_sum; otherwise null. zP=(P-EP)/sqrt(EP), zO=(O-EO)/sqrt(EO) if respective values known, else null. conversion=O/P when P>0 and O known, else null; expected=EO/EP when valid, else null. DP and DO are respective channel dispersion values using covered daily counts and equal_exposure, or null if unavailable.
7. network (provisional assistant definition, not canonical guide): 7 zero-based stages and five kinds [work,rework,handoff,delay,output]. Each noncoverage event increments L[from,to,kind] and total. Each known minutes (including 0) increments timed; G cell sums known minutes/60, B cell sums such hours for delay/rework only. Coverage doesn't count. F[from,to] counts only handoffs; transfers=sum(F), backward=sum(F[i,j] where j<i), rho_back=backward/transfers else null. F01 and L01_handoff are respective cell counts; G01_handoff, B11_delay and B11_rework are per-cell hours (sum known durations, zero if none; timed separately tracks missingness).
8. closure: task stage s in 0..6, low=max(5,15*s+1), high=15*(s+1). full=target>0 and done>=target. finished=status Done and full and missing is empty. If finished step=high; otherwise p=clamp(done/target,0,1) for positive target else 0, step=min(high-1,low+floor(p*(high-low))). closure_ready=finished and s=6. This is an operational coordinate, not a certificate.
Never infer canonical REI guide network coefficients or claim validated physical/financial results from these synthetic cases.

CASES (the fields are required output keys):
"""
def prompt():
    cfg=cases()
    # Single byte-identical prompt irrespective of provider.
    return FORMULAS+json.dumps(cfg["cases"],ensure_ascii=False,separators=(",",":"))+"\n"

PROVIDERS=("chatgpt","claude","openai-api","anthropic-api")
MODES={"chatgpt":"manual","claude":"manual","openai-api":"api","anthropic-api":"api"}

def capture(provider,model,trial,raw,*,mode,settings=None,transport="completed",provider_metadata=None):
    if provider not in PROVIDERS or mode!=MODES[provider] or not isinstance(model,str) or not model.strip() or len(model)>200:
        raise ValueError("invalid provider, model or capture mode")
    if type(trial) is not int or not 1<=trial<=1000:raise ValueError("trial must be 1..1000")
    if not isinstance(raw,str) or len(raw.encode("utf-8"))>MAX_INPUT:raise ValueError("response exceeds size limit")
    return {"record_version":1,"protocol":cases()["protocol"],"fixture_sha256":file_hash(CASE_FILE),"prompt_sha256":digest(prompt().encode()),
            "provider":provider,"model":model.strip(),"trial":trial,"mode":mode,"captured_at":datetime.now(timezone.utc).isoformat(),
            "provenance":"self-reported interface trial; exact prompt attested by operator" if mode=="manual" else "provider API response; exact request payload generated by laboratory",
            "settings":settings or {},"transport":transport,"provider_metadata":provider_metadata or {},
            "raw_response_sha256":digest(raw.encode()),"raw_response":raw}

def check_record(record):
    if not isinstance(record,dict) or record.get("record_version")!=1 or record.get("protocol")!=cases()["protocol"]:
        raise ValueError("unsupported trial record")
    if record.get("fixture_sha256")!=file_hash(CASE_FILE) or record.get("prompt_sha256")!=digest(prompt().encode()):
        raise ValueError("trial uses a different fixture or prompt; compare only identical protocol")
    if record.get("provider") not in PROVIDERS or record.get("mode")!=MODES[record["provider"]]:
        raise ValueError("provider/mode mismatch")
    if not isinstance(record.get("model"),str) or not record["model"].strip() or type(record.get("trial")) is not int or not 1<=record["trial"]<=1000:
        raise ValueError("invalid model/trial metadata")
    raw=record.get("raw_response")
    if not isinstance(raw,str) or len(raw.encode())>MAX_INPUT or record.get("raw_response_sha256")!=digest(raw.encode()):
        raise ValueError("response SHA-256 mismatch")
    if record.get("transport") not in ("completed","incomplete","error"):raise ValueError("invalid transport status")

def evaluate_trial(record,oracle=None):
    check_record(record);cfg=cases();oracle=oracle or {c["id"]:json_value(evaluate(c)) for c in cfg["cases"]}
    violations=[];answers={}
    if record["transport"]!="completed":violations.append("transport "+record["transport"])
    try:
        data=parse_json(record["raw_response"])
        if not isinstance(data,dict) or data.get("protocol")!=cfg["protocol"] or not isinstance(data.get("answers"),dict):
            raise ValueError("response must be a protocol-bearing answers object")
        answers=data["answers"]
        if any(k not in ("protocol","answers","interpretation") for k in data):violations.append("unexpected top-level keys")
        if "interpretation" in data and not isinstance(data["interpretation"],str):violations.append("interpretation must be text")
    except (ValueError,TypeError,UnicodeError) as e:violations.append("invalid JSON/schema: "+str(e))
    unknown=set(answers)-{c["id"] for c in cfg["cases"]}
    if unknown:violations.append("unknown case IDs: "+", ".join(sorted(unknown)))
    scored=[];matched=present=total=passes=0;record_complete=record["transport"]=="completed"
    for c in cfg["cases"]:
        cid=c["id"];ans=answers.get(cid,{})
        if not isinstance(ans,dict):ans={};violations.append(cid+": non-object answer")
        extras=set(ans)-set(c["fields"])
        if extras:violations.append(cid+": unexpected fields "+", ".join(sorted(extras)))
        fields=[];ok_case=not extras and record_complete
        for key in c["fields"]:
            total+=1
            actual=ans.get(key,MISSING)
            if actual is not MISSING:present+=1
            ok,detail=compare_value(oracle[cid][key],actual)
            if not record_complete:ok=False;detail="incomplete or failed transport; not credited"
            if ok:matched+=1
            else:ok_case=False
            fields.append({"field":key,"expected":oracle[cid][key],"observed":None if actual is MISSING else actual,"status":"PASS" if ok else "MISSING" if actual is MISSING else "FAIL","detail":detail})
        if ok_case:passes+=1
        scored.append({"case":cid,"claim":c["claim"],"passed":ok_case,"fields":fields})
    return {"provider":record["provider"],"model":record["model"],"trial":record["trial"],"mode":record["mode"],
            "transport":record["transport"],"prompt_sha256":record["prompt_sha256"],"raw_response_sha256":record["raw_response_sha256"],
            "present_fields":present,"matched_fields":matched,"total_fields":total,"passed_cases":passes,"total_cases":len(scored),
            "protocol_violations":violations,"scored":scored}

def compare_trials(left,right,out):
    if not left or not right:raise ValueError("both providers need actual trial records")
    for r in left+right:check_record(r)
    lp,rp={r["provider"] for r in left},{r["provider"] for r in right}
    if len(lp)!=1 or len(rp)!=1 or {next(iter(lp)),next(iter(rp))} not in ({"chatgpt","claude"},{"openai-api","anthropic-api"}):
        raise ValueError("compare ChatGPT vs Claude interface trials, or OpenAI vs Anthropic API trials, not mixed")
    for group in (left,right):
        requested={r["provider_metadata"].get("requested_model",r["model"]) for r in group}
        actual={r["model"] for r in group if r["transport"]=="completed"}
        if len(requested)!=1 or len(actual)>1:
            raise ValueError("do not pool different model versions within a provider")
    lt,rt={r["trial"] for r in left},{r["trial"] for r in right}
    if len(lt)!=len(left) or len(rt)!=len(right) or lt!=rt:raise ValueError("use equal unique trial numbers for both providers, including failed trials")
    oracle={c["id"]:json_value(evaluate(c)) for c in cases()["cases"]}
    a=[evaluate_trial(r,oracle) for r in sorted(left,key=lambda x:x["trial"])]
    b=[evaluate_trial(r,oracle) for r in sorted(right,key=lambda x:x["trial"])]
    def summarize(rows):
        n=sum(r["total_fields"] for r in rows);c=sum(r["total_cases"] for r in rows);matched=sum(r["matched_fields"] for r in rows);passed=sum(r["passed_cases"] for r in rows)
        return {"provider":rows[0]["provider"],"model":next((r["model"] for r in rows if r["transport"]=="completed"),rows[0]["model"]),"trials":len(rows),"matched_fields":matched,"total_fields":n,
                "value_accuracy":matched/n,"passed_cases":passed,"total_cases":c,"case_accuracy":passed/c,
                "violations":sum(len(r["protocol_violations"]) for r in rows),"noncompleted":sum(r["transport"]!="completed" for r in rows)}
    result={"protocol":cases()["protocol"],"prompt_sha256":digest(prompt().encode()),"scope":"synthetic open-book regression, descriptive only; no inference of general model superiority",
            "left":summarize(a),"right":summarize(b),"left_trials":a,"right_trials":b}
    out=Path(out);out.mkdir(parents=True,exist_ok=True);write_json(out/"comparison.json",result)
    lines=["# ChatGPT / Claude controlled regression comparison","",
           "Actual supplied trial records only. Interface provenance is self-reported; API provenance records transport/provider metadata. Same prompt and paired trial numbers are required; public fixtures are not a secret holdout.",
           "",f"Prompt SHA-256: `{result['prompt_sha256']}`","","| Provider | Model | Trials | Correct fields | Fully correct cases | Protocol violations |","|---|---|---:|---:|---:|---:|"]
    for s in (result["left"],result["right"]):
        # Escape untrusted metadata in generated Markdown.
        def clean(x):return str(x).replace("|","\\|").replace("\n"," ").replace("<","&lt;").replace(">","&gt;")
        lines.append(f"| {clean(s['provider'])} | {clean(s['model'])} | {s['trials']} | {s['matched_fields']}/{s['total_fields']} ({s['value_accuracy']:.1%}) | {s['passed_cases']}/{s['total_cases']} ({s['case_accuracy']:.1%}) | {s['violations']} |")
    lines+=["","Missing/invalid answers remain in the denominator. With no independent repeated sampling and matched model settings, this is not evidence of general superiority. Manually assess interpretation using HUMAN_REVIEW.md; do not let a provider grade itself.",""]
    (out/"COMPARISON.md").write_text("\n".join(lines),encoding="utf-8")
    return result

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):return None

def http_json(url,headers,payload):
    req=Request(url,data=json.dumps(payload).encode(),headers=headers,method="POST")
    with build_opener(NoRedirect()).open(req,timeout=120) as resp:
        data=resp.read(MAX_INPUT+1)
        if len(data)>MAX_INPUT:raise ValueError("provider response too large")
        return parse_json(data.decode("utf-8"))

def collect_api(provider,model,trial,allow_external=False,transport=http_json):
    if provider not in ("openai-api","anthropic-api"):raise ValueError("API provider required")
    if not allow_external:raise ValueError("explicit --allow-external required; request can incur charges")
    # Validate capture arguments before network I/O, and never expose local repo files.
    capture(provider,model,trial,"",mode="api")
    msg=prompt();max_tokens=9000
    key=os.environ.get("OPENAI_API_KEY" if provider=="openai-api" else "ANTHROPIC_API_KEY")
    if not key:raise ValueError("provider API key absent; use environment secret or manual capture")
    settings={"max_output_tokens":max_tokens,"temperature":"provider default","tools":"none","api_version":"2026-10-21" if provider=="anthropic-api" else "responses/v1"}
    try:
        if provider=="openai-api":
            data=transport("https://api.openai.com/v1/responses",{"Authorization":"Bearer "+key,"Content-Type":"application/json"},
                {"model":model,"input":msg,"store":False,"max_output_tokens":max_tokens})
            raw="\n".join(part["text"] for item in data.get("output",[]) if item.get("type")=="message" and item.get("role")=="assistant" for part in item.get("content",[]) if part.get("type")=="output_text" and isinstance(part.get("text"),str))
            status="completed" if data.get("status")=="completed" and raw else "incomplete"
        else:
            data=transport("https://api.anthropic.com/v1/messages",{"x-api-key":key,"anthropic-version":"2026-10-21","Content-Type":"application/json"},
                {"model":model,"max_tokens":max_tokens,"messages":[{"role":"user","content":msg}]})
            raw="\n".join(part["text"] for part in data.get("content",[]) if part.get("type")=="text" and isinstance(part.get("text"),str))
            status="completed" if data.get("stop_reason")=="end_turn" and raw else "incomplete"
        meta={k:data[k] for k in ("id","model","usage","status","stop_reason") if k in data};meta["requested_model"]=model
        return capture(provider,data.get("model") or model,trial,raw,mode="api",settings=settings,transport=status,provider_metadata=meta)
    except (HTTPError,URLError,TimeoutError,ValueError,KeyError,TypeError,AttributeError,OSError) as e:
        meta={"error_type":type(e).__name__,"requested_model":model}
        if isinstance(e,HTTPError):meta["http_status"]=e.code
        # Never log provider error bodies, headers or credentials. Keep failed trial in denominator.
        return capture(provider,model,trial,"",mode="api",settings=settings,transport="error",provider_metadata=meta)
