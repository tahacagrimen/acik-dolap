"""Duvar dolabı: arkalık duvara sabit, bütün yük arkalık-yan panel vidalarından geçer."""
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from mekanik import *; from dataclasses import replace
g_=9.81
def yuk(p,kg,raf=.6):
    """eşya: %40 alt panelde, %60 raflarla yan panellerde; dolap öz ağırlığı dahil"""
    W,D,H=p.W,p.D,p.H; y=(D-p.t)/2; w=RHO*g_*1e-9; Q=kg*g_
    return [('yan_L',(9,D/2,H/2),(0,0,-w*D*H*p.t)),('yan_R',(W-9,D/2,H/2),(0,0,-w*D*H*p.t)),('alt',(W/2,y,9),(0,0,-w*p.U*p.L*p.t)),('ust',(W/2,y,H-9),(0,0,-w*p.U*p.L*p.t)),
      ('alt',(W/2,y,p.b+p.t),(0,0,-Q*(1-raf))),('yan_L',(18,y,H/2),(0,0,-Q*raf/2)),('yan_R',(W-18,y,H/2),(0,0,-Q*raf/2))]
def duvar(p,F):
    """4 duvar vidası: kesme eşit paylaşılır; devrilme alt kenardan, çekme üst iki vidada"""
    V=-sum(f[2] for _,_,f in F); Mx=sum(-f[2]*(p.D-q[1])-f[1]*q[2]*(1) for _,q,f in F); ka=RHO*g_*1e-9*p.U*p.H*p.t; V+=ka; Mx+=ka*(p.b+p.t/2)
    return V,V/4,Mx/(p.H-p.dz)/2
if __name__=='__main__':
    for ad,p in {'600x320x720':ustdolap(),'900x320x720':ustdolap(W=900),'600x320x900':ustdolap(H=900),'900x320x900':ustdolap(W=900,H=900)}.items():
        W,H=p.W,p.H; print('==',ad,'arkada',len(p.vz),'+',len(p.vz),'| boş ağırlık kg',round(sum(v.volume() for k,v in build(p).items() if 'vida' not in k)*RHO*1e-9,1))
        L={'50 kg eşya':yuk(p,50),'100 kg eşya':yuk(p,100),'60 kg + alt ön kenara 400 N asılma':yuk(p,60)+[('alt',(W/2,0,p.b+9),(0,0,-400))],'60 kg + açık kapak (sol ön kenar 150 N, 45 Nm)':yuk(p,60)+[('yan_L',(9,0,H-90),(-90,0,-75)),('yan_L',(9,0,90),(90,0,-75))]}
        for nm,F in L.items():
            m=M(p); U,ax,la,it=m.solve(F,'arka'); i=ax.argmax(); j=la.argmax(); V,s1,t1=duvar(p,F)
            t_,dk,_=dudak(m); sb=s1*p.b/2/(math.pi*4.4**3/32); print(f'  {nm:48s} dudak {t_:.2f} MPa ({dk[0]}) duvar vidası eğilme {sb:.0f} MPa çekme {ax[i]:4.0f} ({m.V[i][0]:13s}) yanal {la[j]:4.0f} ({m.V[j][0]:13s}) ön kenar {m.disp(U,"alt",(W/2,0,18))[2]:.2f} mm | duvar: toplam {V:5.0f} N, vida başına kesme {s1:4.0f}, üst vidada çekme {t1:4.0f}')
        r=[]
        for d in [k for k in placement(p) if 'vida' in k]:
            U,ax,la,_=M(p,(d,)).solve(yuk(p,100),'arka'); r.append((round(la.max()),round(ax.max()),d))
        print('  100 kg, bir vida eksik, en kötü (yanal, çekme):',max(r))
