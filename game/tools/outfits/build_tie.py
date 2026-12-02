"""Tie: a strip on the shirt front from the knot down past the top button; narrow knot, widening blade with a
pointed tip, 3 mm off the shirt (knot thicker). Weights from the body. Lavender with a soft paisley mottle."""
import bpy, bmesh, os, json, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
E=os.environ.get
NAME=E('TIE_NAME','Outfit_Suit_Tie'); OUTFIT=E('OUTFIT','suit'); SHIRT=E('SHIRT_OBJ','Outfit_Suit_Shirt')
COL=tuple(int(x) for x in E('TIE_COLOR','196,186,222').split(','))
sk=bpy.data.objects['Skeleton']; body=bpy.data.objects['Body']; sh=bpy.data.objects[SHIRT]
sk.data.pose_position='REST'; bpy.context.view_layer.update()
BW=np.array(body.matrix_world); BINV=np.linalg.inv(BW); W2L=lambda c: c@BINV[:3,:3].T+BINV[:3,3]; L2W=lambda c: c@BW[:3,:3].T+BW[:3,3]
def ss(a,lo,hi): t=np.clip((a-lo)/(hi-lo+1e-12),0,1); return t*t*(3-2*t)
if NAME in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[NAME])
b=bmesh.new(); b.from_mesh(sh.data); b.transform(sh.matrix_world); b.normal_update(); b.faces.ensure_lookup_table(); bvh=BVHTree.FromBMesh(b)
KNOT=float(E('KNOT_Z','1.505')); TIP=float(E('TIP_Z','1.03'))
zs=np.linspace(KNOT,TIP,34); NX=7
def surf(x,z):
    hit=bvh.ray_cast(Vector((x,-0.6,z)),Vector((0,1,0)))
    if hit[0] is None: return None,None
    n=np.array(hit[1]); n=n if n[1]<0 else -n
    return np.array(hit[0]),n
rows=[]
for z in zs:
    t=(KNOT-z)/(KNOT-TIP)
    w=0.018+0.026*ss(t,0.05,0.25)+0.0*t                 # knot ~3.6 cm → blade ~8.8 cm
    off=0.003+0.006*(1-ss(t,0.0,0.08))                  # the knot stands proud
    row=[]
    for k in range(NX):
        u=(k/(NX-1))*2-1; x=u*w
        zz=z-(0.035*(1-abs(u)) if t>0.97 else 0)*((t-0.97)/0.03 if t>0.97 else 0)   # pointed tip
        p,n=surf(x,zz)
        if p is None: row=None; break
        row.append(p+n*off)
    if row: rows.append(row)
bm=bmesh.new()
vs=[[bm.verts.new(Vector(W2L(np.array([p]))[0])) for p in r] for r in rows]
for a,c in zip(vs,vs[1:]):
    for k in range(NX-1): bm.faces.new((a[k],a[k+1],c[k+1],c[k]))
bm.normal_update()
# the game draws front faces only: every tie face must face forward (−y)
bmesh.ops.reverse_faces(bm,faces=[f for f in bm.faces if f.normal.y>0]); bm.normal_update()
me=bpy.data.meshes.new(NAME); bm.to_mesh(me); bm.free()
ob=bpy.data.objects.new(NAME,me); bpy.context.scene.collection.objects.link(ob)
ob.parent=sk; ob.matrix_parent_inverse=body.matrix_parent_inverse.copy(); ob.matrix_basis=body.matrix_basis.copy()
for f in me.polygons: f.use_smooth=True
for g in body.vertex_groups: ob.vertex_groups.new(name=g.name)
dt=ob.modifiers.new('dt','DATA_TRANSFER'); dt.object=body; dt.use_vert_data=True; dt.data_types_verts={'VGROUP_WEIGHTS'}
dt.vert_mapping='POLYINTERP_NEAREST'; dt.layers_vgroup_select_src='ALL'; dt.layers_vgroup_select_dst='NAME'
bpy.context.view_layer.objects.active=ob
with bpy.context.temp_override(object=ob,active_object=ob):
    bpy.ops.object.modifier_apply(modifier='dt')
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=0.5,repeat=2)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
def srgb(h): c=np.array(h)/255.0; return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
Wv=L2W(np.array([v.co[:] for v in me.vertices])); C=np.tile(srgb(COL),(len(Wv),1))
C*=(1+0.07*np.sin(Wv[:,2]*260)*np.sin(Wv[:,0]*310+Wv[:,2]*90))[:,None]   # paisley-ish mottle
C[Wv[:,2]>KNOT-0.045]*=0.9                                               # knot in shade
ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel()); me.color_attributes.active_color=ca
mat=bpy.data.materials.get('M_'+NAME) or bpy.data.materials.new('M_'+NAME); me.materials.append(mat)
ob.modifiers.new('Armature','ARMATURE').object=sk
ob['slot']='tie'; ob['outfit']=OUTFIT
sk.data.pose_position='POSE'
print('@@'+json.dumps(dict(rows=len(rows),tris=sum(len(p.vertices)-2 for p in me.polygons))))
bpy.ops.wm.save_mainfile()
