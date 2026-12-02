// 细粒度的干擦效果使用世界空间坐标，不读取图片，也不会随着相机游移。
// 大色块在 Blender 顶点色中完成；这里只让局部色块露出粉笔底色。
export function applyDrawingGrain(material){
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDrawWorld;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDrawWorld=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 vDrawWorld;
   float dh(vec3 p){p=fract(p*.3183+vec3(.17,.23,.39));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
   // 不规则细胞边界模拟岩缝；两级尺度形成主裂缝和少量细分叉。
   float fracture(vec2 p){vec2 cell=floor(p),f=fract(p);float first=8.,second=8.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 q=vec2(float(x),float(y));vec2 jitter=vec2(dh(vec3(cell+q,1.)),dh(vec3(cell+q,7.)));float d=length(q+jitter-f);if(d<first){second=first;first=d;}else if(d<second)second=d;}
    return second-first;
   }
   float dn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z);}
  `).replace('#include <color_fragment>',`#include <color_fragment>
   vec3 p=vDrawWorld;
   // 左崖暖色试版：以世界坐标限定范围，过渡柔和；保持既有色块的明暗结构。
   float leftWall=(1.-smoothstep(-48.,-25.,p.x))*smoothstep(74.,82.,length(p.xz))*smoothstep(5.,9.,p.y);
   float originalLight=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   float warmLayer=dn(vec3(p.x*.12,p.y*.38,p.z*.12));
   vec3 warmPigment=originalLight*mix(vec3(1.18,1.00,.76),vec3(1.48,.96,.53),smoothstep(.32,.73,warmLayer));
   diffuseColor.rgb=mix(diffuseColor.rgb,warmPigment,leftWall*.86);
   float luminance=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   float pigment=(1.-smoothstep(.24,.75,luminance))*smoothstep(3.,8.,p.y);
   float grain=dn(p*19.);float scratch=dn(p*9.3);
   // 断续的细颗粒和横向擦痕，颜色越重越能看出露底。
   float fleck=smoothstep(.54,.74,grain)*smoothstep(.36,.64,scratch);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.75,.67),fleck*pigment*.52);
   diffuseColor.rgb*=1.-pigment*.10*smoothstep(.57,.78,scratch);
   // 根据海湾弧长与岩面高度组织裂缝，适配竖直崖壁；地面和坑底不铺网。
   float radius=length(p.xz);float angle=atan(-p.z,p.x);
   // 按崖面叠加灰洗后的可见灰米色校正地面，降低黄色饱和度。
   float baseTemperature=.5+.5*sin(p.x*.052-p.z*.024);
   vec3 coastalBase=mix(vec3(.51,.50,.465),vec3(.455,.465,.455),baseTemperature*.55);
   diffuseColor.rgb=mix(coastalBase,diffuseColor.rgb,smoothstep(62.,66.,radius));
   vec2 rockUV=vec2(angle*70.,p.y*.85+radius*.28);
   rockUV+=vec2(dn(p*.8),dn(p*.9+4.))*.17;
   float area=smoothstep(.39,.67,dn(vec3(angle*8.,p.y*.065,3.)));
   float cliff=smoothstep(76.,82.,radius)*smoothstep(5.,10.,p.y);
   float edge=fracture(rockUV*.23);
   float width=max(fwidth(edge),.002);
   float seam=(1.-smoothstep(.004,.009+width,edge))*area*cliff;
   float branch=(1.-smoothstep(.001,.006+width,fracture(rockUV*.61+3.)))*smoothstep(.63,.8,dn(p*.4))*cliff;
   float broken=smoothstep(.23,.46,dn(p*2.1));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.065,.047),max(seam*.48,branch*.25)*broken);

  `);
 };material.customProgramCacheKey=()=> 'drawing-grain-9777-v11-cracks-no-paint-stripes';material.needsUpdate=true;
}
