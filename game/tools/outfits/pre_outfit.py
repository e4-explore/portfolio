# Preview only: hide body triangles covered by the outfit (same rule the game uses), via a temp mask.
import bpy, json, base64, numpy as np
body=bpy.data.objects['Body']; BW=np.array(body.matrix_world)
co=np.array([v.co[:] for v in body.data.vertices])@BW[:3,:3].T+BW[:3,3]
gl=np.stack([co[:,0],co[:,2],-co[:,1]],-1)
hide=np.zeros(len(co),bool)
for o in bpy.data.objects:
    import os as _os
    if not o.name.startswith('Outfit_') or 'hide' not in o or o.name not in _os.environ.get('SHOW','').split(','): continue
    h=json.loads(o['hide']); G0=np.array(h['origin']); D=np.array(h['dims']); r=np.frombuffer(base64.b64decode(h['runs']),dtype=np.uint32).reshape(-1,2)
    c=np.floor((gl-G0)/h['cell']).astype(np.int64); f=(c[:,0]*D[1]+c[:,1])*D[2]+c[:,2]
    st=r[:,0].astype(np.int64); en=st+r[:,1]
    k=np.searchsorted(st,f,side='right')-1; ok=(k>=0)&(f<en[np.clip(k,0,None)])
    hide|=ok
# same rule as the game: drop body triangles with at least two hidden corners (preview copy only)
import bmesh as _bm
_m=body.data.copy(); _b=_bm.new(); _b.from_mesh(_m)
_b.faces.ensure_lookup_table()
_bm.ops.delete(_b,geom=[f for f in _b.faces if sum(hide[v.index] for v in f.verts)>=2],context='FACES')
_b.to_mesh(_m); _b.free(); body.data=_m
print('@@hidden',int(hide.sum()))
# preview colour: Workbench texture mode uses the material colour for untextured objects
for o in bpy.data.objects:
    if o.name.startswith('Outfit_') and o.data.color_attributes:
        a=o.data.color_attributes[0]; import numpy as _n
        d=_n.zeros(len(a.data)*4,_n.float32); a.data.foreach_get('color',d); m=d.reshape(-1,4).mean(0)
        o.data.materials[0].diffuse_color=(m[0],m[1],m[2],1)
