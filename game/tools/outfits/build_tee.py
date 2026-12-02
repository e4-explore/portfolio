"""White tee on the locked base (Body is never modified).
Upper tee: a copy of body faces above COPY_Z (chest, shoulders, sleeves), cut along clean planes, internal scan
holes fan-filled, draped (relaxed, kept clear of the body). Lower tee: a procedural band from just inside the
copy down to the hem (the scan's shorts waistband layers live there). Body weights, vertex colour, hide map."""
import bpy, bmesh, os, json, base64, numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
E=os.environ.get
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
NAME=E('TOP_NAME','Outfit_Tee'); OUTFIT=E('OUTFIT','casual')
TCOL=tuple(int(x) for x in E('TOP_COLOR','222,219,213').split(','))
TWEED=float(E('TWEED','0'))                 # fleck amount for wool
UNDER=E('UNDER_OBJ','Outfit_Sweatpants')    # garment below the hem to clear (trousers)
INNER=E('INNER_OBJ','')                     # garment worn underneath to stay outside of (shirt under jacket)
PAD=float(E('SHOULDER_PAD','0'))            # extra lift over the shoulder tops (tailored jackets)
JACKET=E('JACKET','0')=='1' 
sk=bpy.data.objects['Skeleton']; body=bpy.data.objects['Body']
sk.data.pose_position='REST'; bpy.context.view_layer.update()
BW=np.array(body.matrix_world); US=float(np.linalg.norm(BW[:3,0]))
L2W=lambda c: c@BW[:3,:3].T+BW[:3,3]; BINV=np.linalg.inv(BW); W2L=lambda c: c@BINV[:3,:3].T+BINV[:3,3]
Rinv=np.linalg.inv(BW[:3,:3]).T
bco=L2W(np.array([v.co[:] for v in body.data.vertices]))
_rg=np.zeros(len(bco)); body.data.attributes['_region'].data.foreach_get('value',_rg)
TORSO=~np.isin(_rg.astype(int),[3,4,5])   # leave out upper arms, forearms and hands (they hang beside the hips)
def ss(a,lo,hi): t=np.clip((a-lo)/(hi-lo+1e-12),0,1); return t*t*(3-2*t)
def bump(a,c,w): return np.clip(1-((a-c)/w)**2,0,1)**2
HEM=float(E('TEE_HEM','0.985')); SX=float(E('SLEEVE_X','0.355')); CZ=float(E('COPY_Z','1.20'))
NECK_C=np.array([0.0,0.035]); NECK_B=0.05/0.13; NECK_A=1.515+NECK_B*0.06
if NAME in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[NAME])
def ease(P):
    x,y,z=P[:,0],P[:,1],P[:,2]; ax=np.abs(x)
    LZ=float(E('LOOSE','2.0'))
    o=np.full(len(P),0.017*LZ)+0.006*bump(z,1.13,0.16)*(y<0)
    o=np.maximum(o,0.020*LZ*(1-ss(z,1.06,1.12)))
    arm=ss(ax,0.20,0.24); o=o*(1-arm)+(0.012+0.010*ss(ax,0.27,SX))*LZ*arm
    o=o*(1-0.6*bump(ax,0.15,0.08)*ss(z,1.47,1.53))+PAD*bump(ax,0.17,0.07)*ss(z,1.44,1.52)
    r=np.hypot(x,y-NECK_C[1]); return np.minimum(o,0.004+0.5*np.clip(r-0.105,0,1))
# ---------------- upper tee: copy + clean cuts
me=body.data.copy()
if '_region' in me.attributes: me.attributes.remove(me.attributes['_region'])
bm=bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=0.3)          # weld scan seams (cm)
for l in list(bm.loops.layers.uv.values()): bm.loops.layers.uv.remove(l)
bm.verts.ensure_lookup_table()
def cut(co,no,where=None):
    if where is None: geom=bm.verts[:]+bm.edges[:]+bm.faces[:]
    else:
        Pw=L2W(np.array([v.co[:] for v in bm.verts])); ff=[f for f in bm.faces if all(where(Pw[v.index]) for v in f.verts)]
        geom=list({v for f in ff for v in f.verts})+list({e for f in ff for e in f.edges})+ff
    n=Rinv@np.array(no,float); bmesh.ops.bisect_plane(bm,geom=geom,plane_co=Vector(W2L(np.array([co],float))[0]),plane_no=Vector(n/np.linalg.norm(n)))
    bm.verts.ensure_lookup_table()
cut((0,0,CZ),(0,0,1)); cut((SX,0,0),(1,0,0)); cut((-SX,0,0),(1,0,0))
cut((0,0,NECK_A),(0,-NECK_B,1),where=lambda p: np.hypot(p[0],p[1]-NECK_C[1])<0.16 and p[2]>1.42)
P=L2W(np.array([v.co[:] for v in bm.verts])); x,y,z=P[:,0],P[:,1],P[:,2]
neck=(np.hypot(x,y-NECK_C[1])<0.15)&(z>NECK_A+NECK_B*y+1e-4)
keep=(z>CZ-1e-4)&(z<1.62)&(np.abs(x)<SX+1e-4)&~neck
bmesh.ops.delete(bm,geom=[f for f in bm.faces if not all(keep[v.index] for v in f.verts)],context='FACES')
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
# drop slivers/islands
bm.faces.ensure_lookup_table(); seen=set(); kill=[]
for f in bm.faces:
    if f in seen: continue
    isl=[];st=[f]
    while st:
        g=st.pop()
        if g in seen: continue
        seen.add(g); isl.append(g); st+=[h for e in g.edges for h in e.link_faces if h not in seen]
    if len(isl)<60: kill+=isl
if kill: bmesh.ops.delete(bm,geom=kill,context='FACES'); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
# fan-fill internal holes (anything that isn't a sleeve end, the neckline or the copy's bottom joint)
def is_opening(p):
    return abs(p[0])>SX-0.02 or (np.hypot(p[0],p[1]-NECK_C[1])<0.15 and p[2]>1.46) or p[2]<CZ+0.02
filled=0
for it in range(4):
    bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
    bedges=[e for e in bm.edges if e.is_boundary]; used=set(); did=False
    for e0 in bedges:
        if e0 in used: continue
        loop=[e0.verts[0]]; cur=e0.verts[1]; prev=e0; used.add(e0); ok=True
        while cur is not loop[0]:
            loop.append(cur)
            nxt=[e for e in cur.link_edges if e.is_boundary and e is not prev and e not in used]
            if len(nxt)!=1: ok=False; break
            prev=nxt[0]; used.add(prev); cur=prev.other_vert(cur)
            if len(loop)>400: ok=False; break
        if not ok or len(loop)<3: continue
        Pw=L2W(np.array([v.co[:] for v in loop]))
        if any(is_opening(p) for p in Pw): continue
        c=bm.verts.new(Vector(np.mean([v.co for v in loop],axis=0)))
        for a,b in zip(loop,loop[1:]+loop[:1]):
            try: bm.faces.new((b,a,c))
            except ValueError: pass
        filled+=1; did=True
    if not did: break
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
bm.verts.ensure_lookup_table(); bm.normal_update()
# crew neck: snap the neck opening onto a smooth oval around the neck, on the tilted neckline plane
NA,NBR=float(E('NECK_RX','0.088')),float(E('NECK_RY','0.080'))
bm.verts.ensure_lookup_table()
Pw=L2W(np.array([v.co[:] for v in bm.verts]))
nk=[v for v in bm.verts if v.is_boundary and np.hypot(Pw[v.index][0],Pw[v.index][1]-NECK_C[1])<0.17 and Pw[v.index][2]>1.44]
for v in nk:
    p=Pw[v.index]; th=np.arctan2(p[1]-NECK_C[1],p[0])
    t=np.array([NA*np.cos(th),NECK_C[1]+NBR*np.sin(th),0.0]); t[2]=NECK_A+NECK_B*t[1]
    v.co=Vector(W2L(np.array([t]))[0])
ring1={e.other_vert(v) for v in nk for e in v.link_edges}-set(nk)
for v in ring1:
    q=np.mean([np.array(e.other_vert(v).co) for e in v.link_edges],axis=0); v.co=Vector(np.array(v.co)*0.5+q*0.5)
bm.normal_update()
# drape: offset by ease, relax, keep clear of the body
P=L2W(np.array([v.co[:] for v in bm.verts])); R3=BW[:3,:3]/US
N=np.array([v.normal[:] for v in bm.verts])@R3.T
nb=[[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
bnd=np.array([v.is_boundary for v in bm.verts])
off=ease(P)
for it in range(8): off=np.array([0.5*off[i]+0.5*off[nb[i]].mean() if nb[i] else off[i] for i in range(len(P))])
newp=P+N*off[:,None]
for it in range(int(E('RELAX','14'))):
    nn=newp.copy()
    for i in range(len(P)):
        if nb[i] and not bnd[i]: nn[i]=0.6*newp[i]+0.4*newp[nb[i]].mean(0)
    newp=nn
bl=[[j for j in nb[i] if bnd[j]] for i in range(len(P))]
for it in range(6):
    nn=newp.copy()
    for i in np.where(bnd)[0]:
        if len(bl[i])==2: nn[i]=0.5*newp[i]+0.25*(newp[bl[i][0]]+newp[bl[i][1]])
    newp=nn
bb=bmesh.new(); bb.from_mesh(body.data); bb.transform(body.matrix_world); bb.normal_update(); bb.faces.ensure_lookup_table(); bvh=BVHTree.FromBMesh(bb)
for i in range(len(newp)):
    loc,nrm,fi,d=bvh.find_nearest(Vector(newp[i]))
    if loc is None: continue
    L_=np.array(loc); n=np.array(bb.faces[fi].normal)
    ax_=np.array([L_[0],NECK_C[1],1.49]) if abs(L_[0])>0.22 else np.array([0,NECK_C[1],min(L_[2],1.38)])   # shoulder tops point up
    if np.dot(n,L_-ax_)<0: n=-n
    h=np.dot(newp[i]-L_,n); need=0.6*off[i]
    if h<need: newp[i]+=n*(need-h)
CHEST_Z=float(E('CHEST_Z','1.32')); HANG=float(E('HANG','1.0'))
SEG=48; ANG=np.linspace(0,2*np.pi,SEG,endpoint=False)
tors=(np.abs(newp[:,0])<0.22)&(np.abs(newp[:,2]-CHEST_Z)<0.02)
CY=float(newp[tors][:,1].mean())
def polar_r(pts,cxy,pct=100,sm=4):
    d=pts[:,:2]-cxy; th=np.arctan2(d[:,1],d[:,0])%(2*np.pi); r=np.hypot(d[:,0],d[:,1]); out=np.full(SEG,np.nan)
    for k,a in enumerate(ANG):
        w=np.abs(((th-a+np.pi)%(2*np.pi))-np.pi)<(np.pi/SEG*2.0)
        if w.any(): out[k]=np.percentile(r[w],pct)
    idx=np.arange(SEG); g=~np.isnan(out); out=np.interp(idx,idx[g],out[g],period=SEG)
    for it in range(sm): out=0.5*out+0.25*(np.roll(out,1)+np.roll(out,-1))
    return out
CHEST_R=polar_r(newp[tors],np.array([0,CY]))*HANG
def chest_at(th): return np.interp(th%(2*np.pi),np.append(ANG,2*np.pi),np.append(CHEST_R,CHEST_R[0]))
for i in range(len(newp)):
    p=newp[i]
    if abs(p[0])>0.23 or p[2]>CHEST_Z: continue
    t=ss(CHEST_Z-p[2],0,0.10)
    d=p[:2]-np.array([0,CY]); r=np.hypot(*d); th=np.arctan2(d[1],d[0])
    rt=max(r,chest_at(th)); r2=r+(rt-r)*t
    if r>1e-6: newp[i][:2]=np.array([0,CY])+d/r*r2
loc=W2L(newp)
for v,l in zip(bm.verts,loc): v.co=Vector(l)
# ---------------- lower tee: procedural band from just inside the copy down to the hem
SEG=48; ANG=np.linspace(0,2*np.pi,SEG,endpoint=False)
def polar(pts,c):
    d=pts[:,:2]-c[:2]; th=np.arctan2(d[:,1],d[:,0])%(2*np.pi); r=np.hypot(d[:,0],d[:,1]); out=np.full(SEG,np.nan)
    for k,a in enumerate(ANG):
        w=np.abs(((th-a+np.pi)%(2*np.pi))-np.pi)<(np.pi/SEG*2.0)
        if w.any(): out[k]=r[w].max()
    idx=np.arange(SEG); g=~np.isnan(out); out=np.interp(idx,idx[g],out[g],period=SEG)
    for it in range(4): out=0.5*out+0.25*(np.roll(out,1)+np.roll(out,-1))
    return out
_po=bpy.data.objects.get(UNDER)
PANTS=np.array([_po.matrix_world@v.co for v in _po.data.vertices]) if _po else None
bm.verts.ensure_lookup_table()
_Pw=L2W(np.array([v.co[:] for v in bm.verts]))
JOIN=[v for v in bm.verts if v.is_boundary and _Pw[v.index][2]<CZ+0.012 and abs(_Pw[v.index][0])<0.30]
_jp=_Pw[[v.index for v in JOIN]]
zs=np.arange(CZ,HEM-1e-6,-0.015); zs=np.append(zs,HEM)
Rs=[];Cs=[]
for zz in zs:
    near=bco[(np.abs(bco[:,2]-zz)<0.01)&(np.abs(bco[:,0])<0.30)&TORSO]
    c=np.array([0.0,CY,zz]); Rs.append(polar(near,c)); Cs.append(c)
Rs=np.array(Rs)
for it in range(6): Rs[1:-1]=0.5*Rs[1:-1]+0.25*(Rs[:-2]+Rs[2:])
def band_ease(zz): return float(E('BAND_EASE','0.022'))+0.004*(1-ss(zz,HEM,HEM+0.04))
rings=[]
for i,zz in enumerate(zs):
    c=np.array([0,CY,zz])
    if i==0: TOP_R=polar(_jp,c)
    straight=np.maximum(CHEST_R+0.004, Rs[i]+0.008)
    w_=ss(zz,CZ-0.08,CZ)               # from the upper tee's edge, ease into a straight hang
    r=TOP_R*w_+straight*(1-w_)
    if PANTS is not None:   # stay just outside the sweatpants
        pn=PANTS[np.abs(PANTS[:,2]-zz)<0.012]
        if len(pn)>20: r=np.maximum(r,polar(pn,c)+float(E('PANTS_GAP','0.007')))
    rings.append([bm.verts.new(Vector(W2L(np.array([[c[0]+r[k]*np.cos(ANG[k]),c[1]+r[k]*np.sin(ANG[k]),zz]]))[0])) for k in range(SEG)])
top=np.array([L2W(np.array([v.co[:]]))[0] for v in rings[0]])
for v in JOIN:
    p=L2W(np.array([v.co[:]]))[0]; d=p[:2]-np.array([0,CY]); th=np.arctan2(d[1],d[0])%(2*np.pi)
    k=int(np.argmin(np.abs(((ANG-th+np.pi)%(2*np.pi))-np.pi)))
    k2=(k+1)%SEG if ((th-ANG[k])%(2*np.pi))<np.pi else (k-1)%SEG
    a1=abs(((ANG[k]-th+np.pi)%(2*np.pi))-np.pi); a2=abs(((ANG[k2]-th+np.pi)%(2*np.pi))-np.pi); t=a1/(a1+a2+1e-9)
    q=top[k]*(1-t)+top[k2]*t
    v.co=Vector(W2L(np.array([q]))[0])
for a,b in zip(rings,rings[1:]):
    for k in range(SEG): bm.faces.new((a[k],a[(k+1)%SEG],b[(k+1)%SEG],b[k]))
# stitch: drop the band's top ring and bridge the upper tee's bottom edge straight to the next ring
r0=set(rings[0])
bmesh.ops.delete(bm,geom=list(r0),context='VERTS')
bm.edges.ensure_lookup_table()
jset=set(JOIN); r1=set(rings[1])
e_up=[e for e in bm.edges if e.is_boundary and e.verts[0] in jset and e.verts[1] in jset]
e_lo=[e for e in bm.edges if e.is_boundary and e.verts[0] in r1 and e.verts[1] in r1]
try:
    bmesh.ops.bridge_loops(bm,edges=e_up+e_lo); STITCHED=True
except Exception as ex:
    STITCHED=str(ex)[:60]
band_faces=[f for f in bm.faces if len(f.verts)==4]
bmesh.ops.recalc_face_normals(bm,faces=band_faces)
bm.normal_update()
# stay outside every garment worn underneath (shirt, tie), over the whole garment including the band
for _nm in [n for n in INNER.split(',') if n and n in bpy.data.objects]:
    _io=bpy.data.objects[_nm]; ib=bmesh.new(); ib.from_mesh(_io.data); ib.transform(_io.matrix_world); ib.normal_update(); ib.faces.ensure_lookup_table(); ibvh=BVHTree.FromBMesh(ib)
    IG=float(E('INNER_GAP','0.008')); bm.verts.ensure_lookup_table()
    for it in range(2):
        for v in bm.verts:
            p_=L2W(np.array([v.co[:]]))[0]
            loc,nrm,fi,d=ibvh.find_nearest(Vector(p_))
            if loc is None or d>0.05: continue
            L_=np.array(loc); n=np.array(ib.faces[fi].normal)
            ax_=np.array([L_[0],NECK_C[1],1.49]) if abs(L_[0])>0.22 else np.array([0,NECK_C[1],min(L_[2],1.38)])
            if np.dot(n,L_-ax_)<0: n=-n
            h=np.dot(p_-L_,n)
            if h<IG: v.co=Vector(W2L(np.array([p_+n*(IG-h)]))[0])
    ib.free()
bm.normal_update()
DETAILS={}
if JACKET:
    import jacket_details; DETAILS=jacket_details.apply(bm,L2W,W2L,Rinv,US,ss,np,Vector,bmesh,E,NECK_C,body)
if E('SHIRT','0')=='1':
    import jacket_details; DETAILS=jacket_details.shirt_collar(bm,L2W,W2L,np,Vector,bmesh,E,NECK_C)
# turned-in hems on the real openings: sleeve ends, neckline, band bottom
bm.verts.ensure_lookup_table()
Pw=L2W(np.array([v.co[:] for v in bm.verts]))
openv=set(v.index for v in bm.verts if v.is_boundary and Pw[v.index][2]<HEM+0.01)   # the hem
for v in bm.verts:
    p=Pw[v.index]
    if v.is_boundary and not JACKET and (np.hypot(p[0],p[1]-NECK_C[1])<0.16 and p[2]>1.46): openv.add(v.index)   # jacket neck: no fold (it showed as dark flaps)   # neck + hem only; sleeve hems stretched with the elbow
oe=[e for e in bm.edges if e.is_boundary and e.verts[0].index in openv and e.verts[1].index in openv]
r=bmesh.ops.extrude_edge_only(bm,edges=oe); nv=[g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]
bm.normal_update()
for v in nv:
    src=[e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in nv]
    n=src[0].normal if src else v.normal
    p_=L2W(np.array([v.co[:]]))[0]
    v.co=v.co-n*((0.005 if abs(p_[0])>SX-0.04 else 0.010)/US)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from orient import orient_outward
flipped=orient_outward(bm,L2W,np,lambda c: np.array([c[0],NECK_C[1],1.49]) if abs(c[0])>0.22 else np.array([0,NECK_C[1],c[2]]))
_tl=bm.verts.layers.int.get('trim')
if _tl is not None:   # lapels/collars are single layers: keep them facing out after the orient pass
    bm.normal_update()
    _lap=[f for f in bm.faces if all(v[_tl] in (1,4) for v in f.verts)]
    bmesh.ops.reverse_faces(bm,faces=[f for f in _lap if f.normal.y>0])
    _col=[f for f in bm.faces if any(v[_tl] in (2,3) for v in f.verts)]
    _fl=[]
    for f in _col:
        c=L2W(np.array([f.calc_center_median()[:]]))[0]; nrm=np.array(f.normal[:])
        if np.dot(nrm,np.array([c[0],c[1]-NECK_C[1],0]))<0: _fl.append(f)
    bmesh.ops.reverse_faces(bm,faces=_fl); bm.normal_update()
me2=bpy.data.meshes.new(NAME); bm.to_mesh(me2); bm.free()
ob=bpy.data.objects.new(NAME,me2); bpy.context.scene.collection.objects.link(ob)
ob.parent=sk; ob.matrix_parent_inverse=body.matrix_parent_inverse.copy(); ob.matrix_basis=body.matrix_basis.copy()
for f in me2.polygons: f.use_smooth=True
for g in body.vertex_groups: ob.vertex_groups.new(name=g.name)
dt=ob.modifiers.new('dt','DATA_TRANSFER'); dt.object=body; dt.use_vert_data=True; dt.data_types_verts={'VGROUP_WEIGHTS'}
dt.vert_mapping='POLYINTERP_NEAREST'; dt.layers_vgroup_select_src='ALL'; dt.layers_vgroup_select_dst='NAME'
bpy.context.view_layer.objects.active=ob
with bpy.context.temp_override(object=ob,active_object=ob):
    bpy.ops.object.modifier_apply(modifier='dt')
def _dbg(tag):
    if not E('DEBUGW'): return
    G_={g.index:g.name for g in ob.vertex_groups}; Wd=L2W(np.array([v.co[:] for v in me2.vertices]))
    i=int(np.argmin(np.abs(Wd[:,0]-0.33)+np.abs(Wd[:,2]-1.45)*0.2)); v=me2.vertices[i]
    print('@@W',tag,Wd[i].round(3),sorted([(G_[g.group],round(g.weight,2)) for g in v.groups],key=lambda t:-t[1])[:3])
_dbg('after transfer')
GN={g.name:g for g in ob.vertex_groups}
_Wv=L2W(np.array([v.co[:] for v in me2.vertices]))
for v in me2.vertices:
    if abs(_Wv[v.index][0])<0.26 or SX>0.45: continue
    w={ob.vertex_groups[g.group].name:g.weight for g in v.groups}
    for s_ in ('Left','Right'):
        fa=w.get(s_+'ForeArm',0)
        if fa>0:
            GN[s_+'ForeArm'].remove([v.index]); GN[s_+'Arm'].add([v.index],w.get(s_+'Arm',0)+fa,'REPLACE')
_dbg('before smooth')
with bpy.context.temp_override(object=ob,active_object=ob):
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=0.5,repeat=2)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
_dbg('after smooth')
# colour
def srgb(h): c=np.array(h)/255.0; return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
Wv=L2W(np.array([v.co[:] for v in me2.vertices])); C=np.tile(srgb(TCOL),(len(Wv),1))
if TWEED: C*=(1+np.random.default_rng(11).normal(0,TWEED,(len(C),1)))
if JACKET: import jacket_details; C=jacket_details.colour(me2,Wv,C,srgb,np,E)
C[(np.hypot(Wv[:,0],Wv[:,1]-NECK_C[1])<0.125)&(Wv[:,2]>1.49)&~(E('SHIRT','0')=='1')]*=0.93
_tr=me2.attributes.get('trim')
if _tr is not None and E('SHIRT','0')=='1':   # collar leaf a touch brighter, band in its shade
    _t=np.zeros(len(Wv)); _tr.data.foreach_get('value',_t); C[_t==3]*=1.15; C[_t==2]*=0.97
ca=me2.color_attributes.new('Col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel()); me2.color_attributes.active_color=ca
for o in bpy.context.selected_objects: o.select_set(False)
ob.select_set(True)
with bpy.context.temp_override(object=ob,active_object=ob,selected_objects=[ob]):
    bpy.ops.object.mode_set(mode='VERTEX_PAINT')
    bpy.ops.paint.vertex_color_dirt(blur_strength=1.0,blur_iterations=2,clean_angle=3.14159,dirt_angle=0.0,dirt_only=True,normalize=True)
    bpy.ops.object.mode_set(mode='OBJECT')
D=np.zeros(len(C)*4,np.float32); ca.data.foreach_get('color',D); D=D.reshape(-1,4)[:,:3]
ca.data.foreach_set('color',np.c_[C*0.6+D*0.4,np.ones(len(C))].astype(np.float32).ravel())
mat=bpy.data.materials.get('M_'+NAME) or bpy.data.materials.new('M_'+NAME); me2.materials.append(mat)
am=ob.modifiers.new('Armature','ARMATURE'); am.object=sk
# hide map: body under the tee, 3 cm in from the sleeve ends, neckline and hem
import bmesh as _bm
_b=_bm.new(); _b.from_mesh(me2); _bv=set()
for e in _b.edges:
    if e.is_boundary: _bv|={e.verts[0].index,e.verts[1].index}
_b.free()
op=np.array([Wv[i] for i in _bv if abs(Wv[i][0])>SX-0.03 or (np.hypot(Wv[i][0],Wv[i][1]-NECK_C[1])<0.13 and Wv[i][2]>1.46) or Wv[i][2]<HEM+0.02])   # opening edges only
kd=KDTree(len(op))
for k,p in enumerate(op): kd.insert(Vector(p),k)
kd.balance()
xb,yb,zb=bco[:,0],bco[:,1],bco[:,2]
under=(zb>HEM)&(zb<1.62)&(np.abs(xb)<SX)&~((((xb/NA)**2+((yb-NECK_C[1])/NBR)**2)<1.0)&(zb>NECK_A+NECK_B*yb-0.01))   # inside the crew-neck oval stays visible
isneck=np.array([(np.hypot(q[0],q[1]-NECK_C[1])<0.13 and q[2]>1.46) for q in op])
kdn=KDTree(int(isneck.sum())); kdo=KDTree(int((~isneck).sum()))
for k,q in enumerate(op[isneck]): kdn.insert(Vector(q),k)
for k,q in enumerate(op[~isneck]): kdo.insert(Vector(q),k)
kdn.balance(); kdo.balance()
NM=float(E('NECK_MARGIN','0.015'))   # snug collar: hide closer to the neckline than to the loose openings
SM=float(E('SLEEVE_MARGIN','0.09'))   # keep the arm visible well up inside the loose sleeve
hide=np.array([u and kdn.find(Vector(p))[2]>NM and kdo.find(Vector(p))[2]>(SM if abs(p[0])>0.20 else 0.03) for u,p in zip(under,bco)])
GL=lambda Q: np.stack([Q[:,0],Q[:,2],-Q[:,1]],-1); glb=GL(bco); G0=glb.min(0)-0.02; CELL=0.01; DIMS=np.ceil((glb.max(0)+0.02-G0)/CELL).astype(int)
cc=np.floor((glb-G0)/CELL).astype(int); flat=(cc[:,0]*DIMS[1]+cc[:,1])*DIMS[2]+cc[:,2]; cells={}
for f_,h in zip(flat,hide): cells.setdefault(f_,[0,0]); cells[f_][0]+=int(h); cells[f_][1]+=1
hc=np.array(sorted(k for k,(a_,n_) in cells.items() if 2*a_>=n_ and a_>0),dtype=np.int64); runs=[]   # majority-hidden cells
if len(hc):
    s_=hc[0]; p_=s_
    for k in hc[1:]:
        if k!=p_+1: runs+=[int(s_),int(p_-s_+1)]; s_=k
        p_=k
    runs+=[int(s_),int(p_-s_+1)]
ob['hide']=json.dumps(dict(origin=[round(float(v),5) for v in G0],cell=CELL,dims=[int(d) for d in DIMS],runs=base64.b64encode(np.array(runs,dtype=np.uint32).tobytes()).decode()))
ob['slot']=E('SLOT','top'); ob['outfit']=OUTFIT
sk.data.pose_position='POSE'
print('@@'+json.dumps(dict(details=DETAILS,stitched=STITCHED,flipped=flipped,tris=sum(len(p.vertices)-2 for p in me2.polygons),holes_filled=filled,hidden_body_verts=int(hide.sum()))))
bpy.ops.wm.save_mainfile()
