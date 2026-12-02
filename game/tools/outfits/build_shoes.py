"""Dress shoes on the locked base (Body is never modified): copy each foot, inflate, voxel-remesh so the toes fuse
into one clean surface, flatten the sole, lengthen the toe, cut the ankle opening, colour as tan leather with a darker
sole and a cap-toe seam. Rigid on the foot/toe bones (weights from the body). Hide map covers the feet."""
import bpy, bmesh, os, json, base64, numpy as np
from mathutils import Vector
E=os.environ.get
NAME=E('SHOES_NAME','Outfit_Suit_Shoes'); OUTFIT=E('OUTFIT','suit')
UP=tuple(int(x) for x in E('SHOE_COLOR','196,122,52').split(',')); SOLE=tuple(int(x) for x in E('SOLE_COLOR','70,44,26').split(','))
sk=bpy.data.objects['Skeleton']; body=bpy.data.objects['Body']
sk.data.pose_position='REST'; bpy.context.view_layer.update()
BW=np.array(body.matrix_world); US=float(np.linalg.norm(BW[:3,0]))
L2W=lambda c: c@BW[:3,:3].T+BW[:3,3]; BINV=np.linalg.inv(BW); W2L=lambda c: c@BINV[:3,:3].T+BINV[:3,3]
bco=L2W(np.array([v.co[:] for v in body.data.vertices]))
def ss(a,lo,hi): t=np.clip((a-lo)/(hi-lo+1e-12),0,1); return t*t*(3-2*t)
TOPZ=float(E('SHOE_TOP','0.115'))
if NAME in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[NAME])
# 1. loft each shoe from cross-sections of the foot (robust: no remeshing, toes fuse naturally)
SEG=24; ANG=np.linspace(0,2*np.pi,SEG,endpoint=False)
INF=float(E('SHOE_INFLATE','0.007')); DU=float(E('SHOE_DU','0.008'))
_rg=np.zeros(len(bco)); body.data.attributes['_region'].data.foreach_get('value',_rg)
bm=bmesh.new()
for side in (1,-1):
    F=bco[(side*bco[:,0]>0.03)&(bco[:,2]<TOPZ+0.02)&(_rg.astype(int)==8)]
    xy=F[:,:2]; c0=xy.mean(0); u,sv,vt=np.linalg.svd(xy-c0); ax=vt[0]
    if ax[1]>0: ax=-ax                            # axis points to the toe (−y)
    sd=np.array([-ax[1],ax[0]])                   # across the foot
    U=(xy-c0)@ax; V=(xy-c0)@sd
    u0,u1=U.min()-0.006,U.max()+float(E('TOE_EXT','0.014'))
    L=u1-u0
    # foot width along its length (from the scan), smoothed and widened for leather
    us=np.arange(u0,u1+1e-6,DU)
    def width_at(uu):
        m=np.abs(U-np.clip(uu,U.min()+0.01,U.max()-0.01))<0.012
        return (V[m].max()-V[m].min()) if m.sum()>4 else 0.06, (V[m].max()+V[m].min())/2 if m.sum()>4 else 0.0
    Wf=np.array([width_at(uu)[0] for uu in us]); Vc=np.array([width_at(uu)[1] for uu in us])
    for it in range(8): Wf[1:-1]=0.5*Wf[1:-1]+0.25*(Wf[:-2]+Wf[2:]); Vc[1:-1]=0.5*Vc[1:-1]+0.25*(Vc[:-2]+Vc[2:])
    rings=[]
    for i,uu in enumerate(us):
        t=(uu-u0)/L                                 # 0 heel → 1 toe
        w=Wf[i]+2*INF
        w*=1-0.42*ss(t,0.86,1.0)**2.2               # rounded toe (derby, not pointed)
        w*=1-0.18*(1-ss(t,0.0,0.18))                # narrower heel
        h=(0.082*(1-ss(t,0.15,0.30))                # heel counter
           +TOPZ*ss(t,0.15,0.30)*(1-ss(t,0.30,0.62))   # instep / ankle opening
           +0.062*ss(t,0.30,0.62)*(1-ss(t,0.62,0.86))  # vamp
           +0.048*ss(t,0.62,0.86))                     # toe box
        h*=1-0.45*ss(t,0.93,1.0)**1.5               # toe tip comes down
        h*=1-0.25*(1-ss(t,0.0,0.06))                # heel back rounds off
        n=float(E('SHOE_SQ','3.0'))                 # superellipse: squarer than an oval
        cx,sx=np.cos(ANG),np.sin(ANG)
        ex=np.sign(cx)*np.abs(cx)**(2/n); ez=np.sign(sx)*np.abs(sx)**(2/n)
        pv=Vc[i]+0.5*w*ex; pz=0.5*h+0.5*h*ez
        pv=pv+np.sign(cx)*0.003*(pz<0.012)           # welt: the sole sticks out a little
        rings.append(np.c_[c0[0]+uu*ax[0]+pv*sd[0], c0[1]+uu*ax[1]+pv*sd[1], pz])
    R_=np.array(rings)
    for it in range(2): R_[1:-1]=0.5*R_[1:-1]+0.25*(R_[:-2]+R_[2:])     # smooth along the shoe
    vs=[[bm.verts.new(Vector(p)) for p in ring] for ring in R_]
    for a1,b1 in zip(vs,vs[1:]):
        for k in range(SEG): bm.faces.new((a1[k],a1[(k+1)%SEG],b1[(k+1)%SEG],b1[k]))
    for ring,sign in ((vs[0],-1),(vs[-1],1)):
        c=bm.verts.new(Vector(np.mean([v.co for v in ring],axis=0)))
        for k in range(SEG):
            try: bm.faces.new((ring[(k+1)%SEG],ring[k],c) if sign<0 else (ring[k],ring[(k+1)%SEG],c))
            except ValueError: pass
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
me=bpy.data.meshes.new(NAME); bm.to_mesh(me); bm.free()
ob=bpy.data.objects.new(NAME,me); bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active=ob
# decimate
for f in me.polygons: f.use_smooth=True
# back into the rig's frame: same transform as the body
loc=W2L(np.array([v.co[:] for v in me.vertices]))
for v,l in zip(me.vertices,loc): v.co=Vector(l)
ob.parent=sk; ob.matrix_parent_inverse=body.matrix_parent_inverse.copy(); ob.matrix_basis=body.matrix_basis.copy()
# weights: foot/toe only (rigid shoe, bends at the ball like leather)
for g in body.vertex_groups: ob.vertex_groups.new(name=g.name)
dt=ob.modifiers.new('dt','DATA_TRANSFER'); dt.object=body; dt.use_vert_data=True; dt.data_types_verts={'VGROUP_WEIGHTS'}
dt.vert_mapping='POLYINTERP_NEAREST'; dt.layers_vgroup_select_src='ALL'; dt.layers_vgroup_select_dst='NAME'
with bpy.context.temp_override(object=ob,active_object=ob): bpy.ops.object.modifier_apply(modifier='dt')
GN={g.name:g for g in ob.vertex_groups}
for v in me.vertices:
    w={ob.vertex_groups[g.group].name:g.weight for g in v.groups}
    for s_ in ('Left','Right'):
        leg=w.get(s_+'Leg',0)
        if leg>0: GN[s_+'Leg'].remove([v.index]); GN[s_+'Foot'].add([v.index],w.get(s_+'Foot',0)+leg,'REPLACE')
with bpy.context.temp_override(object=ob,active_object=ob):
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
# colour
def srgb(h): c=np.array(h)/255.0; return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
Wv=L2W(np.array([v.co[:] for v in me.vertices]))
C=np.tile(srgb(UP),(len(Wv),1))
rng=np.random.default_rng(3); C*=(1+rng.normal(0,0.03,(len(C),1)))
C[Wv[:,2]<0.018]=srgb(SOLE)                                            # sole + heel edge
for side in (1,-1):
    m=side*Wv[:,0]>0; yf=Wv[m][:,1].min()
    seam=m&(np.abs(Wv[:,1]-(yf+0.055))<0.004)&(Wv[:,2]>0.02); C[seam]*=0.7    # cap-toe seam
    toe=m&(Wv[:,1]<yf+0.055)&(Wv[:,2]>0.03); C[toe]*=1.08                   # polished toe
    lace=m&(Wv[:,1]>yf+0.07)&(Wv[:,1]<yf+0.16)&(Wv[:,2]>0.07)&(np.abs(Wv[:,0]-Wv[m][:,0].mean())<0.02); C[lace]*=0.8
ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel()); me.color_attributes.active_color=ca
mat=bpy.data.materials.get('M_'+NAME) or bpy.data.materials.new('M_'+NAME); me.materials.clear(); me.materials.append(mat)
ob.modifiers.new('Armature','ARMATURE').object=sk
# hide map: the feet below the shoe top
GL=lambda Q: np.stack([Q[:,0],Q[:,2],-Q[:,1]],-1); glb=GL(bco); G0=glb.min(0)-0.02; CELL=0.01; DIMS=np.ceil((glb.max(0)+0.02-G0)/CELL).astype(int)
hide=bco[:,2]<TOPZ-0.025
cc=np.floor((glb-G0)/CELL).astype(int); flat=(cc[:,0]*DIMS[1]+cc[:,1])*DIMS[2]+cc[:,2]; cells={}
for f_,h in zip(flat,hide): cells.setdefault(f_,[0,0]); cells[f_][0]+=int(h); cells[f_][1]+=1
hc=np.array(sorted(k for k,(a_,n_) in cells.items() if 2*a_>=n_ and a_>0),dtype=np.int64); runs=[]
if len(hc):
    s_=hc[0]; p_=s_
    for k in hc[1:]:
        if k!=p_+1: runs+=[int(s_),int(p_-s_+1)]; s_=k
        p_=k
    runs+=[int(s_),int(p_-s_+1)]
ob['hide']=json.dumps(dict(origin=[round(float(v),5) for v in G0],cell=CELL,dims=[int(d) for d in DIMS],runs=base64.b64encode(np.array(runs,dtype=np.uint32).tobytes()).decode()))
ob['slot']='feet'; ob['outfit']=OUTFIT
sk.data.pose_position='POSE'
print('@@'+json.dumps(dict(tris=sum(len(p.vertices)-2 for p in me.polygons),hidden_body_verts=int(hide.sum()))))
bpy.ops.wm.save_mainfile()
