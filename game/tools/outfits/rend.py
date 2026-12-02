"""Headless render helper. env: SHOW=comma objs, ACT, FRAMES=comma, CAM=x,y,z, TGT=x,y,z, ORTHO=scale, OUT=prefix, REST=1, IMPORT=glb"""
import bpy, os, math
from mathutils import Vector
E=os.environ.get
sc=bpy.context.scene
if E('IMPORT'):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=E('IMPORT'))
    new=[o for o in bpy.data.objects if o not in before]
    for o in new: o.name='IMP_'+o.name
if E('PRE'):
    exec(open(E('PRE')).read(), {'__name__':'pre'})
show=set(E('SHOW','Body').split(','))
for o in sc.objects:
    vis = o.name in show or (E('IMPORT') and o.name.startswith('IMP_') and o.type=='MESH')
    o.hide_render = not vis
    if o.type=='MESH' and o.name=='Body':
        for m in o.modifiers:
            if m.type=='MASK': m.show_render = False
if E('HIDE'):
    import json as _j, numpy as _np
    _b=bpy.data.objects['Body']; _R=_j.load(open(bpy.path.abspath('//base_manifest.json')))['regions']
    _hid=[_R.index(n) for n in E('HIDE').split(',')]
    _r=_np.zeros(len(_b.data.vertices)); _b.data.attributes['_region'].data.foreach_get('value',_r)
    _g=_b.vertex_groups.new(name='_vis'); _g.add([i for i in range(len(_r)) if int(_r[i]) not in _hid],1.0,'REPLACE')
    _m=_b.modifiers.new('_vismask','MASK'); _m.vertex_group='_vis'
sk=bpy.data.objects.get('Skeleton')
if sk:
    sk.data.pose_position = 'REST' if E('REST') else 'POSE'
    if E('ACT'): sk.animation_data.action=bpy.data.actions[E('ACT')]
imparm=[o for o in sc.objects if o.name.startswith('IMP_') and o.type=='ARMATURE']
cam=bpy.data.objects.new('DiagCam', bpy.data.cameras.new('DiagCam')); sc.collection.objects.link(cam)
cam.data.type='ORTHO'; cam.data.ortho_scale=float(E('ORTHO','0.6'))
cam.location=Vector(map(float,E('CAM','0,-3,1.0').split(',')))
d=Vector(map(float,E('TGT','0,0,1.0').split(',')))-cam.location
cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); sc.camera=cam
sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading
sh.light='STUDIO'; sh.color_type='TEXTURE'; sh.show_cavity=False
if E('POST'): exec(open(E('POST')).read())
sc.render.resolution_x=int(E('RX','500')); sc.render.resolution_y=int(E('RY','500')); sc.render.film_transparent=False
sc.world=sc.world or bpy.data.worlds.new('w')
for f in E('FRAMES','0').split(','):
    sc.frame_set(int(f)); sc.render.filepath=f"{E('OUT')}_{f}.png"; bpy.ops.render.render(write_still=True)
