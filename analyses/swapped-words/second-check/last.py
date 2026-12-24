import pandas as pd,numpy as np
D='scratch/twe/'
m=pd.read_pickle(D+'check/m.pkl');rng=np.random.default_rng(3)
# do "high" readers also do well on plainly wrong; half-split stability of being at/above typical median
T=pd.read_csv(D+'t.csv');t=T[(T.RT>=200)&(T.Condition=='transposed')]
o=[]
for _ in range(300):
  h=rng.random(len(t))<.5;A=t[h].groupby('subject').Correct.mean();B=t[~h].groupby('subject').Correct.mean()
  r=[]
  for p in['Parallel','Center','Progressive']:
    k=m[m.p==p].index;ty=m[(m.p==p)&(m.g==-1)].index;dy=m[(m.p==p)&(m.g==1)].index
    a=A[dy]>=A[ty].median();b=B[dy]>=B[ty].median();r.append([b[a].mean(),b[~a].mean()])
  o.append(r)
print('high in half 2 given high / not high in half 1',np.mean(o,0).round(2))
# at/above on swapped AND plainly wrong AND good
for p in['Parallel','Center','Progressive']:
  ty=m[(m.p==p)&(m.g==-1)];dy=m[(m.p==p)&(m.g==1)]
  print(p,'overlap: dys above typ 10th pct',(dy.transposed>=ty.transposed.quantile(.1)).mean().round(2))
# whole display sd by d' and 'cost'; age>36
i=pd.read_csv(D+'i.csv',encoding='utf-8-sig');print('age>36',(i.age>36).sum(),i.groupby('group').dyslexia.unique())
q=m[m.p=='Parallel'];print(q[q.transposed>.95][['g','transposed','control','baseline']])
