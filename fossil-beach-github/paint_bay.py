"""绘画版：将色块、留白和断续线条组织在真实岩体上，不贴照片。
在 Blender Python Console 执行；独立保存，不修改白模存档。
"""
import bpy, math, random, os, json
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
ROOT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT,'Fossil Bay.blend'))
random.seed(9777)
def clamp(v):return max(0,min(1,v))
def smooth(a,b,x):
 t=clamp((x-a)/(b-a));return t*t*(3-2*t)
def n(x,y,z):return noise.noise_vector(Vector((x,y,z)))[0]
def mix(a,b,t):return tuple(x*(1-t)+y*t for x,y in zip(a,b))
PITS=[(73.5*math.cos(math.pi*.57),73.5*math.sin(math.pi*.57),4.8),(73*math.cos(math.pi*.75),73*math.sin(math.pi*.75),4.2)]
# 三个不等宽的重点区域；中间宽阔浅色区域是主动保留的留白。
def focus(x,y):
 return max(math.exp(-((x+30)/19)**2-((y-76)/17)**2), .86*math.exp(-((x-43)/16)**2-((y-72)/20)**2), .86*math.exp(-((x+54)/13)**2-((y-53)/15)**2))
def pigment(x,y,z):
 r=math.hypot(x,y);a=math.atan2(y,x)
 rock=smooth(61,68,r);f=focus(x,y)
 large=n(x*.075,y*.075,z*.065);streak=n(x*.16,y*.16,z*.7)
 base=(.87,.835,.755)
 # 灰洗沿层理拉开，与雕刻面的阴影一起构成立体感；海滩只保留轻微暖灰。
 wash=clamp((f*.9+large*.44-.23)*1.6)*rock
 c=mix(base,(.34,.32,.285),wash)
 dry=smooth(.11,.40,streak+large*.2+f*.23)*f*rock
 c=mix(c,(.105,.084,.071),dry*.90)
 # 褐红色集中于一侧岩层，避免整片均匀上色。
 umber=math.exp(-((x+23)/15)**2-((y-82)/11)**2)*smooth(-.18,.28,streak)*rock
 c=mix(c,(.23,.105,.082),umber*.62)
 blue=math.exp(-((x+36)/12)**2-((y-68)/8)**2)*smooth(.0,.33,streak)*rock
 c=mix(c,(.17,.28,.37),blue*.62)
 # 宽窄不等的斜向笔势连接坑口与高岩壁；只在重点区出现。
 gesture=z*.31+x*.135+y*.095+large*.72
 band=math.exp(-(math.sin(gesture)*3.0)**2)*f*rock
 c=mix(c,(.085,.062,.057),band*.56)
 # 钴蓝和暖赭在暗部边缘交错，保留彩色粉笔的短促感。
 pigment_edge=math.exp(-((math.sin(gesture)-.48)*7)**2)*f*rock
 c=mix(c,(.13,.245,.37),pigment_edge*.46)
 for cx,cy,sz in PITS:
  dx=(x-cx)/sz;dy=(y-cy)/sz;q=math.hypot(dx,dy);ang=math.atan2(dy,dx)
  # 坑内压深、坑沿提亮，不把整个洞描成均匀色环。
  if q<.94:c=mix(c,(.085,.095,.102),clamp((1-q)*1.15+.12))
  rim=math.exp(-((q-1.05)/.22)**2)
  c=mix(c,(.73,.86,.84),rim*smooth(.1,.8,math.sin(ang+1.1))*.64)
  c=mix(c,(.62,.285,.13),rim*smooth(.4,.95,math.cos(ang-.3))*.56)
 return (*c,1)
paint=bpy.data.materials.new('Painted chalk / spatial pigment');paint.use_nodes=True
bs=paint.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.97
attr=paint.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Painterly pigment'
paint.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
painted=0
for obj in list(bpy.context.scene.objects):
 if obj.type!='MESH':continue
 if not any(m and m.name.startswith('White chalk') for m in obj.data.materials):continue
 mesh=obj.data
 # 所有共享白垩岩都着色，但保留已有暗色裂缝材质。
 for i,m in enumerate(mesh.materials):
  if m and m.name.startswith('White chalk'):mesh.materials[i]=paint
 for ca in list(mesh.color_attributes):mesh.color_attributes.remove(ca)
 ca=mesh.color_attributes.new(name='Painterly pigment',type='FLOAT_COLOR',domain='POINT')
 mesh.color_attributes.active_color=ca
 for i,v in enumerate(mesh.vertices):
  p=obj.matrix_world@v.co;ca.data[i].color=pigment(p.x,p.y,p.z)
 painted+=len(mesh.vertices)
# 色线是有厚度的破碎带状几何，顺着现有表面贴合，转动视角仍有正确遮挡。
terrain=next(o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('Bay /'))
vs=[terrain.matrix_world@v.co for v in terrain.data.vertices]
bvh=BVHTree.FromPolygons(vs,[tuple(p.vertices) for p in terrain.data.polygons])
def height(x,y):
 hit=bvh.ray_cast(Vector((x,y,80)),Vector((0,0,-1)))
 return hit[0].z if hit[0] else None
palette=[('Chalk scumble',(.82,.90,.85)),('Cobalt fragments',(.075,.16,.32)),('Sienna fragments',(.55,.20,.075)),('Violet fragments',(.25,.065,.20)),('Graphite strokes',(.065,.056,.052))]
materials=[];meshes=[([],[]) for _ in palette]
for name,c in palette:
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=.98;materials.append(m)
def ribbon(points,width,index):
 verts,faces=meshes[index];previous=None
 for j,(x,y) in enumerate(points):
  prev=points[max(0,j-1)];nxt=points[min(len(points)-1,j+1)];dx=nxt[0]-prev[0];dy=nxt[1]-prev[1];d=max(.001,math.hypot(dx,dy));w=width*(.2+.8*math.sin(math.pi*(j+.5)/len(points)))*random.uniform(.65,1.15)
  pair=[]
  for side in [-1,1]:
   xx=x-dy/d*w*side;yy=y+dx/d*w*side;zz=height(xx,yy)
   if zz is None:return
   pair.append((xx,yy,zz+.034))
  k=len(verts);verts.extend(pair)
  if previous is not None:faces.append((previous,previous+1,k+1,k))
  previous=k
# 坑缘只画断续弧段：浅蓝白高光占主导，少量紫和赭色作短促点缀。
for cx,cy,sz in PITS:
 for k in range(20):
  start=random.uniform(-math.pi,math.pi);length=random.uniform(.12,.65);rad=sz*random.uniform(1.03,1.30)
  pts=[(cx+rad*math.cos(start+length*j/16),cy+rad*math.sin(start+length*j/16)) for j in range(17)]
  ribbon(pts,random.uniform(.07,.23),random.choices(range(5),[6,2,2,1,3])[0])
# 炭笔长线和短排线聚在少数崖脚层面，长度与间距变化，而非平均铺满。
for k in range(150):
 x=random.uniform(-76,68);y=random.uniform(25,85);r=math.hypot(x,y)
 if not 67<r<83 or random.random()>focus(x,y)*.8:continue
 length=random.uniform(.6,4.2);direction=random.uniform(-.5,.6)
 pts=[(x+length*j/12,y+direction*length*j/12+.10*math.sin(j*.7+k)) for j in range(13)]
 ribbon(pts,random.uniform(.018,.065),random.choices(range(5),[4,2,1,1,8])[0])
for i,(verts,faces) in enumerate(meshes):
 if not faces:continue
 me=bpy.data.meshes.new(palette[i][0]);me.from_pydata(verts,[],faces);me.update();obj=bpy.data.objects.new(palette[i][0],me);bpy.context.collection.objects.link(obj);me.materials.append(materials[i])
# Blender 中用材质预览即可看到完整顶点色与立体笔触。
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Fossil Bay - Painted.blend'))
# 文件重新打开后，等待 Blender 完成上下文切换再导出。
def export_ready():
 bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
 with open(os.path.join(ROOT,'paint-build.json'),'w') as f:json.dump({'paintedVertices':painted,'strokeFaces':sum(len(fs) for _,fs in meshes),'imageTextures':0},f,indent=2)
 print('PAINTED BAY COMPLETE',painted)
 return None
bpy.app.timers.register(export_ready,first_interval=.5)
