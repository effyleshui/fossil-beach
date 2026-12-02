import bpy,math,os
root=os.path.dirname(os.path.abspath(__file__))
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 ca=o.data.color_attributes.get('Painterly pigment')
 if not ca:continue
 for i,v in enumerate(o.data.vertices):
  p=o.matrix_world@v.co;r=math.hypot(p.x,p.y)
  if r<66:
   t=max(0,min(1,(r-62)/4));t=t*t*(3-2*t);c=ca.data[i].color
   ca.data[i].color=tuple(a*(1-t)+b*t for a,b in zip((.84,.83,.79,1),c))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Fossil Bay - Painted.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(root,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
