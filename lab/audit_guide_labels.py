"""Audit the user-supplied v0.3 ZIP with NumPy only; never unpickle weights or execute supplied training code.
Usage: python lab/audit_guide_labels.py /path/to/worksurface-guide-training.zip
Late-state exact enumeration is a limited check, not a proof for all labels.
"""
import numpy as np,zipfile,io,hashlib,functools,json,sys
z=zipfile.ZipFile(sys.argv[1]); allsets=[]
for n in ('lab1.npz','lab2.npz','lab3.npz','lab8.npz'):
 with np.load(io.BytesIO(z.read(n)),allow_pickle=False) as a: allsets.append({k:a[k] for k in a.files})
fields=list(allsets[0]);x={k:np.concatenate([a[k] for a in allsets]) for k in fields};q=x['q'];N=len(q)
def solve_row(i):
 dur=x['dur'][i].tolist(); dept=x['dept'][i].tolist(); w=x['w'][i].tolist(); pred=x['pred'][i].tolist(); step=tuple(x['step'][i].tolist()); rem=tuple(x['rem'][i].tolist()); n=8
 def moves(s,r):
  busy={dept[j][s[j]] for j in range(n) if r[j]>0}
  return [j for j in range(n) if s[j]<4 and r[j]==0 and (pred[j]<0 or s[pred[j]]==4) and dept[j][s[j]] not in busy]+([n] if any(r) else [])
 def act(s,r,j):
  if j<n:
   r=list(r);r[j]=dur[j][s[j]];return s,tuple(r),0
  dt=min(v for v in r if v>0);ss=list(s);rr=list(r)
  for k in range(n):
   if rr[k]>0:
    rr[k]-=dt
    if rr[k]==0:ss[k]+=1
  return tuple(ss),tuple(rr),dt*sum(w[k] for k in range(n) if s[k]<4)
 legal=moves(step,rem);finite=np.flatnonzero(np.isfinite(q[i])).tolist()
 if sorted(legal)!=finite:return False,None
 @functools.lru_cache(None)
 def exact(s,r):
  if all(k==4 for k in s):return 0
  return min(c+exact(ss,rr) for j in moves(s,r) for ss,rr,c in [act(s,r,j)])
 return True, ([(j,c+exact(ss,rr),int(q[i,j])) for j in legal for ss,rr,c in [act(step,rem,j)]] if sum(4-n for n in step)<=7 else None)
# Every legal-action mask (including wait), exact enumeration of first 80 late states.
badm=0;exact_moves=0;exact_states=0;badq=0
for i in range(N):
 ok,results=solve_row(i)
 badm+=not ok
 if results is not None and exact_states<80:
  exact_states+=1;exact_moves+=len(results);badq+=sum(v!=label for _,v,label in results)
# Check exact board/state overlap in original deterministic row-based holdout.
mix=np.random.default_rng(0).permutation(N);hold=N-N//10
def key(i):return b''.join(x[k][i].tobytes() for k in fields if k!='q')
train=set(key(i) for i in mix[:hold]);overlap=sum(key(i) in train for i in mix[hold:])
def board(i):return b''.join(x[k][i].tobytes() for k in ('dur','dept','w','pred'))
trainboards=set(board(i) for i in mix[:hold]);boverlap=sum(board(i) in trainboards for i in mix[hold:])
print(json.dumps(dict(rows=N,finiteQ=int(np.isfinite(q).sum()),legalMaskMismatches=badm,exactLateStates=exact_states,exactMoves=exact_moves,exactLabelMismatches=badq,holdoutRows=N-hold,exactStateOverlap=overlap,boardOverlap=boverlap,weightSHA256=hashlib.sha256(z.read('network_v3.pt')).hexdigest()),indent=2))
