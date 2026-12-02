"""Casual outfit from the locked base: white tee, dark sweatpants, socks. Each garment is a COPY of body
faces (Body itself is never modified), pushed out to a per-area looseness, with turned-in hems, body skin
weights (so it bends exactly like the body), vertex-colour fabric, and a 'hide map' of the body area it
covers (the game drops those body triangles while the garment is worn)."""
import bpy, bmesh, os, json, math, base64, numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
E=os.environ.get
sk=bpy.data.objects['Skeleton']; body=bpy.data.objects['Body']
sk.data.pose_position='REST'; bpy.context.view_layer.update()
BW=np.array(body.matrix_world); L2W=lambda c: c@BW[:3,:3].T+BW[:3,3]
BINV=np.linalg.inv(BW); W2L=lambda c: c@BINV[:3,:3].T+BINV[:3,3]
bco=L2W(np.array([v.co[:] for v in body.data.vertices]))
def ss(a,lo,hi): t=np.clip((a-lo)/(hi-lo+1e-12),0,1); return t*t*(3-2*t)
def bump(a,c,w): return np.clip(1-((a-c)/w)**2,0,1)**2
def srgb(h): c=np.array(h)/255.0; return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
NECK_C=np.array([0.0,0.035])        # neck axis (x,y) in Blender world
NECK_B=0.05/0.13; NECK_A=1.515+NECK_B*0.06    # neckline plane z = A + B*y (1.515 m at the front, 1.565 m at the back)
# ---------------- garment specs: vertex predicate (world pos) + offset field + colour
def tee_keep(P):
    x,y,z=P[:,0],P[:,1],P[:,2]; ax=np.abs(x)
    r=np.hypot(x-NECK_C[0],(y-NECK_C[1])*0.95)
    neckline=NECK_A+NECK_B*y                         # tilted plane: lower at the front, higher at the back
    neck=(r<0.112)&(z>neckline+1e-4)
    sleeve_end=float(E('SLEEVE_X','0.355'))
    return (z>float(E('TEE_HEM','0.905'))-1e-4)&(z<1.62)&~neck&(ax<sleeve_end+1e-4)
def tee_off(P):
    x,y,z=P[:,0],P[:,1],P[:,2]; ax=np.abs(x)
    o=np.full(len(P),0.017)
    o=o+0.006*bump(z,1.13,0.16)*(y<0)               # a little looser over the belly
    o=np.maximum(o,0.027*(1-ss(z,1.02,1.10)))       # stays outside the sweatpants waist
    o=o+0.007*(1-ss(z,0.905,0.95))                  # hem flare
    arm=ss(ax,0.20,0.24); o=o*(1-arm)+(0.012+0.010*ss(ax,0.27,0.355))*arm   # sleeves open toward the end
    top=bump(ax,0.15,0.08)*ss(z,1.47,1.53)          # fabric rests on the shoulders
    o=o*(1-0.6*top)
    r=np.hypot(x,(y-NECK_C[1])); o=np.minimum(o,0.004+0.5*np.clip(r-0.105,0,1))  # snug crew neck
    return o
def pants_keep(P):
    z=P[:,2]; return (z>float(E('CUFF_Z','0.112')))&(z<float(E('WAIST_Z','1.035')))
def pants_off(P):
    x,y,z=P[:,0],P[:,1],P[:,2]
    o=0.016+0.012*ss(z,0.92,0.80)+0.010*ss(z,0.62,0.45)       # hips 1.6 → thighs 2.8 → shins 3.8 cm
    o=o+0.012*bump(z,0.215,0.06)                                # sweatpant bunching above the cuff
    o=o*(1-ss(z,0.185,0.14))+0.009*ss(z,0.185,0.14)            # elastic cuff
    o=np.where(z>0.975,0.011,o)                                 # elastic waistband
    return o
def socks_keep(P):
    return P[:,2]<float(E('SOCK_TOP','0.205'))+1e-4
def socks_off(P):
    return np.full(len(P),0.0035)
SPECS=[
       ('Outfit_Socks',socks_keep,socks_off,(214,212,206),0.004,0.022,'socks')]
for n,*_ in SPECS:
    if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
_bb=bmesh.new(); _bb.from_mesh(body.data); bmesh.ops.remove_doubles(_bb,verts=_bb.verts,dist=float(E('WELD_CM','0.3')))
_bbp=[L2W(np.array([v.co[:] for e in _bb.edges if e.is_boundary for v in e.verts]))]
_bb.free(); BODY_OPEN=KDTree(len(_bbp[0]))
for k,p_ in enumerate(_bbp[0]): BODY_OPEN.insert(Vector(p_),k)
BODY_OPEN.balance()
res={}
# glTF model space (Y-up): (x, z, -y)
GL=lambda P: np.stack([P[:,0],P[:,2],-P[:,1]],-1)
glb=GL(bco); G0=glb.min(0)-0.02; CELL=0.01; DIMS=np.ceil((glb.max(0)+0.02-G0)/CELL).astype(int)
def cells_of(Pgl): return np.floor((Pgl-G0)/CELL).astype(int)
def flat(c): return (c[:,0]*DIMS[1]+c[:,1])*DIMS[2]+c[:,2]
for name,keep,offf,col,lip,margin,slot in SPECS:
    me=body.data.copy(); ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob)
    ob.parent=sk; ob.matrix_parent_inverse=body.matrix_parent_inverse.copy(); ob.matrix_basis=body.matrix_basis.copy()
    if '_region' in me.attributes: me.attributes.remove(me.attributes['_region'])
    bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    Rinv=np.linalg.inv(BW[:3,:3]).T
    def cut_plane(co,no,where=None):
        geom=bm.verts[:]+bm.edges[:]+bm.faces[:]
        if where is not None:
            Pw=L2W(np.array([v.co[:] for v in bm.verts])); keepf=[f for f in bm.faces if all(where(Pw[v.index]) for v in f.verts)]
            geom=list({v for f in keepf for v in f.verts})+list({e for f in keepf for e in f.edges})+keepf
        n=Rinv@np.array(no); bmesh.ops.bisect_plane(bm,geom=geom,plane_co=Vector(W2L(np.array([co]))[0]),plane_no=Vector(n/np.linalg.norm(n)))
        bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    if slot=='top':
        hem=float(E('TEE_HEM','0.905')); sx=float(E('SLEEVE_X','0.355'))
        cut_plane((0,0,hem),(0,0,1)); cut_plane((sx,0,0),(1,0,0)); cut_plane((-sx,0,0),(1,0,0))
        cut_plane((0,0,NECK_A),(0,-NECK_B,1),where=lambda p:np.hypot(p[0],p[1]-NECK_C[1])<0.13 and p[2]>1.45)
    if slot=='socks':
        cut_plane((0,0,float(E('SOCK_TOP','0.205'))),(0,0,1))
    bco_cur=L2W(np.array([v.co[:] for v in bm.verts]))
    kv=keep(bco_cur)
    dele=[f for f in bm.faces if not all(kv[v.index] for v in f.verts)]
    bmesh.ops.delete(bm,geom=dele,context='FACES')
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    # drop tiny islands (slivers at the cut lines)
    bm.faces.ensure_lookup_table(); seen=set(); kill=[]
    for f in bm.faces:
        if f in seen: continue
        isl=[]; st=[f]
        while st:
            g=st.pop()
            if g in seen: continue
            seen.add(g); isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen: st.append(h)
        if len(isl)<30: kill+=isl
    if kill: bmesh.ops.delete(bm,geom=kill,context='FACES'); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    # weld the scan's UV-seam splits: garments use vertex colour, so seams only get in the way
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=float(E('WELD_CM','0.3')))      # local units are cm
    for l in list(bm.loops.layers.uv.values()): bm.loops.layers.uv.remove(l)
    bm.verts.ensure_lookup_table(); bm.normal_update()
    def opening_mask(P_):
        X,Y,Z=P_[:,0],P_[:,1],P_[:,2]; AX=np.abs(X)
        if slot=='top':
            return (Z<float(E('TEE_HEM','0.905'))+0.05)|(AX>float(E('SLEEVE_X','0.355'))-0.035)|((np.hypot(X,Y-NECK_C[1])<0.14)&(Z>1.48))
        if slot=='bottom':
            return (Z>float(E('WAIST_Z','1.035'))-0.035)|(Z<float(E('CUFF_Z','0.112'))+0.035)
        return Z>float(E('SOCK_TOP','0.205'))-0.035
    for it in range(3):
        bm.verts.ensure_lookup_table()
        Pv=L2W(np.array([v.co[:] for v in bm.verts])); om=opening_mask(Pv)
        inner=[e for e in bm.edges if e.is_boundary and not (om[e.verts[0].index] and om[e.verts[1].index])]
        if not inner: break
        bmesh.ops.holes_fill(bm,edges=inner,sides=0)
        bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    bm.verts.ensure_lookup_table(); bm.normal_update()
    # position groups (UV seams split verts in the scan)
    P=L2W(np.array([v.co[:] for v in bm.verts]))
    key=np.round(P/1e-5).astype(np.int64); _,gid=np.unique(key,axis=0,return_inverse=True); gid=gid.ravel(); G=gid.max()+1
    def gmean(a): out=np.zeros((G,)+a.shape[1:]); np.add.at(out,gid,a); return out/np.bincount(gid,minlength=G).reshape((G,)+(1,)*(a.ndim-1))
    R3=BW[:3,:3]/np.linalg.norm(BW[:3,0])
    N=np.array([v.normal[:] for v in bm.verts])@R3.T
    Np=gmean(N); Np/=np.linalg.norm(Np,axis=1)[:,None]+1e-9
    Pp=gmean(P)
    nb=[set() for _ in range(G)]
    for e in bm.edges:
        a,b=gid[e.verts[0].index],gid[e.verts[1].index]
        if a!=b: nb[a].add(b); nb[b].add(a)
    nbl=[list(s) for s in nb]
    bnd=np.zeros(G,bool)
    for e in bm.edges:
        if e.is_boundary: bnd[gid[e.verts[0].index]]=True; bnd[gid[e.verts[1].index]]=True
    # openings = edges made by OUR cut; edges the body already had open (shorts layer) are not hems
    # openings by place: the garment's own cut lines (other loose edges are internal scan seams/layers)
    X,Y,Z=Pp[:,0],Pp[:,1],Pp[:,2]; AX=np.abs(X)
    if slot=='top':
        at=(Z<float(E('TEE_HEM','0.905'))+0.05)|(AX>float(E('SLEEVE_X','0.355'))-0.035)|((np.hypot(X,Y-NECK_C[1])<0.14)&(Z>1.48))
    elif slot=='bottom':
        at=(Z>float(E('WAIST_Z','1.035'))-0.035)|(Z<float(E('CUFF_Z','0.112'))+0.035)
    else:
        at=Z>float(E('SOCK_TOP','0.205'))-0.035
    cut=bnd&at
    if E('DEBUG'):
        h,_=np.histogram(Pp[cut][:,2],bins=np.arange(0,1.7,0.1)); print('@@cutz',name,h.tolist()); d=[BODY_OPEN.find(Vector(Pp[i]))[2] for i in np.where(cut)[0][:400]]; print('@@dist',name,np.percentile(d,[5,25,50,75]).round(4).tolist())
    # offset field, smoothed over the surface
    off=offf(Pp)
    for it in range(8):
        off=np.array([0.5*off[i]+0.5*off[nbl[i]].mean() if nbl[i] else off[i] for i in range(G)])
    # soft fabric noise along the normal (low frequency)
    amp=float(E('NOISE_MM','2.5'))/1000*(2 if slot=='bottom' else 1 if slot=='top' else 0)
    nz=np.sin(Pp[:,2]*41+np.sin(Pp[:,0]*23)*1.7)*np.sin(Pp[:,0]*29+Pp[:,1]*37)
    newp=Pp+Np*(off+amp*nz)[:,None]
    # relax the surface a little (keeps cut lines straight: boundaries move along themselves only)
    for it in range(int(E('RELAX_TOP','14')) if slot=='top' else int(E('RELAX','3'))):
        nn=newp.copy()
        for i in range(G):
            if nbl[i] and not bnd[i]: nn[i]=0.6*newp[i]+0.4*newp[nbl[i]].mean(0)
        newp=nn
    # straighten cut lines: smooth boundary verts along the boundary
    bl=[[j for j in nbl[i] if bnd[j]] for i in range(G)]
    for it in range(6):
        nn=newp.copy()
        for i in np.where(bnd)[0]:
            if len(bl[i])==2: nn[i]=0.5*newp[i]+0.25*(newp[bl[i][0]]+newp[bl[i][1]])
        newp=nn
    if slot=='top':      # fabric spans hollows: after relaxing, keep at least 60% of the ease above the body
        from mathutils.bvhtree import BVHTree
        bb=bmesh.new(); bb.from_mesh(body.data); bb.transform(body.matrix_world); bb.normal_update(); bb.faces.ensure_lookup_table()
        bvh=BVHTree.FromBMesh(bb)
        for i in range(G):
            loc_,nrm,fi,dist=bvh.find_nearest(Vector(newp[i]))
            if loc_ is None: continue
            n=np.array(bb.faces[fi].normal); L_=np.array(loc_); axis_pt=np.array([L_[0],NECK_C[1],1.49]) if abs(L_[0])>0.22 else np.array([0,NECK_C[1],L_[2]]); outv=L_-axis_pt
            if np.dot(n,outv)<0: n=-n
            h=np.dot(newp[i]-np.array(loc_),n); need=0.6*off[i]
            if h<need: newp[i]=newp[i]+n*(need-h)
        bb.free()
    loc=W2L(newp[gid])
    for i,v in enumerate(bm.verts): v.co=Vector(loc[i])
    bm.normal_update()
    # turned-in hems: extrude every boundary edge inward by `lip`
    vcut=np.zeros(len(bm.verts),bool)
    for i in range(len(bm.verts)): vcut[i]=cut[gid[i]]
    bedges=[e for e in bm.edges if e.is_boundary and vcut[e.verts[0].index] and vcut[e.verts[1].index]]
    r=bmesh.ops.extrude_edge_only(bm,edges=bedges)
    nv=[g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]
    bm.normal_update()
    for v in nv:
        src=[e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in nv]
        n=src[0].normal if src else v.normal
        v.co=v.co-n*(lip/np.linalg.norm(BW[:3,0]))
    bm.normal_update()
    bm.to_mesh(me); bm.free(); me.update()
    # vertex colour: fabric + soft cavity darkening + simple trims
    Wv=L2W(np.array([v.co[:] for v in me.vertices]))
    base=srgb(col)
    C=np.tile(base,(len(Wv),1))
    if slot=='bottom':
        C[Wv[:,2]>0.975]*=0.80; C[Wv[:,2]<0.185]*=0.85                       # waistband, ribbed cuffs
    if slot=='top':
        rr=np.hypot(Wv[:,0],Wv[:,1]-NECK_C[1]); C[(rr<0.125)&(Wv[:,2]>1.49)]*=0.93   # collar rib
    if slot=='socks':
        C[Wv[:,2]<0.018]*=0.78; C[Wv[:,2]>0.175]*=0.92                       # sole, top rib
    ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT')
    ca.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel())
    me.color_attributes.active_color=ca
    bpy.context.view_layer.objects.active=ob
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True)
    with bpy.context.temp_override(object=ob,active_object=ob,selected_objects=[ob]):
        bpy.ops.object.mode_set(mode='VERTEX_PAINT')
        bpy.ops.paint.vertex_color_dirt(blur_strength=1.0,blur_iterations=2,clean_angle=3.14159,dirt_angle=0.0,dirt_only=True,normalize=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    # soften the dirt pass: blend 45% toward the clean colour
    D=np.zeros(len(C)*4,np.float32); ca.data.foreach_get('color',D); D=D.reshape(-1,4)[:,:3]
    ca.data.foreach_set('color',np.c_[C*0.55+D*0.45,np.ones(len(C))].astype(np.float32).ravel())
    mat=bpy.data.materials.get('M_'+name) or bpy.data.materials.new('M_'+name); mat.use_nodes=True
    me.materials.clear(); me.materials.append(mat)
    ob.modifiers.clear(); am=ob.modifiers.new('Armature','ARMATURE'); am.object=sk
    # hide map: body vertices under this garment, at least `margin` in from its openings
    bpos=Pp; bidx=np.where(cut)[0]
    kd=KDTree(len(bidx))
    for k,i in enumerate(bidx): kd.insert(Vector(bpos[i]),k)
    kd.balance()
    under=np.where(keep(bco))[0]
    hid=np.array([kd.find(Vector(bco[i]))[2]>margin for i in under]) if len(bidx) else np.ones(len(under),bool)
    hide=np.zeros(len(bco),bool); hide[under[hid]]=True
    cl=flat(cells_of(glb)); cells_hide={}
    for c,h in zip(cl,hide): cells_hide.setdefault(c,[0,0]); cells_hide[c][0]+=int(h); cells_hide[c][1]+=1
    hc=np.array(sorted(c for c,(a_,n_) in cells_hide.items() if 2*a_>=n_ and a_>0),dtype=np.int64)   # majority-hidden cells
    runs=[]
    if len(hc):
        s=hc[0]; p=s
        for c in hc[1:]:
            if c!=p+1: runs+= [int(s),int(p-s+1)]; s=c
            p=c
        runs+=[int(s),int(p-s+1)]
    ob['hide']=json.dumps(dict(origin=[round(float(x),5) for x in G0],cell=CELL,dims=[int(d) for d in DIMS],
        runs=base64.b64encode(np.array(runs,dtype=np.uint32).tobytes()).decode()))
    ob['slot']=slot; ob['outfit']='casual'
    res[name]=dict(openings_verts=int(cut.sum()),pre_open=int((bnd&~cut).sum()),tris=sum(len(p.vertices)-2 for p in me.polygons),hidden_body_verts=int(hide.sum()),runs=len(runs)//2,
                   offset_cm=[round(float(off.min()*100),1),round(float(off.max()*100),1)])
sk.data.pose_position='POSE'
print('@@'+json.dumps(res))
bpy.ops.wm.save_mainfile()
