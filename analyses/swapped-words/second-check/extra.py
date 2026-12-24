import re,pandas as pd,numpy as np
pd.set_option('display.width',250)
D='scratch/twe/'
src=open(D+'check/mine.py').read().split('mean=lambda x:x.mean(-1)')[0];exec(src)
for lab,t in(('>=200',T[T.RT>=200]),('all',T)): h=halves(t);print(lab);print(h.round(2).to_string());print(h.groupby(level=1).mean().round(3).to_string())
# is steadiness carried by fast/careless people? drop people with >20% fast or good-sentence score <=.8
q=T.assign(f=T.RT<200).groupby('subject').f.mean();s=scores(T[T.RT>=200]);print('people with good<=.85',(s.baseline<=.85).groupby([s.p,s.g]).sum())
# whole display sd: trimmed, leave out top/bottom, MAD/IQR, permutation, logit
x=s[s.p=='Parallel'];a=np.sort(x[x.g==1].transposed.values);b=np.sort(x[x.g==-1].transposed.values);print('dys sorted',a.round(2));print('typ sorted',b.round(2))
iqr=lambda v:np.subtract(*np.percentile(v,[75,25]));print('IQR',iqr(a),iqr(b))
def ratio(a,b):
  A=a[rng.integers(0,len(a),(10000,len(a)))].std(1,ddof=1)/b[rng.integers(0,len(b),(10000,len(b)))].std(1,ddof=1);return a.std(ddof=1)/b.std(ddof=1),np.quantile(A,[.025,.975])
for k in(0,1,2,3,5): print('drop k each end',k,ratio(a[k:len(a)-k],b[k:len(b)-k]))
la=np.sort(x[x.g==1]['lt'].values);lb=np.sort(x[x.g==-1]['lt'].values);print('probit ratio',ratio(la,lb))
for p in P: w=s[s.p==p];print(p,'ratio',ratio(w[w.g==1].transposed.values,w[w.g==-1].transposed.values))
# plain chance noise
print('chance sd at .66, 56 trials',(.66*.34/56)**.5)
# table 3 by experiment
print(I.groupby(['Experiment','group'])[['ART','TRT','BPVS','TOWRE','TOWRE_P','TIWRE','PE','Memoryfordigits','NWR','RLN','PR','GSRT','Raven','spelling']].mean().round(2).to_string())
v=T.pivot(index='subject',columns='item',values='Correct');print('same vectors',v[v.duplicated(keep=False)].mean(1))
print('one condition or two per item, per display',T.groupby(['item']).Condition.nunique().loc[110:116].to_dict())
# list membership
m=T[T.triplet.notna()].assign(o=lambda d:(d.Condition=='transposed')).pivot(index='subject',columns='triplet',values='o').astype(int);u=m.astype(str).agg(''.join,axis=1);g=T.groupby('subject')[['presentation','group']].first();print('lists',pd.crosstab([g.presentation,g.group],pd.factorize(u)[0]))
g['l']=pd.factorize(u)[0];g['tr']=s.transposed;print(g.groupby(['presentation','group','l']).tr.mean())
t=T[T.RT>=200];l=t[t.triplet.notna()];c=l.pivot_table(index='triplet',columns=['Condition','group'],values='Correct');print(c.describe().round(2));print(c.corr().round(2));print('worst items',c['transposed'].mean(1).sort_values().head(6))
r=[(abs(I.reset_index().set_index('subject')[k].groupby(I.group).max())) .to_dict() for k in('ARHQ','TIWRE','TOWRE_P')];print(r)
print('TPE mismatch by group',(I.TPE!=I.ART+I.TRT).groupby([I.Experiment,I.group]).sum(),(I.TPE-I.ART-I.TRT)[lambda x:x!=0].describe())
