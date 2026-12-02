"""化石滩·海湾：独立重建的 Blender 场景。
主网格为弧形海湾，包含连续海滩、崖脚岩台、高海崖和两个朝上的侵蚀坑。
运行此文件会在其所在目录保存可编辑 .blend，并导出本地 .glb。
"""
import bpy,math,random,os,bmesh
from mathutils import Vector,noise
random.seed(9539);ROOT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
PITS=[(73.5*math.cos(math.pi*.57),73.5*math.sin(math.pi*.57),4.8,4.8,3.9),(73*math.cos(math.pi*.75),73*math.sin(math.pi*.75),4.2,4.2,3.7)]
def sig(v):return 1/(1+math.exp(-max(-50,min(50,v))))
def shore(a):return 35+1.7*math.sin(a*5)+.8*math.sin(a*11)
def height(r,a):
 x=r*math.cos(a);y=r*math.sin(a)
 shelf=5.5*sig((r-65)*1.4)
 cliff=22*sig((r-(84+1.3*math.sin(a*9)))*.9)
 ripple=(.3*math.sin(x*.42)+.2*math.sin(y*.8)+.13*math.sin(x*1.1+y*.6))*sig((r-62)*.7)
 rough=(.24*noise.noise_vector(Vector((x*1.2,y*1.2,0)))[0]+.065*noise.noise_vector(Vector((x*4.5,y*4.5,2)))[0])*sig((r-64)*.8)
 h=.05+max(0,r-shore(a))*.055+shelf+cliff+cliff/22*(2.3*math.sin(a*21)+1.5*math.sin(a*37))+ripple+rough
 for cx,cy,rx,ry,d in PITS:
  dx=(x-cx)/rx;dy=(y-cy)/ry;ang=math.atan2(dy,dx);p=math.hypot(dx,dy)/(1+.07*math.sin(ang*5)+.045*math.cos(ang*9))
  if p<1.03:h-=d*max(0,1-(p/1.03)**4)**1.25
 return h

def material(name,c):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=.96;return m
rock=material('White chalk / sculpted surface',(.82,.81,.77));dark=material('Carbon fissures',(.105,.11,.12));chalk=material('Chalk fragments',(.69,.68,.62));blue=material('Slate blue traces',(.36,.42,.44))
path='' # 白垩岩使用实体几何、顶点色和侧光，不使用图片贴图。
if os.path.exists(path):
 image=bpy.data.images.load(path);image.pack();n=rock.node_tree.nodes.new('ShaderNodeTexImage');n.image=image;rock.node_tree.links.new(n.outputs['Color'],rock.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
# 非规则高度场：沿弧线重建地形，坑口直接向上凹入曲面。
NA=400;NR=180;verts=[];faces=[]
for j in range(NR+1):
 for i in range(NA+1):
  a=-.035+(math.pi+.11)*i/NA;r=shore(a)-1+(98-shore(a)+1)*j/NR
  h=height(r,a)
  face_mask=sig((r-78)*1.5)*(1-sig((r-91)*1.5))
  # 层理表现为真正的凸出岩片与退缩槽缝，不能只靠颜色条纹。
  bedding=.23*math.sin(h*2.1+.45*math.sin(a*7))+.12*math.sin(h*5.3+a*5)
  fractured=.24*noise.noise_vector(Vector((a*45,h*.4,1)))[0]
  rr=r+(bedding+fractured)*face_mask
  verts.append((rr*math.cos(a),rr*math.sin(a),h))
for j in range(NR):
 for i in range(NA):
  k=j*(NA+1)+i;faces.extend([(k,k+1,k+NA+2),(k,k+NA+2,k+NA+1)])
# 两个端面和底面封闭；侧看也不会出现空心。
for end in [0,NA]:
 for j in range(NR):
  a=j*(NA+1)+end;b=(j+1)*(NA+1)+end;v=len(verts)
  verts.extend([(verts[a][0],verts[a][1],-3),(verts[b][0],verts[b][1],-3)])
  faces.append((a,b,v+1,v))
# 内岸线从地表延伸至海底。
for i in range(NA):
 a=i;b=i+1;v=len(verts);verts.extend([(verts[a][0],verts[a][1],-3),(verts[b][0],verts[b][1],-3)]);faces.append((a,v,v+1,b))
# 海湾底部封闭，形成实际体积。
for i in range(NA):
 a=verts[i];b=verts[i+1];c=verts[NR*(NA+1)+i+1];d=verts[NR*(NA+1)+i];v=len(verts)
 verts.extend([(a[0],a[1],-3),(b[0],b[1],-3),(c[0],c[1],-3),(d[0],d[1],-3)]);faces.append((v,v+1,v+2,v+3))
# 外侧封闭，避免旋转视角出现空心薄片。
for i in range(NA):
 k=NR*(NA+1)+i;v=len(verts);verts.extend([(verts[k][0],verts[k][1],-3),(verts[k+1][0],verts[k+1][1],-3)]);faces.append((k,k+1,v+1,v))
faces=[tuple(reversed(f)) for f in faces]
me=bpy.data.meshes.new('Continuous bay terrain');me.from_pydata(verts,[],faces);me.update();bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0001);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free();me.update();ob=bpy.data.objects.new('Bay / beach, shelf and sea cliffs',me);bpy.context.collection.objects.link(ob);me.materials.append(rock)
uv=me.uv_layers.new(name='Hand painted grain');ca=me.color_attributes.new(name='Coastal mineral tones',type='BYTE_COLOR',domain='POINT')
for p in me.polygons:
 p.use_smooth=True
 for li in p.loop_indices:
  v=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=(v.x/17+v.z*.028,v.y/17+v.z*.13)
for i,v in enumerate(me.vertices):
 x,y,z=v.co;r=math.hypot(x,y)
 # 岩层是不均匀灰洗，不是均匀宽色条；海滩保留温暖米灰，坑壁压暗。
 base=.96+.035*math.sin(z*2.3+x*.05+math.sin(y*.3))
 c=[base,base*.985,base*.96]
 if r<64:c=[.91,.90,.87]
 for cx,cy,rx,ry,d in PITS:
  q=math.hypot((x-cx)/rx,(y-cy)/ry)
  if q<.93:c=[v*(.20+.64*q) for v in c]
 ca.data[i].color=(*c,1)
if os.path.exists(path):
 attr=rock.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Coastal mineral tones';mix=rock.node_tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;rock.node_tree.links.new(n.outputs['Color'],mix.inputs[1]);rock.node_tree.links.new(attr.outputs['Color'],mix.inputs[2]);rock.node_tree.links.new(mix.outputs[0],rock.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
if not os.path.exists(path):
 attr=rock.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Coastal mineral tones';rock.node_tree.links.new(attr.outputs['Color'],rock.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
# 顶点色由glTF保留，渲染端进一步叠加用户画作质感。
def pebble(name,x,y,s,seed,mat=rock):
 a=math.atan2(y,x);r=math.hypot(x,y);z=height(r,a)
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,y,z+s*.3));o=bpy.context.object;o.name=name
 for v in o.data.vertices:v.co*=1+.15*noise.noise_vector(v.co*2+Vector((seed,0,0)))[0]
 o.scale=(s*random.uniform(1,1.7),s,s*random.uniform(.5,.9));o.rotation_euler=(random.random()*.3,random.random()*.3,random.random()*6);o.data.materials.append(mat)
 uv=o.data.uv_layers.new(name='Rock grain')
 for p in o.data.polygons:
  p.use_smooth=True
  for li in p.loop_indices:
   c=o.data.vertices[o.data.loops[li].vertex_index].co;uv.data[li].uv=(c.x*.5+.5,c.y*.5+c.z*.12+.5)
 return o
# 大型崖脚崩积物形成尺度参照，化石生成区位于其海侧。
for i in range(220):
 a=random.uniform(.025,math.pi-.025);r=random.uniform(64,68);s=random.uniform(.25,1.35);pebble('Cliff-foot talus',r*math.cos(a),r*math.sin(a),s,i)
for i in range(40):
 a=random.uniform(.05,math.pi-.05);r=random.uniform(90,96);s=random.uniform(.5,1.8);pebble('Broken cliff crown',r*math.cos(a),r*math.sin(a),s,i+400)
for cx,cy,rx,ry,d in PITS:
 for i in range(9):pebble('Fragments inside upward hollow',cx+random.uniform(-rx*.4,rx*.4),cy+random.uniform(-ry*.4,ry*.4),random.uniform(.07,.26),i+800,dark)
# 裂缝沿真实三维地表运行，远看隐约、近看可辨。
for i in range(130):
 a=random.uniform(.02,math.pi-.02);r=random.uniform(65,84);cu=bpy.data.curves.new('Lithic fracture','CURVE');cu.dimensions='3D';cu.bevel_depth=random.uniform(.018,.046);cu.bevel_resolution=0;sp=cu.splines.new('POLY');sp.points.add(8)
 for p in sp.points:
  a+=random.uniform(-.003,.003);r+=random.uniform(-.3,.55);p.co=(r*math.cos(a),r*math.sin(a),height(r,a)+.025,1)
 o=bpy.data.objects.new('Charcoal seam',cu);bpy.context.collection.objects.link(o);cu.materials.append(dark)
# 参考新增照片：成组的薄层断块与倾斜岩板，而不是悬崖上的圆球。
def slab(name,angle,radius,z,width,depth,thick,tilt):
 coords=[(xx*width/2,yy*depth/2,zz*thick/2) for xx,yy,zz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 me=bpy.data.meshes.new(name);me.from_pydata(coords,[],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]);me.update()
 ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);ob.location=(radius*math.cos(angle),radius*math.sin(angle),z)
 # 八个角点有不规则崩落，使断块不呈机械砖块的形状。
 for v in ob.data.vertices:
  v.co.x+=random.uniform(-.12,.12);v.co.y+=random.uniform(-.10,.10);v.co.z+=random.uniform(-.07,.07)
 ob.rotation_euler=(tilt,random.uniform(-.05,.05),angle-math.pi/2)
 ob.data.materials.append(rock)
 bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.055,segments=1,affect='EDGES');bm.to_mesh(ob.data);bm.free()
 for poly in ob.data.polygons:poly.use_smooth=False
 return ob
for i in range(430):
 angle=random.uniform(.04,math.pi-.04);z=random.uniform(9,31)
 lo,hi=77,93
 for j in range(18):
  mid=(lo+hi)*.5
  if height(mid,angle)<z:lo=mid
  else:hi=mid
 radius=(lo+hi)*.5-.22
 # 厚岩板中夹有更薄的层理片，层组在局部区域保持相近倾斜方向。
 width=random.uniform(1.2,4.5);thick=random.uniform(.28,1.25);depth=random.uniform(.6,1.5)
 tilt=.08*math.sin(angle*5)+random.uniform(-.08,.08)
 slab('Cliff / fractured bedding plane',angle,radius,z,width,depth,thick,tilt)
 if i%3==0:
  for layer in range(2):slab('Cliff / fine sediment layer',angle,radius-.08,z+(layer+1)*.17,width*.9,depth*.9,.11,tilt)
# 低位岩台保留少量倾斜大板，与朝上凹坑相邻而不挡住坑口。
for i in range(22):
 angle=random.uniform(.05,math.pi-.05);radius=random.uniform(68,78);x,y=radius*math.cos(angle),radius*math.sin(angle)
 if any(math.hypot((x-cx)/rx,(y-cy)/ry)<1.4 for cx,cy,rx,ry,d in PITS):continue
 slab('Shelf / tilted limestone slab',angle,radius,height(radius,angle)+.2,random.uniform(2,4),random.uniform(1,2.5),random.uniform(.3,.8),random.uniform(-.2,.2))
# 摄像机及照明只服务于 Blender 预览，游戏拥有独立昼夜系统。
bpy.ops.object.camera_add(location=(12,-13,67));cam=bpy.context.object;cam.name='Bay overview';cam.rotation_euler=(Vector((-14,48,3))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=35;bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-35,5,80));bpy.context.object.data.energy=14000;bpy.context.object.data.size=60
scene=bpy.context.scene;scene.world.color=(.52,.55,.58);scene.render.engine='CYCLES';scene.cycles.samples=24;scene.render.resolution_x=1600;scene.render.resolution_y=1000
# 保存前切换控制台为三维视图，使用户打开 .blend 即可看到模型。
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   area.spaces.active.region_3d.view_distance=100;area.spaces.active.region_3d.view_location=Vector((-14,48,3));area.spaces.active.region_3d.view_rotation=cam.rotation_euler.to_quaternion();area.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Fossil Bay.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
exec(compile(open(os.path.join(ROOT,'finish_bay.py')).read(), 'finish_bay.py', 'exec'), {'__file__':os.path.join(ROOT,'finish_bay.py')})
print('FOSSIL_BAY_REBUILT')
