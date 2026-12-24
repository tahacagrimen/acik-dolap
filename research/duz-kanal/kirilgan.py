"""Kırılganlık testi: her derinlik kesitinde 'ince' malzeme ara (genişlik < esik). Açma (opening) artığı -> çıkıntı/duvar.
kullanım: kirilgan.py <kk klasörü>"""
import math, sys, importlib.util, numpy as np
from shapely.geometry import Polygon, Point
yol=sys.argv[1]; sp=importlib.util.spec_from_file_location('kk',yol+'/kk.py'); kk=importlib.util.module_from_spec(sp); sys.modules['kk']=kk; sp.loader.exec_module(kk)
p=(kk.aktif() if hasattr(kk,'aktif') else kk.P()); S=kk.solids(p) if hasattr(kk,'solids') else {'yan':kk.side(p).solid(),'alt':kk.horiz(p).solid(),'arka':kk.back(p).solid(),'blok':kk.key(p).solid()}; esik=8.0; r=esik/2
def kesit(m,z):
    g=None
    for q in m.slice(z).to_polygons():
        P=Polygon(q).buffer(0); g=P if g is None else g.symmetric_difference(P)
    return g
for ad,m in S.items():
    if 'vida' in ad: continue
    b=m.bounding_box(); top={}
    for z in np.arange(b[2]+.25,b[5],.5):
        g=kesit(m,z)
        if g is None or g.is_empty: continue
        art=g.difference(g.buffer(-r).buffer(r*1.001,quad_segs=32))
        for a in getattr(art,'geoms',[art]):
            if a.is_empty or a.area<6: continue
            lo,hi=0,r
            for _ in range(12):
                mid=(lo+hi)/2; lo,hi=(mid,hi) if not a.buffer(-mid).is_empty else (lo,mid)
            en=2*lo
            if a.area/max(en,.01)<2: continue
            k=(round(a.centroid.x/4),round(a.centroid.y/4)); q=top.setdefault(k,[0,99,0,a.centroid]); q[0]+=.5; q[1]=min(q[1],en); q[2]=max(q[2],a.area)
    v=[(h/e,e,h,A,c) for h,e,A,c in top.values()]; v.sort(key=lambda x:-x[0])
    print(f'{ad:6s} ince (<{esik:.0f} mm) serbest parça: {len(v)}',''.join(f'\n     genişlik {e:.1f} mm, yükseklik {h:.1f} mm, narinlik {n:.1f}, alan {A:.0f} mm2, yer ({c.x:.0f},{c.y:.0f})' for n,e,h,A,c in v[:4]))
    # sivri uç: kesit köşesindeki malzeme açısı < 72 derece (dik köşe 90)
    siv={}; gor=set()
    for z in np.arange(b[2]+.25,b[5],.5):
        g=kesit(m,z)
        if g is None or g.is_empty or round(g.area,3) in gor: continue
        gor.add(round(g.area,3)); g=g.simplify(.005)
        for u in getattr(g,'geoms',[g]):
            for h in (u.exterior,*u.interiors):
                for x,y in h.coords[:-1]:
                    c=Point(x,y).buffer(.6,quad_segs=16); f=g.intersection(c).area/c.area
                    if f<.2: siv[(round(x),round(y))]=round(f*360)
    print(f'{"":6s} sivri uç (<72 derece): {len(siv)}',list(siv.items())[:4])
