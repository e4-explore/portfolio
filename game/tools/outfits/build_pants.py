"""Procedural sweatpants on the locked base: smooth tubes per leg sized from the leg's own cross-sections,
a hip section that drapes over the crotch, elastic waist and cuffs, turned-in hems, weights from the body."""
import bpy, bmesh, os, json, math, base64, numpy as np
from mathutils import Vector
E=os.environ.get
sk=bpy.data.objects['Skeleton']; body=bpy.data.objects['Body']
sk.data.pose_position='REST'; bpy.context.view_layer.update()
BW=np.array(body.matrix_world); L2W=lambda c: c@BW[:3,:3].T+BW[:3,3]
BINV=np.linalg.inv(BW); W2L=lambda c: c@BINV[:3,:3].T+BINV[:3,3]
bco=L2W(np.array([v.co[:] for v in body.data.vertices]))
_rg=np.zeros(len(bco)); body.data.attributes['_region'].data.foreach_get('value',_rg)
TORSO=~np.isin(_rg.astype(int),[3,4,5])   # leave out upper arms, forearms and hands (they hang beside the hips)
def ss(a,lo,hi): t=np.clip((a-lo)/(hi-lo+1e-12),0,1); return t*t*(3-2*t)
def bump(a,c,w): return np.clip(1-((a-c)/w)**2,0,1)**2
NAME=E('PANTS_NAME','Outfit_Sweatpants'); OUTFIT=E('OUTFIT','casual'); STYLE=E('PANTS_STYLE','sweat')   # sweat | dress
PCOL=tuple(int(x) for x in E('PANTS_COLOR','46,48,54').split(','))
if NAME in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[NAME])
CUFF=float(E('CUFF_Z','0.112')); WAIST=float(E('WAIST_Z','1.035')); CROTCH=float(E('CROTCH_Z','0.80'))
SEG=int(E('SEG','32')); DZ=0.015
SHORTS_LO=float(E('SHORTS_LO','0.66')); SHORTS_HI=float(E('SHORTS_HI','1.06'))   # where the scan's boxer-shorts layer sits
amw=sk.matrix_world
def bone_pt(name, t):  # point along a bone, world
    b=sk.data.bones[name]; return np.array(amw@(b.head_local.lerp(b.tail_local,t)))
def leg_center(side,z):
    chain=[bone_pt(side+'UpLeg',0),bone_pt(side+'Leg',0),bone_pt(side+'Foot',0)]
    zs=[c[2] for c in chain]
    for a,b in zip(chain,chain[1:]):
        if b[2]<=z<=a[2]+1e-6: t=(a[2]-z)/(a[2]-b[2]+1e-9); return a+(b-a)*t
    return chain[0] if z>zs[0] else chain[-1]
ANG=np.linspace(0,2*np.pi,SEG,endpoint=False)
def polar_radius(pts,c,smooth=2,pct=100):
    d=pts[:,:2]-c[:2]; th=np.arctan2(d[:,1],d[:,0])%(2*np.pi); r=np.hypot(d[:,0],d[:,1])
    out=np.zeros(SEG)
    for k,a in enumerate(ANG):
        w=np.abs(((th-a+np.pi)%(2*np.pi))-np.pi)<(np.pi/SEG*1.6)
        out[k]=np.percentile(r[w],pct) if w.any() else np.nan
    # fill gaps, circular smoothing
    if np.isnan(out).any():
        idx=np.arange(SEG); good=~np.isnan(out); out=np.interp(idx,idx[good],out[good],period=SEG)
    for it in range(smooth): out=0.5*out+0.25*(np.roll(out,1)+np.roll(out,-1))
    return out
def ease(z):
    K=float(E('BAGGY','0.35'))   # looseness: 1 = the first (baggy) fit; 0.35 = relaxed sweatpants
    o=0.010+K*(0.006+0.010*ss(z,0.92,0.80)+0.004*ss(z,0.62,0.45))
    if STYLE=='sweat': o=o*(1-ss(z,0.185,0.14))+0.008*ss(z,0.185,0.14)   # elastic cuff
    return np.where(z>0.975,0.011,o)
rings=[]   # (verts list of SEG world points)
_pn=bco[(np.abs(bco[:,2]-0.95)<0.02)&(np.abs(bco[:,0])<0.25)]; PCY=float((_pn[:,1].min()+_pn[:,1].max())/2)
def leg_rings(side):
    sgn=1 if side=='Left' else -1
    zs=np.arange(CUFF,WAIST+1e-6,DZ)
    # pass 1: centre of the leg's own cross-section per slice, then smoothed along the leg
    C=[]
    for z in zs:
        c=leg_center(side,z)
        for it in range(3):
            near=bco[(np.abs(bco[:,2]-z)<0.010)&(sgn*bco[:,0]>0.01)&(np.hypot(bco[:,0]-c[0],bco[:,1]-c[1])<(0.16 if it==0 else 0.14))]
            if len(near)<=8: break
            mid=(near[:,:2].min(0)+near[:,:2].max(0))/2; c=np.array([mid[0],mid[1],z])
        C.append(np.array(c,float))
    C=np.array(C)
    for it in range(int(E('CSMOOTH','20'))): C[1:-1,:2]=0.5*C[1:-1,:2]+0.25*(C[:-2,:2]+C[2:,:2])
    # straight-leg trousers hang on a straight line: fit one from ankle to crotch, blend into the hips above
    fit=(zs>CUFF+0.02)&(zs<CROTCH-0.04)
    A_=np.c_[zs[fit],np.ones(fit.sum())]
    cx=np.linalg.lstsq(A_,C[fit,0],rcond=None)[0]; cy=np.linalg.lstsq(A_,C[fit,1],rcond=None)[0]
    lin=np.c_[zs*cx[0]+cx[1], zs*cy[0]+cy[1]]
    bl=ss(zs,CROTCH-0.06,CROTCH+0.04)[:,None]
    C[:,:2]=lin*(1-bl)+C[:,:2]*bl
    C=list(C)
    # pass 2: outline around the smoothed centre line
    R=[]
    for i,z in enumerate(zs):
        c=C[i]; near=bco[(np.abs(bco[:,2]-z)<0.010)&(sgn*bco[:,0]>0.01)&(np.hypot(bco[:,0]-c[0],bco[:,1]-c[1])<0.14)]
        pct=float(E('SKIN_PCT','30')) if SHORTS_LO<z<SHORTS_HI else 95
        R.append(polar_radius(near,c,smooth=4,pct=pct) if len(near)>8 else None)
    # fill/smooth along z
    good=[i for i,r in enumerate(R) if r is not None]
    R=np.array([R[i] if R[i] is not None else R[min(good,key=lambda g:abs(g-i))] for i in range(len(R))])
    for it in range(int(E('ZSMOOTH','14'))): R[1:-1]=0.5*R[1:-1]+0.25*(R[:-2]+R[2:])
    # straight leg: one width from below the hip to the shin, then a gentle taper to the ankle
    RE=np.array([R[i]+ease(z) for i,z in enumerate(zs)])
    mid=(zs>float(E('STRAIGHT_LO','0.30')))&(zs<float(E('STRAIGHT_HI','0.62')))
    straight=np.percentile(RE[mid],float(E('STRAIGHT_PCT','85')),axis=0)+float(E('LEG_EXTRA','0.004'))
    ankle=RE[0]+float(E('CUFF_EXTRA','0.004'))
    _ri=int(np.argmin(np.abs(zs-(CROTCH-0.04)))); REF=np.max(RE[max(_ri-2,0):_ri+1],axis=0)
    RS=[]
    for i,z in enumerate(zs):
        r_=straight*ss(z,CUFF,float(E('TAPER_TOP','0.32')))+ankle*(1-ss(z,CUFF,float(E('TAPER_TOP','0.32'))))   # taper to the ankle
        up=ss(z,0.58,CROTCH-0.02); r_=r_*(1-up)+np.maximum(REF,straight)*up                                     # into the thigh / seat
        RS.append(np.maximum(r_, RE[i]*(1-up)*0+ (RE[i] if z<0.16 else 0)))
    # above the crotch each leg becomes one half of the hip outline (the halves meet at the centre seam)
    cz=int(np.argmin(np.abs(zs-CROTCH))); Lc=np.array(C[cz][:2])
    OV=0.0015
    PR={}
    for i,z in enumerate(zs):
        if z<CROTCH-0.06: continue
        near=bco[(np.abs(bco[:,2]-z)<0.010)&(np.abs(bco[:,0])<0.30)&TORSO]
        pct=float(E('HIP_PCT','35')) if z<SHORTS_HI else 95
        PR[i]=polar_radius(near,np.array([0,PCY,z]),smooth=4,pct=pct)
    ks=sorted(PR); A=np.array([PR[k] for k in ks])
    for it in range(6): A[1:-1]=0.5*A[1:-1]+0.25*(A[:-2]+A[2:])
    HE=float(E('HIP_EASE','0.6'))   # hips/waist sit closer than the legs
    for j,k in enumerate(ks): PR[k]=A[j]+ease(zs[k])*(1-(1-HE)*ss(zs[k],CROTCH,CROTCH+0.08))
    T=np.linspace(0,0.40,401)
    out=[]
    for i,z in enumerate(zs):
        w=ss(z,CROTCH-0.05,CROTCH+0.03)
        if w<=0:
            c=C[i]; r=RS[i]
        else:
            c=np.array([C[i][0]*(1-w)+Lc[0]*w, C[i][1]*(1-w)+Lc[1]*w, z])
            half=np.zeros(SEG)
            for k,a_ in enumerate(ANG):
                q=c[:2][None,:]+T[:,None]*np.array([np.cos(a_),np.sin(a_)])[None,:]
                d=q-np.array([0,PCY]); th=np.arctan2(d[:,1],d[:,0])%(2*np.pi)
                outline=np.interp(th,np.append(ANG,2*np.pi),np.append(PR[i],PR[i][0]))
                bad=(np.hypot(d[:,0],d[:,1])>outline)|(sgn*q[:,0]<-OV)
                half[k]=T[np.argmax(bad)] if bad.any() else T[-1]
            r=RS[i]*(1-w)+half*w
        # no pinch where the leg meets the hip: outside the inner seam, the cloth never narrows going up
        if out and CROTCH-0.20<z<CROTCH+0.03:
            prev=out[-1]; pr_=np.hypot(prev[:,0]-c[0],prev[:,1]-c[1])
            outer=(np.cos(ANG)*sgn)>-0.35
            r=np.where(outer,np.maximum(r,pr_),r)
        out.append(np.stack([c[0]+r*np.cos(ANG),c[1]+r*np.sin(ANG),np.full(SEG,z)],-1))
    TH=[i for i,z in enumerate(zs) if 0.30<z<CROTCH+0.02]
    if TH:
        cs=[np.array([o[:,0].mean(),o[:,1].mean()]) for o in out]
        Rr=np.array([np.hypot(out[i][:,0]-cs[i][0],out[i][:,1]-cs[i][1]) for i in range(len(out))])
        for it in range(int(E('THIGH_SMOOTH','24'))):
            Rn=Rr.copy()
            for i in TH:
                if 0<i<len(out)-1: Rn[i]=0.5*Rr[i]+0.25*(Rr[i-1]+Rr[i+1])
            Rr=Rn
        for i in TH:
            out[i]=np.stack([cs[i][0]+Rr[i]*np.cos(ANG),cs[i][1]+Rr[i]*np.sin(ANG),out[i][:,2]],-1)
    # drape: from the seat down the cloth bridges hollows; it may only narrow slowly going down
    cs=[np.array([o[:,0].mean(),o[:,1].mean()]) for o in out]
    Rr=np.array([np.hypot(out[i][:,0]-cs[i][0],out[i][:,1]-cs[i][1]) for i in range(len(out))])
    ow=ss(np.cos(ANG)*sgn,-0.75,-0.35)       # 1 outside, fading to 0 toward the inner seam
    outer=ow>0.5
    TP=float(E('DRAPE_TAPER','0.12'))*DZ
    for i in range(len(out)-2,-1,-1):
        if zs[i]<float(E('DRAPE_LO','0.40')): break
        Rr[i]=Rr[i]+ow*np.maximum(0,(Rr[i+1]-TP)-Rr[i])
    for it in range(int(E('DRAPE_SMOOTH','16'))):   # soften the corners the rule leaves
        Rn=Rr.copy(); Rn[1:-1]=0.5*Rr[1:-1]+0.25*(Rr[:-2]+Rr[2:]); Rr=Rr+ow[None,:]*(Rn-Rr)
    for i,z in enumerate(zs):
        if z>=float(E('DRAPE_LO','0.40'))-0.05:
            out[i]=np.stack([cs[i][0]+Rr[i]*np.cos(ANG),cs[i][1]+Rr[i]*np.sin(ANG),out[i][:,2]],-1)
    if STYLE=='dress':   # dress hem: continue down to the shoe, a touch wider, lower at the front (slight break)
        HEM=float(E('HEM_Z','0.075')); r0=out[0]; c0=r0[:,:2].mean(0)
        zz=np.arange(CUFF-DZ,HEM-1e-6,-DZ)
        if len(zz)==0 or zz[-1]>HEM+1e-4: zz=np.append(zz,HEM)
        ext=[]
        for z in zz:
            t=(CUFF-z)/(CUFF-HEM)
            d=r0[:,:2]-c0; ring=np.c_[c0+d*(1+0.05*t), np.full(SEG,z)]
            ring[:,2]-=0.012*t*np.clip(-np.sin(ANG),0,1)   # front (−y) drops lower than the back
            ext.append(ring)
        out=ext[::-1]+out
        zs=np.concatenate([zz[::-1],zs])
    return out
def pelvis_rings():
    zs=np.arange(CROTCH,WAIST+1e-6,DZ)
    R=[];C=[]
    for z in zs:
        near=bco[(np.abs(bco[:,2]-z)<0.010)&(np.abs(bco[:,0])<0.30)]
        c=np.array([0.0,near[:,1].mean() if len(near) else 0.03,z])
        R.append(polar_radius(near,c,smooth=3,pct=float(E('SKIN_PCT','30')) if z<SHORTS_HI else 95)); C.append(c)
    R=np.array(R)
    for it in range(3): R[1:-1]=0.5*R[1:-1]+0.25*(R[:-2]+R[2:])
    return [np.stack([C[i][0]+(R[i]+ease(z))*np.cos(ANG),C[i][1]+(R[i]+ease(z))*np.sin(ANG),np.full(SEG,z)],-1) for i,z in enumerate(zs)], C
bm=bmesh.new()
def tube(rings_, cap_bottom=None, lip_top=0, lip_bottom=0):
    vs=[[bm.verts.new(Vector(p)) for p in ring] for ring in rings_]
    for a,b in zip(vs,vs[1:]):
        for k in range(SEG):
            bm.faces.new((a[k],a[(k+1)%SEG],b[(k+1)%SEG],b[k]))
    def lip(ring,inward,dz):
        c=np.mean([v.co for v in ring],axis=0)
        nv=[]
        for v in ring:
            d=np.array(v.co)-c; d[2]=0; d/=np.linalg.norm(d)+1e-9
            nv.append(bm.verts.new(Vector(np.array(v.co)-d*inward+np.array([0,0,dz]))))
        for k in range(SEG): bm.faces.new((ring[k],nv[k],nv[(k+1)%SEG],ring[(k+1)%SEG]))
    if lip_bottom: lip(vs[0],lip_bottom,0.012)
    if lip_top: lip(vs[-1],lip_top,-0.012)
    if cap_bottom is not None:
        cv=bm.verts.new(Vector(cap_bottom))
        for k in range(SEG): bm.faces.new((vs[0][(k+1)%SEG],vs[0][k],cv))
for side in ('Left','Right'):
    tube(leg_rings(side),lip_bottom=0.009,lip_top=0.010)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from orient import orient_outward
def _leg_axis(c):
    if c[2]>CROTCH: return np.array([0,0.03,c[2]])
    side='Left' if c[0]>0 else 'Right'; a=leg_center(side,c[2]); return np.array([a[0],a[1],c[2]])
flipped=orient_outward(bm,lambda q: q,np,_leg_axis)
# world -> body-local, then object
P=np.array([v.co[:] for v in bm.verts]); L=W2L(P)
for v,l in zip(bm.verts,L): v.co=Vector(l)
me=bpy.data.meshes.new(NAME); bm.to_mesh(me); bm.free()
ob=bpy.data.objects.new(NAME,me); bpy.context.scene.collection.objects.link(ob)
ob.parent=sk; ob.matrix_parent_inverse=body.matrix_parent_inverse.copy(); ob.matrix_basis=body.matrix_basis.copy()
for f in me.polygons: f.use_smooth=True
# weights from the body (nearest surface, interpolated), then smoothed
for g in body.vertex_groups: ob.vertex_groups.new(name=g.name)
dt=ob.modifiers.new('dt','DATA_TRANSFER'); dt.object=body; dt.use_vert_data=True; dt.data_types_verts={'VGROUP_WEIGHTS'}
dt.vert_mapping='POLYINTERP_NEAREST'; dt.layers_vgroup_select_src='ALL'; dt.layers_vgroup_select_dst='NAME'
bpy.context.view_layer.objects.active=ob
with bpy.context.temp_override(object=ob,active_object=ob):
    bpy.ops.object.modifier_apply(modifier='dt')
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=0.5,repeat=3)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
# the crotch cap and inner hip follow the pelvis, not one thigh
GN={g.name:g for g in ob.vertex_groups}
Wv=L2W(np.array([v.co[:] for v in me.vertices]))
for v in me.vertices:
    p=Wv[v.index]
    f=(1-ss(abs(p[0]),0.03,0.09))*(1-ss(p[2],CROTCH-0.02,CROTCH+0.05))
    if f<=0: continue
    w={ob.vertex_groups[g.group].name:g.weight for g in v.groups}
    leg=sum(w.get(n,0) for n in ('LeftUpLeg','RightUpLeg'))
    for n in ('LeftUpLeg','RightUpLeg'):
        if n in w: GN[n].add([v.index],w[n]*(1-f),'REPLACE')
    GN['Hips'].add([v.index],w.get('Hips',0)+leg*f,'REPLACE')
# colour: charcoal, darker waistband and cuffs, soft cavity shading
def srgb(h): c=np.array(h)/255.0; return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
C=np.tile(srgb(PCOL),(len(Wv),1))
if STYLE=='sweat': C[Wv[:,2]>0.975]*=0.80; C[Wv[:,2]<0.185]*=0.86
else:   # tweed: fine fleck + a faint pressed crease down the front of each leg
    rng=np.random.default_rng(7); C*=(1+rng.normal(0,0.06,(len(C),1)))
    ax=np.where(Wv[:,0]>0,0.135,-0.145); C[(np.abs(Wv[:,0]-ax)<0.006)&(Wv[:,1]<0)&(Wv[:,2]<0.75)]*=0.82
ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel())
me.color_attributes.active_color=ca
for o in bpy.context.selected_objects: o.select_set(False)
ob.select_set(True)
with bpy.context.temp_override(object=ob,active_object=ob,selected_objects=[ob]):
    bpy.ops.object.mode_set(mode='VERTEX_PAINT')
    bpy.ops.paint.vertex_color_dirt(blur_strength=1.0,blur_iterations=2,clean_angle=3.14159,dirt_angle=0.0,dirt_only=True,normalize=True)
    bpy.ops.object.mode_set(mode='OBJECT')
D=np.zeros(len(C)*4,np.float32); ca.data.foreach_get('color',D); D=D.reshape(-1,4)[:,:3]
ca.data.foreach_set('color',np.c_[C*0.6+D*0.4,np.ones(len(C))].astype(np.float32).ravel())
mat=bpy.data.materials.get('M_'+NAME) or bpy.data.materials.new('M_'+NAME); me.materials.append(mat)
am=ob.modifiers.new('Armature','ARMATURE'); am.object=sk
# hide map: everything between the cuffs and the waist, 3 cm in from both
GL=lambda P: np.stack([P[:,0],P[:,2],-P[:,1]],-1)
glb=GL(bco); G0=glb.min(0)-0.02; CELL=0.01; DIMS=np.ceil((glb.max(0)+0.02-G0)/CELL).astype(int)
hide=(bco[:,2]>CUFF+0.03)&(bco[:,2]<WAIST-0.03)&(np.abs(bco[:,0])<0.32)
c=np.floor((glb-G0)/CELL).astype(int); flat=(c[:,0]*DIMS[1]+c[:,1])*DIMS[2]+c[:,2]
cells={}
for f_,h in zip(flat,hide): cells.setdefault(f_,[0,0]); cells[f_][0]+=int(h); cells[f_][1]+=1
hc=np.array(sorted(k for k,(a_,n_) in cells.items() if 2*a_>=n_ and a_>0),dtype=np.int64); runs=[]   # majority-hidden cells
if len(hc):
    s_=hc[0]; p_=s_
    for k in hc[1:]:
        if k!=p_+1: runs+=[int(s_),int(p_-s_+1)]; s_=k
        p_=k
    runs+=[int(s_),int(p_-s_+1)]
ob['hide']=json.dumps(dict(origin=[round(float(x),5) for x in G0],cell=CELL,dims=[int(d) for d in DIMS],runs=base64.b64encode(np.array(runs,dtype=np.uint32).tobytes()).decode()))
ob['slot']='bottom'; ob['outfit']=OUTFIT
sk.data.pose_position='POSE'
print('@@'+json.dumps(dict(flipped=flipped,tris=sum(len(p.vertices)-2 for p in me.polygons),hidden_body_verts=int(hide.sum()))))
bpy.ops.wm.save_mainfile()
