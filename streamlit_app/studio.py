"""Numbered Worksurface Studio panels. Every operational calculation uses the shared bridge."""
from __future__ import annotations

import hashlib
import json
from datetime import date
from math import cos, sin, pi
from xml.sax.saxutils import escape

import pandas as pd
import streamlit as st
import worksurface as W

BASE = "https://katahoirekenneth-afk.github.io/worksurface-platform/"
LOCAL = {"02", "07", "08", "09", "12", "13", "15", "16", "17", "18"}
SECTORS = {"hotel": "Hotel Buffalo — illustrative hotel scenario", "engineering": "Multikonsults — illustrative engineering scenario"}


def call(op, **args):
    return W.call({"op": op, **args})


def digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()


def sector(key):
    return st.selectbox("Scenario", list(SECTORS), format_func=SECTORS.get, key=key)


def frame(page, data):
    st.caption(f"REI-WS-DNS 1.0 · WS-{page['number']} · {page['group']} · {page['state']}")
    st.title(f"{page['number']} · {page['title']}")
    st.write(page["summary"])
    with st.expander("Mission compass · Input → Process → Output", expanded=False):
        st.markdown("**Alpha · H = selected synthetic work item · Omega = reviewed proposal**")
        compass()
        st.write("Frame → Observe → Locate → Discover → Measure → Analyze → Solve → Prepare")
        st.caption("Gate checkpoints 4 / 12 / 16 / 36 / 105 · advisory only; no progression, approval, assignment or certification.")
        st.write(f"**Input:** {page['inputs']}\n\n**Process:** {page['process']}\n\n**Output:** {page['outputs']}")
    st.link_button("Open matching page in the web portal", BASE + page["route"])


def compass():
    labels=["Frame","Observe","Locate","Discover","Measure","Analyze","Solve","Prepare"]
    cx=170; cy=145; radius=96
    parts=['<svg xmlns="http://www.w3.org/2000/svg" width="340" height="290" viewBox="0 0 340 290"><rect width="340" height="290" rx="14" fill="#151f31"/>']
    for i,label in enumerate(labels):
        a=i*pi/4; x=cx+radius*sin(a); y=cy-radius*cos(a)
        parts.append(f'<line x1="{cx}" y1="{cy}" x2="{x}" y2="{y}" stroke="#536580"/><circle cx="{x}" cy="{y}" r="17" fill="#293c57" stroke="#76d9d2"/><text x="{x}" y="{y+4}" font-size="11" text-anchor="middle" fill="#f1f5f9">{i*45}°</text>')
        tx=cx+(radius+24)*sin(a); ty=cy+(radius+24)*cos(a)
        parts.append(f'<text x="{tx}" y="{ty+4}" font-size="11" text-anchor="middle" fill="#f1f5f9">{label}</text>')
    parts.append('<circle cx="170" cy="145" r="26" fill="#76d9d2"/><text x="170" y="151" text-anchor="middle" font-size="18" fill="#101827">H</text></svg>')
    st.image("".join(parts),width=340)


def index():
    st.info("Studio is the precision and planning workspace. Stage captures execution; Theatre coordinates verified outcomes. All Studio previews are synthetic.")
    query = st.text_input("Find a feature or page number", placeholder="e.g. 12, staffing, payroll", key="index-query")
    result = call("rank", query=query, intent="", group="")["rows"]
    for x in result:
        p = x["entry"]
        a, b = st.columns([4, 1])
        a.markdown(f"**{p['number']} · {p['title']}** — {p['summary']}")
        if p["number"] in LOCAL:
            b.button("Open in Studio", key="go-" + p["number"], on_click=lambda n=p["number"]: st.session_state.update(ws_page=n), width="stretch")
        else:
            b.link_button("Web portal", BASE + p["route"], width="stretch")


def staffing():
    s = sector("staff-sector")
    p = call("pilotSamples")["staffing"][s]
    st.caption(f"ASSISTANT PROPOSED MODEL · {p['item']} per {p['unit']} · not a staffing instruction")
    fields = [("open", "Opening backlog"), ("target", "Target backlog"), ("inflow", "Initial net backlog change"),
              ("cycle", f"Cycle ({p['unit']}s)"), ("people", "People on duty"), ("damping", "Damping"),
              ("arrivals", f"Arrivals per {p['unit']}"), ("stdHours", "Standard hours per unit"), ("shift", f"Available hours/person/{p['unit']}")]
    c = st.columns(3)
    for i, (k, label) in enumerate(fields):
        if k == "people":
            p[k] = c[i % 3].number_input(label, 1, 10000, int(p[k]), key=f"staff-{s}-{k}")
        else:
            minval = -10000.0 if k == "inflow" else 0.01 if k in ("cycle", "stdHours", "shift") else 0.0
            maxval = (1.0 if p["unit"] == "hour" else 24.0) if k == "shift" else 10.0 if k == "damping" else 10000.0
            p[k] = c[i % 3].number_input(label, minval, maxval, float(p[k]), key=f"staff-{s}-{k}")
    p["response"] = st.selectbox("Backlog response assumption", ["corrects", "reinforces"])
    r = call("staffing", input=p)
    if not r["valid"]:
        st.warning(r["reason"])
        return
    c = st.columns(3)
    c[0].metric("Forecast peak people", r["peakPeople"])
    c[1].metric("Staffing gap", r["shortage"])
    c[2].metric("Average utilization", f"{r['utilization']:.1%}")
    st.dataframe([{"Units forecast": r["items"], "Standard hours": r["standardHours"], "Available hours": r["availableHours"], f"Peak at ({p['unit']})": r["peakAt"]}], hide_index=True)
    st.caption("Peak approximated over 1,600 intervals; no actual skills, breaks, shift law or hiring decision inferred.")


def pert():
    s = sector("pert-sector")
    sample = call("pilotSamples")["projects"][s]
    st.caption("PERT expected effort = (low + 4 × most likely + high) / 6. Effort in person-hours; duration assumes stated people work in parallel.")
    available = st.number_input("Available people", min_value=1, max_value=100, value=5, step=1, key="pert-capacity")
    table = pd.DataFrame(sample).assign(after=lambda d: d.after.map(lambda a: ", ".join(a)))
    edit = st.data_editor(table, disabled=["id", "name", "space", "after"], hide_index=True, key=f"pert-edit-{s}", width="stretch")
    tasks = edit.to_dict("records")
    for t in tasks:
        t["after"] = [a.strip() for a in t["after"].split(",") if a.strip()]
        if not isinstance(t["people"], (int,float)) or not float(t["people"]).is_integer():
            raise ValueError("People must be a whole number.")
        t["people"] = int(t["people"])
    r = call("project", tasks=tasks, available=available)
    a,b,c = st.columns(3)
    a.metric("Expected effort (person-hours)", f"{r['standardHours']:.1f}")
    b.metric("Precedence finish (hours)", f"{r['finishHours']:.1f}")
    c.metric("Peak concurrent people", r["peakPeople"])
    if r["capacityConflict"]:
        st.warning("Capacity conflict: precedence-only finish is NOT a feasible resource-levelled schedule.")
    rows = [{**x, "critical": "Critical" if x["critical"] else "Noncritical"} for x in r["rows"]]
    st.vega_lite_chart(pd.DataFrame(rows), {"mark":"bar","encoding":{"y":{"field":"name","type":"nominal","sort":None},"x":{"field":"start","type":"quantitative","title":"Hours from start"},"x2":{"field":"end"},"color":{"field":"critical","type":"nominal"},"tooltip":[{"field":k} for k in ["name","start","end","people","slack","critical"]]}}, width="stretch")
    st.dataframe(rows, hide_index=True, width="stretch")


def cycles():
    s = sector("cycle-sector")
    tasks = call("pilotSamples")["projects"][s]
    today = st.date_input("Planning date", date(2026,12,26), key="cycle-date")
    capacity = st.number_input("Team hours per workday", min_value=0.5, max_value=10000.0, value=24.0, key="cycle-cap")
    from datetime import timedelta
    items = [{"id":t["id"],"name":t["name"],"hours":t["likely"],"due":(today+timedelta(days=1+i)).isoformat(),"impact":5-i%4,"blocked":i==2} for i,t in enumerate(tasks)]
    edit = st.data_editor(pd.DataFrame(items), disabled=["id","name"], hide_index=True, key=f"cycle-edit-{s}-{today}", width="stretch")
    r = call("cycle", items=edit.to_dict("records"), today=today.isoformat(), capacity=capacity)
    st.caption(r["holidayBasis"])
    st.subheader("Ready queue")
    st.dataframe(r["ready"], hide_index=True, width="stretch")
    st.subheader("Blocked — not ranked")
    st.dataframe(r["blocked"], hide_index=True, width="stretch")
    st.caption("Combined 5-day capacity; blocked work stays outside the ready queue. Proposal only.")


def intake(private=False):
    st.warning("LAB ONLY. Do not submit real business logs, employee details or guest/client data. No operational records or neural labels are stored.")
    approved = st.session_state.get("intake-approved")
    if approved:
        if st.button("Discard candidate and start a new review", key="intake-new"):
            st.session_state.pop("intake-approved", None)
            st.rerun()
        render_calibration(approved)
        return
    s = sector("intake-sector")
    sample = call("intakeSample", sector=s)["csv"]
    consent = st.checkbox("Use fictional, synthetic records only", key="intake-consent")
    csv = sample
    if private and consent:
        uploaded = st.file_uploader("Optional synthetic CSV only (≤ 200 KB). Convert XLSX to CSV first.", type=["csv"], key=f"upload-{s}")
        if uploaded:
            if uploaded.size > 200000:
                st.error("File exceeds the Studio limit.")
                return
            try:
                csv = uploaded.getvalue().decode("utf-8-sig")
            except UnicodeError:
                st.error("Use UTF-8 CSV.")
                return
    else:
        st.caption("Public mode: built-in synthetic logs only; file upload is disabled.")
    if not consent:
        return
    if csv == sample:
        with st.expander("A · Built-in synthetic source preview"):
            st.code(csv, language=None)
    else:
        st.caption("Custom synthetic file received in session memory; raw content is not displayed.")
    m = call("intakeMap", csv=csv)
    st.subheader("B · Column mapping")
    options = [None] + [i for i,h in enumerate(m["headers"]) if h is not None]
    keys = ["date","task","count","accepted","duration","timedUnits","outcome","cost","entryId"]
    mapping = {}
    signature = digest([s,csv])[:16]
    c = st.columns(3)
    for i,k in enumerate(keys):
        v = m["mapping"]["map"].get(k)
        mapping[k] = c[i%3].selectbox(k, options, index=options.index(v) if v in options else 0, format_func=lambda j: "Not mapped" if j is None else m["headers"][j], key=f"map-{signature}-{k}")
    st.caption(f"{len(m['mapping']['excluded'])} potentially personal-data headers excluded from mapping. Header checks alone do not establish de-identification.")
    opts = {"origin":"SYNTHETIC","sector":s,"map":mapping,
            "dateFormat":st.selectbox("Date format",["ISO","DMY"], key=f"date-{signature}"),
            "durationUnit":st.selectbox("Duration unit",["min","h"], index=int(m["mapping"]["durationUnit"]=="h"), key=f"duration-{signature}"),
            "oneRowOneUnit":st.checkbox("One unit per row if no quantity column"),
            "statusMeansAll":st.checkbox("Status applies to all units in each row"),
            "durationCoversAll":st.checkbox("Duration covers all units if timed quantity absent")}
    c1,c2=st.columns(2)
    opts["from"]=c1.text_input("Period from (ISO, optional)",key=f"from-{signature}")
    opts["to"]=c2.text_input("Period to (ISO, optional)",key=f"to-{signature}")
    token = digest([csv,opts])
    if st.button("Prepare review summary",key="prepare-intake"):
        st.session_state["intake-draft"] = (token,call("intakePrepare",csv=csv,options=opts))
    state=st.session_state.get("intake-draft")
    if not state or state[0]!=token:
        st.session_state.pop("intake-draft",None)
        return
    d=state[1]
    st.subheader("C · Review and approve each group")
    st.write(f"{d['period']['from']} to {d['period']['to']} · {len(d['groups'])} groups · {len(d['problems'])} skipped rows")
    if d["problems"] or d["warnings"]:
        st.dataframe(d["problems"]+d["warnings"],hide_index=True)
    names={x["stepId"]:x["text"] for x in d["steps"]}
    decisions=[]
    for g in d["groups"]:
        with st.expander(g["alias"],expanded=True):
            st.write(g["summary"])
            if g["weak"]:
                st.warning("Weak/ambiguous match; select the correct standard task manually.")
            cand={x["stepId"]:x["score"] for x in g["candidates"]}
            ids=[None]+list(cand)+[i for i in names if i not in cand]
            k=d["draftHash"][:16]+"-"+g["id"]
            decision=st.radio("Review decision",["Undecided","Approve","Reject"],key="decision-"+k,horizontal=True)
            match=st.selectbox("Standard task",ids,format_func=lambda x: "Select exact task" if x is None else (f"{cand[x]:.0%} suggestion · " if x in cand else "")+x+" · "+names[x],key="match-"+k)
            unit=st.text_input("Declared unit (e.g. rooms, drawings)",key="unit-"+k)
            observed=st.multiselect("Complete observed days (confirm explicitly)",d["period"] and pd.date_range(d["period"]["from"],d["period"]["to"]).strftime("%Y-%m-%d").tolist(),key="observed-"+k,help="Entry dates: "+", ".join(g["rowDays"]))
            closed=st.multiselect("Closed days (optional)",pd.date_range(d["period"]["from"],d["period"]["to"]).strftime("%Y-%m-%d").tolist(),key="closed-"+k)
            confirmed=st.checkbox("Checked match, unit, coverage and synthetic origin",key="confirm-"+k)
            decisions.append({"groupId":g["id"],"approved":decision=="Approve","stepId":match,"unit":unit,"observed":observed,"closed":closed,"confirmed":confirmed,"decided":decision!="Undecided"})
    confirm=st.checkbox("Sign off this simulated summary; calibrate only approved groups",key="sign-"+d["draftHash"])
    if st.button("Approve and calibrate",disabled=not confirm or not all(x["decided"] for x in decisions),key="approve-intake"):
        r=call("intakeApprove",csv=csv,options=opts,hash=d["draftHash"],decisions=decisions)
        st.session_state["intake-approved"]=r
        st.session_state.pop("intake-draft",None)
        # The upload and all review widgets are not rendered on the next run.
        # Retain the approved synthetic aggregate, not the draft/raw text.
        st.rerun()


def render_calibration(r):
    st.subheader("D · Approved synthetic calibration and tensor")
    st.dataframe(r["calibrations"],hide_index=True,width="stretch")
    st.caption("λ is a posterior daily rate; frequency is a REI heuristic, not an O*NET rating. Unknown outcomes/timing have explicit denominators.")
    tensor_chart(r["approved"])
    st.code(r["approved"]["approvalHash"])
    st.download_button("Export reviewed synthetic tensor + calibration",json.dumps(r,indent=2),"rei-synthetic-calibration.json","application/json")


def tensor_chart(a):
    axes=a["axes"]
    layer=st.selectbox("Tensor measure",axes["layer"],key="tensor-layer")
    k=axes["layer"].index(layer)
    rows=[{"task":t,"day":d,"value":a["T"][i][j][k],"coverage":a["coverage"][i][j]} for i,t in enumerate(axes["task"]) for j,d in enumerate(axes["day"])]
    st.caption(f"Tensor {len(axes['task'])} × {len(axes['day'])} × {len(axes['layer'])} · gray = unknown/closed, not zero")
    # Layered heatmap: all coverage cells gray, quantitative values only when known.
    st.vega_lite_chart(pd.DataFrame(rows),{"encoding":{"x":{"field":"day","type":"ordinal","title":"Date"},"y":{"field":"task","type":"nominal","title":"Standard task"},"tooltip":[{"field":x} for x in ["task","day","value","coverage"]]},"layer":[{"mark":{"type":"rect","color":"#687387"}},{"transform":[{"filter":"isValid(datum.value)"}],"mark":"rect","encoding":{"color":{"field":"value","type":"quantitative","scale":{"scheme":"viridis"}}}}]},width="stretch")
    st.dataframe(rows,hide_index=True,width="stretch")


def field():
    s=sector("field-sector")
    scope=st.selectbox("Analysis scope",["task","project","team","department","org","objective"],format_func=lambda x:"Organization" if x=="org" else x.title())
    choices=call("fieldChoices",sector=s,scope=scope)["choices"]
    labels=dict(choices)
    selected=st.selectbox("Selected field",list(labels),format_func=labels.get,key=f"field-{s}-{scope}")
    asof=st.date_input("As of",date(2026,12,26),key="field-date")
    r=call("workfield",sector=s,scope=scope,id=selected,asOf=asof.isoformat())
    rows=r["rows"]
    st.caption(f"{r['version']} · SYNTHETIC · no composite employee score or evidence verification.")
    radar(rows)
    st.dataframe([{"Axis":x["label"],"Attainment (%)":x["score"],"Coverage":f"{x['known']}/{x['total']}","Basis":x["basis"],"Source":x["raw"]} for x in rows],hide_index=True,width="stretch")
    st.caption("Group means use equal weights across known task comparisons. Unknown axes are unplotted; no fabricated zeros.")
    approved = st.session_state.get("intake-approved")
    if approved and approved["approved"]["sector"] == s:
        st.subheader("Reviewed historical tensor · same synthetic sector")
        st.caption("Shared session candidate from WS-12. Not used to invent 11D targets or verified evidence.")
        tensor_chart(approved["approved"])


def radar(rows):
    # Static accessible chart; tabular values accompany every axis.
    cx,cy,R=220,210,145
    def point(i,f):
        a=2*pi*i/len(rows)
        return cx+R*f*sin(a),cy-R*f*cos(a)
    def xy(i,f):
        return ",".join(f"{v:.2f}" for v in point(i,f))
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="440" height="420" viewBox="0 0 440 420"><rect width="440" height="420" rx="16" fill="#151f31"/>']
    for f in [.25,.5,.75,1]:
        svg.append('<polygon points="'+" ".join(xy(i,f) for i in range(len(rows)))+'" fill="none" stroke="#536580"/>')
    for i,r in enumerate(rows):
        x,y=point(i,1.15)
        p=xy(i,1).split(",")
        svg.append(f'<line x1="{cx}" y1="{cy}" x2="{p[0]}" y2="{p[1]}" stroke="#536580"/><text x="{x}" y="{y+4}" fill="#e4eefb" font-size="12" text-anchor="middle">{escape(r["label"])}</text>')
        if r["score"] is not None:
            x,y=point(i,r["score"]/100)
            svg.append(f'<circle cx="{x}" cy="{y}" r="5" fill="#7ce5dc"/>')
            j=(i+1)%len(rows)
            if rows[j]["score"] is not None:
                x2,y2=point(j,rows[j]["score"]/100)
                svg.append(f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="#7ce5dc" stroke-width="2"/>')
    svg.append("</svg>")
    st.image("".join(svg),width=440)
    st.caption("Teal = normalized recorded sample; outer ring = 100% declared target.")


def diagnostics():
    r=call("diagnostics")
    m=r["manifest"]
    st.success(f"Guide v{m['version']} · all recorded engine fingerprints matched at runtime.")
    c=st.columns(3)
    for col,label,val in zip(c,["Hotel plan cost","Priority rule cost","Exact training labels created here"],[r["benchmark"]["cost"],r["benchmark"]["ruleCost"],r["exactQLabels"]]):
        col.metric(label,val)
    st.write("**Prior independent audit** — 25/12/2026, supplied synthetic training artifact")
    st.dataframe([{"Check":"Boards","Result":"39,420"},{"Check":"Finite Q labels","Result":"112,629; masks matched"},{"Check":"Exact late-state recursive checks","Result":"70 boards / 187 labels"},{"Check":"Original holdout","Result":"3,942; no identical raw states/boards detected"}],hide_index=True)
    st.caption("Artifact-reported fit/push held-out best-action selection: 93.3–94.0% / 95.8–96.0%. Not independently retrained; template family overlap may remain.")
    st.warning("No live training, no pilot evidence promoted to Q labels. Before adoption: hold out whole template families, compare deterministic exact search and Korf-style admissible benchmarks, then review generalization.")
    st.json(m,expanded=False)
    st.link_button("Open prior audit", "https://github.com/katahoirekenneth-afk/worksurface-platform/blob/main/docs/CONCURRENT_REVIEW_2026-12-25.md")
