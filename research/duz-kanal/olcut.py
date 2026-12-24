"""Doğrulanmış Python modelini TypeScript motorunun test ölçütü olarak dışa aktarır.
kullanım: python research/duz-kanal/olcut.py > packages/engine/test/olcut.json"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kk import *
def parca(f):
    o=[dict(k='line',tool=T_,a=[round(float(v),4) for v in a],b=[round(float(v),4) for v in b],depth=round(float(min(d,f.t)),4),through=bool(d>=f.t)) for _,T_,a,b,d in f.cuts]
    o+=[dict(k='hole',at=[round(float(x),4),round(float(y),4)],d=D,depth=round(float(min(d,f.t)),4),through=bool(d>=f.t)) for _,x,y,D,d in f.holes]
    return dict(size=[round(float(v),4) for v in (f.X,f.Y,f.t)],ops=o)
def dolap(p): return dict(W=p.W,D=p.D,H=p.H,t=p.t,wall=p.ustd,parts=dict(side=parca(side(p)),bottom=parca(horiz(p)),top=parca(horiz(p,True)),back=parca(back(p))),place={k:[round(float(x),5) for x in m.ravel()] for k,m in placement(p).items()})
print(json.dumps(dict(alt=dolap(P()),alt900=dolap(auto(W=900)),alt870=dolap(auto(D=600,H=870)),ust=dolap(ustdolap()),ust1000=dolap(ustdolap(W=400,D=350,H=1000)),alt184=dolap(auto(t=18.4)))))
