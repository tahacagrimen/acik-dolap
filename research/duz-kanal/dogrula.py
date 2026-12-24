"""v3 geometri denetimi: statik, montaj hareketi, tornavida, CNC, yanlış montaj, tolerans, ölçüler"""
import sys, json, itertools; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from kk import *
vol=lambda a,b:(a^b).volume()
def U(L):
    o=m3.Manifold()
    for a in L:o+=a
    return o
def side_of(n): return n[-1]
def static(p,g):
    bad={}
    for a,b in itertools.combinations(g,2):
        v=[n for n in (a,b) if 'vida' in n]
        if v and (a if v[0]==b else b)=='yan_'+side_of(v[0]): continue      # diş tutunması
        w=vol(g[a],g[b])
        if w>1e-3: bad[a+'|'+b]=round(w,3)
    return bad
def motion(p,g,step=.25):
    """1. yan yerde; arkalık, alt, üst 3 mm'lik yuvaya dik iner; kutu ters çevrilip 2. yana aynı yönde oturur"""
    r={}; X=np.arange(40,-1e-9,-step); run=lambda m,f,s:round(max(vol(m.translate((s*x,0,0)),f) for x in X),4)
    A=g['yan_L']; r['arkalık iner']=run(g['arka'],A,1); r['alt panel iner']=run(g['alt'],A+g['arka'],1); r['üst panel iner']=run(g['ust'],A+g['arka'],1)
    K=A+g['arka']+g['alt']+g['ust']+U(v for k,v in g.items() if 'vida' in k and k[-1]=='L'); r['kutu ikinci yana oturur']=run(K,g['yan_R'],-1)
    M=placement(p); w=0
    for n,m in M.items():                                  # vida: kendi ekseni boyunca başından içeri
        if 'vida' in n: 
            h=g[n.split('_')[1]]; ax=m[:,2]; w=max(w,max(vol(g[n].translate(tuple(ax*d)),h) for d in np.arange(0,12.1,1.)))
    r['vidalar kanalında ilerler']=round(w,3); return r
def driver(L=100,hr=17,hl=100,sr=3.2): return m3.Manifold.cylinder(L,sr,sr,32)+m3.Manifold.cylinder(hl,hr,hr,48).translate((0,0,L))
def drv(p,g):
    M=placement(p); A=U(g.values()); o={}
    for L in (75,80,90,100,150): o[f'{L} mm uçlu tornavida']=round(max(vol(driver(L).translate((0,0,p.vL+.05)).transform(m),A) for n,m in M.items() if 'vida' in n),2)
    return o
def cnc(p,feed={10:6000.,4:3000.},plunge=1500.):
    R=[]; T=0
    for f in (side(p),side(p),horiz(p),horiz(p,True),back(p)):
        s=f.solid(); und=0; prev=None
        for z in np.arange(.1,f.t,.35):
            c=s.slice(z)
            if prev is not None: und=max(und,(c-prev).area())
            prev=c
        t=0
        for _,D,a,b,d in f.cuts: 
            n=max(1,math.ceil(d/(5 if D==10 else 4.2))); t+=n*math.dist(a,b)/feed[int(D)]*60+n*d/plunge*60+1.2
        t+=len(f.holes)*1.8+sum(math.dist(a,b) for L in f.marks for a,b in zip(L,L[1:]))/feed[4]*60+len(f.marks)*.8; T+=t
        dm=max([d for *_,d in f.cuts if d<f.t]); R.append(dict(parca=f.name,olcu=(round(f.X,1),round(f.Y,1)),duz_cizgi=len(f.cuts),delik=len(f.holes),egri=0,alttan_kesik_mm2=round(und,4),en_ince_taban=round(f.t-max(dm,max([d for *_,d in f.holes if d<f.t]+[0])),2),sure_s=round(t)))
    return R,round(T/60,1)
def yanlis(p,g):
    o={}; S=solids(p); M=placement(p); L=p.L; F=g['yan_L']+g['yan_R']+g['arka']; b_=p.b; W,H,D,t=p.W,p.H,p.D,p.t; X=W-p.xc; N=g['yan_L']+g['yan_R']+g['alt']+g['ust']; R=lambda r,o:np.c_[np.array(r,float),o]
    q=lambda m,X=F:round(vol(m,X),1)
    o['alt ile üst yer değişti']=q(S['ust'].transform(M['alt'])); o['yan panel sağ/sol']='aynı parça'
    o['yatay panel arkası öne']=q(S['alt'].transform(R([[-1,0,0],[0,-1,0],[0,0,1]],[X,L+.1,b_])))
    o['yatay panel içi dışına (kanallar dışarıda)']=q(S['alt'].transform(R([[-1,0,0],[0,1,0],[0,0,-1]],[X,.1,b_+t]))); o['yatay panel hem ters hem içi dışına']=q(S['alt'].transform(R([[1,0,0],[0,-1,0],[0,0,-1]],[p.xc,L+.1,b_+t])))
    o['arkalık baş aşağı']=q(S['arka'].transform(R([[-1,0,0],[0,0,-1],[0,-1,0]],[X,D-b_,H])),N)
    o['arkalık içi dışına (kanallar dışarıda)']=q(S['arka'].transform(R([[-1,0,0],[0,0,1],[0,1,0]],[X,D-b_-t,0])),N)
    return o
def tol(p,n=400,seed=1):
    """vida ekseni - pilot kaçıklığı, basamak payı, ön hizalama, dış yüze kalan et; kesim ±0.15, konum ±0.15, levha ±0.2, vida boyu ±0.5"""
    r=np.random.default_rng(seed); u=lambda s:r.normal(0,s/2,n).clip(-s,s)
    dt=u(.2); fit=p.cl-dt+u(.1); front=.1+u(.15)-u(.15); xc=p.t-p.sd; tip=xc-(p.vL+u(.5))*math.cos(p.th)+p.ab+u(.15)+dt-u(.1); mis=np.hypot(u(.15)-u(.15),u(.15)-u(.15)+dt*0)
    f=lambda a:dict(ortanca=round(float(np.median(a)),2),min=round(float(a.min()),2),max=round(float(a.max()),2))
    return {'levha yuvaya girme payı mm':f(fit),'yuvaya girmeyen oran %':round(float((fit<0).mean()*100),1),'ön yüz kademe mm':f(front),'vida-pilot kaçıklığı mm':f(mis),'vida ucundan dış yüze kalan mm':f(tip)}
if __name__=='__main__':
    p=aktif(); g=build(p); w=sys.argv[1]; J=lambda x:print(json.dumps(x,ensure_ascii=False,indent=1))
    if w=='statik': print('statik çakışma mm3:',static(p,g)); print('tornavida çakışması mm3:'); J(drv(p,g))
    if w=='hareket': J(motion(p,g))
    if w=='cnc': R,T=cnc(p); [print(x) for x in R]; print('toplam işleme dk (tahmin)',T)
    if w=='yanlis': J(yanlis(p,g))
    if w=='tolerans': J(tol(p))
    if w=='olcu':
        for kw in (dict(W=300),dict(W=400),dict(W=900),dict(D=300),dict(D=350),dict(H=360),dict(H=900),dict(W=900,H=900),dict(H=1000),dict(t=17.),dict(t=18.4)) if UST else (dict(W=300),dict(W=450),dict(W=900),dict(D=320),dict(W=800,H=400),dict(t=18.4),dict(W=600,D=600,H=870)):
            q=(ustdolap if UST else auto)(**kw); h=build(q); print(kw,'statik en çok',max(static(q,h).values(),default=0),'hareket',max(motion(q,h,.5).values()),'tornavida100',drv(q,h)['100 mm uçlu tornavida'],'vida',sum('vida' in k for k in h),flush=True)
    if w=='disyuz':     # dışarıdan görünen yüzlerde iz var mı: her parçanın işlenmeyen yüzü tam dikdörtgen olmalı
        for f in (side(p),horiz(p),horiz(p,True),back(p)):
            a=f.solid().slice(.02).area(); H=[h for h in f.holes if h[4]>=f.t]
            c=m3.CrossSection([[(0,0),(f.X,0),(f.X,f.Y),(0,f.Y)]]); [c:=c-m3.CrossSection([capsule(a_,b_,T_/2)]) for _,T_,a_,b_,d in f.cuts if d>=f.t]
            print(f'{f.name:11s} dış yüzde ön köşe çentiği dışındaki açıklık mm2: {abs(c.area()-a):.2f}  boydan delik: {[(h[0],h[3]) for h in H]}')
    if w=='duvar':      # duvar vidası: içeriden, arkalığa dik; el aleti payı
        A=U(g.values()); f=back(p); o={}
        for nm,r in (('tornavida sapı Ø34',17),('matkap gövdesi Ø90',45)):
            v=0
            for _,x,z,D,_ in f.holes:
                X=p.W-p.xc-x; c=m3.Manifold.cylinder(p.D-p.t-p.b-31,r,r,48).rotate((90,0,0)).translate((X,p.D-p.t-p.b-30,z)); v=max(v,vol(c,A))
            o[nm+' çakışma mm3']=round(v,2)
        o['delikten iç yüze en az mesafe mm']=round(min(z for _,_,z,_,_ in f.holes)-p.t-p.b,1); J(o)
