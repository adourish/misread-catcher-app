import pandas as pd, numpy as np
from scipy import stats
from sklearn.mixture import GaussianMixture
D='scratch/twe/'
T=pd.read_csv(D+'t.csv');I=pd.read_csv(D+'i.csv',encoding='utf-8-sig').set_index('subject')
rng=np.random.default_rng(11); P=['Parallel','Center','Progressive']; G={-1:'typ',1:'dys'}
z=stats.norm.ppf
def sb(r): return 2*r/(1+r)
def scores(t):
  k=t.pivot_table(index='subject',columns='Condition',values='Correct',aggfunc=['sum','count'])
  s=pd.DataFrame({c:k['sum'][c]/k['count'][c] for c in('baseline','control','transposed')})
  h=lambda c:z((k['sum'][c]+.5)/(k['count'][c]+1))
  s['dp']=h('transposed')+h('baseline'); s['dpc']=h('control')+h('baseline'); s['lt']=h('transposed');s['lc']=h('control');s['fa']=-h('baseline')
  f=t.groupby('subject').first();s['p']=f.presentation;s['g']=f.group;return s
def resid(y,X): X=np.column_stack([np.ones(len(y)),X]); return y-X@np.linalg.lstsq(X,y,rcond=None)[0]
def halves(t,n=500):
  t=t.copy(); t['e']=t.Correct-t.groupby(['presentation','Condition','item']).Correct.transform('mean')
  out={}
  for p in P:
    for g in G:
      x=t[(t.presentation==p)&(t.group==g)]; u={}
      for c in('transposed','baseline','control'):
        y=x[x.Condition==c]; u[c]=(pd.factorize(y.subject,sort=True)[0],y.e.values)
      N=62; r=[]
      full={c:np.bincount(a,e,N)/np.bincount(a,minlength=N) for c,(a,e) in u.items()}
      for _ in range(n):
        h={}
        for c,(a,e) in u.items():
          o=np.lexsort((rng.random(len(a)),a)); st=np.r_[0,np.cumsum(np.bincount(a,minlength=N))[:-1]]
          pos=np.empty(len(a),int);pos[o]=np.arange(len(a))-st[a[o]]; m=pos%2==0
          h[c]=[np.bincount(a[q],e[q],N)/np.bincount(a[q],minlength=N) for q in(m,~m)]
        A,B=h['transposed']; co=lambda a,b:np.corrcoef(a,b)[0,1]
        fa=full['baseline'][:,None]; both=np.column_stack([full['baseline'],full['control']])
        r.append([co(A,B),co(resid(A,fa),resid(B,fa)),co(resid(A,both),resid(B,both)),co(*h['control'])])
      out[p,g]=sb(np.mean(r,0))
  return pd.DataFrame(out,index=['swapped','minus false alarms','minus FA and plainly wrong','plainly wrong']).T
def boot(a,b,f,n=10000):
  A=a[rng.integers(0,len(a),(n,len(a)))];B=b[rng.integers(0,len(b),(n,len(b)))]; d=f(A)-f(B);return d
mean=lambda x:x.mean(-1); sd=lambda x:x.std(-1,ddof=1)
def ci(d,e): return f'{e:.3f} [{np.quantile(d,.025):.3f},{np.quantile(d,.975):.3f}]'
def fz(rs,ns):
  w=np.array(ns)-3;zz=(np.arctanh(rs)*w).sum()/w.sum();se=1/np.sqrt(w.sum());return np.tanh(zz),2*stats.norm.sf(abs(zz)/se),np.tanh(zz-1.96*se),np.tanh(zz+1.96*se)
for lab,t in(('KEEP >=200',T[T.RT>=200]),('ALL ANSWERS',T)):
  print('\n=====',lab); s=scores(t)
  h=halves(t);print(h.round(2));print('joined',h.groupby(level=1).mean().round(2).to_string())
  for c in['transposed','control','baseline','dp','dpc']:
    ds=[];es=[];sds=[];ses=[]
    for p in P:
      a=s[(s.p==p)&(s.g==1)][c].values;b=s[(s.p==p)&(s.g==-1)][c].values
      d=boot(a,b,mean);e=a.mean()-b.mean();q=boot(a,b,sd);eq=a.std(ddof=1)-b.std(ddof=1);ds.append(d);es.append(e);sds.append(q);ses.append(eq)
      print(c,p,'gap',ci(d,e),'t p=%.4f'%stats.ttest_ind(a,b,equal_var=False).pvalue,'| sd %.3f %.3f diff'%(a.std(ddof=1),b.std(ddof=1)),ci(q,eq),'BF p=%.4f'%stats.levene(a,b,center='median').pvalue,'| share above typ median %.2f'%(a>np.median(b)).mean())
    print(c,'JOINED gap',ci(np.mean(ds,0),np.mean(es)),'sd diff',ci(np.mean(sds,0),np.mean(ses)))
  # swapped-specific gap in points
  s['cost']=s.transposed-s.control
  D_=[boot(s[(s.p==p)&(s.g==1)].cost.values,s[(s.p==p)&(s.g==-1)].cost.values,mean) for p in P]
  E_=[s[(s.p==p)&(s.g==1)].cost.mean()-s[(s.p==p)&(s.g==-1)].cost.mean() for p in P]
  print('EXTRA swapped gap over plainly wrong, pts',[ci(d,e) for d,e in zip(D_,E_)],'joined',ci(np.mean(D_,0),np.mean(E_)))
  D_=[boot(s[(s.p==p)&(s.g==1)][['transposed']].values[:,0],s[(s.p==p)&(s.g==-1)].transposed.values,mean) for p in P]
  print('swapped gap: serial minus whole',ci((D_[1]+D_[2])/2-D_[0],((D_[1]+D_[2])/2-D_[0]).mean()))
  print('share above typ median joined',np.mean([(s[(s.p==p)&(s.g==1)].transposed>s[(s.p==p)&(s.g==-1)].transposed.median()).mean() for p in P]))
  M=s.join(I.drop(columns='group'))
  M['RLNr']=-M.RLN
  tests=['TPE','TOWRE','spelling','ART','TRT','TOWRE_P','TIWRE','GSRT','BPVS','Raven','Memoryfordigits','PR','PE','NWR','RLNr','ARHQ','age']
  for g in(-1,1):
    print('correlations',G[g])
    for v in tests:
      o=f'{v:16}'
      for y in('dp','transposed'):
        r=[M[(M.p==p)&(M.g==g)][[v,y]].corr().iloc[0,1] for p in P]; f=fz(r,[62]*3)
        rs=[M[(M.p==p)&(M.g==g)][[v,y]].corr('spearman').iloc[0,1] for p in P]
        o+=f' | {y} r={f[0]:.2f} [{f[2]:.2f},{f[3]:.2f}] p={f[1]:.4f} rank={fz(rs,[62]*3)[0]:.2f} by display '+' '.join(f'{x:.2f}' for x in r)
      # swapped given control & FA
      r=[]
      for p in P:
        q=M[(M.p==p)&(M.g==g)];X=q[['fa','lc']].values;r.append(np.corrcoef(resid(q['lt'].values,X),resid(q[v].values,X))[0,1])
      f=fz(r,[60]*3);o+=f' | specific r={f[0]:.2f} p={f[1]:.4f}'
      print(o)
  # correlation of swapped with control and good
  for g in(-1,1): print('swapped vs plainly wrong / good, by display',G[g],[tuple(M[(M.p==p)&(M.g==g)][['transposed','control','baseline']].corr().iloc[0,1:].round(2)) for p in P])
  # subgroup
  if lab[0]=='K':
    for g in(-1,1):
      for p in P+['joined']:
        q=M[M.g==g]; x=(q[q.p==p]['lt'] if p!='joined' else q['lt']-q.groupby('p')['lt'].transform('mean')).values[:,None]
        b=[GaussianMixture(k,n_init=10,random_state=0).fit(x).bic(x) for k in(1,2,3)];print('mixture BIC',G[g],p,np.round(b,1),'skew %.2f kurt %.2f'%(stats.skew(x[:,0]),stats.kurtosis(x[:,0])))
    M['hi']=0
    for p in P: M.loc[M.p==p,'hi']=(M[M.p==p].transposed>=M[(M.p==p)&(M.g==-1)].transposed.median()).astype(int)
    d=M[M.g==1];print('at or above typical median',d.groupby('p').hi.agg(['sum','mean']))
    res=[]
    for v in tests+['control','baseline','lc','fa']:
      a=d[d.hi==1][v];b=d[d.hi==0][v];pv=stats.ttest_ind(a,b,equal_var=False).pvalue
      res.append((v,a.mean(),b.mean(),M[M.g==-1][v].mean(),(a.mean()-b.mean())/d[v].std(),pv))
    print(pd.DataFrame(res,columns=['what','high dys','other dys','typical','d','p']).sort_values('p').round(4).to_string())
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.model_selection import cross_val_score,RepeatedStratifiedKFold
    m=make_pipeline(StandardScaler(),LogisticRegression(C=.1));print('predict high from tests, AUC',cross_val_score(m,d[tests],d.hi,cv=RepeatedStratifiedKFold(n_splits=10,n_repeats=10,random_state=0),scoring='roc_auc').mean())
    for p in P:
      a=M[(M.p==p)&(M.g==1)].transposed;sdt=a.std()*np.sqrt(h.loc[(p,1),'swapped']);n=lambda sg,d:int(np.ceil(2*((1.96+.8416)*sg/d)**2))
      print('n per group',p,'obs sd %.3f true %.3f'%(a.std(),sdt),{d_:(n(a.std(),d_),n(sdt,d_)) for d_ in(.05,.1)})
    M.to_pickle(D+'check/m.pkl')
  # drop fast people / odd
t=T[T.RT>=200];q=T.assign(f=T.RT<200).groupby('subject').f.mean();s=scores(t)
bad=set(q[q>.2].index)|set(s[s.baseline<=.8].index)
s2=s[~s.index.isin(bad)];print('\nDrop',len(bad),'people',s2.groupby(['p','g']).transposed.agg(['mean','std','count']).round(3))
v=T.pivot(index='subject',columns='item',values='Correct');print('identical answer vectors all-correct?',v[v.duplicated(keep=False)].mean(1))
