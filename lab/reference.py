"""Independent mathematical oracle. Python stdlib only; no platform code imported."""
from decimal import Decimal, localcontext
from fractions import Fraction
from math import comb, factorial

PREC = 120
D = Decimal
ZERO, ONE = D(0), D(1)
PI = None

def decimal(x):
    if isinstance(x, bool) or x is None:
        raise ValueError("not a number")
    v = D(str(x))
    if not v.is_finite():
        raise ValueError("non-finite number")
    return v

def atan_series(x):
    term = x
    total = x
    k = 1
    while True:
        term *= -x*x
        delta = term / (2*k+1)
        if abs(delta) < D("1e-125"):
            return total + delta
        total += delta
        k += 1

def pi():
    # Machin identity, independent of JS Math.PI.
    return 16*atan_series(ONE/5)-4*atan_series(ONE/239)

def sincos(x):
    # Inputs are modest angles (<= pi); alternating Taylor expansions.
    x2 = x*x
    st, ct = x, ONE
    s, c = st, ct
    n = 1
    while True:
        st *= -x2 / ((2*n)*(2*n+1))
        ct *= -x2 / ((2*n-1)*(2*n))
        s += st
        c += ct
        if max(abs(st),abs(ct)) < D("1e-125"):
            return s,c
        n += 1

def sinh(x):
    e=x.exp()
    return (e-ONE/e)/2

def cosh(x):
    e=x.exp()
    return (e+ONE/e)/2

def coth(x):
    return cosh(x)/sinh(x)

def tanh(x):
    return sinh(x)/cosh(x)

def asinh(x):
    return (x+(x*x+1).sqrt()).ln()

def ledger(p):
    """Positive real branch matching the declared platform envelope.
    The independent endpoint formula uses expm1-equivalent differences at high precision.
    """
    try:
        z,b,n=decimal(p["z0"]),decimal(p["beta"]),p["N"]
        if not isinstance(n,int) or isinstance(n,bool) or not (0<=n<=2000 and z>=D("1e-6") and b>=D("1e-6") and z+n*b<=100):
            return {"available":False}
    except (ValueError,ArithmeticError,KeyError,TypeError):
        return {"available":False}
    # Direct finite sums, from definitions rather than platform outputs.
    sb=sinh(b)
    ps=os=ZERO
    for i in range(n):
        u=z+i*b
        v=u+b
        ps+=sb/(sinh(u)*sinh(v))
        os+=sb/(cosh(u)*cosh(v))
    # Stable closed forms: exp(-2z) representation.
    # coth(a)-coth(b) = 2(q_a-q_b)/((1-q_a)(1-q_b)).
    # tanh(b)-tanh(a) = 2(q_a-q_b)/((1+q_a)(1+q_b)).
    q0=(-2*z).exp()
    q1=(-2*(z+n*b)).exp()
    cp=2*(q0-q1)/((1-q0)*(1-q1))
    co=2*(q0-q1)/((1+q0)*(1+q1))
    return {"available":True,"process_sum":ps,"outcome_sum":os,"process_closed":cp,"outcome_closed":co,
            "conversion":co/cp if cp else None,"contraction":(-2*b).exp()}

def zeta3():
    # Apéry's alternating identity; next omitted term bounds truncation.
    return D(5)/2*sum((D((-1)**(k-1))/(D(k)**3*comb(2*k,k)) for k in range(1,201)),ZERO)

def zeta_m1(n, limit=1024):
    # Direct summation (independent of platform Euler–Maclaurin approximation).
    # Tail bound <= limit^(1-n)/(n-1). For n=5, ~2.28e-13 absolute.
    return sum((D(k)**(-n) for k in range(2,limit+1)),ZERO)

def gamma_positive(x,p):
    # Shift x to x+40 then evaluate log Gamma using Stirling's asymptotic expansion.
    # Next omitted term bounds error on positive real line; precision is conservative.
    y=x+40
    coeff=[(1,12),(1,-360),(1,1260),(1,-1680),(1,1188),(691,-360360),(1,156),(3617,-122400)]
    loggamma=(y-D("0.5"))*y.ln()-y+(2*p).ln()/2
    for j,(a,b) in enumerate(coeff,1):
        loggamma+=D(a)/b/y**(2*j-1)
    loggamma-=sum(((x+i).ln() for i in range(40)),ZERO)
    return loggamma.exp()

def polygamma5(x,n=4096):
    # Series 5! times sum (k+x)^(-6). The positive tail lies between integrals.
    lo=D(factorial(5))*sum(((x+k)**-6 for k in range(n)),ZERO)
    low_tail=D(24)/(x+n)**5
    high_tail=D(24)/(x+n-1)**5
    return lo+(low_tail+high_tail)/2, (high_tail-low_tail)/2

def constants(_):
    p=pi(); z2=p*p/6; z3=zeta3();z8=p**8/9450
    l=D(7).sqrt()/3
    psi,err=polygamma5(l)
    return {"zeta2":z2,"zeta3":z3,"zeta8":z8,"xi_kkt":z3/z2,"xi_reciprocal":z2/z3,
            "lambda":l,"sech_lambda":ONE/cosh(l),"gamma_1_minus_lambda":gamma_positive(1-l,p),
            "polygamma5_lambda":psi,"polygamma5_error_bound":err,"co_psi":z3/z8,"E0":l*z3/z8}

def phase(p):
    # Real principal logs only, theta in (0,pi/2).
    P=pi(); theta=P*decimal(p["theta_over_pi"])
    if not 0<theta<P/2:
        return {"available":False}
    s,c=sincos(theta)
    sec=ONE/c
    J=sec.ln()
    kJ=P/6
    si,co=sincos(P*kJ)
    return {"available":True,"sec":sec,"J":J,"J_total":ZERO if decimal(p["theta_over_pi"])==D("0.25") else J+s.ln(),"ln_tan":ZERO if decimal(p["theta_over_pi"])==D("0.25") else (s/c).ln(),"phase_real":co,"phase_imag":si}

def rotation(p):
    N=p["N"];theta=pi()/N
    # exp(iNtheta) and exp(i2Ntheta) are -1/+1 exactly by definition.
    return {"theta":theta,"after_N_real":D(-1),"after_N_imag":ZERO,
            "after_2N_real":ONE,"after_2N_imag":ZERO,"same_as_real_beta":False}

def ladder(p):
    sigma2,target=decimal(p["sigma2"]),decimal(p["target"])
    if sigma2<0 or target<=0:return {"available":False}
    P=pi()
    rows=[]
    for n in range(5,106):
        cycle=(n-1)//15+1;th=P*(n-5)/100;w=ZERO if n==105 else D(8-cycle)/7
        _,c=sincos(th);c=ZERO if n==55 else c;dev=sigma2*w*c
        rows.append({"step":n,"cycle":cycle,"theta":th,"omega":w,"zeta_m1":zeta_m1(n),"dev":dev})
    k=(asinh(ONE/target)-sum((r["dev"] for r in rows),ZERO))/sum((r["zeta_m1"] for r in rows),ZERO)
    x=beta=ZERO
    for r in rows:
        inc=k*r["zeta_m1"]+r["dev"];x+=inc;beta+=abs(inc)
        if not D("1e-12")<x<=300:return {"available":False}
        idx=(r["step"]-1)%15
        # Exact endpoint/midpoint circular singularities, given the stage assignments.
        pole=(4<=idx<10 and r["step"]==55) or (idx>=10 and r["step"] in (5,105))
        r.update(inc=inc,xi=x,beta=beta,csch=ONE/sinh(x),pole=pole)
    for i,r in enumerate(rows):
        r["beta_frac"]=r["beta"]/beta
        r["efficiency"]=r["xi"]/r["beta"]
        r["laplacian_DminusA"]=(r["xi"]-rows[1]["xi"] if i==0 else r["xi"]-rows[-2]["xi"] if i==len(rows)-1 else 2*r["xi"]-rows[i-1]["xi"]-rows[i+1]["xi"])
        r["perception_gap"]=ZERO if r["step"]==105 else r["csch"]-target
    return {"available":True,"rows":rows,"row_count":len(rows),"first_step":5,"last_step":105,
            "xi105":rows[-1]["xi"],"csch105":rows[-1]["csch"],"k":k,
            "pole_count":sum(r["pole"] for r in rows),"lap105":rows[-1]["laplacian_DminusA"]}

def dispersion(p):
    values=p["counts"]
    if not p["equal_exposure"] or len(values)<3 or any(not isinstance(x,int) or isinstance(x,bool) or x<0 for x in values):
        return {"available":False}
    mean=Fraction(sum(values),len(values))
    if not mean:return {"available":False}
    chi=sum(((Fraction(x)-mean)**2/mean for x in values),Fraction())
    return {"available":True,"mean":mean,"chi2":chi,"df":len(values)-1,"dispersion":chi/(len(values)-1)}

def event_days(p):
    complete=[];incomplete=0
    for day in p["days"]:
        if day["covered"]:complete.append((day["P"],day["O"]))
        else:incomplete+=1
    return complete,incomplete

def gauges(p):
    rows,inc=event_days(p);P=sum(x[0] for x in rows) if rows else None;O=sum(x[1] for x in rows) if rows else None
    L=ledger(p["ledger"]);K=decimal(p["K"]) if p["K"] is not None else None
    model=L["available"] and bool(L["process_sum"]) and bool(L["outcome_sum"]) and K is not None and D("1e-6")<=K<=D("1e9")
    EP=K*L["process_sum"] if model else None;EO=K*L["outcome_sum"] if model else None
    zp=(D(P)-EP)/EP.sqrt() if P is not None and EP else None
    zo=(D(O)-EO)/EO.sqrt() if O is not None and EO else None
    dp=dispersion({"counts":[x[0] for x in rows],"equal_exposure":p["equal_exposure"]})
    do=dispersion({"counts":[x[1] for x in rows],"equal_exposure":p["equal_exposure"]})
    return {"days":len(rows),"incomplete":inc,"P":P,"O":O,"EP":EP,"EO":EO,"zP":zp,"zO":zo,
            "conversion":D(O)/P if P else None,"expected":EO/EP if model else None,
            "DP":dp.get("dispersion"),"DO":do.get("dispersion")}

def network(p):
    kinds=["work","rework","handoff","delay","output"]
    F=[[0]*7 for _ in range(7)]
    shape=lambda:[[[0]*5 for _ in range(7)] for _ in range(7)]
    L,G,B,M=shape(),shape(),shape(),shape()
    total=timed=0
    for e in p["events"]:
        if e["kind"]=="coverage":continue
        i,j,k=e["from"],e["to"],kinds.index(e["kind"])
        L[i][j][k]+=1;total+=1
        if e["minutes"] is not None:
            h=Fraction(e["minutes"],60);M[i][j][k]+=1;timed+=1;G[i][j][k]+=h
            if e["kind"] in ("rework","delay"):B[i][j][k]+=h
        if e["kind"]=="handoff":F[i][j]+=1
    outbound=[sum(r) for r in F];incoming=[sum(F[i][j] for i in range(7)) for j in range(7)]
    transfers=sum(outbound);backward=sum(F[i][j] for i in range(7) for j in range(i))
    return {"F":F,"L":L,"G":G,"B":B,"measured":M,"incoming":incoming,"out":outbound,
            "balance":[a-b for a,b in zip(incoming,outbound)],"transfers":transfers,"backward":backward,"rho_back":Fraction(backward,transfers) if transfers else None,
            "total":total,"timed":timed,"F01":F[0][1],"L01_handoff":L[0][1][2],"G01_handoff":G[0][1][2],"B11_delay":B[1][1][3],"B11_rework":B[1][1][1]}

def closure(p):
    t=p["task"];s=t["stage"]
    stage=s if type(s) is int and 0<=s<=6 else 0
    low=max(5,15*stage+1);high=15*(stage+1)
    try:
        target,done=decimal(t["target"]),decimal(t["done"]);full=target>0 and done>=target
        prog=max(ZERO,min(ONE,done/target)) if target>0 else ZERO
    except (ValueError,ArithmeticError):full=False;prog=ZERO
    cleared=isinstance(t["missing"],list) and not t["missing"]
    finished=t["status"]=="Done" and full and cleared
    return {"step":high if finished else min(high-1,low+int(prog*(high-low))),"closure_ready":bool(finished and s==6)}

FUNCTIONS={"ledger":ledger,"constants":constants,"phase":phase,"rotation":rotation,"ladder":ladder,"dispersion":dispersion,"gauges":gauges,"network":network,"closure":closure}

def evaluate(case):
    with localcontext() as ctx:
        ctx.prec=PREC
        return FUNCTIONS[case["engine"]](case["input"])

def json_value(x):
    """Decimal strings retain scientific-scale values without binary64 rounding."""
    if isinstance(x,Fraction):
        with localcontext() as ctx:
            ctx.prec=PREC
            return str(D(x.numerator)/D(x.denominator))
    if isinstance(x,Decimal):return str(x)
    if isinstance(x,dict):return {k:json_value(v) for k,v in x.items()}
    if isinstance(x,list):return [json_value(v) for v in x]
    return x
