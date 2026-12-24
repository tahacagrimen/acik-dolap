"""Rijit panel + tek yönlü temas + vida yayları. Vida üstü açık kanalda yatar: panel dışa doğru giderse vida onu TUTMAZ, yükü yalnız yan paneldeki dudak alır. Sürtünme ve ön germe yok sayıldı (güvenli taraf). Ölçüm değil, hesap."""
import sys, json; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from kk import *
RHO=730.; KB=30.*25; KA=1800.; KL=900.                      # N/mm: temas noktası; vida eksenel (yalnız çekme); vida yanal
C0=np.array([300,280,360.])
def eck(L,D=4.,G=.73,K=41.1): return K*D**.5*(L-D/3)**1.25*G*G
def contacts(p,h=12.):
    """yan panel yuvası ile düz panellerin dikdörtgen temasları (n: a parçasının itildiği yön, boşluk d)"""
    C=[]; W,D,H,t,xc=p.W,p.D,p.H,p.t,p.xc; e=p.b; cl=p.cl; G=lambda a,b:np.linspace(a,b,max(2,int((b-a)/h)))
    for S,sx,x0 in (('yan_L',1,xc),('yan_R',-1,W-xc)):
        xm=x0+sx*p.sd/2
        for n,zo,zi,dz,y0 in (('alt',e,t+e,1,p.nub[0] if sx==1 else p.nub[1]),('ust',H-e,H-t-e,-1,p.nub[1] if sx==1 else p.nub[0])):
            for y in G(y0+p.nc+3,p.L-3):
                for f in (.15,.85): C.append((n,S,np.array([x0,y,zo+(zi-zo)*f]),np.array([sx,0,0.]),0))      # alın - yuva tabanı
                C.append((n,S,np.array([xm,y,zi]),np.array([0,0,-dz*1.]),cl))                                  # iç yüz - iç omuz (0,3 mm boşluk)
                C.append((n,S,np.array([xm,y,zo]),np.array([0,0,dz*1.]),0))                                    # dış yüz - dudak
        for z in G(3,H-3):
            for f in (.15,.85): C.append(('arka',S,np.array([x0,D-e-t*f,z]),np.array([sx,0,0.]),0))
            C.append(('arka',S,np.array([xm,D-t-e,z]),np.array([0,1.,0]),cl)); C.append(('arka',S,np.array([xm,D-e,z]),np.array([0,-1.,0]),0))
    for n,z in (('alt',(e,t+e)),('ust',(H-t-e,H-e))):
        for x in G(xc+3,W-xc-3):
            for q in z: C.append((n,'arka',np.array([x,p.L+.1,q]),np.array([0,-1.,0]),.2))
    return C
class M:
    def __init__(s,p,drop=()):
        s.p=p; s.n=['yan_L','yan_R','alt','ust','arka']; s.ix={k:i for i,k in enumerate(s.n)}; s.C=contacts(p); s.J=np.array([s.row(a,b,P0,n) for a,b,P0,n,_ in s.C]); s.b=np.array([c[4] for c in s.C]); s.V=[]
        PM=placement(p)
        for k,m in PM.items():
            if 'vida' not in k or k in drop: continue
            h=k.split('_')[1]; S='yan_'+k[-1]; ax=m[:,2]; q=m[:,3]+ax*(p.vL-p.ab/math.cos(p.th))      # birleşim düzlemindeki nokta
            ic=m[:,0]*np.sign(m[:,0]@PM[h][:,2]); s.V.append((k,s.row(h,S,q,ax),s.row(h,S,q,m[:,1]),s.row(h,S,q,ic)))      # eksen; kenar boyunca (iki yön); içe doğru (tek yön: kanal tabanı)
        s.A=np.array([v[1] for v in s.V]); s.L=np.array([v[2] for v in s.V]); s.N=np.array([v[3] for v in s.V]); s.m=len(s.V)
    def row(s,a,b,P0,n):
        r=np.zeros(30); j=np.r_[n,np.cross(P0-C0,n)]; r[6*s.ix[a]:6*s.ix[a]+6]=j; r[6*s.ix[b]:6*s.ix[b]+6]=-j; return r
    def solve(s,loads,fixed='alt'):
        f=np.zeros(30)
        for k,P0,F in loads: f[6*s.ix[k]:6*s.ix[k]+6]+=np.r_[F,np.cross(np.array(P0)-C0,F)]
        fr=np.setdiff1d(np.arange(30),np.arange(6*s.ix[fixed],6*s.ix[fixed]+6)); J=-s.J[:,fr]; A=np.r_[s.A,s.N][:,fr]; L=s.L[:,fr]; KV=np.r_[np.full(s.m,KA),np.full(s.m,KL)]
        # J u > 0: temas kapanır (a, b'ye itilir) ; A u > 0: vida uzar (panel başa karşı ayrılır)
        K0=KL*L.T@L+np.diag(np.tile([.05]*3+[500.]*3,5)[fr]); u=np.zeros(len(fr)); ff=f[fr]
        E=lambda u:.5*KB*(np.maximum(J@u-s.b,0)**2).sum()+.5*(KV*np.maximum(A@u,0)**2).sum()+.5*u@K0@u-ff@u
        for it in range(200):
            q=J@u-s.b; a=q>0; v=A@u; c=v>0; g=KB*J[a].T@q[a]+A[c].T@(KV[c]*v[c])+K0@u-ff
            if abs(g*np.tile([1,1,1,.01,.01,.01],5)[fr]).max()<1e-4: break
            Hs=KB*J[a].T@J[a]+(A[c].T*KV[c])@A[c]+K0; d=-np.linalg.solve(Hs,g); t=1.; e0=E(u)
            while E(u+t*d)>e0+1e-4*t*g@d and t>1e-9: t/=2
            u=u+t*d
        U=np.zeros(30); U[fr]=u; ax=KA*np.maximum(s.A@U,0); la=KL*np.hypot(s.L@U,np.maximum(s.N@U,0)); s.tem=KB*np.maximum(-s.J@U-s.b,0); return U,ax,la,it
    def disp(s,U,k,P0): i=6*s.ix[k]; return U[i:i+3]+np.cross(U[i+3:i+6],np.array(P0)-C0)
def dudak(m,h=12.):
    """dudak kökünde en büyük kesme gerilmesi (MPa): temas kuvveti / (temas aralığı x dudak eni); komşu üç temasın ortalaması"""
    p=m.p; o={}
    for (a,S,q,n,_),f in zip(m.C,m.tem):
        if S=='arka' or abs(n[0])>.5: continue
        dis=(a=='arka' and n[1]<0) or (a=='alt' and n[2]>0) or (a=='ust' and n[2]<0)
        if dis: o.setdefault((a,S),[]).append(f)
    w={k:np.convolve(v,np.ones(3)/3,'valid').max() for k,v in o.items()}; k=max(w,key=w.get); return w[k]/(h*p.b),k,sum(o[k])
def loads(p):
    W,D,H=p.W,p.D,p.H; w=.5*RHO*9.81e-9*D*H*p.t
    return {'yanal 300 N (üstten)':([('ust',(W/2,D/2,H),(300,0,0))],'alt',('ust',(W/2,0,H))),'yanal 600 N (üstten)':([('ust',(W/2,D/2,H),(600,0,0))],'alt',('ust',(W/2,0,H))),
     'ön üst köşeden dışa 400 N':([('yan_R',(W,0,H-20),(400,0,0))],'alt',('yan_R',(W,0,H-20))),'ön kenar ortasından dışa 400 N':([('yan_R',(W,0,H/2),(400,0,0))],'alt',('yan_R',(W,0,H/2))),
     'yanlara 1500 N düşey, ayak altta':([('yan_L',(9,D/2,H),(0,0,-750)),('yan_R',(W-9,D/2,H),(0,0,-750))],'alt',('ust',(W/2,0,H))),
     'alt panele 800 N, yanlardan taşınır':([('alt',(W/2,D/2,27),(0,0,-800))],'arka',('alt',(W/2,0,18))),'üst panele öne 300 N':([('ust',(W/2,0,H-18),(0,-300,0))],'alt',('ust',(W/2,0,H)))}
if __name__=='__main__':
    o={}
    for nm,vz in (('arkada 2+2 (12 vida)',(90.,630.)),('arkada 3+3 (14 vida)',(90.,360.,630.)),('arkada 4+4 (16 vida)',(90.,270.,450.,630.))):
        p=P(vz=vz); m=M(p); print('==',nm)
        for k,(F,fx,q) in loads(p).items():
            U,ax,la,it=m.solve(F,fx); i=ax.argmax(); j=la.argmax(); t_,dk,_=dudak(m); print(f'  {k:38s} dudak {t_:.2f} MPa ({dk[0]}) vida çekme {ax[i]:5.0f} N ({m.V[i][0]:13s}) yanal {la[j]:5.0f} N ({m.V[j][0]:13s}) yer değiştirme {np.round(m.disp(U,*q),2)} it{it}')
    p=aktif(); emb=p.xc-placement(p)['vida_alt_0L'][0,3]; r=p.vh/2; h=p.w2/2; Ah=2*(r*r*math.acos(h/r)-h*math.sqrt(r*r-h*h))
    print('diş boyu mm',round(emb/math.cos(p.th),1),'| yüzeyden vida çekme (formül) N',round(eck(emb/math.cos(p.th))),'| başın bastığı alan mm2',round(Ah,1),'| 25/30/35 MPa için baş ezilmesi N',[round(Ah*s) for s in (25,30,35)],'| kütle kg',round(sum(v.volume() for k,v in build(p).items() if 'vida' not in k)*RHO*1e-9,1))
    print('== 12 vidadan biri eksik (en kötü)')
    for k,(F,fx,q) in list(loads(p).items())[:6]:
        w=[]
        for d in [n for n in placement(p) if 'vida' in n]:
            m=M(p,(d,)); U,ax,la,_=m.solve(F,fx); w.append((ax.max(),la.max(),np.linalg.norm(m.disp(U,*q)),d))
        print(f'  {k:38s} en çok çekme {max(w)[0]:.0f} N, yanal {max(x[1] for x in w):.0f} N, yer değiştirme {max(x[2] for x in w):.2f} mm (eksik: {max(w)[3]})')
