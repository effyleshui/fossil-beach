"""修复底面连接并合并静态碎岩，供 Blender 内执行。"""
import bpy,bmesh,os
ROOT=os.path.dirname(os.path.abspath(__file__))
terrain=next(o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('Bay / beach'))
bm=bmesh.new();bm.from_mesh(terrain.data)
bottom=[f for f in bm.faces if all(abs(v.co.z+3)<.001 for v in f.verts)]
bmesh.ops.delete(bm,geom=bottom,context='FACES_ONLY')
wire=[e for e in bm.edges if not e.link_faces]
if wire:bmesh.ops.delete(bm,geom=wire,context='EDGES')
boundary=[e for e in bm.edges if len(e.link_faces)==1 and all(abs(v.co.z+3)<.001 for v in e.verts)]
if boundary:bmesh.ops.holes_fill(bm,edges=boundary,sides=0)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(terrain.data);bm.free();terrain.data.update()
rocks=[o for o in bpy.context.scene.objects if o.type=='MESH' and o!=terrain]
bpy.ops.object.select_all(action='DESELECT')
for o in rocks:o.select_set(True)
if rocks:bpy.context.view_layer.objects.active=rocks[0];bpy.ops.object.join();bpy.context.object.name='Static geology / joined rock strata'
bpy.ops.object.select_all(action='DESELECT')
# 清除已不用的旧材质和贴图；新版场景完全不依赖图片。
bpy.data.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Fossil Bay.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
print('SOLID_BAY_FINISHED')
