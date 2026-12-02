"""恢复非均匀绘画色块；仅为原来浅白的区域补底色，不统一压平深色。"""
import bpy,math,os,json,ast
from mathutils import Vector,noise
ROOT=os.path.dirname(os.path.abspath(__file__))
# 复用第一轮的绘画构图函数，避免对已调过的顶点色反复叠加导致变脏。
tree=ast.parse(open(os.path.join(ROOT,'paint_bay.py')).read())
wanted={'clamp','smooth','n','mix','focus','pigment'}
parts=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name in wanted]
exec(compile(ast.Module(body=parts,type_ignores=[]),'pigment-functions','exec'))
PITS=[(73.5*math.cos(math.pi*.57),73.5*math.sin(math.pi*.57),4.8),(73*math.cos(math.pi*.75),73*math.sin(math.pi*.75),4.2)]
count=0
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 ca=o.data.color_attributes.get('Painterly pigment')
 if not ca:continue
 for i,v in enumerate(o.data.vertices):
  p=o.matrix_world@v.co;x,y,z=p;r=math.hypot(x,y)
  c= pigment(x,y,z)[:3]
  # 浅色区也有完整米赭、暖灰底色，但蓝灰与褐红重色保持对比。
  light=smooth(.20,.72,min(c))
  temperature=.5+.5*math.sin(x*.052+y*.024)
  base=mix((.68,.535,.345),(.53,.49,.405),temperature*.52)
  c=mix(c,base,light*.88)
  # 坑口保持三维岩色和凹陷阴影，不恢复彩色平面描线。
  for cx,cy,sz in PITS:
   q=math.hypot((x-cx)/sz,(y-cy)/sz)
   if .9<q<1.4:
    c=mix(c,base,(1-smooth(.9,1.4,q))*.58)
  if r<66:c=mix((.62,.52,.37),c,smooth(62,66,r))
  ca.data[i].color=(*c,1);count+=1
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Fossil Bay - Painted.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
with open(os.path.join(ROOT,'paint-build.json'),'w') as f:json.dump({'status':'complete','paintedVertices':count,'palette':'expressive local pigment over full beige / warm grey base','pitOutlineStrokes':False,'imageTextures':0,'burial':'beige pebbles'},f,indent=2)
print('EXPRESSIVE COLOUR RESTORED')
