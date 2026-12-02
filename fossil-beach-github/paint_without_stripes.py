"""将局部绘画处理扩展至整片悬崖，以笔触密度和冷暖变化控制疏密。"""
import bpy,math,os,json,ast
from mathutils import Vector,noise
ROOT=os.path.dirname(os.path.abspath(__file__))
# 复用第一轮的绘画构图函数，避免对已调过的顶点色反复叠加导致变脏。
tree=ast.parse(open(os.path.join(ROOT,'paint_bay.py')).read())
wanted={'clamp','smooth','n','mix','focus','pigment'}
parts=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name in wanted]
source=ast.unparse(ast.Module(body=parts,type_ignores=[]))
# 取消蓝灰、褐红只在两个小范围内出现的限制，改为贯穿全崖的岩层色。
source=source.replace('math.exp(-((x + 23) / 15) ** 2 - ((y - 82) / 11) ** 2)', '(.48+.46*smooth(-.4,.4,n(x*.06,y*.06,z*.13+4)))')
source=source.replace('math.exp(-((x + 36) / 12) ** 2 - ((y - 68) / 8) ** 2)', '(.36+.51*smooth(-.35,.45,n(x*.055+3,y*.055,z*.11)))')
# 取消窄条状颜料带，以宽缓灰洗代替，裂缝几何和渲染裂纹不受影响。
source=source.replace('streak = n(x * 0.16, y * 0.16, z * 0.7)', 'streak = n(x * 0.09, y * 0.09, z * 0.12)')
source=source.replace('band * 0.56', '0.0').replace('pigment_edge * 0.46', '0.0')
exec(compile(source,'all-cliff-pigment','exec'))
# 每处岩面都获得原重点区的处理，最低密度为0.69，不再存在大片未覆盖区。
def focus(x,y):return .82+.13*math.sin(x*.064+y*.037)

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
  # 土黄为局部矿物露头：低频色团控制位置，细噪声让边缘断续。
  ochre=smooth(.04,.34,n(x*.12+8,y*.12,z*.23))*smooth(-.10,.25,n(x*.055,y*.055+9,z*.065))
  ledge=.4+.6*smooth(-.2,.4,n(x*.2,y*.2,z*.8))
  c=mix(c,(.62,.35,.09),ochre*ledge*.53*smooth(64,70,r))
  # 坑口保持三维岩色和凹陷阴影，不恢复彩色平面描线。
  for cx,cy,sz in PITS:
   q=math.hypot((x-cx)/sz,(y-cy)/sz)
   if .9<q<1.4:
    c=mix(c,base,(1-smooth(.9,1.4,q))*.58)
  if r<66:c=mix((.62,.52,.37),c,smooth(62,66,r))
  ca.data[i].color=(*c,1);count+=1
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Fossil Bay - Painted.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
with open(os.path.join(ROOT,'paint-build.json'),'w') as f:json.dump({'status':'complete','paintedVertices':count,'palette':'all-cliff layered umber / blue-grey pigment, density 0.69–0.95','pitOutlineStrokes':False,'imageTextures':0,'burial':'beige pebbles'},f,indent=2)
print('ALL CLIFF PAINTED')
