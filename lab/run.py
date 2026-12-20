#!/usr/bin/env python3
"""Research laboratory CLI. All outputs go to explicit paths; no product writes."""
import argparse,sys
from pathlib import Path
from validate import validation,write_json,read_json,MAX_INPUT,digest
from model_compare import prompt,capture,collect_api,compare_trials,evaluate_trial

def new_file(path):
    p=Path(path)
    if p.exists():raise ValueError("refuse to overwrite existing file: "+str(p))
    p.parent.mkdir(parents=True,exist_ok=True)
    return p

def new_dir(path):
    p=Path(path)
    if p.exists():raise ValueError("refuse to overwrite existing run directory: "+str(p))
    return p

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    sub=ap.add_subparsers(dest="cmd",required=True)
    p=sub.add_parser("validate",help="independent numeric reference versus actual platform")
    p.add_argument("--out",required=True);p.add_argument("--revision")
    p=sub.add_parser("prompt",help="export the identical public synthetic question set")
    p.add_argument("--out",required=True)
    p=sub.add_parser("capture",help="preserve a real ChatGPT/Claude interface response")
    p.add_argument("--provider",choices=["chatgpt","claude"],required=True);p.add_argument("--model",required=True);p.add_argument("--trial",type=int,required=True)
    p.add_argument("--input",required=True);p.add_argument("--out",required=True);p.add_argument("--attest-exact-prompt",action="store_true");p.add_argument("--settings",default="operator conditions not reported")
    p=sub.add_parser("collect",help="optional paid API trial; no calls without explicit opt-in")
    p.add_argument("--provider",choices=["openai-api","anthropic-api"],required=True);p.add_argument("--model",required=True);p.add_argument("--trial",type=int,required=True);p.add_argument("--allow-external",action="store_true");p.add_argument("--out",required=True)
    p=sub.add_parser("score",help="score a recorded single trial against independent oracle")
    p.add_argument("--input",required=True);p.add_argument("--out",required=True)
    p=sub.add_parser("compare",help="paired trial comparison")
    p.add_argument("--left",nargs="+",required=True);p.add_argument("--right",nargs="+",required=True);p.add_argument("--out",required=True)
    p=sub.add_parser("challenge",help="fail if even acknowledged precision failures remain")
    p.add_argument("--out",required=True);p.add_argument("--revision")
    ns=ap.parse_args()
    try:
        if ns.cmd in ("validate","challenge"):
            r=validation(new_dir(ns.out),ns.revision);print(r["case_counts"],"known failed fields:",len(r["known_failures"]),"unexpected:",len(r["unexpected"]),"unexpected passes:",len(r["unexpected_passes"]))
            return 1 if r["unexpected"] or r["unexpected_passes"] or (ns.cmd=="challenge" and r["known_failures"]) else 0
        if ns.cmd=="prompt":
            p=new_file(ns.out);data=prompt().encode();p.write_bytes(data);print("SHA-256:",digest(data));return 0
        if ns.cmd=="capture":
            if not ns.attest_exact_prompt:raise ValueError("manual capture requires operator attestation of the exact prompt")
            p=new_file(ns.out);raw=Path(ns.input).read_bytes()
            if len(raw)>MAX_INPUT:raise ValueError("response too large")
            r=capture(ns.provider,ns.model,ns.trial,raw.decode("utf-8"),mode="manual",settings={"operator_report":ns.settings})
            write_json(p,r);print("Captured",r["raw_response_sha256"]);return 0
        if ns.cmd=="collect":
            p=new_file(ns.out);r=collect_api(ns.provider,ns.model,ns.trial,ns.allow_external)
            write_json(p,r);print("Recorded provider trial:",r["transport"]);return 0 if r["transport"]=="completed" else 2
        if ns.cmd=="score":
            p=new_file(ns.out);r=evaluate_trial(read_json(ns.input));write_json(p,r);print(r["matched_fields"],"/",r["total_fields"],"correct fields");return 0
        if ns.cmd=="compare":
            r=compare_trials([read_json(x) for x in ns.left],[read_json(x) for x in ns.right],new_dir(ns.out));print(r["left"],r["right"]);return 0
    except (ValueError,OSError,KeyError,TypeError) as e:print("Laboratory error:",e,file=sys.stderr);return 2
    return 2

if __name__=="__main__":raise SystemExit(main())
