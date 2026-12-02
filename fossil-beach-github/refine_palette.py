"""在绘画版场景内执行：悬崖统一米黄底色，保留已有重色，移除坑口二维描线。"""
import bpy,os,json,math
ROOT=os.path.dirname(os.path.abspath(__file__))
for o in list(bpy.context.scene.objects):
 if o.name in ['Chalk scumble','Cobalt fragments','Sienna fragments','Violet fragments','Graphite strokes']:bpy.data.objects.remove(o,do_unlink=True)
count=0
for o in bpy.context.scene.objects:
 if o.type!='MESH' or not o.data.color_attributes.get('Painterly pigment'):continue
 ca=o.data.color_attributes['Painterly pigment']
 for i,v in enumerate(o.data.vertices):
  p=o.matrix_world@v.co;r=math.hypot(p.x,p.y)
  # 只改变浅色底子，深色灰洗仍保持原有相对关系。
  c=list(ca.data[i].color);light=max(0,min(1,(min(c[:3])-.14)/.58))
  beige=(.66,.535,.355) if r>63 else (.69,.60,.45)
  for k in range(3):c[k]=c[k]*(1-light*.88)+beige[k]*light*.88
  ca.data[i].color=c;count+=1
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Fossil Bay - Painted.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
with open(os.path.join(ROOT,'paint-build.json'),'w') as f:json.dump({'status':'complete','paintedVertices':count,'pitOutlineStrokes':False,'imageTextures':0,'palette':'beige base with local pigment'},f,indent=2)
print('BEIGE BASE COMPLETE')
