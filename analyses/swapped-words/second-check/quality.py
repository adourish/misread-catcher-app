import pandas as pd, numpy as np
D='scratch/twe/'
t=pd.read_csv(D+'t.csv');i=pd.read_csv(D+'i.csv',encoding='utf-8-sig')
t['cell']=t.presentation.str[:4]+t.group.map({-1:' typ',1:' dys'})
def tab(x,l): print(l);print(x.pivot_table(index='cell',columns='Condition',values='Correct').round(3));print(x[x.Correct==1].pivot_table(index='cell',columns='Condition',values='RT').round(0))
tab(t,'raw')
a=t[t.RT>=200]; tab(a,'>=200')
for lab,g in(('person',['subject']),('person x cond',['subject','Condition'])):
  m=a.groupby(g).RT.transform('median');s=a.groupby(g).RT.transform('std')
  b=a[(a.RT-m).abs()<=2.5*s]; print(lab,b.groupby('presentation').size()); tab(b,lab)
print('counts correct only after trim',b[b.Correct==1].groupby('presentation').size())
print('fast share',t.assign(f=t.RT<200).pivot_table(index='cell',columns='Condition',values='f').round(3))
f=t[t.RT<200];print('acc fast');print(f.pivot_table(index='cell',columns='Condition',values='Correct').round(3))
print('acc by rt band');print(t.assign(b=pd.cut(t.RT,[0,50,100,200,300,500,1000,3000,1e9])).pivot_table(index='b',columns=['presentation','Condition'],values='Correct',observed=False).round(2).to_string())
q=t.assign(f=t.RT<200).groupby('subject').agg(f=('f','mean'),pres=('presentation','first'),g=('group','first'),med=('RT','median'),mx=('RT','max'))
print(q.sort_values('f',ascending=False).head(15)); print('people>20% fast',q[q.f>.2].groupby(['pres','g']).size())
base=a[a.Condition=='baseline'].groupby('subject').Correct.mean(); base0=t[t.Condition=='baseline'].groupby('subject').Correct.mean()
print('baseline <=.8:',(base<=.8).sum(),(base0<=.8).sum(), base.min());q['base']=base;print(q[q.base<=.8].groupby(['pres','g']).size())
acc=a.pivot_table(index='subject',columns='Condition',values='Correct');acc['g']=q.g;acc['p']=q.pres
print(acc.groupby(['p','g']).agg(['min','median','max','std']).round(2).to_string())
print('RT>10s',(t.RT>10000).sum(),'>60s',(t.RT>60000).sum())
# order
print('corr trial, item',t[['Trial_No','item']].corr().iloc[0,1]); print(t.groupby('Condition').Trial_No.mean())
t['blk']=pd.cut(t.Trial_No,4,labels=False);print(t[t.RT>=200].pivot_table(index='blk',columns=['cell','Condition'],values='Correct').round(2).to_string())
seq=t.sort_values(['subject','Trial_No']).groupby('subject').item.apply(tuple);print('unique orders',seq.nunique())
cs=t.sort_values(['subject','item']).groupby('subject').Correct.apply(tuple);print('unique answer vectors',cs.nunique())
R=t.pivot(index='subject',columns='item',values='RT').values
from itertools import combinations
m=[(x+1,y+1,(R[x]==R[y]).sum()) for x,y in combinations(range(len(R)),2) if (R[x]==R[y]).sum()>5];print('shared RTs',m[:10])
# latin sq
print('triplet both cond in a person',t.dropna(subset=['triplet']).groupby(['subject','triplet']).size().max(), t.dropna(subset=['triplet']).groupby('subject').triplet.nunique().min())
ck=t[t.triplet.notna()].groupby(['presentation','triplet','Condition']).size();print(ck.describe())
# people file
num=['ARHQ','ART','TRT','TPE','Raven','BPVS','Memoryfordigits','spelling','PR','PE','NWR','RLN','TOWRE','TOWRE_P','TIWRE','GSRT']
print(i.groupby('group')[num].agg(['mean','std','min','max']).round(2).T.to_string())
print('ids match',set(i.subject)==set(t.subject)); g=i.set_index('subject').group.map({'NT':-1,'PWD':1});print('group agree',(q.g==g).all());print(pd.crosstab(q.pres,i.set_index('subject').Experiment))
print('dups on scores',i.duplicated(num,keep=False).sum(), i.duplicated([c for c in num if c not in('ARHQ',)]+['age'],keep=False).sum())
d=i[i.duplicated([c for c in num if c!='ARHQ'],keep=False)];print(d[['subject','group','Experiment']+num])
A=i[num].values;m=[(i.subject[x],i.subject[y],int((A[x]==A[y]).sum()),i.group[x],i.group[y],i.Experiment[x],i.Experiment[y]) for x,y in combinations(range(len(A)),2) if (A[x]==A[y]).sum()>=10];print('near dup people',len(m),m[:20])
rl=i[i.duplicated('RLN',keep=False)].sort_values('RLN');print('same RLN',len(rl),i.RLN.nunique());print(rl[['subject','RLN','ART','TRT','TOWRE','age','group','Experiment']].head(20))
print('TPE=ART+TRT',(i.TPE==i.ART+i.TRT).mean())
print('dys<=7.68',((i.group=='PWD')&(i.ARHQ<=7.68)).sum(),'typ>',((i.group=='NT')&(i.ARHQ>=7.68)).sum())
print(i.groupby('group').ARHQ.value_counts().unstack(0))
