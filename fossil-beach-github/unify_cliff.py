"""统一米黄底色，再保留轻微冷暖与原有绘画色差；不改变石滩。"""
import bpy,math,os,json
ROOT=os.path.dirname(os.path.abspath(__file__))
pits=[(73.5*math.cos(math.pi*.57),73.5*math.sin(math.pi*.57),4.8),(73*math.cos(math.pi*.75),73*math.sin(math.pi*.75),4.2)]
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 ca=o.data.color_attributes.get('Painterly pigment')
 if not ca:continue
 for i,v in enumerate(o.data.vertices):
  p=o.matrix_world@v.co;x,y,z=p;r=math.hypot(x,y)
  if r<64:continue
  c=ca.data[i].color
  # 底色占76%，旧色只占24%，将零散重色收束为统一岩色中的轻微变化。
  tint=.018*math.sin(x*.07+y*.035)+.012*math.sin(z*.55+x*.03)
  base=(.64+tint,.525+tint,.365+tint*.7)
  new=[base[k]*.76+c[k]*.24 for k in range(3)]
  # 坑内仍保留真实深浅关系，避免统一底色把凹陷抹平。
  for cx,cy,sz in pits:
   q=math.hypot((x-cx)/sz,(y-cy)/sz)
   if q<1:
    amount=min(.66,(1-q)*.72)
    new=[a*(1-amount)+b*amount for a,b in zip(new,(.12,.135,.14))]
  ca.data[i].color=(*new,1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Fossil Bay - Painted.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'assets','fossil-bay.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
with open(os.path.join(ROOT,'paint-build.json'),'w') as f:json.dump({'status':'complete','uniformBeigeBase':.76,'pitOutlineStrokes':False,'imageTextures':0,'shore':'beige','burial':'beige pebbles'},f,indent=2)
