"""DÜZ KANAL v4 – bütün vidalar içeriden. Her parça = dikdörtgen levha - düz çizgi takım hareketleri - delikler. İşlenen yüz HER parçada dolabın iç yüzü."""
import os, math, numpy as np, manifold3d as m3
from dataclasses import dataclass, field
@dataclass
class P:
    W: float=600; D: float=560; H: float=720; t: float=18.0     # t = ÖLÇÜLEN levha kalınlığı
    sd: float=3.0; cl: float=0.3; b: float=9.0                   # yan paneldeki yuva: derinlik, genişlik payı, dışında kalan dudak
    nub: tuple=(10.,22.); nc: float=8.0; nx: float=3.1            # yuvanın önde bittiği yer (iki uçta farklı: ters takılmaz); ön köşe çentiği = nub+nc boy, nx en
    T: float=10.0                                                # ana freze Ø10
    aS: float=16.0; aE: float=51.0; d1: float=8.2                # vida başı kanalı: kenardan başlangıç, bitiş, derinlik
    w2: float=4.0; d2: float=11.0                                # vida gövdesi kanalı: Ø4 freze, derinlik
    vd: float=4.0; vL: float=30.0; vh: float=8.0                 # 4x30 havşa başlı sunta vidası (boy baş dahil)
    pd: float=3.0; pdep: float=11.0                              # yan paneldeki pilot: çap, yuva tabanından derinlik
    ustd: bool=False; dx: float=100.; dz: float=75.             # üst (duvar) dolabı mı; duvar deliklerinin arkalık kenarından uzaklığı
    vy: tuple=(45.,480.); vz: tuple=(90.,630.)              # vida yerleri: alt/üst panelde (önden), arkalıkta (alttan)
    @property
    def xc(s): return s.t-s.sd                                   # yatay panelin yan panele dayandığı düzlem
    @property
    def U(s): return s.W-2*s.xc
    @property
    def L(s): return s.D-s.b-s.t-.3                              # yatay panel derinliği
    @property
    def pz(s): return s.b+s.t-s.w0-.8                            # pilotun yan panel kenarından uzaklığı: vida ekseninin tuttuğu yer
    @property
    def wh(s): return s.d1-s.vh/2                                # vida ekseni derinliği: başta
    @property
    def w0(s): return s.d2-s.vd/2-.2                                # vida ekseni derinliği: kenarda
    @property
    def ab(s): return s.aS+2.9                                   # sıkılmış vida başının üst yüzü (kenardan)
    @property
    def th(s): return math.atan((s.w0-s.wh)/s.ab)                # iki düz tabanın verdiği eğim
@dataclass
class Part:
    name:str; X:float; Y:float; t:float
    cuts:list=field(default_factory=list)    # (ad, takım Ø, (x0,y0),(x1,y1), derinlik)  -> düz çizgi
    holes:list=field(default_factory=list)   # (ad,x,y,Ø,derinlik)
    marks:list=field(default_factory=list)
    def blank(s): return m3.Manifold.cube((s.X,s.Y,s.t))
    def solid(s):
        m=s.blank()
        for _,T,a,b,d in s.cuts: m-=m3.CrossSection([capsule(a,b,T/2)]).extrude(d+1).translate((0,0,s.t-d))
        for _,x,y,D,d in s.holes: m-=m3.Manifold.cylinder(d+2 if d>=s.t else d+1,D/2,D/2,40).translate((x,y,-1 if d>=s.t else s.t-d))
        return m
def capsule(a,b,r,n=20):
    a=np.array(a,float); b=np.array(b,float); f=math.atan2(*(b-a)[::-1])
    return np.array([b+r*np.array([math.cos(f+q),math.sin(f+q)]) for q in np.linspace(-math.pi/2,math.pi/2,n)]+[a+r*np.array([math.cos(f+q),math.sin(f+q)]) for q in np.linspace(math.pi/2,1.5*math.pi,n)])
def side(p):
    """işlenen yüz = iç yüz; x=Y (0 ön), y=Z. Üç kenara paralel 3 mm derin yuva, dışında b mm dudak: 8 düz çizgi"""
    s=Part('Yan panel',p.D,p.H,p.t); r=p.T/2; w=p.t+p.cl; b=p.b
    for c in (b+r,b+w-r):
        s.cuts+=[('Alt yuva',p.T,(p.nub[0]+r,c),(p.D-b-r,c),p.sd),('Üst yuva',p.T,(p.nub[1]+r,p.H-c),(p.D-b-r,p.H-c),p.sd),('Arka yuva',p.T,(p.D-c,-r-1),(p.D-c,p.H+r+1),p.sd)]
    s.cuts+=[('Yuva ucu',p.T,(p.nub[0]+r,b+r),(p.nub[0]+r,b+w-r),p.sd),('Yuva ucu',p.T,(p.nub[1]+r,p.H-b-r),(p.nub[1]+r,p.H-b-w+r),p.sd)]   # uçta sivri diş kalmasın
    for y in p.vy: s.holes+=[('Pilot',y,p.pz,p.pd,p.sd+p.pdep),('Pilot',y,p.H-p.pz,p.pd,p.sd+p.pdep)]
    for z in p.vz: s.holes.append(('Pilot',p.D-p.pz,z,p.pd,p.sd+p.pdep))
    return s
def cep(p,U,v):
    """bir vida yeri = iki düz kanal (sol ve sağ kenar)"""
    r=p.T/2; o=[]
    for f in (lambda a:a, lambda a:U-a):
        o+=[('Baş kanalı',p.T,(f(p.aS+r),v),(f(p.aE-r),v),p.d1),('Gövde kanalı',p.w2,(f(-p.w2),v),(f(p.aS+3),v),p.d2)]
    return o
def horiz(p,top=False):
    """işlenen yüz = dolabın İÇ yüzü; x=X, y=Y"""
    L=p.L; h=Part('Üst panel' if top else 'Alt panel',p.U,L,p.t); r=p.T/2
    for x,nb in ((p.nx-r,p.nub[0]),(p.U-p.nx+r,p.nub[1])): h.cuts.append(('Ön köşe çentiği',p.T,(x,-r-1),(x,nb+p.nc-r),p.t+1))
    for v in p.vy: h.cuts+=cep(p,p.U,v)
    if top and not p.ustd:
        for x in (45,p.U-45):                                    # vida başı gömülür: 4x30 vida 9 mm boşluğu geçip tezgâha 15 mm girer
            for y in (110,L-110): h.holes+=[('Tezgâh vidası yuvası',x,y,10.,12.),('Tezgâh deliği',x,y,4.5,p.t)]
    return h
def back(p):
    """işlenen yüz = iç yüz; x=X, y=Z"""
    b=Part('Arkalık',p.U,p.H,p.t)
    for z in p.vz: b.cuts+=cep(p,p.U,z)
    if p.ustd: b.holes=[('Duvar deliği',x,z,10.,p.t) for x in (p.dx,p.U-p.dx) for z in (p.dz,p.H-p.dz)]
    return b
def screw(p):
    """z=0 uç, +z baş; havşa 90°"""
    c=m3.Manifold.cylinder; r=p.vd/2; R=p.vh/2; k=R-r
    return c(4,.3,r,40)+c(p.vL-4-k-.5,r,r,40).translate((0,0,4))+c(k,r,R,40).translate((0,0,p.vL-k-.5))+c(.5,R,R,40).translate((0,0,p.vL-.5))
def T(R,t): return np.hstack([np.array(R,float),np.array(t,float).reshape(3,1)])
def placement(p):
    W,D,H,t,b=p.W,p.D,p.H,p.t,p.b; M={}
    M['yan_L']=T([[0,0,1],[1,0,0],[0,1,0]],[0,0,0]); M['yan_R']=T([[0,0,-1],[1,0,0],[0,-1,0]],[W,0,H])
    M['alt']=T([[1,0,0],[0,1,0],[0,0,1]],[p.xc,.1,b]); M['ust']=T([[-1,0,0],[0,1,0],[0,0,-1]],[W-p.xc,.1,H-b])   # vida paneli dudağa çeker
    M['arka']=T([[1,0,0],[0,0,-1],[0,1,0]],[p.xc,D-b,0])
    # vida: panel yerelinde kenardan a, iç yüzden w ; eksen kenara doğru derinleşir
    c,s=math.cos(p.th),math.sin(p.th)
    def scr(hostM,U,v,flip):
        # yerel: başın üst yüzü (a=ab, w=wh) ; eksen (+z = başa doğru) = (+a, -w)
        ax=np.array([c if not flip else -c,0,s]); head=np.array([p.ab if not flip else U-p.ab,v,t-p.wh]); tip=head-ax*p.vL
        yv=np.array([0,1.,0]); xv=np.cross(yv,ax); R=np.c_[xv,yv,ax]; return np.c_[hostM[:,:3]@R,hostM[:,:3]@tip+hostM[:,3]]
    for h,vs in (('alt',p.vy),('ust',p.vy),('arka',p.vz)):
        for i,v in enumerate(vs):
            for f in (0,1):
                m=scr(M[h],p.U,v,f); S='L' if m[0,3]<W/2 else 'R'; M[f'vida_{h}_{i}{S}']=m
    return M
def solids(p): return {'yan':side(p).solid(),'alt':horiz(p).solid(),'ust':horiz(p,True).solid(),'arka':back(p).solid(),'vida':screw(p)}
def build(p):
    S=solids(p); return {n:S[n.split('_')[0]].transform(m) for n,m in placement(p).items()}
def auto(W=600,D=560,H=720,t=18.,**k):
    L=D-9-t; vy=(45.,float(round(L-53.))) if L<=650 else (45.,round(L/2),float(round(L-53.))); n=2 if H<=800 else 3
    return P(W=W,D=D,H=H,t=t,vy=vy,vz=tuple(np.linspace(90,H-90,n)),**k)
def ustdolap(W=600,D=320,H=720,t=18.,**k):
    """duvar dolabı: alt ve üst panel aynı parça; arkada kenar başına 3 vida (900 mm üstünde 4)"""
    n=3 if H<=900 else 4; k.setdefault('vz',tuple(map(float,np.linspace(90,H-90,n)))); return P(W=W,D=D,H=H,t=t,vy=(45.,float(round(D-9-t-53.))),ustd=True,**k)
UST=os.environ.get('DOLAP')=='ust'; CIK=os.environ.get('CIK') or ('cikti_ust_dolap' if UST else 'cikti')
def aktif(): return ustdolap() if UST else P()
_yay=lambda cx,cy,r,a,b,n=14,ry=None:[(cx+r*math.cos(math.radians(a+(b-a)*i/n)),cy+(ry or r)*math.sin(math.radians(a+(b-a)*i/n))) for i in range(n+1)]
HARF={'Ö':[[(0,0),(.6,0),(.6,1),(0,1),(0,0)],[(.15,1.25),(.21,1.25)],[(.39,1.25),(.45,1.25)]],'N':[[(0,0),(0,1),(.6,0),(.6,1)]],'A':[[(0,0),(.3,1),(.6,0)],[(.12,.4),(.48,.4)]],'K':[[(0,0),(0,1)],[(.6,1),(0,.45),(.6,0)]],'L':[[(0,1),(0,0),(.5,0)]],'R':[[(0,0),(0,1),(.6,1),(.6,.5),(0,.5)],[(.25,.5),(.6,0)]],
 'S':[[(.6,1),(0,1),(0,.5),(.6,.5),(.6,0),(0,0)]],'T':[[(0,1),(.7,1)],[(.35,1),(.35,0)]],'Ü':[[(0,1),(0,0),(.6,0),(.6,1)],[(.15,1.25),(.21,1.25)],[(.39,1.25),(.45,1.25)]]}
def yaz(t,x,y,h):
    o=[];u=0.
    for c in t: w=max(q[0] for L in HARF[c] for q in L); o+=[[(q[0]+u,q[1]) for q in L] for L in HARF[c]]; u+=w+.32
    u-=.32; return [[(x+h*(q[0]-u/2),y+h*(q[1]-.5)) for q in L] for L in o]
if __name__=='__main__':
    p=aktif(); print('eğim',round(math.degrees(p.th),1),'panel U',p.U,'vida ucu x',round(placement(p)['vida_alt_0L'][0,3],2),'uç z',round(placement(p)['vida_alt_0L'][2,3],2))
    for n,g in build(p).items(): 
        if 'vida' not in n or n.endswith('0L'): print(n,[round(x,2) for x in g.bounding_box()],round(g.volume()/1e3,1))
