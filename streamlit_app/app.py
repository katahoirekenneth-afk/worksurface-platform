"""Worksurface on Streamlit: Guide planner, job score and pay, and work pricing.

Run:  pip install -r streamlit_app/requirements.txt
      streamlit run streamlit_app/app.py
Every number comes from calc-core.js and the fingerprint-checked Guide engine (through bridge.mjs).
Advice and calculators only: nothing here moves a task, approves work or pays anyone, and nothing is stored.
"""
from __future__ import annotations

import sys
from pathlib import Path

import streamlit as st

sys.path.insert(0, str(Path(__file__).parent))
import worksurface as W  # noqa: E402

st.set_page_config(page_title="Worksurface", layout="wide")
ugx = lambda n: f"UGX {round(n):,}"  # noqa: E731
pct = lambda x: f"{100 * x:.0f}%"  # noqa: E731


@st.cache_data(show_spinner=False)
def load_templates() -> dict:
    return W.templates()


def show_error(e: Exception) -> None:
    st.error(str(e))


st.title("Worksurface")
st.caption("Rapid Engineering Institute, Kampala · calculators and planning advice · all figures in UGX · sample data is marked as such")

plan_tab, value_tab, price_tab = st.tabs(["Guide planner", "Job score & pay", "Work pricing"])

# ---------------- Guide planner ----------------
with plan_tab:
    try:
        T = load_templates()
    except W.WorksurfaceError as e:
        show_error(e)
        st.stop()
    st.subheader(f"Order of work across departments · Guide v{T['version']}")
    st.write("Plans which department starts which gate first (Input, Process, Output, Exchange). "
             "Trained on simulated boards only; times are samples until a team lead confirms them. "
             "This is advice: only evidence at a gate, or the receiver's acceptance, moves a task.")
    options = {"hotel": "Hotel sample: 8 tasks, 1-hour blocks"} | {t["id"]: f"{t['org']}: {t['title']} (fill the form)" for t in T["templates"]}
    source = st.selectbox("Board to plan", list(options), format_func=options.get, key="board")
    tasks, block_minutes, block_name, minutes_needed = None, None, "hour", None
    if source == "hotel":
        tasks = T["hotel"]
        st.caption("Sample board, not real hotel data.")
    else:
        tpl = next(t for t in T["templates"] if t["id"] == source)
        with st.form(f"form-{source}"):
            st.markdown("**People per department**")
            cols = st.columns(3)
            people = {d: cols[i % 3].number_input(f"People in {d}", min_value=0, step=1, value=0, key=f"p-{source}-{d}") for i, d in enumerate(tpl["departments"])}
            st.markdown("**Work to do**")
            cols = st.columns(3)
            units = {k: cols[i % 3].number_input(label, min_value=0.0, step=1.0, value=0.0, key=f"u-{source}-{k}") for i, (k, label) in enumerate(tpl["units"])}
            hours = st.number_input("Working hours per day", min_value=0.0, max_value=24.0, step=0.5, value=0.0, key=f"h-{source}")
            c1, c2 = st.columns(2)
            confirmed = c1.text_input("Times confirmed by (name)", key=f"tc-{source}")
            checked = c2.text_input("Rules checked by (name)", key=f"rc-{source}")
            st.form_submit_button("Update the form")
        form = {"people": {d: int(v) for d, v in people.items() if v}, "units": {k: v for k, v in units.items() if v},
                "hoursPerDay": hours or None, "timesConfirmedBy": confirmed.strip() or None, "rulesCheckedBy": checked.strip() or None}
        try:
            b = W.build(source, form)
        except W.WorksurfaceError as e:
            show_error(e)
            st.stop()
        if b["missing"]:
            st.warning(f"{len(b['missing'])} item{'s' if len(b['missing']) != 1 else ''} missing before planning: " + ", ".join(m["label"] for m in b["missing"]) + ".")
        else:
            st.success("Nothing missing. Planning is open.")
        for w in b["warnings"]:
            st.info(w)
        with st.expander("Rules this project cites"):
            for r in tpl["rules"]:
                st.markdown(f"- **{T['rules'][r]['ref']}**: {T['rules'][r]['use']}")
        tasks, block_minutes, block_name, minutes_needed = b["tasks"], b["blockMinutes"], "block", b["minutesNeeded"]

    if st.button("Plan this board", type="primary", disabled=not tasks, key="plan-btn"):
        with st.spinner("Planning…"):
            try:
                st.session_state["plan"] = (source, W.plan(tasks, block_minutes, block_name, minutes_needed))
            except W.WorksurfaceError as e:
                st.session_state.pop("plan", None)
                show_error(e)
    result = st.session_state.get("plan")
    if result and result[0] == source and tasks:
        p = result[1]
        if p.get("errors"):
            for e in p["errors"]:
                st.error(e)
        else:
            s = p["summary"]
            st.markdown("#### Start now")
            st.markdown("\n".join(f"- {line}" for line in p["text"]))
            m1, m2, m3, m4 = st.columns(4)
            m1.metric("Plan cost", s["cost"], delta=f"{-100 * s['savingVsRule']:.0f}% vs rule", delta_color="inverse",
                      help="Priority × time blocks while a task is open. Lower is better.")
            m2.metric("Priority rule", s["ruleCost"])
            m3.metric("Engine-reported lower bound", s["atLeast"])
            m4.metric("Engine reports", "proven best" if s["proven"] else "not yet proven")
            st.markdown("#### Full order")
            st.dataframe([{"From": r["from"], "Takes": r["takes"], "Department": r["dept"], "Task and gate": f"{r['title']}, {r['gate'].lower()}"} for r in p["rows"]],
                         hide_index=True, width="stretch")
            if p.get("load"):
                st.markdown("#### Department load")
                st.caption("k = hours needed ÷ hours until the plan finishes. Room = 1 − k.")
                st.dataframe([{"Department": d["dept"], "Hours needed": round(d["hours"], 1), "k": round(d["k"], 2), "Room": pct(d["room"])} for d in p["load"]],
                             hide_index=True, width="stretch")
            st.markdown("#### What if I start another task first?")
            titles = {t["id"]: t["title"] for t in tasks}
            pick = st.selectbox("Task", list(titles), format_func=titles.get, key="whatif-task")
            if st.button("Check", key="whatif-btn"):
                try:
                    r = W.what_if(tasks, pick)
                    if r.get("errors"):
                        st.error(" ".join(r["errors"]))
                    elif not r["allowed"]:
                        st.warning(f"Not possible now. {r['reason']}")
                    elif r["extra"] == 0:
                        st.success("No extra waiting found. Go ahead.")
                    else:
                        st.info(f"Allowed, but it adds about {max(1, round(100 * r['extra'] / r['bestCost']))}% more priority-weighted waiting.")
                except W.WorksurfaceError as e:
                    show_error(e)

# ---------------- Job score & pay ----------------
with value_tab:
    st.subheader("Job score")
    st.write("Judges the job, never the worker's pay. Sample values: the delivery example from the Work value & payroll design.")
    c = st.columns(4)
    job = {
        "expectedQuantity": c[0].number_input("Expected quantity", min_value=0.0, value=25.0, key="j-exp"),
        "claimedQuantity": c[1].number_input("Claimed quantity", min_value=0.0, value=20.0, key="j-claim"),
        "provenQuantity": c[2].number_input("Proven quantity", min_value=0.0, value=18.0, key="j-proven"),
        "hours": c[3].number_input("Hours", min_value=0.0, value=4.0, key="j-hours"),
    }
    c = st.columns(4)
    job["revenue"] = c[0].number_input("Revenue (UGX)", min_value=0.0, value=200000.0, step=1000.0, key="j-rev")
    job["operationsCost"] = c[1].number_input("Operations cost (UGX)", min_value=0.0, value=120000.0, step=1000.0, key="j-cost")
    bench = {"gainRatio": c[2].number_input("Benchmark gain ratio", min_value=0.0, value=0.6, key="b-gain"),
             "throughput": c[3].number_input("Benchmark throughput per hour", min_value=0.0, value=6.0, key="b-thr")}
    try:
        r = W.calc("scoreJob", job, bench)
        m = st.columns(6)
        m[0].metric("Job score", r["label"])
        m[1].metric("Gain ratio (α ÷ operations cost)", f"{r['gainRatio']:.2f}")
        m[2].metric("Throughput per hour", f"{r['throughput']:.1f}")
        m[3].metric("Unit cost", ugx(r["unitCost"]))
        m[4].metric("Evidence gap", pct(r["evidenceGap"]))
        m[5].metric("Estimate gap", pct(r["estimateGap"]), help="Planning error, shown separately and not scored.")
    except W.WorksurfaceError as e:
        show_error(e)

    st.subheader("Pay and sweat equity")
    st.write("Gross pay uses the rate agreed before work. Equity points are an internal record until a signed legal agreement says otherwise.")
    c = st.columns(4)
    mode = c[0].selectbox("Pay mode", ["hourly", "piece"], key="e-mode")
    entry = {"payMode": mode,
             "approvedHours": c[1].number_input("Approved hours", min_value=0.0, value=40.0, key="e-hours"),
             "approvedUnits": c[2].number_input("Approved units (piece rate)", min_value=0.0, value=0.0, key="e-units"),
             "agreedRate": c[3].number_input("Agreed rate (UGX per hour or unit)", min_value=0.0, value=20000.0, step=500.0, key="e-agreed")}
    c = st.columns(5)
    entry["marketRate"] = c[0].number_input("Market rate (UGX per hour)", min_value=0.0, value=20000.0, step=500.0, key="e-market")
    entry["difficulty"] = c[1].number_input("Difficulty (0.8–1.5)", min_value=0.0, max_value=1.5, value=1.2, step=0.1, key="e-diff")
    entry["quality"] = c[2].number_input("Quality (0–1)", min_value=0.0, max_value=1.0, value=1.0, step=0.05, key="e-qual")
    entry["cashPaid"] = c[3].number_input("Cash paid (UGX)", min_value=0.0, value=300000.0, step=1000.0, key="e-cash")
    risk = c[4].number_input("Risk multiplier", min_value=1.0, value=2.0, step=0.5, key="e-risk")
    try:
        r = W.calc("calculatePay", entry, risk)
        m = st.columns(3)
        m[0].metric("Gross pay", ugx(r["grossPay"]))
        m[1].metric("Work value (WVU, UGX)", ugx(r["workValue"]))
        m[2].metric("Equity points", f"{r['equityPoints']:,}")
        if r["needsWageReview"]:
            st.warning("Cash paid is below agreed pay. Review before export: unpaid wages do not become equity.")
    except W.WorksurfaceError as e:
        show_error(e)

# ---------------- Work pricing ----------------
with price_tab:
    st.subheader("Price a piece of work")
    st.write("Hours from a learning curve, valued at the skill level's rate and adjusted for experience and location, then the cost stack and margin. "
             "WVU here is a time unit (skill-level-1 hours at this location), not the payroll WVU in UGX. Sample rates; set your own.")
    c = st.columns(4)
    t1 = c[0].number_input("Hours for the first unit", min_value=0.0, value=1.0, step=0.1, key="p-t1")
    qty = c[1].number_input("Units", min_value=0.0, value=50.0, step=1.0, key="p-qty")
    lr = c[2].slider("Learning rate %", 50, 100, 90, key="p-lr")
    loc = c[3].selectbox("Location", [1.0, 0.9, 0.8, 1.25], format_func={1.0: "Capital city (1.00)", 0.9: "Other town (0.90)", 0.8: "Rural (0.80)", 1.25: "Remote or hardship post (1.25)"}.get, key="p-loc")
    c = st.columns(4)
    rate = c[0].number_input("Rate for this skill level (UGX per hour)", min_value=0.0, value=12000.0, step=500.0, key="p-rate")
    rate1 = c[1].number_input("Skill level 1 rate (UGX per hour)", min_value=0.0, value=3000.0, step=500.0, key="p-rate1")
    exp = c[2].number_input("Years of experience", min_value=0.0, value=2.0, step=1.0, key="p-exp")
    gap = c[3].number_input("Education gap (levels below required)", min_value=0.0, value=0.0, step=1.0, key="p-gap")
    with st.expander("Cost stack (%)"):
        c = st.columns(7)
        cfg = {k: c[i].number_input(label, min_value=0.0, value=v, key=f"p-{k}") for i, (k, label, v) in enumerate(
            [("soc", "Social costs", 10.0), ("oh", "Overhead", 15.0), ("ct", "Contingency", 10.0), ("fxs", "FX share", 20.0),
             ("fee", "FX fee", 2.0), ("vol", "FX volatility", 8.0), ("mg", "Margin", 20.0)])}
    try:
        f = W.calc("skillFactor", exp, gap)
        b = W.calc("learningExponent", lr)
        hours = W.calc("learningHours", t1, b, qty)
        principal = W.calc("principal", hours, rate, f["c"], loc)
        wvu = W.calc("workValueUnits", principal, rate1, loc)
        s = W.calc("priceStack", principal, f["sup"], cfg)
        m = st.columns(5)
        m[0].metric("Hours", f"{hours:,.1f}")
        m[1].metric("Skill factor c", f"{f['c']:.3f}")
        m[2].metric("Principal P", ugx(principal))
        m[3].metric("WVU (skill-1 hours)", f"{wvu:,.1f}")
        m[4].metric("Price", ugx(s["price"]))
        st.dataframe([{"Line": k, "UGX": round(s[key])} for k, key in [("Social costs", "soc"), ("Supervision", "supC"), ("Overhead", "oh"), ("Cost", "cost"),
                      ("Contingency", "ctg"), ("Currency buffer", "fxb"), ("Budget", "budget"), ("Margin", "mg"), ("Price", "price")]],
                     hide_index=True, width="stretch")
    except W.WorksurfaceError as e:
        show_error(e)

st.divider()
st.caption("Worksurface · MIT License (see LICENSE and NOTICE.md). O*NET content CC BY 4.0. Guide method follows DeepCubeA (Agostinelli et al., 2019).")
