import sys,pandas as pd,numpy as np,jax,jax.numpy as jnp,numpyro,numpyro.distributions as d
numpyro.set_host_device_count(4)
from numpyro.infer import MCMC,NUTS
D='scratch/twe/'
T=pd.read_csv(D+'t.csv');P=['Parallel','Center','Progressive'];keep=sys.argv[1]=='keepall'
if not keep:T=T[T.RT>=200]
C=['baseline','control','transposed']
T['s']=np.where(T.triplet.isna(),T.item+1000,T.triplet).astype(int)
def model(p,g,c,s,y,pg,np_,ns):
  mu=numpyro.sample('mu',d.Normal(0,2).expand([2,3]).to_event(2))
  sd=numpyro.sample('sd',d.HalfNormal(1.5).expand([2,3]).to_event(2))
  L=numpyro.sample('L',d.LKJCholesky(3,2.).expand([2]).to_event(1))
  zp=numpyro.sample('zp',d.Normal().expand([np_,3]).to_event(2))
  u=jnp.einsum('nij,nj->ni',L[pg],zp)*sd[pg]
  si=numpyro.sample('si',d.HalfNormal(1).expand([3]).to_event(1))
  zi=numpyro.sample('zi',d.Normal().expand([ns,3]).to_event(2))
  sg=numpyro.sample('sg',d.HalfNormal(.5).expand([3]).to_event(1))
  zg=numpyro.sample('zg',d.Normal().expand([ns,3]).to_event(2))
  numpyro.sample('y',d.Bernoulli(logits=mu[g,c]+u[p,c]+si[c]*zi[s,c]+sg[c]*zg[s,c]*(g-.5)),obs=y)
def q(x):x=np.asarray(x).ravel();return f'{x.mean():.2f} [{np.quantile(x,.025):.2f},{np.quantile(x,.975):.2f}] P>0={np.mean(x>0):.3f}'
A=[]
for i,p in enumerate(P):
  x=T[T.presentation==p];a,pi=pd.factorize(x.subject);b,_=pd.factorize(x.s);pg=(x.groupby('subject').group.first().loc[pi].values==1).astype(int)
  m=MCMC(NUTS(model,target_accept_prob=.9),num_warmup=700,num_samples=700,num_chains=4,progress_bar=False)
  m.run(jax.random.PRNGKey(i),a,(x.group.values==1).astype(int),x.Condition.map({c:k for k,c in enumerate(C)}).values,b,x.Correct.values,pg,len(pi),b.max()+1)
  r=m.get_samples();from numpyro.diagnostics import summary
  S=summary({k:v for k,v in m.get_samples(group_by_chain=True).items() if k in('mu','sd')});print('\n##',p,'max rhat',max(np.nanmax(v['r_hat']) for v in S.values()),'min ess',min(np.nanmin(v['n_eff']) for v in S.values()),'div',m.get_extra_fields()['diverging'].sum())
  mu=np.array(r['mu']);sd=np.array(r['sd']);L=np.array(r['L']);R=np.einsum('sgij,sgkj->sgik',L,L);A.append((mu,sd,R))
def rep(mu,sd,R):
  gp=mu[:,1]-mu[:,0]
  for k,c in enumerate(C):print(' gap log-odds',c,q(gp[:,k]),'| sd dys',q(sd[:,1,k])[:18],'typ',q(sd[:,0,k])[:18],'log sd ratio',q(np.log(sd[:,1,k]/sd[:,0,k])))
  print(' extra swapped gap',q(gp[:,2]-gp[:,1]),'| mean of both',q((gp[:,2]+gp[:,1])/2))
  for g,n in((0,'typ'),(1,'dys')):
    r=R[:,g];rx=r[:,:2,:2];b=r[:,2,:2];R2=np.einsum('si,sij,sj->s',b,np.linalg.inv(rx),b)
    print(' true corr swapped-plainly wrong',n,q(r[:,1,2]),'swapped-good',q(r[:,0,2]),'share of swapped variance NOT explained by both',q(1-R2),'sd left',q(sd[:,g,2]*np.sqrt(1-R2)))
for p,a in zip(P,A):print(p);rep(*a)
print('JOINED (mean of 3)');rep(*[sum(a[j] for a in A)/3 for j in range(3)])
g=[a[0][:,1]-a[0][:,0] for a in A];print('swapped gap whole vs one-at-a-time',q((g[1]+g[2])[:,2]/2-g[0][:,2]));print('3-way',q(((g[1]+g[2])/2-g[0])[:,2]-((g[1]+g[2])/2-g[0])[:,1]))
