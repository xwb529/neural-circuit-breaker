#!/usr/bin/env python3
"""Dependency-free 3→6→1 neural network, trained only on synthetic scenarios.
No external model/API/key; every publish executes actual nonlinear inference.
"""
import hashlib,json,math,random,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
MODEL=ROOT/'model'/'weights.json'
def sigmoid(x):return 1/(1+math.exp(-max(-40,min(40,x))))
def forward(m,x):
 h=[math.tanh(sum(w*v for w,v in zip(row,x))+b) for row,b in zip(m['w1'],m['b1'])]
 return h,sigmoid(sum(w*v for w,v in zip(m['w2'],h))+m['b2'])
def train():
 r=random.Random(5318007);n=6
 m={'w1':[[r.uniform(-.5,.5) for _ in range(3)]for _ in range(n)],'b1':[0.0]*n,'w2':[r.uniform(-.5,.5)for _ in range(n)],'b2':0.0}
 data=[]
 for _ in range(1200):
  x=[r.random()for _ in range(3)];y=sigmoid(12*(.5*x[0]+.3*x[1]+.2*x[2]-.5));data.append((x,y))
 for epoch in range(120):
  r.shuffle(data)
  for x,y in data:
   h,p=forward(m,x);g=p-y;old=m['w2'][:];lr=.035
   for i in range(n):
    d=g*old[i]*(1-h[i]*h[i]);m['w2'][i]-=lr*g*h[i];m['b1'][i]-=lr*d
    for j in range(3):m['w1'][i][j]-=lr*d*x[j]
   m['b2']-=lr*g
 m.update({'architecture':'3-6-1 tanh/sigmoid','features':['drawdown_normalized','volatility_normalized','outflow_normalized'],'training':'1200 synthetic samples, 120 SGD epochs, seed 5318007; NOT market validated'})
 MODEL.parent.mkdir(exist_ok=True);MODEL.write_text(json.dumps(m,indent=2)+'\n')
 print(json.dumps({'trained':True,'sha256':hashlib.sha256(MODEL.read_bytes()).hexdigest(),'low':forward(m,[.05,.08,.05])[1],'high':forward(m,[.95,.92,.90])[1]}))
def infer(x):
 if len(x)!=3 or any(not math.isfinite(v) or v<0 or v>1 for v in x):raise ValueError('three normalized finite features in [0,1] required')
 m=json.loads(MODEL.read_text());_,p=forward(m,x)
 print(json.dumps({'features':x,'riskBps':round(p*10000),'modelId':'0x'+hashlib.sha256(MODEL.read_bytes()).hexdigest(),'inputHash':'0x'+hashlib.sha256(json.dumps(x,separators=(',',':')).encode()).hexdigest(),'probability':p}))
if __name__=='__main__':
 if len(sys.argv)>1 and sys.argv[1]=='train':train()
 else:infer([float(v)for v in sys.argv[1:]])
