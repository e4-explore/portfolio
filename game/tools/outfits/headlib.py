"""Shared helpers: texture as numpy, UV rasterizer, head face data."""
import bpy, numpy as np, bmesh
def img_np(img):
    w,h=img.size; a=np.empty(w*h*4,np.float32); img.pixels.foreach_get(a); return a.reshape(h,w,4)
def np_img(name, arr, path=None):
    h,w=arr.shape[:2]; img=bpy.data.images.get(name) or bpy.data.images.new(name,w,h,alpha=True)
    if tuple(img.size)!=(w,h): img.scale(w,h)
    a=arr if arr.shape[2]==4 else np.dstack([arr,np.ones((h,w))])
    img.pixels.foreach_set(a.astype(np.float32).ravel())
    if path: img.filepath_raw=path; img.file_format='PNG'; img.save()
    return img
def raster(tris_uv, W, H, vals=None):
    """tris_uv: (n,3,2) in 0..1; returns int map of tri index+1 (0 = none)."""
    out=np.zeros((H,W),np.int32)
    P=tris_uv*np.array([W,H])
    for i,t in enumerate(P):
        x0,y0=np.floor(t.min(0)).astype(int); x1,y1=np.ceil(t.max(0)).astype(int)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,W-1);y1=min(y1,H-1)
        if x1<x0 or y1<y0: continue
        xs,ys=np.meshgrid(np.arange(x0,x1+1)+0.5,np.arange(y0,y1+1)+0.5)
        a,b,c=t; v0=c-a; v1=b-a
        d00=v0@v0; d01=v0@v1; d11=v1@v1; den=d00*d11-d01*d01
        if abs(den)<1e-12: continue
        px=xs-a[0]; py=ys-a[1]
        d20=px*v0[0]+py*v0[1]; d21=px*v1[0]+py*v1[1]
        u=(d11*d20-d01*d21)/den; v=(d00*d21-d01*d20)/den
        m=(u>=-0.02)&(v>=-0.02)&(u+v<=1.04)
        out[y0:y1+1,x0:x1+1][m]=i+1
    return out
def mesh_tris(ob):
    me=ob.data; me.calc_loop_triangles()
    uv=me.uv_layers.active.data
    T=[];F=[];V=[]
    for lt in me.loop_triangles:
        T.append([uv[l].uv[:] for l in lt.loops]); F.append(lt.polygon_index); V.append(list(lt.vertices))
    return np.array(T),np.array(F),np.array(V)
def dilate(m, n):
    m=m.copy()
    for _ in range(n):
        m2=m.copy(); m2[1:]|=m[:-1]; m2[:-1]|=m[1:]; m2[:,1:]|=m[:,:-1]; m2[:,:-1]|=m[:,1:]; m=m2
    return m
def blur(a, r):
    """box blur (separable), r px, edges clamped"""
    if r<=0: return a
    k=2*r+1
    def b1(x,ax):
        c=np.cumsum(np.pad(x,[(r+1,r) if i==ax else (0,0) for i in range(x.ndim)],mode='edge'),axis=ax)
        sl1=[slice(None)]*x.ndim; sl0=[slice(None)]*x.ndim
        sl1[ax]=slice(k,None); sl0[ax]=slice(0,-k)
        return (c[tuple(sl1)]-c[tuple(sl0)])/k
    return b1(b1(a,0),1)
def normconv(col, known, r, iters=3):
    """fill unknown texels from known ones by normalised box blur, growing radius"""
    out=col.copy(); k=known.astype(np.float32)
    for i in range(iters):
        rr=r*(2**i)
        num=blur(out*k[...,None],rr); den=blur(k,rr)[...,None]
        fill=num/np.maximum(den,1e-6)
        upd=(~known)&(den[...,0]>1e-3)
        out[upd]=fill[upd]; known=known|upd; k=known.astype(np.float32)
    return out

def raster_bary(tris_uv, W, H):
    """like raster, plus barycentric weights (H,W,3)"""
    out=np.zeros((H,W),np.int32); B=np.zeros((H,W,3),np.float32)
    P=tris_uv*np.array([W,H])
    for i,t in enumerate(P):
        x0,y0=np.floor(t.min(0)).astype(int); x1,y1=np.ceil(t.max(0)).astype(int)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,W-1);y1=min(y1,H-1)
        if x1<x0 or y1<y0: continue
        xs,ys=np.meshgrid(np.arange(x0,x1+1)+0.5,np.arange(y0,y1+1)+0.5)
        a,b,c=t; v0=c-a; v1=b-a
        d00=v0@v0; d01=v0@v1; d11=v1@v1; den=d00*d11-d01*d01
        if abs(den)<1e-12: continue
        px=xs-a[0]; py=ys-a[1]
        d20=px*v0[0]+py*v0[1]; d21=px*v1[0]+py*v1[1]
        wc=(d11*d20-d01*d21)/den; wb=(d00*d21-d01*d20)/den
        m=(wc>=-0.03)&(wb>=-0.03)&(wc+wb<=1.06)
        out[y0:y1+1,x0:x1+1][m]=i+1
        bb=B[y0:y1+1,x0:x1+1]; bb[m]=np.stack([1-wb-wc,wb,wc],-1)[m]
    return out,B
def box3(a,r):
    for ax in range(3):
        k=2*r+1; pad=[(0,0)]*a.ndim; pad[ax]=(r+1,r)
        c=np.cumsum(np.pad(a,pad,mode='constant'),axis=ax)
        s1=[slice(None)]*a.ndim; s0=[slice(None)]*a.ndim; s1[ax]=slice(k,None); s0[ax]=slice(0,-k)
        a=c[tuple(s1)]-c[tuple(s0)]
    return a
class Vox:
    def __init__(s, pts, vs=0.002):
        s.lo=pts.min(0)-0.02; s.vs=vs; s.shape=tuple(((pts.max(0)+0.02-s.lo)/vs).astype(int)+1)
    def ijk(s,p): return tuple(np.clip(((p-s.lo)/s.vs).astype(int),0,np.array(s.shape)-1).T)
    def fill(s, pts, vals, known, query, radii=(1,2,4,8,16)):
        vals=vals.reshape(len(vals),-1); C=vals.shape[1]
        S=np.zeros(s.shape+(C,),np.float32); N=np.zeros(s.shape,np.float32)
        ii=s.ijk(pts[known]); np.add.at(S,ii,vals[known]); np.add.at(N,ii,1)
        qi=s.ijk(query); out=np.zeros((len(query),C),np.float32); done=np.zeros(len(query),bool)
        for r in radii:
            Sb=np.stack([box3(S[...,c],r) for c in range(C)],-1); Nb=box3(N,r)
            n=Nb[qi]; ok=(n>0.5)&~done
            out[ok]=Sb[qi][ok]/n[ok,None]; done|=ok
        return out, done

def seam_safe_normals(me, region=None):
    """Smooth per-position normals (UV-split vertices share one), written as custom split normals.
    region: optional bool array of vertices to update (others keep their current normal)."""
    import bmesh as _bm
    co=np.array([v.co[:] for v in me.vertices])
    key=np.round(co/max(np.abs(co).max(),1e-6)*1e6).astype(np.int64)
    _,gid=np.unique(key,axis=0,return_inverse=True); gid=gid.ravel(); G=gid.max()+1
    fn=np.zeros((G,3))
    for p in me.polygons:
        n=np.array(p.normal[:])*p.area
        for vi in p.vertices: fn[gid[vi]]+=n
    fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-12
    cur=np.array([v.normal[:] for v in me.vertices])
    if me.has_custom_normals:
        cl=np.zeros(len(me.loops)*3); me.corner_normals.foreach_get('vector',cl); cl=cl.reshape(-1,3)
        cur=np.zeros((len(me.vertices),3))
        for l in me.loops: cur[l.vertex_index]=cl[l.index]
    out=cur.copy()
    sel=np.ones(len(me.vertices),bool) if region is None else region
    out[sel]=fn[gid[sel]]
    me.normals_split_custom_set_from_vertices([tuple(n) for n in out])
