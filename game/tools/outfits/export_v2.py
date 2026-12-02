import bpy, os
TEX=int(os.environ.get('TEX','2048'))
sk=bpy.data.objects['Skeleton']; body=bpy.data.objects['Body']
for img in bpy.data.images:
    if img.size[0]>TEX: img.scale(TEX,TEX)
names=os.environ.get('OBJS','Skeleton,Body').split(',')
for o in bpy.data.objects:
    if o.name in bpy.context.view_layer.objects: o.hide_set(False); o.select_set(o.name in names)
bpy.context.view_layer.objects.active=sk
sk.data.pose_position='POSE'; sk.animation_data.action=bpy.data.actions['Idle']
for o in bpy.data.objects:   # garments: export only their own custom props as extras
    if not o.name.startswith('Outfit_'):
        for k in [k for k in o.keys() if not k.startswith('_')]: del o[k]
out=os.path.expanduser('~/Blender/character/export/character_v2_raw.glb')
r=bpy.ops.export_scene.gltf(filepath=out,use_selection=True,export_format='GLB',export_yup=True,export_texcoords=True,export_normals=True,
  export_materials='EXPORT',export_image_format='AUTO',export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_influence_nb=4,
  export_def_bones=False,export_leaf_bone=False,export_morph=False,export_cameras=False,export_lights=False,export_force_sampling=True,
  export_frame_step=1,export_anim_single_armature=True,export_reset_pose_bones=True,export_attributes=True,
  export_vertex_color='ACTIVE',export_extras=True)
print('@@',r,os.path.getsize(out))
